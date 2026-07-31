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

  newStory() {
    // TODO: creates a new story manifest from a template
    // it can be saved,edited,played, or deleted from there
    // newStory = {
    //     name = "New Story"
    //     teaser = "Adventure and duty call..."
    //     moves{} // hydrate from full db, all from Ironsworn Rulebook
    //     assets{} // hydrate from full db, all from Ironsworn Rulebook
    //     oracles{} // hydrate from full db, all from Ironsworn Rulebook
    //     truths{} // , all from Ironsworn Rulebook, all of them start as inactive
    //     regions{} // hydrate from full db, all from Ironsworn Rulebook
    //     characters{}  // hydrate from full db
    //     creatures{} // empty
    //     places{} // empty
    //     vows{} // empty
    //     narrations{} // empty
    //     events{} // empty
    // }
  }

  openStory(idOrName) {
    // TODO: loads a story's save_file (the flat *Ids arrays) and hydrates
    // this.activeStory with the FULL entity data for only those referenced
    // IDs, read out of dataManager.data - not a live reference. This
    // is the one place StoryTeller reads from the database at all.
    // activeStory = {
    //     name
    //     teaser
    //     moves{} // hydrate from full db
    //     assets{} // hydrate from full db
    //     oracles{} // hydrate from full db
    //     truths{} // must include properties indicating which were in active_truth_ids
    //     regions{} // hydrate from full db
    //     characters{}  // hydrate from full db
    //     creatures{} // hydrate from full db
    //     places{} // hydrate from full db
    //     vows{} // hydrate from full db
    //     narrations{} // hydrate from full db
    //     events{} // hydrate from full db
    // }
  }

  saveStory(idOrName) {
    // TODO: persists the current story back to storage database / Story table. 
    // Per the outline's save_file:
    // { id, name, teaser, moveIds[], assetIds[], oracleIds[], truthIds[],
    //   activeTruthIds[], regionIds[], characterIds[], creatureIds[],
    //   placeIds[], vowIds[], narrationIds[], eventIds[] }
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

  get name() {
    return this.activeStory.name;
  }

  get teaser() {
    return this.activeStory.teaser
  }

  get moves() {
    return this.activeStory.moves
  }

  get assets() {
    return this.activeStory.assets
  }

  get oracles() {
    return this.activeStory.oracles
  }

  get truths() {
    return this.activeStory.truths
  }

  get regions() {
    return this.activeStory.regions
  }

  get activeTruths() {
    return this.activeStory.activeTruths
  }

  get creatures() {
    return this.activeStory.creatures
  }

  get places() {
    return this.activeStory.places
  }

  get vows() {
    return this.activeStory.vows
  }

  get narrations() {
    return this.activeStory.narrations
  }

  get events() {
    return this.activeStory.events
  }


  // --- Moves ---

  previewMove(moveId, playerId = null) {
    // TODO: return the move's card details (trigger/outcomes text). If
    // playerId is given, also preview the math (stat + bonus) without rolling
    // any dice - i.e. call into a DiceAndOutcomeManager-shaped calculation
    // without actually rolling.
  }

  makeMove(moveId, playerId) {
    // TODO: intended flow - look up the move, look up the player's relevant
    // stats, resolve via a DiceAndOutcomeManager
    // instance (rollAction/rollChallenge/resolveMove), log the full outcome
    // via this.logEvent(...), and apply any resulting effects 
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
