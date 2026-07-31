// Data helpers: generic storage/CRUD/file-I-O layer with no knowledge of
// rulesets, world settings, characters, campaigns, or vows.

class LocalStorageAdapter {
  constructor(storageKey = 'ironsworn_engine_data_v2') {
    this.key = storageKey;
  }

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error("LocalStorageAdapter load error:", e);
      return null;
    }
  }

  save(data) {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error("LocalStorageAdapter save error:", e);
      return false;
    }
  }

  clear() {
    try {
      localStorage.removeItem(this.key);
      return true;
    } catch (e) {
      console.error("LocalStorageAdapter clear error:", e);
      return false;
    }
  }
}

// Base CRUD + validation for entities that live inside Database.data[type]
// (moves, assets, oracles, truths, regions, places, creatures, characters, vows).
// Managers own the "attach to parent manifest" step, since that differs per type.
class Table {
  constructor(getDatabase, type, config) {
    this.getDatabase = getDatabase;
    this.type = type;
    this.config = config;
  }

  get records() {
    const database = this.getDatabase();
    if (!database[this.type]) database[this.type] = {};
    return database[this.type];
  }

  has(id) {
    return Boolean(this.records[id]);
  }

  getByIdOrName(idOrName) {
    if (!idOrName) return null;
    const records = this.records;
    let record = records[idOrName];
    if (!record) {
      const lower = String(idOrName).toLowerCase();
      record = Object.values(records).find(r => r && (r._id === idOrName || (r.name && String(r.name).toLowerCase() === lower))) || null;
    }
    return record;
  }

  create(data) {
    const inputData = typeof data === 'string' ? { name: data } : (data || {});
    const name = inputData.name || this.config.defaultName;
    const cleanName = String(name).toLowerCase().replace(/[^a-z0-9]/g, '_');
    const customId = `custom/${this.type}/${cleanName}_${Date.now()}`;

    const entity = {
      _id: customId,
      name,
      ...this.config.buildDefaults(inputData, customId),
      isCustom: true
    };

    this.records[customId] = entity;
    return entity;
  }

  update(id, field, value) {
    const entity = this.records[id];
    if (!entity) {
      console.error(`❌ ${this.config.label} "${id}" not found.`);
      return null;
    }
    if (!id.startsWith('custom/')) {
      const paramName = this.config.parentParamName || 'worldName';
      console.error(`🛡️ Guard Triggered: Cannot mutate immutable Core ${this.config.label.toLowerCase()} [${id}]. Call app.${this.config.ownerNamespace}.clone(${paramName}, "${id}") or app.${this.config.ownerNamespace}.cloneAndReplace(${paramName}, "${id}") first!`);
      return null;
    }
    if (!this.config.validFields.includes(field)) {
      console.error(`❌ Invalid field "${field}". Allowed fields are:\n  - ${this.config.validFields.join('\n  - ')}`);
      return null;
    }

    const error = this.config.applyField(entity, field, value);
    if (error) {
      console.error(error);
      return null;
    }

    console.log(`📝 Field "%c${field}%c" updated on ${this.config.label} [%c${id}%c]`, 'color: #38bdf8; font-weight: bold;', '', 'color: #10b981;', '');
    return entity;
  }

  softDelete(id) {
    const entity = this.records[id];
    if (!entity) {
      console.error(`❌ ${this.config.label} "${id}" not found.`);
      return null;
    }
    if (!id.startsWith('custom/')) {
      console.error(`🛡️ Guard Triggered: Core ${this.config.label.toLowerCase()} [${id}] is immutable and cannot be soft deleted.`);
      return null;
    }

    entity.isDeleted = true;
    entity.deletedAt = new Date().toISOString();
    entity.deletedBy = "admin";

    console.log(`🗑️ Soft deleted custom ${this.config.label} [%c${id}%c]`, 'color: #ef4444;', '');
    return entity;
  }

  cloneEntity(id) {
    const source = this.records[id];
    if (!source) return null;
    const cleanName = (source.name || 'entity').toLowerCase().replace(/[^a-z0-9]/g, '_');
    const customId = `custom/${this.type}/${cleanName}_${Date.now()}`;
    const clonedEntity = JSON.parse(JSON.stringify(source));
    clonedEntity._id = customId;
    clonedEntity.isCustom = true;
    this.records[customId] = clonedEntity;
    return clonedEntity;
  }
}

// The shared entity store for every manager. Rulesets, world settings, campaigns,
// and vows are all just collections of pointers (ID arrays) into this Database.
class Database {
  constructor(storageAdapter) {
    this.storage = storageAdapter;
    // Every collection any Table (see DataManager.tables) can write to must
    // have an entry here - this is the single source of truth for "what
    // collections exist." Add a new entry whenever a new entity type gets
    // its own Table, so this list and DataManager.tables never drift apart.
    this.data = {
      moves: {},
      assets: {},
      oracles: {},
      truths: {},
      regions: {},
      places: {},
      creatures: {},
      characters: {},
      vows: {},
      narrations: {},
      events: {},
      stories: {}
    };
  }

  normalizeSchema() {
    if (!this.data) this.data = {};
    const collections = ['moves', 'assets', 'oracles', 'truths', 'regions', 'places', 'creatures', 'characters', 'vows', 'narrations', 'events', 'stories'];
    for (const col of collections) {
      if (!this.data[col]) this.data[col] = {};
    }
  }

  replace(newData) {
    this.data = newData;
    this.normalizeSchema();
  }

  persist() {
    const existing = this.storage.load() || {};
    this.storage.save({
      ...existing,
      database: this.data
    });
  }

  async init() {
    const cached = this.storage.load();
    if (cached && cached.database) {
      console.log('%c📦 Core dataset & storage loaded from LocalStorage.', 'color: #38bdf8;');
      this.replace(cached.database);
      return { database: this.data };
    }

    console.log('%c🌐 LocalStorage data missing. Fetching @datasworn/ironsworn-classic package via CDN...', 'color: #f59e0b;');

    let coreResult = null;
    try {
      const res = await fetch('https://cdn.jsdelivr.net/npm/@datasworn/ironsworn-classic/json/classic.json');
      if (!res.ok) throw new Error(`HTTP status ${res.status}`);
      const rawDatasworn = await res.json();
      coreResult = this.transformDataswornToDatabase(rawDatasworn);
      console.log('%c✅ Successfully fetched and loaded @datasworn/ironsworn-classic package!', 'color: #10b981;');
    } catch (err) {
      console.error('❌ Fetching online core dataset from Datasworn CDN failed:', err);
      return null;
    }

    if (!coreResult) return null;

    this.replace(coreResult.database);
    this.persist();
    return coreResult;
  }

  transformDataswornToDatabase(raw) {
    const moves = {};
    const assets = {};
    const oracles = {};
    const truths = {};
    const regions = {};
    const places = {};
    const creatures = {};
    const characters = {};
    const vows = {};

    const parseMoves = (node, cat = "General") => {
      if (!node || typeof node !== 'object') return;
      if (node.trigger || node.outcomes || node.roll_type || node.type === 'move') {
        const id = node._id || node.id;
        if (id) {
          moves[id] = {
            _id: id,
            name: node.name || id,
            category: cat,
            stat: node.roll_type || node.stat || "choice",
            trigger: typeof node.trigger === 'string' ? node.trigger : (node.trigger?.text || "When you trigger this move..."),
            outcomes: {
              strongHit: typeof node.outcomes?.strong_hit === 'string' ? node.outcomes.strong_hit : (node.outcomes?.strong_hit?.text || "Strong Hit"),
              weakHit: typeof node.outcomes?.weak_hit === 'string' ? node.outcomes.weak_hit : (node.outcomes?.weak_hit?.text || "Weak Hit"),
              miss: typeof node.outcomes?.miss === 'string' ? node.outcomes.miss : (node.outcomes?.miss?.text || "Pay the Price")
            }
          };
        }
        return;
      }
      const catName = node.name || cat;
      const container = node.contents || node.moves || node;
      if (container && typeof container === 'object') {
        for (const [key, child] of Object.entries(container)) {
          if (child && typeof child === 'object' && !['_id', 'name', 'description'].includes(key)) {
            parseMoves(child, catName);
          }
        }
      }
    };

    const parseAssets = (node, cat = "General") => {
      if (!node || typeof node !== 'object') return;
      if (node.abilities || node.type === 'asset') {
        const id = node._id || node.id;
        if (id) {
          assets[id] = {
            _id: id,
            name: node.name || id,
            category: cat,
            abilities: (node.abilities || []).map((ab, idx) => ({
              text: typeof ab === 'string' ? ab : (ab.text || ab.description || ''),
              enabled: idx === 0
            }))
          };
        }
        return;
      }
      const catName = node.name || cat;
      const container = node.contents || node.assets || node;
      if (container && typeof container === 'object') {
        for (const [key, child] of Object.entries(container)) {
          if (child && typeof child === 'object' && !['_id', 'name', 'description'].includes(key)) {
            parseAssets(child, catName);
          }
        }
      }
    };

    const parseOracles = (node, cat = "General") => {
      if (!node || typeof node !== 'object') return;
      if (node.rows || node.table) {
        const id = node._id || node.id;
        if (id) {
          const rows = node.rows || node.table || [];
          oracles[id] = {
            _id: id,
            name: node.name || id,
            category: cat,
            rows: rows.map(r => ({
              min: r.min ?? r.roll?.min ?? 1,
              max: r.max ?? r.roll?.max ?? 100,
              result: r.text || r.result || r.summary || (typeof r === 'string' ? r : '')
            }))
          };
        }
        return;
      }

      const catName = node.name || cat;
      const container = node.contents || node.oracles || node.collections || node;
      if (container && typeof container === 'object') {
        for (const [key, child] of Object.entries(container)) {
          if (child && typeof child === 'object' && !['_id', 'name', 'description', 'title'].includes(key)) {
            parseOracles(child, catName);
          }
        }
      }
    };

    const parseTruths = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.options || node.type === 'truth' || node.type === 'setting_truth') {
        const id = node._id || node.id;
        if (id) {
          const rawOptions = node.options || [];
          const truthObj = {
            _id: id,
            name: node.name || id,
            options: rawOptions.map((opt, idx) => ({
              id: opt._id || opt.id || `${id}/options/${idx + 1}`,
              text: opt.text || opt.title || opt.name || `Option ${idx + 1}`,
              description: opt.description || opt.summary || opt.text || ''
            }))
          };
          if (node.category) truthObj.category = node.category;
          truths[id] = truthObj;
        }
        return;
      }

      const container = node.contents || node.truths || node;
      if (container && typeof container === 'object') {
        for (const [key, child] of Object.entries(container)) {
          if (child && typeof child === 'object' && !['_id', 'name', 'description'].includes(key)) {
            parseTruths(child);
          }
        }
      }
    };

    const parseRegions = (node) => {
      if (!node || typeof node !== 'object') return;
      if ((node.type === 'region' || node.description || node.summary) && (node._id || node.id)) {
        const id = node._id || node.id;
        const regionObj = {
          _id: id,
          name: node.name || id,
          description: node.description || node.summary || ''
        };
        if (node.category) regionObj.category = node.category;
        regions[id] = regionObj;
        return;
      }

      const container = node.contents || node.regions || node.atlas || node;
      if (container && typeof container === 'object') {
        for (const [key, child] of Object.entries(container)) {
          if (child && typeof child === 'object' && !['_id', 'name', 'description', 'title'].includes(key)) {
            parseRegions(child);
          }
        }
      }
    };

    if (raw.moves) parseMoves(raw.moves);
    if (raw.assets) parseAssets(raw.assets);
    if (raw.oracles) parseOracles(raw.oracles);
    if (raw.truths) parseTruths(raw.truths);
    if (raw.setting_truths) parseTruths(raw.setting_truths);
    if (raw.atlas) parseRegions(raw.atlas);
    if (raw.regions) parseRegions(raw.regions);

    const database = { moves, assets, oracles, truths, regions, places, creatures, characters, vows };

    const coreRuleset = {
      id: "ironsworn-core",
      name: "Ironsworn Classic Core",
      version: raw.version || "1.0.0",
      isCustom: false,
      clonedFromId: null,
      moves: Object.keys(database.moves),
      assets: Object.keys(database.assets),
      oracles: Object.keys(database.oracles)
    };

    const coreWorldSetting = {
      id: "ironsworn-core-world",
      name: "Ironsworn Core World Settings",
      version: "1.0.0",
      isCustom: false,
      clonedFromId: null,
      truths: Object.keys(database.truths),
      regions: Object.keys(database.regions),
      places: Object.keys(database.places),
      creatures: Object.keys(database.creatures)
    };

    return { database, ruleset: coreRuleset, worldSetting: coreWorldSetting };
  }
}

class FileSystemAdapter {
  async saveToFile(payload, fileHandle = null) {
    try {
      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `ironsworn-db-snapshot-${dateStr}.json`;

      if ('showSaveFilePicker' in window) {
        const handle = fileHandle || await window.showSaveFilePicker({
          suggestedName: fileName,
          types: [{
            description: 'Ironsworn Database JSON',
            accept: { 'application/json': ['.json'] }
          }]
        });

        const writable = await handle.createWritable();
        await writable.write(JSON.stringify(payload, null, 2));
        await writable.close();

        console.log(`💾 Saved full database snapshot to disk!`);
        return handle;
      } else {
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        console.log(`💾 Downloaded full database snapshot via browser fallback.`);
        return null;
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error(`❌ File save failed:`, err);
      } else {
        console.log(`ℹ️ Save dialog cancelled by user.`);
      }
      return null;
    }
  }

  async loadFromFile() {
    try {
      if ('showOpenFilePicker' in window) {
        const [handle] = await window.showOpenFilePicker({
          types: [{
            description: 'Ironsworn Database JSON',
            accept: { 'application/json': ['.json'] }
          }]
        });
        const file = await handle.getFile();
        const text = await file.text();
        const payload = JSON.parse(text);

        console.log(`📂 File loaded successfully from disk!`);
        return { payload, fileHandle: handle };
      } else {
        console.error(`❌ File System API not supported in this browser mode.`);
        return null;
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error(`❌ File load failed:`, err);
      }
      return null;
    }
  }
}

// The only interface other controllers (CharacterManager, VowManager,
// StoryTeller, IronswornApp) should use to load or save data - to
// LocalStorage or to a file - or access the database. LocalStorageAdapter,
// Database, and FileSystemAdapter are still separate classes internally,
// but nothing outside this class should reach into dataManager.storage,
// dataManager.database, or dataManager.fs directly - go through the
// methods below instead.
class DataManager {
  constructor(storageKey) {
    this.storage = new LocalStorageAdapter(storageKey);
    this.database = new Database(this.storage);
    this.fs = new FileSystemAdapter();
    this.activeFileHandle = null;

    // Every Table instance (characters, vows, narrations, events) is created
    // here, keyed by entity type - this is the one place that knows what
    // each entity type looks like (character stats/meters, vow rank rules,
    // etc). CharacterManager/VowManager/StoryTeller just read/write through
    // dataManager.tables.<type> - they don't define or construct tables.
    this.tables = {
      characters: new Table(() => this.data, 'characters', {
        label: 'Character', defaultName: 'Custom Character',
        buildDefaults: (data) => ({
          description: data.description || '',
          stats: {
            edge: data.stats?.edge ?? 1,
            heart: data.stats?.heart ?? 1,
            iron: data.stats?.iron ?? 1,
            shadow: data.stats?.shadow ?? 1,
            wits: data.stats?.wits ?? 1
          },
          meters: {
            health: { current: data.meters?.health?.current ?? 5, max: data.meters?.health?.max ?? 5 },
            spirit: { current: data.meters?.spirit?.current ?? 5, max: data.meters?.spirit?.max ?? 5 },
            supply: { current: data.meters?.supply?.current ?? 5, max: data.meters?.supply?.max ?? 5 },
            momentum: {
              current: data.meters?.momentum?.current ?? 2,
              max: data.meters?.momentum?.max ?? 10,
              min: data.meters?.momentum?.min ?? -6,
              reset: data.meters?.momentum?.reset ?? 2
            }
          },
          debilities: {
            wounded: Boolean(data.debilities?.wounded),
            shaken: Boolean(data.debilities?.shaken),
            unprepared: Boolean(data.debilities?.unprepared),
            encumbered: Boolean(data.debilities?.encumbered),
            maimed: Boolean(data.debilities?.maimed),
            corrupted: Boolean(data.debilities?.corrupted),
            cursed: Boolean(data.debilities?.cursed),
            tormented: Boolean(data.debilities?.tormented)
          },
          experience: {
            earned: data.experience?.earned ?? 0,
            spent: data.experience?.spent ?? 0
          }
        })
      }),

      vows: new Table(() => this.data, 'vows', {
        label: 'Vow', defaultName: 'New Vow',
        buildDefaults: (data) => {
          const validRanks = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'];
          const rank = validRanks.includes(String(data.rank).toLowerCase()) ? String(data.rank).toLowerCase() : 'dangerous';
          return {
            description: data.description || '',
            campaignId: data.campaignId || null,
            rank: rank,
            ticks: Math.max(0, Math.min(40, Number(data.ticks) || 0)),
            characterIds: data.characterIds || [],
            status: 'active',
            createdAt: new Date().toISOString()
          };
        }
      }),

      narrations: new Table(() => this.data, 'narrations', {
        label: 'Narration', defaultName: 'New Narration',
        // TODO: shape per outline comment - "new object type with id,
        // created_at, type, text". validFields/applyField not decided yet.
        buildDefaults: (data) => ({
          type: data.type || 'narration',
          text: data.text || '',
          createdAt: new Date().toISOString()
        })
      }),

      events: new Table(() => this.data, 'events', {
        label: 'Event', defaultName: 'New Event',
        // TODO: event shape is much less defined in the outline than
        // narration - logEvent(data) suggests a flexible passthrough (move
        // made, dice result, stat changes, etc). Revisit once makeMove's
        // shape is settled.
        buildDefaults: (data) => ({
          ...data,
          createdAt: new Date().toISOString()
        })
      }),

      // Flat/relational storage for stories - name/teaser plus *Ids[] arrays
      // pointing into the other collections, never nested/hydrated data.
      // Matches StoryTeller.activeStory's shape (see storyteller.js);
      // newStory()/openStory()/saveStory() are still TODO stubs, this just
      // gives them a real place to read/write once implemented.
      stories: new Table(() => this.data, 'stories', {
        label: 'Story', defaultName: 'New Story',
        buildDefaults: (data) => ({
          teaser: data.teaser || '',
          moveIds: data.moveIds || [],
          assetIds: data.assetIds || [],
          oracleIds: data.oracleIds || [],
          truthIds: data.truthIds || [],
          activeTruthIds: data.activeTruthIds || [],
          regionIds: data.regionIds || [],
          creatureIds: data.creatureIds || [],
          placeIds: data.placeIds || [],
          vowIds: data.vowIds || [],
          narrationIds: data.narrationIds || [],
          eventIds: data.eventIds || []
        })
      })
    };
  }

  get data() {
    return this.database.data;
  }

  // Filters data[type] down to just the given ids - computed live on every
  // call, never cached, so it can never go stale after a mutation elsewhere.
  getData(type, ids) {
    const source = this.data[type] || {};
    const result = {};
    for (const id of ids || []) {
      if (source[id]) result[id] = source[id];
    }
    return result;
  }

  async init() {
    return await this.database.init();
  }

  replace(newData) {
    this.database.replace(newData);
  }

  persist() {
    this.database.persist();
  }

  clear() {
    this.storage.clear();
  }

  async saveToFile() {
    const data = this.data;
    if (!data) {
      console.error(`❌ No database data found to save.`);
      return null;
    }

    const dbDump = {
      version: '11.0.0',
      exportedAt: new Date().toISOString(),
      database: data
      // TODO: once StoryTeller actually persists stories/narrations/events,
      // include those here too.
    };

    this.activeFileHandle = await this.fs.saveToFile(dbDump, this.activeFileHandle);
    return { dbDump, fileHandle: this.activeFileHandle };
  }

  async loadFromFile() {
    const result = await this.fs.loadFromFile();
    if (!result) return null;

    const { payload, fileHandle } = result;

    if (payload.database) this.replace(payload.database);
    this.persist();

    this.activeFileHandle = fileHandle;

    console.log(`📂 DB restore complete!`);
    console.log(`💡 Type %capp.help()%c to view available options.`, 'color: #3b82f6; font-weight: bold;', '');
    return { payload, fileHandle };
  }
}
