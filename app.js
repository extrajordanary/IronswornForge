// App logic: domain managers (Ruleset, World, Character, Campaign, Vow),
// IronswornApp orchestration, and the bootstrap.
// Depends on data_helpers.js (Table, Database, FileSystemAdapter) being loaded first.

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

    this.beings = new Table(() => this.database.data, 'beings', {
      label: 'Being', ownerNamespace: 'world', defaultName: 'Custom Being',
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
      beings: this.beings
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
    console.log('%c.createBeing(worldIdOrName, data)', 'color: #10b981; font-weight: bold;', '- Creates custom being (NPC/Creature) in database & attaches to world setting');
    console.log('%c.deleteBeing(beingId)', 'color: #10b981; font-weight: bold;', '- Soft deletes custom being');
    console.log('%c.addToWorldSettings(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Adds truth/region/place/being ID to custom world settings manifest');
    console.log('%c.removeFromWorldSettings(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Removes entity ID from custom world settings manifest');
    console.log('%c.clone(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into database and appends ID to world settings manifest');
    console.log('%c.cloneAndReplace(worldIdOrName, entityId)', 'color: #10b981; font-weight: bold;', '- Clones entity into database and REPLACES original ID in world settings manifest');
    console.log('%c.updateTruth(truthId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom truth ("name", "category", "options")');
    console.log('%c.updateRegion(regionId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom region ("name", "category", "description")');
    console.log('%c.updatePlace(placeId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom place ("name", "category", "description", "regionId")');
    console.log('%c.updateBeing(beingId, field, value)', 'color: #10b981; font-weight: bold;', '- Single-field update on custom being ("name", "category", "description", "regions", "locations")');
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
      createBeing: (data) => self.createBeing(world.id, data),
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
      beingCount: w.beings?.length || 0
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
      beings: [...(source.beings || [])]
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

  createBeing(worldIdOrName, data) {
    const world = this.getWorldSettings(worldIdOrName);
    if (!world) {
      console.error(`❌ World setting "${worldIdOrName}" not found.`);
      return null;
    }
    if (!world.isCustom) {
      console.error(`🛡️ Guard Triggered: Cannot attach custom being to Core world setting [${world.id}].`);
      return null;
    }

    const newBeing = this.beings.create(data);
    this.worldSettings[world.id].beings.push(newBeing._id);
    this.persist();
    this.database.persist();

    console.log(`✨ Created Being [%c${newBeing._id}%c] in storage and attached to World Setting "%c${world.name}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return newBeing;
  }

  deleteBeing(beingId) {
    const being = this.beings.softDelete(beingId);
    if (!being) return null;
    this.database.persist();
    return being;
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
      console.error(`❌ Entity "${entityId}" not found (truths/regions/places/beings).`);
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

  updateBeing(beingId, field, value) {
    const being = this.beings.update(beingId, field, value);
    if (!being) return null;
    this.database.persist();
    return being;
  }
}

class CharacterManager {
  constructor(storageAdapter, database, campaignManager = null) {
    this.storage = storageAdapter;
    this.database = database;
    this.campaignManager = campaignManager;

    this.characters = new Table(() => this.database.data, 'characters', {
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
    });
  }

  setCampaignManager(campaignManager) {
    this.campaignManager = campaignManager;
  }

  help() {
    console.group('%c CharacterManager API Commands', 'color: #06b6d4; font-weight: bold; font-size: 13px;');
    console.log('%c.getCharacter(idOrName)', 'color: #10b981; font-weight: bold;', '- Returns character sheet object with bound CRUD methods');
    console.log('%c.getAllCharacters()', 'color: #10b981; font-weight: bold;', '- Returns summary array of all character sheets');
    console.log('%c.createCharacter(data, campaignIdOrName)', 'color: #10b981; font-weight: bold;', '- Creates character sheet in database & optionally links to campaign');
    console.log('%c.updateCharacter(characterId, field, value)', 'color: #10b981; font-weight: bold;', '- Updates "name" or "description" metadata');
    console.log('%c.updateStat(characterId, statName, newValue)', 'color: #10b981; font-weight: bold;', '- Updates stat (edge, heart, iron, shadow, wits)');
    console.log('%c.increaseHealth / decreaseHealth(characterId, amount)', 'color: #10b981; font-weight: bold;', '- Modifies Health meter');
    console.log('%c.increaseSpirit / decreaseSpirit(characterId, amount)', 'color: #10b981; font-weight: bold;', '- Modifies Spirit meter');
    console.log('%c.increaseSupply / decreaseSupply(characterId, amount)', 'color: #10b981; font-weight: bold;', '- Modifies Supply meter');
    console.log('%c.increaseMomentum / decreaseMomentum(characterId, amount)', 'color: #10b981; font-weight: bold;', '- Modifies Momentum meter');
    console.log('%c.resetMomentum(characterId)', 'color: #10b981; font-weight: bold;', '- Resets Momentum to character reset threshold');
    console.log('%c.applyDebility / removeDebility(characterId, debilityName)', 'color: #10b981; font-weight: bold;', '- Toggles debilities (wounded, shaken, etc.)');
    console.log('%c.addExperience / spendExperience(characterId, amount)', 'color: #10b981; font-weight: bold;', '- Manages XP earned/spent');
    console.log('%c.deleteCharacter(characterId)', 'color: #10b981; font-weight: bold;', '- Soft deletes character sheet');
    console.groupEnd();
  }

  getCharacter(idOrName) {
    const character = this.characters.getByIdOrName(idOrName);
    if (!character) return null;

    const self = this;
    return {
      ...character,
      update: (field, value) => self.updateCharacter(character._id, field, value),
      updateStat: (statName, newValue) => self.updateStat(character._id, statName, newValue),
      increaseHealth: (amount) => self.increaseHealth(character._id, amount),
      decreaseHealth: (amount) => self.decreaseHealth(character._id, amount),
      increaseSpirit: (amount) => self.increaseSpirit(character._id, amount),
      decreaseSpirit: (amount) => self.decreaseSpirit(character._id, amount),
      increaseSupply: (amount) => self.increaseSupply(character._id, amount),
      decreaseSupply: (amount) => self.decreaseSupply(character._id, amount),
      increaseMomentum: (amount) => self.increaseMomentum(character._id, amount),
      decreaseMomentum: (amount) => self.decreaseMomentum(character._id, amount),
      resetMomentum: () => self.resetMomentum(character._id),
      setMeter: (meterName, value) => self.setMeter(character._id, meterName, value),
      applyDebility: (debilityName) => self.applyDebility(character._id, debilityName),
      removeDebility: (debilityName) => self.removeDebility(character._id, debilityName),
      addExperience: (amount) => self.addExperience(character._id, amount),
      spendExperience: (amount) => self.spendExperience(character._id, amount),
      delete: () => self.deleteCharacter(character._id)
    };
  }

  getAllCharacters() {
    return Object.values(this.characters.records).map(c => ({
      id: c._id,
      name: c.name,
      stats: c.stats,
      health: c.meters?.health?.current,
      spirit: c.meters?.spirit?.current,
      momentum: c.meters?.momentum?.current,
      isDeleted: Boolean(c.isDeleted)
    }));
  }

  createCharacter(data, campaignIdOrName = null) {
    const newCharacter = this.characters.create(data);
    this.database.persist();

    console.log(`✨ Created Character [%c${newCharacter._id}%c] "${newCharacter.name}" in storage`, 'color: #10b981;', '');

    if (campaignIdOrName && this.campaignManager) {
      this.campaignManager.addCharacterToCampaign(campaignIdOrName, newCharacter._id);
    }

    return this.getCharacter(newCharacter._id);
  }

  deleteCharacter(characterId) {
    const character = this.characters.softDelete(characterId);
    if (!character) return null;
    this.database.persist();
    return character;
  }

  updateCharacter(characterId, field, value) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const allowedFields = ['name', 'description'];
    if (!allowedFields.includes(field)) {
      console.error(`🛡️ Guard Triggered: updateCharacter() only applies to: [${allowedFields.join(', ')}]. Use dedicated helpers for stats, meters, debilities, or experience.`);
      return null;
    }

    if (field === 'name') {
      if (typeof value !== 'string' || !value.trim()) {
        console.error(`❌ Value for "name" must be a non-empty string.`);
        return null;
      }
      character.name = value.trim();
    } else if (field === 'description') {
      character.description = String(value || '');
    }

    this.database.persist();
    console.log(`📝 Updated "%c${field}%c" on Character [%c${characterId}%c]`, 'color: #38bdf8; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  updateStat(characterId, statName, newValue) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const validStats = ['edge', 'heart', 'iron', 'shadow', 'wits'];
    const cleanStat = String(statName).toLowerCase();
    if (!validStats.includes(cleanStat)) {
      console.error(`❌ Invalid stat "${statName}". Valid stats are: ${validStats.join(', ')}`);
      return null;
    }

    const numVal = Number(newValue);
    if (isNaN(numVal)) {
      console.error(`❌ Value for stat "${statName}" must be a number.`);
      return null;
    }

    character.stats[cleanStat] = numVal;
    this.database.persist();
    console.log(`📊 Updated stat "%c${cleanStat}%c" to %c${numVal}%c on Character [%c${characterId}%c]`, 'color: #38bdf8;', '', 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  setMeter(characterId, meterName, value) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const cleanMeter = String(meterName).toLowerCase();
    if (!character.meters[cleanMeter]) {
      console.error(`❌ Meter "${meterName}" not found. Valid meters: health, spirit, supply, momentum`);
      return null;
    }

    const meter = character.meters[cleanMeter];
    const min = meter.min ?? 0;
    const max = meter.max ?? 5;
    const clamped = Math.max(min, Math.min(max, Number(value) || 0));

    meter.current = clamped;
    this.database.persist();
    console.log(`🔋 Meter "%c${cleanMeter}%c" set to %c${clamped}%c (${clamped}/${max}) on Character [%c${characterId}%c]`, 'color: #38bdf8;', '', 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  increaseHealth(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'health', (char.meters.health.current || 0) + Number(amount));
  }

  decreaseHealth(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'health', (char.meters.health.current || 0) - Number(amount));
  }

  increaseSpirit(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'spirit', (char.meters.spirit.current || 0) + Number(amount));
  }

  decreaseSpirit(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'spirit', (char.meters.spirit.current || 0) - Number(amount));
  }

  increaseSupply(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'supply', (char.meters.supply.current || 0) + Number(amount));
  }

  decreaseSupply(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'supply', (char.meters.supply.current || 0) - Number(amount));
  }

  increaseMomentum(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'momentum', (char.meters.momentum.current || 0) + Number(amount));
  }

  decreaseMomentum(characterId, amount = 1) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'momentum', (char.meters.momentum.current || 0) - Number(amount));
  }

  resetMomentum(characterId) {
    const char = this.database.data.characters?.[characterId];
    if (!char) return null;
    const resetVal = char.meters.momentum.reset ?? 2;
    return this.setMeter(characterId, 'momentum', resetVal);
  }

  applyDebility(characterId, debilityName) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const validDebilities = ['wounded', 'shaken', 'unprepared', 'encumbered', 'maimed', 'corrupted', 'cursed', 'tormented'];
    const cleanDebility = String(debilityName).toLowerCase();

    if (!validDebilities.includes(cleanDebility)) {
      console.error(`❌ Invalid debility "${debilityName}". Valid debilities: ${validDebilities.join(', ')}`);
      return null;
    }

    character.debilities[cleanDebility] = true;
    this.database.persist();
    console.log(`⚠️ Applied debility "%c${cleanDebility}%c" to Character [%c${characterId}%c]`, 'color: #ef4444; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  removeDebility(characterId, debilityName) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const validDebilities = ['wounded', 'shaken', 'unprepared', 'encumbered', 'maimed', 'corrupted', 'cursed', 'tormented'];
    const cleanDebility = String(debilityName).toLowerCase();

    if (!validDebilities.includes(cleanDebility)) {
      console.error(`❌ Invalid debility "${debilityName}". Valid debilities: ${validDebilities.join(', ')}`);
      return null;
    }

    character.debilities[cleanDebility] = false;
    this.database.persist();
    console.log(`✨ Cleared debility "%c${cleanDebility}%c" from Character [%c${characterId}%c]`, 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  addExperience(characterId, amount = 1) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const qty = Math.max(0, Number(amount) || 0);
    character.experience.earned = (character.experience.earned || 0) + qty;
    this.database.persist();
    console.log(`⭐ Added %c${qty}%c XP earned (Total Earned: ${character.experience.earned}) to Character [%c${characterId}%c]`, 'color: #f59e0b; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  spendExperience(characterId, amount = 1) {
    const character = this.database.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const qty = Math.max(0, Number(amount) || 0);
    const earned = character.experience.earned || 0;
    const currentSpent = character.experience.spent || 0;

    if (currentSpent + qty > earned) {
      console.error(`❌ Cannot spend ${qty} XP. Total spent (${currentSpent + qty}) would exceed total earned XP (${earned}).`);
      return null;
    }

    character.experience.spent = currentSpent + qty;
    this.database.persist();
    console.log(`🌟 Spent %c${qty}%c XP (Total Spent: ${character.experience.spent}/${earned}) on Character [%c${characterId}%c]`, 'color: #38bdf8; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }
}

class CampaignManager {
  constructor(storageAdapter, rulesetManager, worldManager, characterManager, database) {
    this.storage = storageAdapter;
    this.rulesManager = rulesetManager;
    this.worldManager = worldManager;
    this.characterManager = characterManager;
    this.database = database;
    this.campaigns = {};

    const cached = this.storage.load();
    if (cached?.campaigns) {
      this.campaigns = cached.campaigns;
    }
  }

  help() {
    console.group('%c CampaignManager API Commands', 'color: #f59e0b; font-weight: bold; font-size: 13px;');
    console.log('%c.getCampaign(idOrName)', 'color: #10b981; font-weight: bold;', '- Returns campaign object with contextual CRUD methods');
    console.log('%c.getAllCampaigns()', 'color: #10b981; font-weight: bold;', '- Returns array of all campaign records');
    console.log('%c.createCampaign(data)', 'color: #10b981; font-weight: bold;', '- Creates a new campaign instance bound to a ruleset & world setting');
    console.log('%c.updateCampaign(campaignId, field, value)', 'color: #10b981; font-weight: bold;', '- Updates campaign metadata ("name", "description", "rulesetId", "worldId")');
    console.log('%c.addCharacterToCampaign(campaignIdOrName, characterIdOrName)', 'color: #10b981; font-weight: bold;', '- Links a character sheet to a campaign');
    console.log('%c.removeCharacterFromCampaign(campaignIdOrName, characterIdOrName)', 'color: #10b981; font-weight: bold;', '- Unlinks a character sheet from a campaign');
    console.log('%c.getCampaignMoves / getCampaignMove(campaignIdOrName, [moveId])', 'color: #10b981; font-weight: bold;', '- Resolves active move(s) for the campaign\'s ruleset');
    console.log('%c.getCampaignAssets / getCampaignAsset(campaignIdOrName, [assetId])', 'color: #10b981; font-weight: bold;', '- Resolves active asset(s) for the campaign\'s ruleset');
    console.log('%c.getCampaignOracles / getCampaignOracle(campaignIdOrName, [oracleId])', 'color: #10b981; font-weight: bold;', '- Resolves active oracle(s) for the campaign\'s ruleset');
    console.log('%c.getCampaignTruths / getCampaignTruth(campaignIdOrName, [truthId])', 'color: #10b981; font-weight: bold;', '- Resolves active truth(s) for the campaign\'s world setting');
    console.log('%c.getCampaignRegions / getCampaignRegion(campaignIdOrName, [regionId])', 'color: #10b981; font-weight: bold;', '- Resolves active region(s) for the campaign\'s world setting');
    console.log('%c.getCampaignPlaces / getCampaignPlace(campaignIdOrName, [placeId])', 'color: #10b981; font-weight: bold;', '- Resolves active place(s) for the campaign\'s world setting');
    console.log('%c.getCampaignBeings / getCampaignBeing(campaignIdOrName, [beingId])', 'color: #10b981; font-weight: bold;', '- Resolves active being(s) for the campaign\'s world setting');
    console.log('%c.selectTruth(campaignIdOrName, truthId, optionIdOrText)', 'color: #10b981; font-weight: bold;', '- Records the chosen truth option for this campaign (pass null to clear)');
    console.log('%c.getSelectedTruths(campaignIdOrName)', 'color: #10b981; font-weight: bold;', '- Returns table summary of active truth categories and selected options');
    console.log('%c.deleteCampaign(campaignId)', 'color: #10b981; font-weight: bold;', '- Soft deletes campaign');
    console.groupEnd();
  }

  persist() {
    const existing = this.storage.load() || {};
    this.storage.save({
      ...existing,
      campaigns: this.campaigns
    });
  }

  getCampaign(idOrName) {
    if (!idOrName) return null;
    let campaign = this.campaigns[idOrName];
    if (!campaign) {
      const lower = String(idOrName).toLowerCase();
      campaign = Object.values(this.campaigns).find(c => c && (c._id === idOrName || (c.name && String(c.name).toLowerCase() === lower))) || null;
    }

    if (!campaign) return null;

    const self = this;
    return {
      ...campaign,
      update: (field, value) => self.updateCampaign(campaign._id, field, value),
      addCharacter: (characterIdOrName) => self.addCharacterToCampaign(campaign._id, characterIdOrName),
      removeCharacter: (characterIdOrName) => self.removeCharacterFromCampaign(campaign._id, characterIdOrName),
      getMoves: () => self.getCampaignMoves(campaign._id),
      getMove: (moveId) => self.getCampaignMove(campaign._id, moveId),
      getAssets: () => self.getCampaignAssets(campaign._id),
      getAsset: (assetId) => self.getCampaignAsset(campaign._id, assetId),
      getOracles: () => self.getCampaignOracles(campaign._id),
      getOracle: (oracleId) => self.getCampaignOracle(campaign._id, oracleId),
      getTruths: () => self.getCampaignTruths(campaign._id),
      getTruth: (truthId) => self.getCampaignTruth(campaign._id, truthId),
      getRegions: () => self.getCampaignRegions(campaign._id),
      getRegion: (regionId) => self.getCampaignRegion(campaign._id, regionId),
      getPlaces: () => self.getCampaignPlaces(campaign._id),
      getPlace: (placeId) => self.getCampaignPlace(campaign._id, placeId),
      getBeings: () => self.getCampaignBeings(campaign._id),
      getBeing: (beingId) => self.getCampaignBeing(campaign._id, beingId),
      selectTruth: (truthId, optionIdOrText) => self.selectTruth(campaign._id, truthId, optionIdOrText),
      getSelectedTruths: () => self.getSelectedTruths(campaign._id),
      delete: () => self.deleteCampaign(campaign._id)
    };
  }

  getAllCampaigns() {
    return Object.values(this.campaigns).map(c => ({
      id: c._id,
      name: c.name,
      rulesetId: c.rulesetId,
      worldId: c.worldId,
      characterCount: c.characterIds?.length || 0,
      isDeleted: Boolean(c.isDeleted)
    }));
  }

  createCampaign(data) {
    const campaignData = typeof data === 'string' ? { name: data } : (data || {});
    const name = campaignData.name || 'New Campaign';
    const cleanName = String(name).toLowerCase().replace(/[^a-z0-9]/g, '_');
    const customId = `custom/campaigns/${cleanName}_${Date.now()}`;

    const rulesetId = campaignData.rulesetId || 'ironsworn-core';
    const worldId = campaignData.worldId || 'ironsworn-core-world';

    const newCampaign = {
      _id: customId,
      name: name,
      description: campaignData.description || '',
      rulesetId: rulesetId,
      worldId: worldId,
      characterIds: Array.isArray(campaignData.characterIds) ? campaignData.characterIds : [],
      selectedTruths: campaignData.selectedTruths || {},
      createdAt: new Date().toISOString(),
      isCustom: true
    };

    this.campaigns[customId] = newCampaign;
    this.persist();

    console.log(`✨ Created Campaign [%c${customId}%c] "${name}"`, 'color: #f59e0b; font-weight: bold;', '');
    return this.getCampaign(customId);
  }

  updateCampaign(campaignId, field, value) {
    const campaign = this.campaigns[campaignId];
    if (!campaign) {
      console.error(`❌ Campaign "${campaignId}" not found.`);
      return null;
    }

    const validFields = ['name', 'description', 'rulesetId', 'worldId'];
    if (!validFields.includes(field)) {
      console.error(`❌ Invalid field "${field}". Allowed metadata fields: ${validFields.join(', ')}`);
      return null;
    }

    campaign[field] = String(value || '');
    this.persist();
    console.log(`📝 Updated Campaign [%c${campaignId}%c] field "%c${field}%c" to "${value}"`, 'color: #38bdf8;', '', 'color: #f59e0b;', '');
    return this.getCampaign(campaignId);
  }

  addCharacterToCampaign(campaignIdOrName, characterIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }

    let charId = characterIdOrName;
    if (this.characterManager) {
      const charObj = this.characterManager.getCharacter(characterIdOrName);
      if (charObj) charId = charObj._id;
    }

    const rawCampaign = this.campaigns[campaign._id];
    if (!rawCampaign.characterIds) rawCampaign.characterIds = [];

    if (rawCampaign.characterIds.includes(charId)) {
      console.warn(`⚠️ Character "${charId}" is already linked to Campaign "${campaign.name}".`);
      return this.getCampaign(campaign._id);
    }

    rawCampaign.characterIds.push(charId);
    this.persist();
    console.log(`👤 Linked Character [%c${charId}%c] to Campaign "%c${campaign.name}%c"`, 'color: #10b981;', '', 'color: #f59e0b;', '');
    return this.getCampaign(campaign._id);
  }

  removeCharacterFromCampaign(campaignIdOrName, characterIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }

    let charId = characterIdOrName;
    if (this.characterManager) {
      const charObj = this.characterManager.getCharacter(characterIdOrName);
      if (charObj) charId = charObj._id;
    }

    const rawCampaign = this.campaigns[campaign._id];
    if (!rawCampaign.characterIds || !rawCampaign.characterIds.includes(charId)) {
      console.warn(`⚠️ Character "${charId}" is not linked to Campaign "${campaign.name}".`);
      return this.getCampaign(campaign._id);
    }

    rawCampaign.characterIds = rawCampaign.characterIds.filter(id => id !== charId);
    this.persist();
    console.log(`👤 Unlinked Character [%c${charId}%c] from Campaign "%c${campaign.name}%c"`, 'color: #ef4444;', '', 'color: #f59e0b;', '');
    return this.getCampaign(campaign._id);
  }

  deleteCampaign(campaignId) {
    const campaign = this.campaigns[campaignId];
    if (!campaign) {
      console.error(`❌ Campaign "${campaignId}" not found.`);
      return null;
    }

    campaign.isDeleted = true;
    campaign.deletedAt = new Date().toISOString();
    campaign.deletedBy = "admin";

    this.persist();
    console.log(`🗑️ Soft deleted Campaign [%c${campaignId}%c]`, 'color: #ef4444;', '');
    return campaign;
  }

  getCampaignMoves(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset) return {};
    const activeMoves = {};
    for (const id of ruleset.moves || []) {
      if (this.database.data.moves[id]) activeMoves[id] = this.database.data.moves[id];
    }
    return activeMoves;
  }

  getCampaignMove(campaignIdOrName, moveId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset?.moves?.includes(moveId)) {
      console.error(`❌ Move "${moveId}" is not active in campaign ruleset "${campaign.rulesetId}".`);
      return null;
    }
    return this.database.data.moves[moveId] || null;
  }

  getCampaignAssets(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset) return {};
    const activeAssets = {};
    for (const id of ruleset.assets || []) {
      if (this.database.data.assets[id]) activeAssets[id] = this.database.data.assets[id];
    }
    return activeAssets;
  }

  getCampaignAsset(campaignIdOrName, assetId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset?.assets?.includes(assetId)) {
      console.error(`❌ Asset "${assetId}" is not active in campaign ruleset "${campaign.rulesetId}".`);
      return null;
    }
    return this.database.data.assets[assetId] || null;
  }

  getCampaignOracles(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset) return {};
    const activeOracles = {};
    for (const id of ruleset.oracles || []) {
      if (this.database.data.oracles[id]) activeOracles[id] = this.database.data.oracles[id];
    }
    return activeOracles;
  }

  getCampaignOracle(campaignIdOrName, oracleId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const ruleset = this.rulesManager.getRuleset(campaign.rulesetId) || this.rulesManager.getRuleset('ironsworn-core');
    if (!ruleset?.oracles?.includes(oracleId)) {
      console.error(`❌ Oracle "${oracleId}" is not active in campaign ruleset "${campaign.rulesetId}".`);
      return null;
    }
    return this.database.data.oracles[oracleId] || null;
  }

  getCampaignTruths(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world) return {};
    const activeTruths = {};
    for (const id of world.truths || []) {
      if (this.database.data.truths[id]) activeTruths[id] = this.database.data.truths[id];
    }
    return activeTruths;
  }

  getCampaignTruth(campaignIdOrName, truthId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world?.truths?.includes(truthId)) {
      console.error(`❌ Truth "${truthId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }
    return this.database.data.truths[truthId] || null;
  }

  getCampaignRegions(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world) return {};
    const activeRegions = {};
    for (const id of world.regions || []) {
      if (this.database.data.regions[id]) activeRegions[id] = this.database.data.regions[id];
    }
    return activeRegions;
  }

  getCampaignRegion(campaignIdOrName, regionId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world?.regions?.includes(regionId)) {
      console.error(`❌ Region "${regionId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }
    return this.database.data.regions[regionId] || null;
  }

  getCampaignPlaces(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world) return {};
    const activePlaces = {};
    for (const id of world.places || []) {
      if (this.database.data.places?.[id]) activePlaces[id] = this.database.data.places[id];
    }
    return activePlaces;
  }

  getCampaignPlace(campaignIdOrName, placeId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world?.places?.includes(placeId)) {
      console.error(`❌ Place "${placeId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }
    return this.database.data.places?.[placeId] || null;
  }

  getCampaignBeings(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world) return {};
    const activeBeings = {};
    for (const id of world.beings || []) {
      if (this.database.data.beings?.[id]) activeBeings[id] = this.database.data.beings[id];
    }
    return activeBeings;
  }

  getCampaignBeing(campaignIdOrName, beingId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world?.beings?.includes(beingId)) {
      console.error(`❌ Being "${beingId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }
    return this.database.data.beings?.[beingId] || null;
  }

  selectTruth(campaignIdOrName, truthId, optionIdOrText = null) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }

    const activeTruths = this.getCampaignTruths(campaign._id);
    const truth = activeTruths[truthId];
    if (!truth) {
      console.error(`❌ Truth "${truthId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }

    const rawCampaign = this.campaigns[campaign._id];
    if (!rawCampaign.selectedTruths) rawCampaign.selectedTruths = {};

    if (optionIdOrText === null || optionIdOrText === undefined) {
      rawCampaign.selectedTruths[truthId] = null;
      this.persist();
      console.log(`ℹ️ Truth [%c${truthId}%c] set to unselected (null)`, 'color: #f59e0b;', '');
      return { truthId, option: null };
    }

    const matchedOption = (truth.options || []).find(opt => opt.id === optionIdOrText || opt.text === optionIdOrText);
    if (!matchedOption) {
      console.error(`❌ Option "${optionIdOrText}" not found on Truth "${truthId}". Valid option IDs: ${(truth.options || []).map(o => o.id).join(', ')}`);
      return null;
    }

    rawCampaign.selectedTruths[truthId] = matchedOption.id;
    this.persist();
    console.log(`✨ Selected truth [%c${truthId}%c] -> "%c${matchedOption.text}%c"`, 'color: #10b981;', '', 'color: #38bdf8;', '');
    return { truthId, option: matchedOption.id };
  }

  getSelectedTruths(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return [];
    }

    const activeTruths = this.getCampaignTruths(campaign._id);
    const selected = campaign.selectedTruths || {};
    const list = [];

    for (const [id, truth] of Object.entries(activeTruths)) {
      const chosenOptionId = selected[id] !== undefined ? selected[id] : null;
      const chosenOption = (truth.options || []).find(o => o.id === chosenOptionId) || null;
      list.push({
        id,
        truthName: truth.name,
        category: truth.category || 'Setting Truths',
        selectedOptionId: chosenOptionId,
        selectedOptionText: chosenOption ? chosenOption.text : null
      });
    }

    console.table(list);
    return list;
  }
}

class VowManager {
  constructor(storageAdapter, database, campaignManager = null, characterManager = null) {
    this.storage = storageAdapter;
    this.database = database;
    this.campaignManager = campaignManager;
    this.characterManager = characterManager;

    this.vows = new Table(() => this.database.data, 'vows', {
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
    });
  }

  setCampaignManager(campaignManager) {
    this.campaignManager = campaignManager;
  }

  setCharacterManager(characterManager) {
    this.characterManager = characterManager;
  }

  help() {
    console.group('%c VowManager API Commands', 'color: #8b5cf6; font-weight: bold; font-size: 13px;');
    console.log('%c.getVow(idOrName)', 'color: #10b981; font-weight: bold;', '- Returns vow object with bound progress and player methods');
    console.log('%c.getAllVows(campaignIdFilter)', 'color: #10b981; font-weight: bold;', '- Returns array of all active vows (optionally filtered by campaign)');
    console.log('%c.createVow(campaignIdOrName, data, characterIds)', 'color: #10b981; font-weight: bold;', '- Creates a new vow linked to a campaign and zero or more players');
    console.log('%c.updateVow(vowId, field, value)', 'color: #10b981; font-weight: bold;', '- Updates metadata ("name", "description", "rank")');
    console.log('%c.markProgress(vowId, steps)', 'color: #10b981; font-weight: bold;', '- Advances progress ticks based on vow rank (Troublesome = +12, Dangerous = +8, Formidable = +4, Extreme = +2, Epic = +1)');
    console.log('%c.setTicks(vowId, amount)', 'color: #10b981; font-weight: bold;', '- Directly sets progress ticks (0 to 40)');
    console.log('%c.fulfillVow(vowId)', 'color: #10b981; font-weight: bold;', '- Marks vow status as "fulfilled"');
    console.log('%c.forsakeVow(vowId)', 'color: #10b981; font-weight: bold;', '- Marks vow status as "forsaken"');
    console.log('%c.addPlayer / .asPlayer(vowId, characterIdOrName)', 'color: #10b981; font-weight: bold;', '- Links a character/player to the vow');
    console.log('%c.removePlayer(vowId, characterIdOrName)', 'color: #10b981; font-weight: bold;', '- Unlinks a character/player from the vow');
    console.log('%c.deleteVow(vowId)', 'color: #10b981; font-weight: bold;', '- Soft deletes vow');
    console.groupEnd();
  }

  getVow(idOrName) {
    const vow = this.vows.getByIdOrName(idOrName);
    if (!vow) return null;

    const self = this;
    return {
      ...vow,
      boxes: Math.floor((vow.ticks || 0) / 4),
      update: (field, value) => self.updateVow(vow._id, field, value),
      markProgress: (steps = 1) => self.markProgress(vow._id, steps),
      setTicks: (ticks) => self.setTicks(vow._id, ticks),
      fulfill: () => self.fulfillVow(vow._id),
      forsake: () => self.forsakeVow(vow._id),
      addPlayer: (characterIdOrName) => self.addPlayer(vow._id, characterIdOrName),
      asPlayer: (characterIdOrName) => self.addPlayer(vow._id, characterIdOrName),
      removePlayer: (characterIdOrName) => self.removePlayer(vow._id, characterIdOrName),
      delete: () => self.deleteVow(vow._id)
    };
  }

  getAllVows(campaignIdFilter = null) {
    return Object.values(this.vows.records)
      .filter(v => !campaignIdFilter || v.campaignId === campaignIdFilter)
      .map(v => ({
        id: v._id,
        name: v.name,
        campaignId: v.campaignId,
        rank: v.rank,
        ticks: v.ticks,
        boxes: Math.floor((v.ticks || 0) / 4),
        status: v.status,
        characterIds: v.characterIds || [],
        isDeleted: Boolean(v.isDeleted)
      }));
  }

  createVow(campaignIdOrName, data, characterIds = []) {
    let campaignId = campaignIdOrName;
    if (this.campaignManager) {
      const campaign = this.campaignManager.getCampaign(campaignIdOrName);
      if (campaign) campaignId = campaign._id;
    }

    const vowData = typeof data === 'string' ? { name: data } : (data || {});

    const initialPlayers = [];
    const rawPlayers = Array.isArray(characterIds) ? characterIds : [characterIds];
    for (const charRef of rawPlayers) {
      if (!charRef) continue;
      if (this.characterManager) {
        const charObj = this.characterManager.getCharacter(charRef);
        if (charObj && !initialPlayers.includes(charObj._id)) {
          initialPlayers.push(charObj._id);
        }
      } else {
        initialPlayers.push(charRef);
      }
    }

    const newVow = this.vows.create({ ...vowData, campaignId: campaignId || null, characterIds: initialPlayers });
    this.database.persist();

    console.log(`✨ Swore Vow [%c${newVow._id}%c] "${newVow.name}" (Rank: ${newVow.rank}, Players: ${newVow.characterIds.length})`, 'color: #8b5cf6; font-weight: bold;', '');
    return this.getVow(newVow._id);
  }

  updateVow(vowId, field, value) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    const validFields = ['name', 'description', 'rank'];
    if (!validFields.includes(field)) {
      console.error(`❌ Invalid field "${field}". Allowed fields: ${validFields.join(', ')}`);
      return null;
    }

    if (field === 'rank') {
      const validRanks = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'];
      const lowerRank = String(value).toLowerCase();
      if (!validRanks.includes(lowerRank)) {
        console.error(`❌ Invalid rank "${value}". Allowed ranks: ${validRanks.join(', ')}`);
        return null;
      }
      vow.rank = lowerRank;
    } else {
      vow[field] = String(value || '');
    }

    this.database.persist();
    console.log(`📝 Updated "%c${field}%c" to "${value}" on Vow [%c${vowId}%c]`, 'color: #38bdf8;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  markProgress(vowId, steps = 1) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    const tickMap = {
      troublesome: 12,
      dangerous: 8,
      formidable: 4,
      extreme: 2,
      epic: 1
    };

    const ticksPerStep = tickMap[vow.rank] || 8;
    const addedTicks = ticksPerStep * (Number(steps) || 1);
    const newTicks = Math.min(40, (vow.ticks || 0) + addedTicks);

    vow.ticks = newTicks;
    this.database.persist();

    const boxes = Math.floor(newTicks / 4);
    console.log(`⚔️ Marked progress on Vow [%c${vowId}%c]: +${addedTicks} ticks -> ${newTicks}/40 ticks (${boxes}/10 boxes)`, 'color: #10b981; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  setTicks(vowId, amount) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    const clamped = Math.max(0, Math.min(40, Number(amount) || 0));
    vow.ticks = clamped;
    this.database.persist();

    console.log(`🔋 Set Vow [%c${vowId}%c] progress to ${clamped}/40 ticks (${Math.floor(clamped / 4)}/10 boxes)`, 'color: #38bdf8;', '');
    return this.getVow(vowId);
  }

  fulfillVow(vowId) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.status = 'fulfilled';
    vow.fulfilledAt = new Date().toISOString();
    this.database.persist();

    console.log(`🏆 Vow [%c${vowId}%c] FULFILLED! Sworn oath satisfied.`, 'color: #f59e0b; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  forsakeVow(vowId) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.status = 'forsaken';
    vow.forsakenAt = new Date().toISOString();
    this.database.persist();

    console.log(`💀 Vow [%c${vowId}%c] FORSAKEN! Pay the Price.`, 'color: #ef4444; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  addPlayer(vowId, characterIdOrName) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    let charId = characterIdOrName;
    if (this.characterManager) {
      const charObj = this.characterManager.getCharacter(characterIdOrName);
      if (charObj) charId = charObj._id;
    }

    if (!vow.characterIds) vow.characterIds = [];
    if (vow.characterIds.includes(charId)) {
      console.warn(`⚠️ Character "${charId}" is already bound to Vow "${vow.name}".`);
      return this.getVow(vowId);
    }

    vow.characterIds.push(charId);
    this.database.persist();

    console.log(`👤 Linked Player [%c${charId}%c] to Vow "%c${vow.name}%c"`, 'color: #10b981;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  asPlayer(vowId, characterIdOrName) {
    return this.addPlayer(vowId, characterIdOrName);
  }

  removePlayer(vowId, characterIdOrName) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    let charId = characterIdOrName;
    if (this.characterManager) {
      const charObj = this.characterManager.getCharacter(characterIdOrName);
      if (charObj) charId = charObj._id;
    }

    if (!vow.characterIds || !vow.characterIds.includes(charId)) {
      console.warn(`⚠️ Character "${charId}" is not linked to Vow "${vow.name}".`);
      return this.getVow(vowId);
    }

    vow.characterIds = vow.characterIds.filter(id => id !== charId);
    this.database.persist();

    console.log(`👤 Unlinked Player [%c${charId}%c] from Vow "%c${vow.name}%c"`, 'color: #ef4444;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  deleteVow(vowId) {
    const vow = this.database.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.isDeleted = true;
    vow.deletedAt = new Date().toISOString();
    vow.deletedBy = "admin";

    this.database.persist();
    console.log(`🗑️ Soft deleted Vow [%c${vowId}%c]`, 'color: #ef4444;', '');
    return vow;
  }
}

class IronswornApp {
  constructor() {
    this.storage = new StorageAdapter();
    this.database = new Database(this.storage);
    this.rules = new RulesetManager(this.storage, this.database);
    this.world = new WorldManager(this.storage, this.database);
    this.characters = new CharacterManager(this.storage, this.database);
    this.campaigns = new CampaignManager(this.storage, this.rules, this.world, this.characters, this.database);
    this.characters.setCampaignManager(this.campaigns);
    this.vows = new VowManager(this.storage, this.database, this.campaigns, this.characters);
    this.fs = new FileSystemAdapter();
    this.activeFileHandle = null;
  }

  async init() {
    const result = await this.database.init();
    if (result) {
      this.rules.init(result.ruleset);
      if (result.worldSetting) {
        this.world.init(result.worldSetting);
      }
    }
    console.log('%c🚀 Ironsworn Data Engine Initialized Successfully!', 'color: #10b981; font-weight: bold; font-size: 14px;');
    this.help();
  }

  help() {
    console.group('%c Ironsworn Core Engine Root Help', 'color: #38bdf8; font-weight: bold; font-size: 14px;');
    console.log('%capp.rules.help()', 'color: #3b82f6; font-weight: bold;', '- Rulesets, Moves, Assets, Oracles API');
    console.log('%capp.world.help()', 'color: #ec4899; font-weight: bold;', '- World Settings, Truths, Regions, Places, Beings API');
    console.log('%capp.characters.help()', 'color: #06b6d4; font-weight: bold;', '- Character Sheets, Stats, Meters, XP API');
    console.log('%capp.campaigns.help()', 'color: #f59e0b; font-weight: bold;', '- Campaigns, Content Resolution, Truth Selection & Character Linking API');
    console.log('%capp.vows.help()', 'color: #8b5cf6; font-weight: bold;', '- Vows, Ranks, Progress, and Player-linking API');
    console.log('%capp.clearAllData()', 'color: #ef4444; font-weight: bold;', '- Reset all LocalStorage data');
    console.log('%capp.save()', 'color: #10b981; font-weight: bold;', '- Save FULL database snapshot to disk (.json)');
    console.log('%capp.load()', 'color: #10b981; font-weight: bold;', '- Open file picker to restore FULL DB snapshot from disk');
    console.log('%capp.listAllMethods()', 'color: #3b82f6; font-weight: bold;', '- Print dynamic tree directory of all methods across every module');
    console.groupEnd();
  }

  listAllMethods() {
    const getMethods = (instance) => {
      if (!instance) return [];
      const props = new Set();
      let current = instance;
      do {
        Object.getOwnPropertyNames(current).forEach(p => props.add(p));
      } while ((current = Object.getPrototypeOf(current)) && current !== Object.prototype);

      return Array.from(props).filter(p => {
        try {
          return typeof instance[p] === 'function' && p !== 'constructor';
        } catch (e) {
          return false;
        }
      }).sort();
    };

    const modules = [
      { name: 'app (IronswornApp)', ref: this },
      { name: 'app.database (Database)', ref: this.database },
      { name: 'app.rules (RulesetManager)', ref: this.rules },
      { name: 'app.world (WorldManager)', ref: this.world },
      { name: 'app.characters (CharacterManager)', ref: this.characters },
      { name: 'app.campaigns (CampaignManager)', ref: this.campaigns },
      { name: 'app.vows (VowManager)', ref: this.vows },
      { name: 'app.fs (FileSystemAdapter)', ref: this.fs },
      { name: 'app.storage (StorageAdapter)', ref: this.storage }
    ];

    console.group('%c 🗺️ App Nested Methods Directory', 'color: #8b5cf6; font-weight: bold; font-size: 14px;');

    modules.forEach(({ name, ref }) => {
      if (!ref) {
        console.log(`%c${name}%c: [Not Active / Null]`, 'color: #f59e0b; font-weight: bold;', 'color: #ef4444;');
        return;
      }
      const methods = getMethods(ref);
      console.group(`%c${name}`, 'color: #10b981; font-weight: bold;');
      methods.forEach(m => {
        const fnStr = ref[m].toString();
        const paramMatch = fnStr.match(/\(([^)]*)\)/);
        const params = paramMatch ? paramMatch[1].replace(/\s+/g, ' ').trim() : '';
        console.log(`%c.${m}(%c${params}%c)`, 'color: #38bdf8; font-weight: bold;', 'color: #f59e0b;', 'color: #38bdf8;');
      });
      console.groupEnd();
    });

    console.groupEnd();
  }

  clearAllData() {
    this.storage.clear();
    console.log('%c🗑️ Cleared all stored data. Reloading page...', 'color: #ef4444; font-weight: bold;');
    location.reload();
  }

  async save() {
    const fullData = this.storage.load();
    if (!fullData || !fullData.database) {
      console.error(`❌ No database data found in storage to save.`);
      return null;
    }

    const dbDump = {
      version: '11.0.0',
      exportedAt: new Date().toISOString(),
      database: fullData.database,
      rulesets: fullData.rulesets,
      worldSettings: fullData.worldSettings,
      campaigns: fullData.campaigns
    };

    this.activeFileHandle = await this.fs.saveToFile(dbDump, this.activeFileHandle);
    return { dbDump, fileHandle: this.activeFileHandle };
  }

  async load() {
    const result = await this.fs.loadFromFile();
    if (!result) return null;

    const { payload, fileHandle } = result;

    if (payload.database) this.database.replace(payload.database);
    if (payload.rulesets) this.rules.rulesets = payload.rulesets;
    if (payload.worldSettings) this.world.worldSettings = payload.worldSettings;
    if (payload.campaigns) this.campaigns.campaigns = payload.campaigns;

    this.database.persist();
    this.rules.persist();
    this.world.persist();
    this.campaigns.persist();

    this.activeFileHandle = fileHandle;

    console.log(`📂 DB restore complete!`);
    console.log(`💡 Type %capp.help()%c to view available options.`, 'color: #3b82f6; font-weight: bold;', '');
    return { payload, fileHandle };
  }
}

// Launch application
window.app = new IronswornApp();
window.onload = () => {
  window.app.init();
};
