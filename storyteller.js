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
    // else (added to Database's schema in data_helpers.js). Registered via
    // dataManager.registerTable() rather than `new Table(...)` directly -
    // DataManager owns every Table instance (see data_helpers.js), so this
    // is the only place the entity shape gets defined; the instance itself
    // lives in dataManager.tables. NOTE: named *Table here, not
    // this.narrations/this.events - the outline also wants
    // "narrations"/"events" as quick-access getters proxying the open story
    // (see below), and a class can't have both an own-property assignment
    // and a getter of the same name. Flagging this naming collision rather
    // than silently picking one - let me know if you want it resolved
    // differently.
    this.narrationsTable = this.dataManager.registerTable('narrations', {
      label: 'Narration', defaultName: 'New Narration',
      // TODO: shape per outline comment - "new object type with id,
      // created_at, type, text". validFields/applyField not decided yet.
      buildDefaults: (data) => ({
        type: data.type || 'narration',
        text: data.text || '',
        createdAt: new Date().toISOString()
      })
    });

    this.eventsTable = this.dataManager.registerTable('events', {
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
    // TODO: creates a new story from a template - it can be saved, edited,
    // played, or deleted from there. this.activeStory is the relational
    // record itself (ID lists only, no hydrated copies - see the getters
    // below for how content actually gets resolved):
    // activeStory = {
    //     name: "New Story"
    //     teaser: "Adventure and duty call..."
    //     moveIds[] // all core moves, from Ironsworn Rulebook
    //     assetIds[] // all core assets, from Ironsworn Rulebook
    //     oracleIds[] // all core oracles, from Ironsworn Rulebook
    //     truthIds[] // all core truths, from Ironsworn Rulebook
    //     activeTruthIds[] // empty - none selected yet
    //     regionIds[] // all core regions, from Ironsworn Rulebook
    //     creatureIds[] // empty
    //     placeIds[] // empty
    //     vowIds[] // empty
    //     narrationIds[] // empty
    //     eventIds[] // empty
    // }
    // (no characterIds - characters delegates straight to this.characterManager,
    // same as it always has, not scoped per-story right now)
  }

  openStory(idOrName) {
    // TODO: looks up a story (by id or name - shape TBD, no this.stories dict
    // right now, single active story only) and assigns it directly to
    // this.activeStory. No hydration/copying - the getters below resolve
    // content live from dataManager.data each time they're read, so this
    // never goes stale after e.g. makeMove() changes something.
  }

  saveStory(idOrName) {
    // TODO: persists the current story's relational record (id, name, teaser,
    // moveIds[], assetIds[], oracleIds[], truthIds[], activeTruthIds[],
    // regionIds[], creatureIds[], placeIds[], vowIds[], narrationIds[],
    // eventIds[]) back to storage. Since there's no this.stories dict yet,
    // "back to storage" needs a real destination decided before this is
    // implemented for real.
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
    return this.activeStory?.name ?? null;
  }

  get teaser() {
    return this.activeStory?.teaser ?? null;
  }

  get moves() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('moves', this.activeStory.moveIds);
  }

  get assets() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('assets', this.activeStory.assetIds);
  }

  get oracles() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('oracles', this.activeStory.oracleIds);
  }

  get truths() {
    // TODO: exact shape not decided - per todo.md, each entry should also
    // carry whether it's in activeTruthIds, not just which truths are active.
    if (!this.activeStory) return null;
    return this.dataManager.getData('truths', this.activeStory.truthIds);
  }

  get regions() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('regions', this.activeStory.regionIds);
  }

  get activeTruths() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('truths', this.activeStory.activeTruthIds);
  }

  get creatures() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('creatures', this.activeStory.creatureIds);
  }

  get places() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('places', this.activeStory.placeIds);
  }

  get vows() {
    // Read-only view, scoped to this story - actual vow mutation still goes
    // through this.vowManager (e.g. from makeMove), never reimplemented here.
    if (!this.activeStory) return null;
    return this.dataManager.getData('vows', this.activeStory.vowIds);
  }

  get narrations() {
    // narrations/events are per-story, not globally shared like moves/assets/
    // etc., but they still live in dataManager.data (via narrationsTable/
    // eventsTable), so the same getData() used everywhere else applies.
    if (!this.activeStory) return null;
    return this.dataManager.getData('narrations', this.activeStory.narrationIds);
  }

  get events() {
    if (!this.activeStory) return null;
    return this.dataManager.getData('events', this.activeStory.eventIds);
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
