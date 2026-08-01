// LoreKeeper: the only interface other controllers (CharacterManager,
// VowManager, StoryTeller, IronswornApp) should use to load or save data -
// to LocalStorage or to a file - or access the database. LocalStorageAdapter,
// Database, and FileSystemAdapter are still separate classes internally
// (data_helpers.js), but nothing outside this class should reach into
// loreKeeper.storage, loreKeeper.database, or loreKeeper.fs directly - go
// through the methods below instead.
//
// Depends on data_helpers.js (LocalStorageAdapter, Table, Database,
// FileSystemAdapter) being loaded first.

class LoreKeeper {
  constructor(storageKey) {
    this.storage = new LocalStorageAdapter(storageKey);
    this.database = new Database(this.storage);
    this.fs = new FileSystemAdapter();
    this.activeFileHandle = null;

    // Table instances (characters, vows, narrations, events, stories) are
    // constructed on Database, not here - LoreKeeper just exposes them so
    // CharacterManager/VowManager/StoryTeller can keep reading/writing
    // through loreKeeper.tables.<type> without knowing Database owns them.
    this.tables = this.database.tables;
  }

  get data() {
    return this.database.data;
  }

  get stories() {
    return this.database.data.stories;
  }

  // Filters data[type] down to just the given ids - computed live on every
  // call, never cached, so it can never go stale after a mutation elsewhere.
  getData(type, ids) {
    if (type === 'activeTruths') return this._getActiveTruths(ids);

    const source = this.data[type] || {};
    const result = {};
    for (const id of ids || []) {
      if (source[id]) result[id] = source[id];
    }
    return result;
  }

  // Resolves StoryTeller.editUniverse()'s activeTruthIds composite ids -
  // "truthId[optionIndex]" (e.g. "ironsworn/truths/cataclysm[0]") - against
  // the truths collection. Keyed by 'activeTruths' rather than 'truths'
  // since these ids need this different parsing, not a plain id lookup.
  _getActiveTruths(ids) {
    const source = this.data.truths || {};
    const result = {};
    for (const compositeId of ids || []) {
      // Matches "truthId[optionIndex]", e.g. "ironsworn/truths/cataclysm[0]".
      // match[0] is the whole matched string (unused here); match[1] is
      // everything before "[" (the truth's id); match[2] is the digits
      // inside the brackets (which option was selected).
      const match = String(compositeId).match(/^(.+)\[(\d+)\]$/);
      if (!match) continue;

      const truthId = match[1];
      const optionIndex = Number(match[2]);
      const truth = source[truthId];
      if (!truth) continue;

      result[truthId] = {
        ...truth,
        selectedOptionIndex: optionIndex,
        selectedOption: truth.options?.[optionIndex] ?? null
      };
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
    if (!this.data) {
      console.error(`❌ No database data found to save.`);
      return null;
    }

    const dump = this.database.exportDump();
    this.activeFileHandle = await this.fs.saveToFile(dump, this.activeFileHandle);
    return { dump, fileHandle: this.activeFileHandle };
  }

  async loadFromFile() {
    const result = await this.fs.loadFromFile();
    if (!result) return null;

    this.database.importDump(result.payload);
    this.activeFileHandle = result.fileHandle;

    console.log(`📂 DB restore complete!`);
    console.log(`💡 Type %capp.help()%c to view available options.`, 'color: #3b82f6; font-weight: bold;', '');
    return result;
  }
}
