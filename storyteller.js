// StoryTeller: the primary controller for the app, replacing CampaignManager's
// (and RulesetManager's/WorldManager's) role. campaign_and_vow.js's
// CampaignManager and rules_and_world.js's RulesetManager/WorldManager are
// untouched and still available in the codebase, but IronswornApp no longer
// constructs them - StoryTeller doesn't call into them. CharacterManager and
// VowManager ARE reused (constructed internally below, see makeMove for
// VowManager) rather than reimplemented.
//
// SKELETON ONLY - every method below is a stub with a TODO note describing my
// current understanding, not final logic. Method/property names are exact per
// the original outline (camelCased) - not placeholders, don't rename them
// without saying so first.
//
// Depends on data_helpers.js (Table, DataManager), character_manager.js
// (CharacterManager), and campaign_and_vow.js (VowManager) being loaded first.

class StoryTeller {
  constructor(dataManager) {
    this.dataManager = dataManager;

    // Constructed internally rather than passed in - IronswornApp's
    // constructor now only makes DataManager + StoryTeller, so StoryTeller
    // owns its own CharacterManager/VowManager instances. No CampaignManager
    // involved (VowManager's campaignManager param is left null).
    this.characterManager = new CharacterManager(dataManager);
    this.vowManager = new VowManager(dataManager, null, this.characterManager);

    // TODO (open question, not a decision): no RulesetManager/WorldManager
    // here either - they're no longer constructed anywhere in the app. Per
    // the relational data model (save_file is a flat list of entity IDs;
    // active_story only fully hydrates the specific referenced entities when
    // a story is opened), StoryTeller likely never needs *live* ruleset/world
    // access - only a one-time read of dataManager.data at openStory() time.
    // Flagging in case that assumption is wrong.

    // Flat dict of story manifests - same shape class as CampaignManager's
    // this.campaigns / RulesetManager's this.rulesets (plain top-level
    // manifest dict, not Table-backed). Per the outline's save_file:
    // { id, name, teaser, moveIds[], assetIds[], oracleIds[], truthIds[],
    //   activeTruthIds[], regionIds[], characterIds[], creatureIds[],
    //   placeIds[], vowIds[], narrationIds[], eventIds[] }
    // TODO: confirm field names (camelCased from the outline's snake_case).
    this.stories = {};

    // The currently-opened story's hydrated data - only the entities actually
    // referenced by the open story's *Ids arrays, copied out of
    // dataManager.data at openStory() time. Never a live view into
    // the full database - this is the one place that distinction matters.
    // TODO: exact shape TBD; outline calls this "active_story".
    this.activeStory = null;

    // narrations/events are new entity types, Table-backed like everything
    // else (added to Database's schema in data_helpers.js). NOTE: named
    // *Table here, not this.narrations/this.events - the outline also wants
    // "narrations"/"events" as quick-access getters proxying the open story
    // (see below), and a class can't have both an own-property assignment
    // and a getter of the same name. Flagging this naming collision rather
    // than silently picking one - let me know if you want it resolved
    // differently.
    this.narrationsTable = new Table(() => this.dataManager.data, 'narrations', {
      label: 'Narration', defaultName: 'New Narration',
      // TODO: shape per outline comment - "new object type with id,
      // created_at, type, text". validFields/applyField not decided yet.
      buildDefaults: (data) => ({
        type: data.type || 'narration',
        text: data.text || '',
        createdAt: new Date().toISOString()
      })
    });

    this.eventsTable = new Table(() => this.dataManager.data, 'events', {
      label: 'Event', defaultName: 'New Event',
      // TODO: event shape is much less defined in the outline than narration
      // - logEvent(data) suggests a flexible passthrough (move made, dice
      // result, stat changes, etc). Revisit once makeMove's shape is settled.
      buildDefaults: (data) => ({
        ...data,
        createdAt: new Date().toISOString()
      })
    });
  }

  // --- Story lifecycle ---

  newStory(data) {
    // TODO: creates a new story manifest from a template (outline: "not yet
    // saved" - builds the in-memory this.stories[id] entry but doesn't
    // necessarily persist until saveStory() is called). Needs an id scheme -
    // possibly the same custom/<type>/<slug>_<timestamp> pattern Table.create
    // uses (data_helpers.js), even though stories aren't Table-backed.
  }

  openStory(idOrName) {
    // TODO: loads a story's save_file (the flat *Ids arrays) and hydrates
    // this.activeStory with the FULL entity data for only those referenced
    // IDs, read out of dataManager.data - not a live reference. This
    // is the one place StoryTeller reads from the database at all.
  }

  saveStory(idOrName) {
    // TODO: persists the current story back to storage. Unclear yet whether
    // this writes activeStory's hydrated copies anywhere or only the *Ids
    // lists + story metadata - save_file is described as ids-only, so
    // probably just the id lists.
  }

  finishStory(idOrName) {
    // TODO: sets the story to read-only mode. Needs a flag on the story
    // manifest (e.g. isFinished) that every mutating method here checks.
  }

  // --- Universe / truths ---

  editUniverse() {
    // TODO: the outline itself is unsure here ("?maybe via a UniverseManager
    // that specializes in adding/removing from the story, and
    // cloning/editing"). Not committing to a design - flagging for
    // discussion before writing anything real.
  }

  updateActiveTruths() {
    // TODO: tracks which truth options are active for the open story.
  }

  // --- Quick-access properties: read from the currently-opened/hydrated
  // story only (this.activeStory) - null if no story is open. Never a live
  // database view. ---

  get names() {
    // TODO: outline literally says "names" (plural) here but every other
    // reference to the story's name is singular ("active_story.name") -
    // flagging in case this is a typo for `name`, using the literal outline
    // name for now since exact naming was called out as important.
    return null;
  }

  get teaser() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get moves() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get assets() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get oracles() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get truths() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get regions() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get activeTruths() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get creatures() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get places() {
    // TODO: quick access via this.activeStory, otherwise null.
    return null;
  }

  get vows() {
    // TODO: quick access via this.activeStory, otherwise null. Read-only view
    // - actual vow mutation still goes through this.vowManager (e.g. from
    // makeMove), never reimplemented here.
    return null;
  }

  get narrations() {
    // TODO: quick access via this.activeStory, otherwise null. See the
    // constructor note above re: this vs. this.narrationsTable.
    return null;
  }

  get events() {
    // TODO: quick access via this.activeStory, otherwise null. See the
    // constructor note above re: this vs. this.eventsTable.
    return null;
  }

  // characters: per the outline, this is "prob CharacterManager" - i.e. these
  // sub-methods likely just delegate straight to this.characterManager
  // (existing methods from character_manager.js) rather than being
  // reimplemented here.
  characters = {
    list: () => {
      // TODO: probably this.characterManager.getAllCharacters(), scoped to
      // the open story's characterIds.
    },
    view: (characterId) => {
      // TODO: probably this.characterManager.getCharacter(characterId).
    },
    addAsset: (characterId, assetId) => {
      // TODO: no equivalent method exists on CharacterManager yet - assets
      // aren't currently attached to characters anywhere in the engine, this
      // may be new ground, not a delegation.
    },
    removeAsset: (characterId, assetId) => {
      // TODO: same as addAsset - likely new, not an existing delegation.
    },
    updateAsset: (characterId, assetId, data) => {
      // TODO: same as addAsset - likely new, not an existing delegation.
    }
  };

  // --- Moves ---

  previewMove(moveId, playerId = null) {
    // TODO: return the move's card details (trigger/outcomes text). If
    // playerId is given, also preview the math (stat + bonus) without rolling
    // any dice - i.e. call into a DiceAndOutcomeManager-shaped calculation
    // without actually rolling.
  }

  makeMove(moveId, playerId) {
    // TODO: intended flow - look up the move, look up the player's relevant
    // stat via this.characterManager, resolve via a DiceAndOutcomeManager
    // instance (rollAction/rollChallenge/resolveMove), log the full outcome
    // via this.logEvent(...), and apply any resulting effects (stat/meter
    // changes via this.characterManager, vow progress via this.vowManager -
    // reusing markProgress etc., never reimplementing tick/rank math here).
  }

  // --- Narration / events ---

  newNarration(data) {
    // TODO: thin wrapper over this.narrationsTable.create(data).
  }

  editNarration(id, field, value) {
    // TODO: thin wrapper over this.narrationsTable.update(id, field, value).
  }

  deleteNarration(id) {
    // TODO: thin wrapper over this.narrationsTable.softDelete(id).
  }

  logEvent(data) {
    // TODO: thin wrapper over this.eventsTable.create(data).
  }
}
