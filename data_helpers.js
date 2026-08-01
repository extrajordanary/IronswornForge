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
      console.error(`🛡️ Guard Triggered: Cannot mutate immutable Core ${this.config.label.toLowerCase()} [${id}]. Call .cloneEntity("${id}") to make an editable custom copy, then update that copy's new id instead!`);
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
  // Datasworn `type` -> predefined table name. Confirmed against a real
  // fetch of @datasworn/ironsworn-classic/json/classic.json. Note: truths do
  // NOT have a `type` field at all in the real payload ({_id, name, dice,
  // options}, no `type`) - they can't be dispatched through this map and are
  // handled as a special case directly in transformDataswornToDatabase.
  // Extend this when a new source (Starforged, Sundered Isles, ...)
  // introduces a type that should land in an existing bucket, or when
  // `places`/`creatures` gain a real source type.
  static TYPE_TO_BUCKET = {
    move: 'moves',
    asset: 'assets',
    oracle_rollable: 'oracles',
    atlas_entry: 'regions'
  };

  // Buckets actually populated by transformDataswornToDatabase (i.e. the
  // distinct values of TYPE_TO_BUCKET) - used by loadRulesetSource() to know
  // which buckets to merge a second Datasworn source into. `places`/
  // `creatures` are deliberately excluded: no Datasworn source type maps to
  // them yet, they only exist as Table-backed collections for custom content
  // (see this.tables below).
  static DATASWORN_BUCKETS = ['moves', 'assets', 'oracles', 'truths', 'regions'];

  // Splits a 1-100 d100 range evenly across `count` options, e.g.
  // spreadOptionRanges(3) -> [{min:1,max:33},{min:34,max:67},{min:68,max:100}].
  // Matches the real Datasworn truth option shape (min/max dice ranges, no
  // per-option id) so custom truths (see this.tables.truths below) are
  // structurally identical to core ones - the last option always ends at
  // 100 regardless of rounding.
  static spreadOptionRanges(count) {
    const ranges = [];
    let start = 1;
    for (let i = 0; i < count; i++) {
      const end = i === count - 1 ? 100 : Math.floor((100 * (i + 1)) / count);
      ranges.push({ min: start, max: end });
      start = end + 1;
    }
    return ranges;
  }

  // Rolls an oracle (a Datasworn oracle_rollable, e.g. `oracles['classic/
  // oracles/character/role']`) by picking a random number across its dice
  // range and returning whichever row's [min, max] contains it - i.e. a real
  // weighted roll, not a uniform pick across rows (rows can span different
  // widths, e.g. Character Role's rows span 1-100 in uneven chunks). Returns
  // null if the oracle isn't loaded/has no rows.
  static rollOracleText(oracle) {
    if (!oracle?.rows?.length) return null;
    const max = Math.max(...oracle.rows.map(row => row.max ?? row.min ?? 1));
    const roll = Math.floor(Math.random() * max) + 1;
    const row = oracle.rows.find(row => roll >= (row.min ?? 1) && roll <= (row.max ?? row.min ?? 1));
    return row?.text ?? null;
  }

  // Fisher-Yates shuffle - returns a new shuffled array, never mutates the
  // input. Used to randomize the default Ironsworn stat array [3,2,2,1,1]
  // per character (see this.tables.characters below) while keeping the
  // constraint (one 3, two 2s, two 1s) intact - just the assignment to
  // edge/heart/iron/shadow/wits changes each time.
  static shuffleArray(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  // `idPrefix` is the Datasworn id namespace root each source's entities are
  // stored under, used to filter this.data buckets down to just one source's
  // entries (see StoryTeller.newStory()). 'ironsworn-classic' is confirmed
  // against a real fetch - the root id is "classic", NOT "ironsworn" (e.g.
  // "classic/moves/adventure/face_danger"). 'starforged'/'sundered-isles'
  // are still unverified guesses.
  static RULESET_SOURCES = {
    'ironsworn-classic': {
      id: 'ironsworn-classic',
      name: 'Ironsworn Classic',
      url: 'https://cdn.jsdelivr.net/npm/@datasworn/ironsworn-classic/json/classic.json',
      idPrefix: 'classic/'
    },
    'starforged': {
      id: 'starforged',
      name: 'Starforged',
      url: 'https://cdn.jsdelivr.net/npm/@datasworn/starforged/json/starforged.json',
      idPrefix: 'starforged/'
    },
    'sundered-isles': {
      id: 'sundered-isles',
      name: 'Sundered Isles',
      url: 'https://cdn.jsdelivr.net/npm/@datasworn/sundered-isles/json/sundered_isles.json',
      idPrefix: 'sundered_isles/'
    }
  };

  constructor(storageAdapter) {
    this.storage = storageAdapter;
    this.data = {};
    this.normalizeSchema();

    // Every Table instance - Datasworn-backed types (moves, assets, oracles,
    // truths, regions, places, creatures) as well as purely user-authored
    // types (characters, vows, narrations, events, stories) - is created
    // here, keyed by entity type. This is the one place that knows what each
    // entity type looks like. Custom records for the Datasworn-backed types
    // are built in the same raw Datasworn shape core entries already use
    // (see transformDataswornToDatabase below), so a mixed collection of
    // core + custom entries looks uniform to any reader - no separate
    // "convenience shape" for hand-authored content. LoreKeeper just exposes
    // this.tables to the rest of the app (CharacterManager/VowManager/
    // StoryTeller) - it doesn't define or construct tables itself.
    this.tables = {
      moves: new Table(() => this.data, 'moves', {
        label: 'Move', defaultName: 'Custom Move',
        validFields: ['name', 'stat', 'trigger', 'strongHit', 'weakHit', 'miss'],
        buildDefaults: (data) => ({
          type: 'move',
          roll_type: data.stat || data.roll_type || 'action_roll',
          trigger: { text: data.trigger || 'When you perform this custom action...' },
          outcomes: {
            strong_hit: { text: data.strongHit || 'On a strong hit, achieve your goal.' },
            weak_hit: { text: data.weakHit || 'On a weak hit, achieve your goal at a cost.' },
            miss: { text: data.miss || 'On a miss, pay the price.' }
          }
        }),
        applyField: (entity, field, value) => {
          if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
          switch (field) {
            case 'name': entity.name = value; break;
            case 'stat': entity.roll_type = value; break;
            case 'trigger': entity.trigger = { text: value }; break;
            case 'strongHit': entity.outcomes.strong_hit = { text: value }; break;
            case 'weakHit': entity.outcomes.weak_hit = { text: value }; break;
            case 'miss': entity.outcomes.miss = { text: value }; break;
          }
          return null;
        }
      }),

      assets: new Table(() => this.data, 'assets', {
        label: 'Asset', defaultName: 'Custom Asset',
        validFields: ['name', 'category', 'ability1', 'ability2', 'ability3'],
        buildDefaults: (data) => ({
          type: 'asset',
          category: data.category || 'Custom Assets',
          abilities: data.abilities || [
            { text: data.ability1 || 'First ability text...', enabled: true },
            { text: data.ability2 || 'Second ability text...', enabled: false },
            { text: data.ability3 || 'Third ability text...', enabled: false }
          ]
        }),
        applyField: (entity, field, value) => {
          if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
          if (!Array.isArray(entity.abilities)) entity.abilities = [];
          switch (field) {
            case 'name': entity.name = value; break;
            case 'category': entity.category = value; break;
            case 'ability1':
              if (!entity.abilities[0]) entity.abilities[0] = { text: '', enabled: true };
              entity.abilities[0].text = value;
              break;
            case 'ability2':
              if (!entity.abilities[1]) entity.abilities[1] = { text: '', enabled: false };
              entity.abilities[1].text = value;
              break;
            case 'ability3':
              if (!entity.abilities[2]) entity.abilities[2] = { text: '', enabled: false };
              entity.abilities[2].text = value;
              break;
          }
          return null;
        }
      }),

      oracles: new Table(() => this.data, 'oracles', {
        label: 'Oracle', defaultName: 'Custom Oracle',
        validFields: ['name', 'rows'],
        buildDefaults: (data) => ({
          type: 'oracle_rollable',
          rows: data.rows || [
            { min: 1, max: 50, text: 'Outcome Option A' },
            { min: 51, max: 100, text: 'Outcome Option B' }
          ]
        }),
        applyField: (entity, field, value) => {
          switch (field) {
            case 'name':
              if (typeof value !== 'string' || !value.trim()) return `❌ Value for "name" must be a non-empty string.`;
              entity.name = value;
              return null;
            case 'rows':
              if (!Array.isArray(value)) return `❌ Value for "rows" must be an array of table rows.`;
              entity.rows = value;
              return null;
          }
        }
      }),

      // Options are {min, max, description} - the real Datasworn truth
      // option shape (a 1d100 range, no per-option id, no `text` field) -
      // so a custom truth is structurally identical to a core one. Ranges
      // are auto-spread evenly via Database.spreadOptionRanges() unless the
      // caller supplies its own min/max.
      truths: new Table(() => this.data, 'truths', {
        label: 'Truth', defaultName: 'Custom Truth',
        validFields: ['name', 'options'],
        buildDefaults: (data) => {
          const rawOptions = data.options || [
            { description: data.option1 || 'First truth option description...' },
            { description: data.option2 || 'Second truth option description...' },
            { description: data.option3 || 'Third truth option description...' }
          ];
          const ranges = Database.spreadOptionRanges(rawOptions.length);
          return {
            dice: data.dice || '1d100',
            options: rawOptions.map((opt, idx) => ({
              min: opt.min ?? ranges[idx].min,
              max: opt.max ?? ranges[idx].max,
              description: opt.description || opt.text || `Option ${idx + 1}`
            }))
          };
        },
        applyField: (entity, field, value) => {
          switch (field) {
            case 'name':
              if (typeof value !== 'string' || !value.trim()) return `❌ Value for "name" must be a non-empty string.`;
              entity.name = value;
              return null;
            case 'options': {
              if (!Array.isArray(value)) return `❌ Value for "options" must be an array of truth options.`;
              const ranges = Database.spreadOptionRanges(value.length);
              entity.options = value.map((opt, idx) => ({
                min: opt.min ?? ranges[idx].min,
                max: opt.max ?? ranges[idx].max,
                description: opt.description || opt.text || `Option ${idx + 1}`
              }));
              return null;
            }
          }
        }
      }),

      regions: new Table(() => this.data, 'regions', {
        label: 'Region', defaultName: 'Custom Region',
        validFields: ['name', 'description'],
        buildDefaults: (data) => ({
          type: 'atlas_entry',
          description: data.description || 'Description of this new custom region...'
        }),
        applyField: (entity, field, value) => {
          if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
          entity[field] = value;
          return null;
        }
      }),

      places: new Table(() => this.data, 'places', {
        label: 'Place', defaultName: 'Custom Place',
        validFields: ['name', 'description', 'regionId'],
        buildDefaults: (data) => ({
          type: 'place',
          description: data.description || '',
          regionId: data.regionId || data.parentRegionId || data.region || null
        }),
        applyField: (entity, field, value) => {
          if (field === 'regionId') {
            entity.regionId = value || null;
            return null;
          }
          if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
          entity[field] = value;
          return null;
        }
      }),

      creatures: new Table(() => this.data, 'creatures', {
        label: 'Creature', defaultName: 'Custom Creature',
        validFields: ['name', 'description', 'regions', 'locations'],
        buildDefaults: (data) => {
          const rawRegions = data.regions || (data.region ? [data.region] : []);
          const rawLocations = data.locations || (data.location ? [data.location] : data.places || []);
          return {
            type: 'creature',
            description: data.description || '',
            regions: Array.isArray(rawRegions) ? rawRegions : [rawRegions],
            locations: Array.isArray(rawLocations) ? rawLocations : [rawLocations]
          };
        },
        applyField: (entity, field, value) => {
          if (field === 'regions' || field === 'locations') {
            if (!Array.isArray(value)) return `❌ Value for "${field}" must be an array.`;
            entity[field] = value;
            return null;
          }
          if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
          entity[field] = value;
          return null;
        }
      }),

      characters: new Table(() => this.data, 'characters', {
        label: 'Character', 
        defaultName: 'New Character',
        buildDefaults: (data) => {
          // Standard Ironsworn stat array (one 3, two 2s, two 1s), shuffled
          // fresh per character so the constrained set lands on a different
          // stat each time - explicit data.stats.<stat> overrides still win.
          const [edgeDefault, heartDefault, ironDefault, shadowDefault, witsDefault] = Database.shuffleArray([3, 2, 2, 1, 1]);

          return {
            storyId: data.storyId || null,
            description: data.description || 'A heroic adventurer no doubt.',
            stats: {
              edge: data.stats?.edge ?? edgeDefault,
              heart: data.stats?.heart ?? heartDefault,
              iron: data.stats?.iron ?? ironDefault,
              shadow: data.stats?.shadow ?? shadowDefault,
              wits: data.stats?.wits ?? witsDefault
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
          };
        }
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
      // Matches StoryTeller.activeStory's shape (see storyteller.js).
      // A fresh story (StoryTeller.newStory() -> tables.stories.create())
      // seeds move/asset/oracle/truth/region ids from 'ironsworn-classic'
      // only (via idPrefix, not every loaded ruleset or custom entry) unless
      // the caller explicitly passes its own ids.
      stories: new Table(() => this.data, 'stories', {
        label: 'Story', defaultName: 'New Story',
        buildDefaults: (data) => {
          const coreIdsFor = (type) => {
            const idPrefix = Database.RULESET_SOURCES['ironsworn-classic'].idPrefix;
            return Object.keys(this.data[type] || {}).filter(id => id.startsWith(idPrefix));
          };
          return {
            teaser: data.teaser || 'Adventure and duty call...',
            moveIds: data.moveIds || coreIdsFor('moves'),
            assetIds: data.assetIds || coreIdsFor('assets'),
            oracleIds: data.oracleIds || coreIdsFor('oracles'),
            truthIds: data.truthIds || coreIdsFor('truths'),
            activeTruthIds: data.activeTruthIds || [],
            regionIds: data.regionIds || coreIdsFor('regions'),
            creatureIds: data.creatureIds || [],
            placeIds: data.placeIds || [],
            vowIds: data.vowIds || [],
            narrationIds: data.narrationIds || [],
            eventIds: data.eventIds || []
          };
        }
      })
    };
  }

  // Every collection any Table (see LoreKeeper.tables) can write to must have
  // an entry here - this is the single source of truth for "what collections
  // exist." Add a new entry whenever a new entity type gets its own Table, so
  // this list and LoreKeeper.tables never drift apart. Used both to seed the
  // initial empty state (constructor) and to backfill missing keys after
  // replace() (e.g. an older save file loaded from disk).
  normalizeSchema() {
    if (!this.data) this.data = {};
    const collections = [
      'moves', 
      'assets', 
      'oracles', 
      'truths', 
      'regions', 
      'places', 
      'creatures', 
      'characters', 
      'vows', 
      'narrations', 
      'events', 
      'stories'
    ];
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

  // The on-disk file format for a full snapshot - LoreKeeper's saveToFile()
  exportDump() {
    return {
      version: '11.0.0',
      exportedAt: new Date().toISOString(),
      database: this.data
    };
  }

  importDump(payload) {
    if (!payload || !payload.database) return false;
    this.replace(payload.database);
    this.persist();
    return true;
  }

  async init() {
    const cached = this.storage.load();
    if (cached && cached.database) {
      console.log('%c📦 Core dataset & storage loaded from LocalStorage.', 'color: #38bdf8;');
      this.replace(cached.database);
      return { database: this.data };
    }

    const coreResult = await this.fetchDatasworn();

    if (!coreResult) return null;

    this.replace(coreResult.database);
    this.persist();
    return coreResult;
  }

  // Fetches an additional Datasworn source (e.g. 'starforged') and merges its
  // typed buckets into the existing store. Datasworn IDs are namespaced by
  // package root (ironsworn/... vs starforged/...), so this never collides
  // with what's already loaded - no ruleset/worldSetting bookkeeping needed.
  async loadRulesetSource(rulesetSourceId) {
    const result = await this.fetchDatasworn(rulesetSourceId);
    if (!result) return null;

    const buckets = ['moves', 'assets', 'oracles', 'truths', 'regions', 'places', 'creatures'];
    for (const bucket of buckets) {
      Object.assign(this.data[bucket], result.database[bucket]);
    }
    this.persist();
    return result;
  }

  async fetchDatasworn(rulesetSourceId = 'ironsworn-classic') {
    const source = Database.RULESET_SOURCES[rulesetSourceId];
    if (!source) {
      console.error(`❌ Unknown ruleset source "${rulesetSourceId}". Known sources: ${Object.keys(Database.RULESET_SOURCES).join(', ')}`);
      return null;
    }

    console.log(`%c🌐 Fetching @datasworn/${source.id} package via CDN...`, 'color: #f59e0b;');

    try {
      const rawData = await this.fetchData(source.url);
      console.log(`%c✅ Successfully fetched and loaded @datasworn/${source.id} package!`, 'color: #10b981;');
      return this.transformDataswornToDatabase(rawData);
    } catch (err) {
      console.error(`❌ Fetching "${source.id}" dataset from Datasworn CDN failed:`, err);
      return null;
    }
  }

  async fetchData(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP status ${res.status}`);
    return await res.json();
  }

  // Walks an entire Datasworn tree and sorts every `_id`-bearing node into
  // its predefined table (moves, assets, oracles, truths, regions) by
  // Datasworn's own `type` field, keyed by `_id`. The stored value is the
  // node exactly as Datasworn wrote it - no field picking, no per-type
  // reshaping, no wrapper. Container/category nodes (move_category,
  // asset_collection, oracle_collection, ...) are walked into for their
  // children but aren't themselves stored anywhere - they aren't one of the
  // predefined table types. What a given consumer needs out of a stored
  // entity (a move's trigger text, an oracle's rows) is a query concern,
  // not a storage concern - that lives wherever the data is read, not here.
  transformDataswornToDatabase(raw) {
    const database = { moves: {}, assets: {}, oracles: {}, truths: {}, regions: {} };

    const walk = (node) => {
      if (!node || typeof node !== 'object') return;

      if (Array.isArray(node)) {
        for (const child of node) walk(child);
        return;
      }

      const bucket = Database.TYPE_TO_BUCKET[node.type];
      if (bucket && node._id) database[bucket][node._id] = node;

      for (const value of Object.values(node)) {
        if (value && typeof value === 'object') walk(value);
      }
    };

    walk(raw);

    // Truths have no `type` field in the real Datasworn payload, so they
    // can't go through the type-dispatch walk above - each entry directly
    // under raw.truths/raw.setting_truths (both are flat, no nested
    // sub-collections) IS a truth, keyed by its own `_id`.
    for (const container of [raw.truths, raw.setting_truths]) {
      if (!container || typeof container !== 'object') continue;
      for (const truth of Object.values(container)) {
        if (truth && truth._id) database.truths[truth._id] = truth;
      }
    }

    return { database };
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

