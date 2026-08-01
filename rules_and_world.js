// ⚠️ REFERENCE ONLY - NOT ACTIVELY USED. Not loaded by
// ironsworn_headless_engine.html and not constructed anywhere in app.js.
// Kept in the codebase as a design reference while the raw-Datasworn-storage
// rework (typed buckets of raw nodes, see data_helpers.js) is built out. Do
// NOT delete or substantially rewrite this without explicit, direct
// confirmation from the user first.
//
// Ruleset & World managers: rulesets (moves/assets/oracles) and world
// settings (truths/regions/places/creatures). Depends on data_helpers.js
// (Table, Database) being loaded first.

class RulesetManager {
  constructor(storageAdapter, database) {
    this.storage = storageAdapter;
    this.database = database;
    // Ruleset manifests holding entity ID arrays
    this.rulesets = {};

    this.moves = new Table(() => this.database.data, 'moves', {
      label: 'Move', ownerNamespace: 'rules', parentParamName: 'rulesetName', defaultName: 'Custom Move',
      validFields: ['name', 'category', 'stat', 'trigger', 'strongHit', 'weakHit', 'miss'],
      buildDefaults: (data) => ({
        category: data.category || 'Custom Moves',
        stat: data.stat || 'choice',
        trigger: data.trigger || 'When you perform this custom action...',
        outcomes: {
          strongHit: data.outcomes?.strongHit || data.strongHit || 'On a strong hit, achieve your goal.',
          weakHit: data.outcomes?.weakHit || data.weakHit || 'On a weak hit, achieve your goal at a cost.',
          miss: data.outcomes?.miss || data.miss || 'On a miss, pay the price.'
        }
      }),
      applyField: (entity, field, value) => {
        if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
        if (!entity.outcomes) entity.outcomes = { strongHit: '', weakHit: '', miss: '' };
        switch (field) {
          case 'name': entity.name = value; break;
          case 'category': entity.category = value; break;
          case 'stat': entity.stat = value; break;
          case 'trigger': entity.trigger = value; break;
          case 'strongHit': entity.outcomes.strongHit = value; break;
          case 'weakHit': entity.outcomes.weakHit = value; break;
          case 'miss': entity.outcomes.miss = value; break;
        }
        return null;
      }
    });

    this.assets = new Table(() => this.database.data, 'assets', {
      label: 'Asset', ownerNamespace: 'rules', parentParamName: 'rulesetName', defaultName: 'Custom Asset',
      validFields: ['name', 'category', 'ability1', 'ability2', 'ability3'],
      buildDefaults: (data) => ({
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
    });

    this.oracles = new Table(() => this.database.data, 'oracles', {
      label: 'Oracle', ownerNamespace: 'rules', parentParamName: 'rulesetName', defaultName: 'Custom Oracle',
      validFields: ['name', 'category', 'rows'],
      buildDefaults: (data) => ({
        category: data.category || 'Custom Oracles',
        rows: data.rows || [
          { min: 1, max: 50, result: 'Outcome Option A' },
          { min: 51, max: 100, result: 'Outcome Option B' }
        ]
      }),
      applyField: (entity, field, value) => {
        switch (field) {
          case 'name':
            if (typeof value !== 'string' || !value.trim()) return `❌ Value for "name" must be a non-empty string.`;
            entity.name = value;
            return null;
          case 'category':
            if (typeof value !== 'string' || !value.trim()) return `❌ Value for "category" must be a non-empty string.`;
            entity.category = value;
            return null;
          case 'rows':
            if (!Array.isArray(value)) return `❌ Value for "rows" must be an array of table rows.`;
            entity.rows = value;
            return null;
        }
      }
    });

    this.collectionsByType = {
      moves: this.moves,
      assets: this.assets,
      oracles: this.oracles
    };
  }

  help() {
    console.group('%c RulesetManager API Commands', 'color: #3b82f6; font-weight: bold; font-size: 13px;');
    console.log('%capp.database.init()', 'color: #10b981; font-weight: bold;', '- Loads core dataset from LocalStorage or fetches via CDN (called automatically on init)');
    console.log('%c.refreshCoreDatabase()', 'color: #10b981; font-weight: bold;', '- Force re-fetches latest @datasworn core package from CDN');
    console.log('%c.getRuleset(idOrName)', 'color: #10b981; font-weight: bold;', '- Returns ruleset manifest object with contextual CRUD methods');
    console.log('%c.getAllRulesets()', 'color: #10b981; font-weight: bold;', '- Returns summary array of all ruleset manifests');
    console.log('%c.createRuleset(newName, sourceIdOrName)', 'color: #10b981; font-weight: bold;', '- Creates a new custom ruleset manifest by cloning a base default');
    console.log('%c.cloneRuleset(sourceIdOrName, newName)', 'color: #10b981; font-weight: bold;', '- Clones a ruleset manifest');
    console.log('%c.updateRuleset(rulesetIdOrName, field, value)', 'color: #10b981; font-weight: bold;', '- Updates metadata on custom ruleset');
    console.log('%c.deleteRuleset(rulesetIdOrName)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom ruleset manifest');
    console.log('%c.createMove(rulesetIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom move in database & attaches to ruleset');
    console.log('%c.deleteMove(moveId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom move');
    console.log('%c.createAsset(rulesetIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom asset in database & attaches to ruleset');
    console.log('%c.deleteAsset(assetId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom asset');
    console.log('%c.createOracle(rulesetIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom oracle in database & attaches to ruleset');
    console.log('%c.deleteOracle(oracleId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom oracle');
    console.log('%c.addToRuleset(rulesetIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Adds an existing database entity ID to a custom ruleset manifest');
    console.log('%c.removeFromRuleset(rulesetIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Removes an entity ID from a custom ruleset manifest');
    console.log('%c.clone(rulesetIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into storage and appends new custom ID to ruleset manifest');
    console.log('%c.cloneAndReplace(rulesetIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into storage and REPLACES original ID in ruleset manifest');
    console.log('%c.updateMove(moveId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom move ("name", "category", "stat", "trigger", "strongHit", "weakHit", "miss")');
    console.log('%c.updateAsset(assetId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom asset ("name", "category", "ability1", "ability2", "ability3")');
    console.log('%c.updateOracle(oracleId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom oracle ("name", "category", "rows")');
    console.groupEnd();
  }

  async refreshCoreDatabase() {
    console.log('%c🌐 Re-fetching official @datasworn/ironsworn-classic dataset from CDN...', 'color: #f59e0b;');
    try {
      const res = await fetch('https://cdn.jsdelivr.net/npm/@datasworn/ironsworn-classic/json/classic.json');
      if (!res.ok) throw new Error(`HTTP status ${res.status}`);
      const rawDatasworn = await res.json();
      const coreResult = this.database.transformDataswornToDatabase(rawDatasworn);

      if (!coreResult) return null;

      Object.assign(this.database.data.moves, coreResult.database.moves);
      Object.assign(this.database.data.assets, coreResult.database.assets);
      Object.assign(this.database.data.oracles, coreResult.database.oracles);
      Object.assign(this.database.data.truths, coreResult.database.truths);
      Object.assign(this.database.data.regions, coreResult.database.regions);

      this.database.normalizeSchema();
      this.rulesets[coreResult.ruleset.id] = coreResult.ruleset;

      this.persist();
      this.database.persist();
      console.log('%c✅ Successfully refreshed official Core dataset from Datasworn CDN!', 'color: #10b981;');
      return { ruleset: coreResult.ruleset, worldSetting: coreResult.worldSetting, database: this.database.data };
    } catch (err) {
      console.error('❌ Failed to refresh Core dataset from Datasworn CDN:', err);
      return null;
    }
  }

  init(defaultCoreRuleset) {
    const cached = this.storage.load();
    if (cached?.rulesets) {
      this.rulesets = cached.rulesets;
    }
    if (!this.rulesets['ironsworn-core'] && defaultCoreRuleset) {
      this.rulesets['ironsworn-core'] = defaultCoreRuleset;
      this.persist();
    }
  }

  persist() {
    const existing = this.storage.load() || {};
    this.storage.save({
      ...existing,
      rulesets: this.rulesets
    });
  }

  getRuleset(idOrName) {
    if (!idOrName) return null;
    let ruleset = this.rulesets[idOrName];
    if (!ruleset) {
      const lower = String(idOrName).toLowerCase();
      ruleset = Object.values(this.rulesets).find(r => r && (r.id === idOrName || (r.name && String(r.name).toLowerCase() === lower))) || null;
    }

    if (!ruleset) return null;

    const self = this;
    return {
      ...ruleset,
      createMove: (data) => self.createMove(ruleset.id, data),
      createAsset: (data) => self.createAsset(ruleset.id, data),
      createOracle: (data) => self.createOracle(ruleset.id, data),
      update: (field, value) => self.updateRuleset(ruleset.id, field, value),
      delete: () => self.deleteRuleset(ruleset.id)
    };
  }

  getAllRulesets() {
    return Object.values(this.rulesets).map(r => ({
      id: r.id,
      name: r.name,
      isCustom: Boolean(r.isCustom),
      isDeleted: Boolean(r.isDeleted),
      clonedFromId: r.clonedFromId || r.forkedFromId || 'N/A',
      moveCount: r.moves?.length || 0,
      assetCount: r.assets?.length || 0,
      oracleCount: r.oracles?.length || 0
    }));
  }

  cloneRuleset(sourceIdOrName, newName) {
    const source = this.getRuleset(sourceIdOrName);
    if (!source) {
      console.error(`❌ Source ruleset "${sourceIdOrName}" not found.`);
      return null;
    }

    const newId = `custom_${Date.now()}`;
    const newRuleset = {
      id: newId,
      name: newName,
      isCustom: true,
      clonedFromId: source.id,
      moves: [...source.moves],
      assets: [...source.assets],
      oracles: [...source.oracles]
    };

    this.rulesets[newId] = newRuleset;
    this.persist();
    console.log(`✨ Cloned ruleset manifest "${source.name}" -> [${newId}] "${newName}"`);
    return this.getRuleset(newId);
  }

  createRuleset(newName, sourceIdOrName = 'ironsworn-core') {
    return this.cloneRuleset(sourceIdOrName, newName);
  }

  updateRuleset(rulesetIdOrName, field, value) {
    const ruleset = this.rulesets[rulesetIdOrName] || this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot mutate core ruleset [${ruleset.id}].`);
      return null;
    }

    const validFields = ['name'];
    if (!validFields.includes(field)) {
      console.error(`❌ Invalid field "${field}". Allowed metadata fields: ${validFields.join(', ')}`);
      return null;
    }

    this.rulesets[ruleset.id][field] = value;
    this.persist();
    console.log(`📝 Updated ruleset [%c${ruleset.id}%c] field "%c${field}%c" to "${value}"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return this.getRuleset(ruleset.id);
  }

  deleteRuleset(rulesetIdOrName) {
    const ruleset = this.rulesets[rulesetIdOrName] || this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom || ruleset.id === 'ironsworn-core') {
      console.error(`🛡️ Guard Triggered: Core ruleset [${ruleset.id}] cannot be soft deleted.`);
      return null;
    }

    const target = this.rulesets[ruleset.id];
    target.isDeleted = true;
    target.deletedAt = new Date().toISOString();
    target.deletedBy = "admin";

    this.persist();
    console.log(`🗑️ Soft deleted custom ruleset manifest [%c${ruleset.id}%c]`, 'color: #ef4444;', '');
    return target;
  }

  createMove(rulesetIdOrName, data) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom move to Core ruleset [${ruleset.id}]. Clone the ruleset first!`);
      return null;
    }

    const newMove = this.moves.create(data);
    this.rulesets[ruleset.id].moves.push(newMove._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Move [%c${newMove._id}%c] in storage and attached to Ruleset "%c${ruleset.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newMove;
  }

  deleteMove(moveId) {
    const move = this.moves.softDelete(moveId);
    if (!move) return null;
    this.database.persist();
    return move;
  }

  createAsset(rulesetIdOrName, data) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom asset to Core ruleset [${ruleset.id}].`);
      return null;
    }

    const newAsset = this.assets.create(data);
    this.rulesets[ruleset.id].assets.push(newAsset._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Asset [%c${newAsset._id}%c] in storage and attached to Ruleset "%c${ruleset.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newAsset;
  }

  deleteAsset(assetId) {
    const asset = this.assets.softDelete(assetId);
    if (!asset) return null;
    this.database.persist();
    return asset;
  }

  createOracle(rulesetIdOrName, data) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom oracle to Core ruleset [${ruleset.id}].`);
      return null;
    }

    const newOracle = this.oracles.create(data);
    this.rulesets[ruleset.id].oracles.push(newOracle._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Oracle [%c${newOracle._id}%c] in storage and attached to Ruleset "%c${ruleset.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newOracle;
  }

  deleteOracle(oracleId) {
    const oracle = this.oracles.softDelete(oracleId);
    if (!oracle) return null;
    this.database.persist();
    return oracle;
  }

  addToRuleset(rulesetIdOrName, entityId) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot modify immutable Core ruleset [${ruleset.id}]. Clone the ruleset first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found.`);
      return null;
    }

    const manifestList = this.rulesets[ruleset.id][type];
    if (manifestList.includes(entityId)) {
      console.warn(`⚠️ Entity "${entityId}" is already present in ruleset "${ruleset.name}".`);
      return this.getRuleset(ruleset.id);
    }

    manifestList.push(entityId);
    this.persist();
    console.log(`➕ Added [%c${entityId}%c] to Ruleset "%c${ruleset.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return this.getRuleset(ruleset.id);
  }

  removeFromRuleset(rulesetIdOrName, entityId) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot modify immutable Core ruleset [${ruleset.id}]. Clone the ruleset first!`);
      return null;
    }

    let type = null;
    if (ruleset.moves.includes(entityId)) type = 'moves';
    else if (ruleset.assets.includes(entityId)) type = 'assets';
    else if (ruleset.oracles.includes(entityId)) type = 'oracles';

    if (!type) {
      console.error(`❌ Entity "${entityId}" is not active in ruleset "${ruleset.name}".`);
      return null;
    }

    const manifestList = this.rulesets[ruleset.id][type];
    const idx = manifestList.indexOf(entityId);
    if (idx !== -1) {
      manifestList.splice(idx, 1);
      this.persist();
      console.log(`➖ Removed [%c${entityId}%c] from Ruleset "%c${ruleset.name}%c"`, 'color: #ef4444;', '', 'color: #38bdf8;', '');
      return this.getRuleset(ruleset.id);
    }
    return null;
  }

  clone(rulesetIdOrName, entityId) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot clone into immutable Core ruleset [${ruleset.id}]. Clone the ruleset first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found.`);
      return null;
    }

    const manifestList = this.rulesets[ruleset.id][type];
    const clonedEntity = this.collectionsByType[type].cloneEntity(entityId);

    manifestList.push(clonedEntity._id);
    this.persist();
    this.database.persist();
    console.log(`➕ Cloned [%c${entityId}%c] -> [%c${clonedEntity._id}%c] and added to Ruleset "%c${ruleset.name}%c"`, 'color: #f59e0b;', '', 'color: #10b981;', '', 'color: #38bdf8;', '');
    return clonedEntity;
  }

  cloneAndReplace(rulesetIdOrName, entityId) {
    const ruleset = this.getRuleset(rulesetIdOrName);
    if (!ruleset) {
      console.error(`❌ Ruleset "${rulesetIdOrName}" not found.`);
      return null;
    }
    if (!ruleset.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot clone into immutable Core ruleset [${ruleset.id}]. Clone the ruleset first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found.`);
      return null;
    }

    const manifestList = this.rulesets[ruleset.id][type];
    const idx = manifestList.indexOf(entityId);
    if (idx === -1) {
      console.error(`❌ Entity "${entityId}" is not active in ruleset manifest "${ruleset.name}".`);
      return null;
    }

    const clonedEntity = this.collectionsByType[type].cloneEntity(entityId);

    manifestList[idx] = clonedEntity._id;
    this.persist();
    this.database.persist();
    console.log(`🔀 Cloned [%c${entityId}%c] -> [%c${clonedEntity._id}%c] and REPLACED original in Ruleset "%c${ruleset.name}%c"`, 'color: #f59e0b;', '', 'color: #10b981;', '', 'color: #38bdf8;', '');
    return clonedEntity;
  }

  updateMove(moveId, field, value) {
    const move = this.moves.update(moveId, field, value);
    if (!move) return null;
    this.database.persist();
    return move;
  }

  updateAsset(assetId, field, value) {
    const asset = this.assets.update(assetId, field, value);
    if (!asset) return null;
    this.database.persist();
    return asset;
  }

  updateOracle(oracleId, field, value) {
    const oracle = this.oracles.update(oracleId, field, value);
    if (!oracle) return null;
    this.database.persist();
    return oracle;
  }
}

class WorldManager {
  constructor(storageAdapter, database) {
    this.storage = storageAdapter;
    this.database = database;
    this.worldSettings = {};

    this.truths = new Table(() => this.database.data, 'truths', {
      label: 'Truth', ownerNamespace: 'world', defaultName: 'Custom Truth',
      validFields: ['name', 'category', 'options'],
      buildDefaults: (data, customId) => {
        const rawOptions = data.options || [
          { text: data.option1 || 'First truth option description...', id: `${customId}/options/1` },
          { text: data.option2 || 'Second truth option description...', id: `${customId}/options/2` },
          { text: data.option3 || 'Third truth option description...', id: `${customId}/options/3` }
        ];
        return {
          options: rawOptions.map((opt, idx) => ({
            id: opt.id || `${customId}/options/${idx + 1}`,
            text: opt.text || opt.name || `Option ${idx + 1}`,
            description: opt.description || opt.text || ''
          }))
        };
      },
      applyField: (entity, field, value) => {
        switch (field) {
          case 'name':
            if (typeof value !== 'string' || !value.trim()) return `❌ Value for "name" must be a non-empty string.`;
            entity.name = value;
            return null;
          case 'category':
            if (typeof value !== 'string' || !value.trim()) return `❌ Value for "category" must be a non-empty string.`;
            entity.category = value;
            return null;
          case 'options':
            if (!Array.isArray(value)) return `❌ Value for "options" must be an array of truth options.`;
            entity.options = value.map((opt, idx) => ({
              id: opt.id || `${entity._id}/options/${idx + 1}`,
              text: opt.text || opt.name || `Option ${idx + 1}`,
              description: opt.description || opt.text || ''
            }));
            return null;
        }
      }
    });

    this.regions = new Table(() => this.database.data, 'regions', {
      label: 'Region', ownerNamespace: 'world', defaultName: 'Custom Region',
      validFields: ['name', 'category', 'description'],
      buildDefaults: (data) => ({ description: data.description || 'Description of this new custom region...' }),
      applyField: (entity, field, value) => {
        if (typeof value !== 'string' || !value.trim()) return `❌ Value for field "${field}" must be a non-empty string.`;
        entity[field] = value;
        return null;
      }
    });

    this.places = new Table(() => this.database.data, 'places', {
      label: 'Place', ownerNamespace: 'world', defaultName: 'Custom Place',
      validFields: ['name', 'category', 'description', 'regionId'],
      buildDefaults: (data) => ({
        description: data.description || '',
        regionId: data.regionId || data.parentRegionId || data.region || null,
        category: data.category || 'Custom Places'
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
    });

    this.creatures = new Table(() => this.database.data, 'creatures', {
      label: 'Creature', ownerNamespace: 'world', defaultName: 'Custom Creature',
      validFields: ['name', 'category', 'description', 'regions', 'locations'],
      buildDefaults: (data) => {
        const rawRegions = data.regions || (data.region ? [data.region] : []);
        const rawLocations = data.locations || (data.location ? [data.location] : data.places || []);
        return {
          description: data.description || '',
          category: data.category || data.type || 'NPC',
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
    });

    this.collectionsByType = {
      truths: this.truths,
      regions: this.regions,
      places: this.places,
      creatures: this.creatures
    };
  }

  help() {
    console.group('%c WorldManager API Commands', 'color: #ec4899; font-weight: bold; font-size: 13px;');
    console.log('%c.getWorldSettings(idOrName)', 'color: #10b981; font-weight: bold;', '- Returns world setting manifest object with contextual CRUD methods');
    console.log('%c.getAllWorldSettings()', 'color: #10b981; font-weight: bold;', '- Returns summary array of all world settings manifests');
    console.log('%c.createWorldSettings(newName, sourceIdOrName)', 'color: #10b981; font-weight: bold;', '- Creates a new custom world setting manifest by cloning a base default');
    console.log('%c.cloneWorldSettings(sourceIdOrName, newName)', 'color: #10b981; font-weight: bold;', '- Clones a world setting manifest');
    console.log('%c.updateWorldSettings(worldIdOrName, field, value)', 'color: #10b981; font-weight: bold;', '- Updates metadata on custom world setting');
    console.log('%c.deleteWorldSettings(worldIdOrName)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom world setting manifest');
    console.log('%c.createTruth(worldIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom truth in database & attaches to world setting');
    console.log('%c.deleteTruth(truthId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom truth');
    console.log('%c.createRegion(worldIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom region in database & attaches to world setting');
    console.log('%c.deleteRegion(regionId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom region');
    console.log('%c.createPlace(worldIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom place in database & attaches to world setting');
    console.log('%c.deletePlace(placeId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom place');
    console.log('%c.createCreature(worldIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom creature (NPC) in database & attaches to world setting');
    console.log('%c.deleteCreature(creatureId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom creature');
    console.log('%c.addToWorldSettings(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Adds truth/region/place/creature ID to custom world settings manifest');
    console.log('%c.removeFromWorldSettings(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Removes entity ID from custom world settings manifest');
    console.log('%c.clone(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into database and appends ID to world settings manifest');
    console.log('%c.cloneAndReplace(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into database and REPLACES original ID in world settings manifest');
    console.log('%c.updateTruth(truthId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom truth ("name", "category", "options")');
    console.log('%c.updateRegion(regionId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom region ("name", "category", "description")');
    console.log('%c.updatePlace(placeId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom place ("name", "category", "description", "regionId")');
    console.log('%c.updateCreature(creatureId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom creature ("name", "category", "description", "regions", "locations")');
    console.groupEnd();
  }

  init(defaultCoreWorldSetting) {
    const cached = this.storage.load();
    if (cached?.worldSettings) {
      this.worldSettings = cached.worldSettings;
    }
    if (!this.worldSettings['ironsworn-core-world'] && defaultCoreWorldSetting) {
      this.worldSettings['ironsworn-core-world'] = defaultCoreWorldSetting;
      this.persist();
    }
  }

  persist() {
    const existing = this.storage.load() || {};
    this.storage.save({
      ...existing,
      worldSettings: this.worldSettings
    });
  }

  getWorldSettings(idOrName) {
    if (!idOrName) return null;
    let world = this.worldSettings[idOrName];
    if (!world) {
      const lower = String(idOrName).toLowerCase();
      world = Object.values(this.worldSettings).find(w => w && (w.id === idOrName || (w.name && String(w.name).toLowerCase() === lower))) || null;
    }

    if (!world) return null;

    const self = this;
    return {
      ...world,
      createTruth: (data) => self.createTruth(world.id, data),
      createRegion: (data) => self.createRegion(world.id, data),
      createPlace: (data) => self.createPlace(world.id, data),
      createCreature: (data) => self.createCreature(world.id, data),
      update: (field, value) => self.updateWorldSettings(world.id, field, value),
      delete: () => self.deleteWorldSettings(world.id)
    };
  }

  getAllWorldSettings() {
    return Object.values(this.worldSettings).map(w => ({
      id: w.id,
      name: w.name,
      isCustom: Boolean(w.isCustom),
      isDeleted: Boolean(w.isDeleted),
      clonedFromId: w.clonedFromId || w.forkedFromId || 'N/A',
      truthCount: w.truths?.length || 0,
      regionCount: w.regions?.length || 0,
      placeCount: w.places?.length || 0,
      creatureCount: w.creatures?.length || 0
    }));
  }

  cloneWorldSettings(sourceIdOrName, newName) {
    const source = this.getWorldSettings(sourceIdOrName);
    if (!source) {
      console.error(`❌ Source world setting "${sourceIdOrName}" not found.`);
      return null;
    }

    const newId = `custom_world_${Date.now()}`;
    const newWorld = {
      id: newId,
      name: newName,
      isCustom: true,
      clonedFromId: source.id,
      truths: [...(source.truths || [])],
      regions: [...(source.regions || [])],
      places: [...(source.places || [])],
      creatures: [...(source.creatures || [])]
    };

    this.worldSettings[newId] = newWorld;
    this.persist();
    console.log(`✨ Cloned world setting manifest "${source.name}" -> [${newId}] "${newName}"`);
    return this.getWorldSettings(newId);
  }

  createWorldSettings(newName, sourceIdOrName = 'ironsworn-core-world') {
    return this.cloneWorldSettings(sourceIdOrName, newName);
  }

  updateWorldSettings(worldIdOrName, field, value) {
    const world = this.worldSettings[worldIdOrName] || this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot mutate core world setting [${world.id}].`);
      return null;
    }

    const validFields = ['name'];
    if (!validFields.includes(field)) {
      console.error(`❌ Invalid field "${field}". Allowed metadata fields: ${validFields.join(', ')}`);
      return null;
    }

    this.worldSettings[world.id][field] = value;
    this.persist();
    console.log(`📝 Updated world setting [%c${world.id}%c] field "%c${field}%c" to "${value}"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return this.getWorldSettings(world.id);
  }

  deleteWorldSettings(worldIdOrName) {
    const world = this.worldSettings[worldIdOrName] || this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom || world.id === 'ironsworn-core-world') {
      console.error(`🛡️ Guard Triggered: Core world setting [${world.id}] cannot be soft deleted.`);
      return null;
    }

    const target = this.worldSettings[world.id];
    target.isDeleted = true;
    target.deletedAt = new Date().toISOString();
    target.deletedBy = "admin";

    this.persist();
    console.log(`🗑️ Soft deleted custom world setting manifest [%c${world.id}%c]`, 'color: #ef4444;', '');
    return target;
  }

  createTruth(worldIdOrName, data) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom truth to Core world setting [${world.id}].`);
      return null;
    }

    const newTruth = this.truths.create(data);
    this.worldSettings[world.id].truths.push(newTruth._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Truth [%c${newTruth._id}%c] in storage and attached to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newTruth;
  }

  deleteTruth(truthId) {
    const truth = this.truths.softDelete(truthId);
    if (!truth) return null;
    this.database.persist();
    return truth;
  }

  createRegion(worldIdOrName, data) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom region to Core world setting [${world.id}].`);
      return null;
    }

    const newRegion = this.regions.create(data);
    this.worldSettings[world.id].regions.push(newRegion._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Region [%c${newRegion._id}%c] in storage and attached to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newRegion;
  }

  deleteRegion(regionId) {
    const region = this.regions.softDelete(regionId);
    if (!region) return null;
    this.database.persist();
    return region;
  }

  createPlace(worldIdOrName, data) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom place to Core world setting [${world.id}].`);
      return null;
    }

    const newPlace = this.places.create(data);
    this.worldSettings[world.id].places.push(newPlace._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Place [%c${newPlace._id}%c] in storage and attached to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newPlace;
  }

  deletePlace(placeId) {
    const place = this.places.softDelete(placeId);
    if (!place) return null;
    this.database.persist();
    return place;
  }

  createCreature(worldIdOrName, data) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom creature to Core world setting [${world.id}].`);
      return null;
    }

    const newCreature = this.creatures.create(data);
    this.worldSettings[world.id].creatures.push(newCreature._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Creature [%c${newCreature._id}%c] in storage and attached to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newCreature;
  }

  deleteCreature(creatureId) {
    const creature = this.creatures.softDelete(creatureId);
    if (!creature) return null;
    this.database.persist();
    return creature;
  }

  addToWorldSettings(worldIdOrName, entityId) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot modify immutable Core world setting [${world.id}]. Clone the world setting first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found (truths/regions/places/creatures).`);
      return null;
    }

    if (!this.worldSettings[world.id][type]) this.worldSettings[world.id][type] = [];
    const manifestList = this.worldSettings[world.id][type];
    if (manifestList.includes(entityId)) {
      console.warn(`⚠️ Entity "${entityId}" is already present in world setting "${world.name}".`);
      return this.getWorldSettings(world.id);
    }

    manifestList.push(entityId);
    this.persist();
    console.log(`➕ Added [%c${entityId}%c] to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return this.getWorldSettings(world.id);
  }

  removeFromWorldSettings(worldIdOrName, entityId) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot modify immutable Core world setting [${world.id}]. Clone the world setting first!`);
      return null;
    }

    let type = null;
    for (const t of Object.keys(this.collectionsByType)) {
      if (world[t]?.includes(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" is not active in world setting "${world.name}".`);
      return null;
    }

    const manifestList = this.worldSettings[world.id][type];
    const idx = manifestList.indexOf(entityId);
    if (idx !== -1) {
      manifestList.splice(idx, 1);
      this.persist();
      console.log(`➖ Removed [%c${entityId}%c] from World Setting "%c${world.name}%c"`, 'color: #ef4444;', '', 'color: #38bdf8;', '');
      return this.getWorldSettings(world.id);
    }
    return null;
  }

  clone(worldIdOrName, entityId) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot clone into immutable Core world setting [${world.id}]. Clone the world setting first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found.`);
      return null;
    }

    if (!this.worldSettings[world.id][type]) this.worldSettings[world.id][type] = [];
    const manifestList = this.worldSettings[world.id][type];

    const clonedEntity = this.collectionsByType[type].cloneEntity(entityId);

    manifestList.push(clonedEntity._id);
    this.persist();
    this.database.persist();
    console.log(`➕ Cloned [%c${entityId}%c] -> [%c${clonedEntity._id}%c] and added to World Setting "%c${world.name}%c"`, 'color: #f59e0b;', '', 'color: #10b981;', '', 'color: #ec4899;', '');
    return clonedEntity;
  }

  cloneAndReplace(worldIdOrName, entityId) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot clone into immutable Core world setting [${world.id}]. Clone the world setting first!`);
      return null;
    }

    let type = null;
    for (const [t, collection] of Object.entries(this.collectionsByType)) {
      if (collection.has(entityId)) { type = t; break; }
    }

    if (!type) {
      console.error(`❌ Entity "${entityId}" not found.`);
      return null;
    }

    const manifestList = this.worldSettings[world.id][type];
    const idx = manifestList ? manifestList.indexOf(entityId) : -1;
    if (idx === -1) {
      console.error(`❌ Entity "${entityId}" is not active in world setting manifest "${world.name}".`);
      return null;
    }

    const clonedEntity = this.collectionsByType[type].cloneEntity(entityId);

    manifestList[idx] = clonedEntity._id;
    this.persist();
    this.database.persist();
    console.log(`🔀 Cloned [%c${entityId}%c] -> [%c${clonedEntity._id}%c] and REPLACED original in World Setting "%c${world.name}%c"`, 'color: #f59e0b;', '', 'color: #10b981;', '', 'color: #ec4899;', '');
    return clonedEntity;
  }

  updateTruth(truthId, field, value) {
    const truth = this.truths.update(truthId, field, value);
    if (!truth) return null;
    this.database.persist();
    return truth;
  }

  updateRegion(regionId, field, value) {
    const region = this.regions.update(regionId, field, value);
    if (!region) return null;
    this.database.persist();
    return region;
  }

  updatePlace(placeId, field, value) {
    const place = this.places.update(placeId, field, value);
    if (!place) return null;
    this.database.persist();
    return place;
  }

  updateCreature(creatureId, field, value) {
    const creature = this.creatures.update(creatureId, field, value);
    if (!creature) return null;
    this.database.persist();
    return creature;
  }
}
