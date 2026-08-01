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
// Depends on data_helpers.js (Table, LoreKeeper), character_manager.js
// (CharacterManager), and campaign_and_vow.js (VowManager) being loaded first.

// editUniverse() field -> loreKeeper.data collection key. Every field here
// takes plain ids that must already exist in the matching collection,
// except activeTruthIds - see editUniverse() for its "truthId[optionIndex]"
// composite id format (only one active option per truth).
const UNIVERSE_FIELDS = {
  moveIds: 'moves',
  assetIds: 'assets',
  oracleIds: 'oracles',
  truthIds: 'truths',
  activeTruthIds: 'truths',
  regionIds: 'regions',
  creatureIds: 'creatures',
  placeIds: 'places'
};

class StoryTeller {
  constructor(loreKeeper) {
    this.loreKeeper = loreKeeper;
    this.characterManager = new CharacterManager(loreKeeper);
    this.activeStory = null;
  }

  // --- Story lifecycle ---

  // Creates a new story from a template - the default shape (ironsworn-
  // classic move/asset/oracle/truth/region ids, empty everything else) lives
  // on the stories Table's buildDefaults (data_helpers.js), not here.
  newStory() {
    this.activeStory = this.loreKeeper.tables.stories.create();
    return this.activeStory;
  }

  listStories() {
    return this.loreKeeper.stories;
  }

  // Looks up a story by id or name and assigns it directly to
  // this.activeStory - no hydration/copying, this.activeStory IS the same
  // object stored in loreKeeper.data.stories, so the getters below (and any
  // in-place edits via editUniverse) never go stale.
  openStory(idOrName) {
    const story = this.loreKeeper.tables.stories.getByIdOrName(idOrName);
    if (!story) {
      console.error(`❌ Story "${idOrName}" not found.`);
      return null;
    }
    this.activeStory = story;
    return this.activeStory;
  }

  // Persists the current story. newStory()/openStory() both point
  // this.activeStory at the same object stored in loreKeeper.data.stories
  // (not a copy), so any edits already live there - this just flushes
  // storage. No args: it can only ever mean "save the active story."
  saveStory() {
    if (!this.activeStory) {
      console.error(`❌ No active story to save.`);
      return null;
    }
    this.loreKeeper.persist();
    return this.activeStory;
  }

  finishStory(idOrName) {
    // ignore this for now
  }

  // --- Universe / truths ---

  // Adds or removes an id from one of the 8 universe-scoped id lists on
  // this.activeStory (see UNIVERSE_FIELDS above). Every field takes a plain
  // id that must already exist in the matching loreKeeper.data collection -
  // except activeTruthIds, which takes a composite "truthId[optionIndex]"
  // id (e.g. "ironsworn/truths/cataclysm[0]") since Ironsworn truths allow
  // only one active option per truth: adding a new option for a truthId
  // that's already active replaces the old entry rather than appending.
  editUniverse(field, action, id) {
    if (!this.activeStory) {
      console.error(`❌ No active story open.`);
      return null;
    }

    const collectionKey = UNIVERSE_FIELDS[field];
    if (!collectionKey) {
      console.error(`❌ Invalid field "${field}". Allowed fields: ${Object.keys(UNIVERSE_FIELDS).join(', ')}`);
      return null;
    }

    if (action !== 'add' && action !== 'remove') {
      console.error(`❌ Invalid action "${action}". Must be "add" or "remove".`);
      return null;
    }

    if (action === 'remove') {
      this.activeStory[field] = this.activeStory[field].filter(existingId => existingId !== id);
      this.loreKeeper.persist();
      return this.activeStory;
    }

    if (field === 'activeTruthIds') {
      const match = String(id).match(/^(.+)\[(\d+)\]$/);
      if (!match) {
        console.error(`❌ activeTruthIds entries must be formatted "truthId[optionIndex]", e.g. "ironsworn/truths/cataclysm[0]".`);
        return null;
      }
      const [, truthId, optionIndexStr] = match;
      const truth = this.loreKeeper.data.truths[truthId];
      if (!truth || !truth.options?.[Number(optionIndexStr)]) {
        console.error(`❌ Truth "${truthId}" option index ${optionIndexStr} not found.`);
        return null;
      }
      // Only one active option per truth - replace any existing entry for this truthId.
      this.activeStory.activeTruthIds = this.activeStory.activeTruthIds.filter(existingId => !existingId.startsWith(`${truthId}[`));
      this.activeStory.activeTruthIds.push(id);
      this.loreKeeper.persist();
      return this.activeStory;
    }

    if (!this.loreKeeper.data[collectionKey]?.[id]) {
      console.error(`❌ "${id}" not found in ${collectionKey}.`);
      return null;
    }
    if (this.activeStory[field].includes(id)) {
      console.warn(`⚠️ "${id}" is already in ${field}.`);
      return this.activeStory;
    }

    this.activeStory[field].push(id);
    this.loreKeeper.persist();
    return this.activeStory;
  }

  // --- Quick-access properties ---

  get name() {
    return this.activeStory?.name ?? null;
  }

  get teaser() {
    return this.activeStory?.teaser ?? null;
  }

  get moves() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('moves', this.activeStory.moveIds);
  }

  get assets() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('assets', this.activeStory.assetIds);
  }

  get oracles() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('oracles', this.activeStory.oracleIds);
  }

  get truths() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('truths', this.activeStory.truthIds);
  }

  get regions() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('regions', this.activeStory.regionIds);
  }

  get activeTruths() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('activeTruths', this.activeStory.activeTruthIds);
  }

  get creatures() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('creatures', this.activeStory.creatureIds);
  }

  get places() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('places', this.activeStory.placeIds);
  }

  // Unlike the other collections, characters aren't tracked via an id list
  // on the story - each character carries its own storyId (see
  // CharacterManager.createCharacter/updateCharacter), so this filters
  // live instead of resolving a fixed id list.
  get characters() {
    if (!this.activeStory) return null;
    const result = {};
    for (const [id, character] of Object.entries(this.characterManager.characters.records)) {
      if (character.storyId === this.activeStory._id) result[id] = character;
    }
    return result;
  }

  get vows() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('vows', this.activeStory.vowIds);
  }

  get narrations() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('narrations', this.activeStory.narrationIds);
  }

  get events() {
    if (!this.activeStory) return null;
    return this.loreKeeper.getData('events', this.activeStory.eventIds);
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
