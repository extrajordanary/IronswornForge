// Campaign & Vow managers: campaigns bind a ruleset + world setting and
// resolve their active content; vows track progress against a campaign.
// Depends on data_helpers.js (Table, Database), rules_and_world.js
// (RulesetManager, WorldManager), and character_manager.js (CharacterManager)
// being loaded first.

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
    console.log('%c.getCampaignCreatures / getCampaignCreature(campaignIdOrName, [creatureId])', 'color: #10b981; font-weight: bold;', '- Resolves active creature(s) for the campaign\'s world setting');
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
      getCreatures: () => self.getCampaignCreatures(campaign._id),
      getCreature: (creatureId) => self.getCampaignCreature(campaign._id, creatureId),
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

  getCampaignCreatures(campaignIdOrName) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return {};
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world) return {};
    const activeCreatures = {};
    for (const id of world.creatures || []) {
      if (this.database.data.creatures?.[id]) activeCreatures[id] = this.database.data.creatures[id];
    }
    return activeCreatures;
  }

  getCampaignCreature(campaignIdOrName, creatureId) {
    const campaign = this.getCampaign(campaignIdOrName);
    if (!campaign) {
      console.error(`❌ Campaign "${campaignIdOrName}" not found.`);
      return null;
    }
    const world = this.worldManager.getWorldSettings(campaign.worldId) || this.worldManager.getWorldSettings('ironsworn-core-world');
    if (!world?.creatures?.includes(creatureId)) {
      console.error(`❌ Creature "${creatureId}" is not active in campaign world setting "${campaign.worldId}".`);
      return null;
    }
    return this.database.data.creatures?.[creatureId] || null;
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
  constructor(dataManager, campaignManager = null, characterManager = null) {
    this.dataManager = dataManager;
    this.campaignManager = campaignManager;
    this.characterManager = characterManager;

    this.vows = new Table(() => this.dataManager.data, 'vows', {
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
    this.dataManager.persist();

    console.log(`✨ Swore Vow [%c${newVow._id}%c] "${newVow.name}" (Rank: ${newVow.rank}, Players: ${newVow.characterIds.length})`, 'color: #8b5cf6; font-weight: bold;', '');
    return this.getVow(newVow._id);
  }

  updateVow(vowId, field, value) {
    const vow = this.dataManager.data.vows?.[vowId];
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

    this.dataManager.persist();
    console.log(`📝 Updated "%c${field}%c" to "${value}" on Vow [%c${vowId}%c]`, 'color: #38bdf8;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  markProgress(vowId, steps = 1) {
    const vow = this.dataManager.data.vows?.[vowId];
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
    this.dataManager.persist();

    const boxes = Math.floor(newTicks / 4);
    console.log(`⚔️ Marked progress on Vow [%c${vowId}%c]: +${addedTicks} ticks -> ${newTicks}/40 ticks (${boxes}/10 boxes)`, 'color: #10b981; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  setTicks(vowId, amount) {
    const vow = this.dataManager.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    const clamped = Math.max(0, Math.min(40, Number(amount) || 0));
    vow.ticks = clamped;
    this.dataManager.persist();

    console.log(`🔋 Set Vow [%c${vowId}%c] progress to ${clamped}/40 ticks (${Math.floor(clamped / 4)}/10 boxes)`, 'color: #38bdf8;', '');
    return this.getVow(vowId);
  }

  fulfillVow(vowId) {
    const vow = this.dataManager.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.status = 'fulfilled';
    vow.fulfilledAt = new Date().toISOString();
    this.dataManager.persist();

    console.log(`🏆 Vow [%c${vowId}%c] FULFILLED! Sworn oath satisfied.`, 'color: #f59e0b; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  forsakeVow(vowId) {
    const vow = this.dataManager.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.status = 'forsaken';
    vow.forsakenAt = new Date().toISOString();
    this.dataManager.persist();

    console.log(`💀 Vow [%c${vowId}%c] FORSAKEN! Pay the Price.`, 'color: #ef4444; font-weight: bold;', '');
    return this.getVow(vowId);
  }

  addPlayer(vowId, characterIdOrName) {
    const vow = this.dataManager.data.vows?.[vowId];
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
    this.dataManager.persist();

    console.log(`👤 Linked Player [%c${charId}%c] to Vow "%c${vow.name}%c"`, 'color: #10b981;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  asPlayer(vowId, characterIdOrName) {
    return this.addPlayer(vowId, characterIdOrName);
  }

  removePlayer(vowId, characterIdOrName) {
    const vow = this.dataManager.data.vows?.[vowId];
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
    this.dataManager.persist();

    console.log(`👤 Unlinked Player [%c${charId}%c] from Vow "%c${vow.name}%c"`, 'color: #ef4444;', '', 'color: #8b5cf6;', '');
    return this.getVow(vowId);
  }

  deleteVow(vowId) {
    const vow = this.dataManager.data.vows?.[vowId];
    if (!vow) {
      console.error(`❌ Vow "${vowId}" not found.`);
      return null;
    }

    vow.isDeleted = true;
    vow.deletedAt = new Date().toISOString();
    vow.deletedBy = "admin";

    this.dataManager.persist();
    console.log(`🗑️ Soft deleted Vow [%c${vowId}%c]`, 'color: #ef4444;', '');
    return vow;
  }
}
