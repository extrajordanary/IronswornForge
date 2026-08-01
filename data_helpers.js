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
    this.data = {};
    this.normalizeSchema();
  }

  // Every collection any Table (see LoreKeeper.tables) can write to must have
  // an entry here - this is the single source of truth for "what collections
  // exist." Add a new entry whenever a new entity type gets its own Table, so
  // this list and LoreKeeper.tables never drift apart. Used both to seed the
  // initial empty state (constructor) and to backfill missing keys after
  // replace() (e.g. an older save file loaded from disk).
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

    for (const bucket of Database.DATASWORN_BUCKETS) {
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
    const database = { moves: {}, assets: {}, oracles: {}, truths: {}, regions: {}, places: {}, creatures: {} };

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

    return { database };
  }
}

// Datasworn `type` -> predefined table name. Extend this when a new source
// (Starforged, Sundered Isles, ...) introduces a type that should land in an
// existing bucket, or when `places`/`creatures` gain a real source type.
Database.TYPE_TO_BUCKET = {
  move: 'moves',
  asset: 'assets',
  oracle_rollable: 'oracles',
  truth: 'truths',
  setting_truth: 'truths',
  region_entry: 'regions',
  region: 'regions'
};

Database.DATASWORN_BUCKETS = ['moves', 'assets', 'oracles', 'truths', 'regions', 'places', 'creatures'];

Database.RULESET_SOURCES = {
  'ironsworn-classic': {
    id: 'ironsworn-classic',
    name: 'Ironsworn Classic',
    url: 'https://cdn.jsdelivr.net/npm/@datasworn/ironsworn-classic/json/classic.json'
  },
  'starforged': {
    id: 'starforged',
    name: 'Starforged',
    url: 'https://cdn.jsdelivr.net/npm/@datasworn/starforged/json/starforged.json'
  },
  'sundered-isles': {
    id: 'sundered-isles',
    name: 'Sundered Isles',
    url: 'https://cdn.jsdelivr.net/npm/@datasworn/sundered-isles/json/sundered_isles.json'
  }
};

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

