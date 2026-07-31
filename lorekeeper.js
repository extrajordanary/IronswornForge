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

    // Every Table instance (characters, vows, narrations, events, stories) is
    // created here, keyed by entity type - this is the one place that knows
    // what each entity type looks like (character stats/meters, vow rank
    // rules, etc). CharacterManager/VowManager/StoryTeller just read/write
    // through loreKeeper.tables.<type> - they don't define or construct tables.
    this.tables = {
      characters: new Table(() => this.data, 'characters', {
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
      // Matches StoryTeller.activeStory's shape (see storyteller.js);
      // newStory()/openStory()/saveStory() are still TODO stubs, this just
      // gives them a real place to read/write once implemented.
      stories: new Table(() => this.data, 'stories', {
        label: 'Story', defaultName: 'New Story',
        buildDefaults: (data) => ({
          teaser: data.teaser || '',
          moveIds: data.moveIds || [],
          assetIds: data.assetIds || [],
          oracleIds: data.oracleIds || [],
          truthIds: data.truthIds || [],
          activeTruthIds: data.activeTruthIds || [],
          regionIds: data.regionIds || [],
          creatureIds: data.creatureIds || [],
          placeIds: data.placeIds || [],
          vowIds: data.vowIds || [],
          narrationIds: data.narrationIds || [],
          eventIds: data.eventIds || []
        })
      })
    };
  }

  get data() {
    return this.database.data;
  }

  // Filters data[type] down to just the given ids - computed live on every
  // call, never cached, so it can never go stale after a mutation elsewhere.
  getData(type, ids) {
    const source = this.data[type] || {};
    const result = {};
    for (const id of ids || []) {
      if (source[id]) result[id] = source[id];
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

  // Thin pass-through - the dump's shape lives on Database.exportDump(),
  // the write-to-disk mechanics live on FileSystemAdapter.saveToFile().
  async saveToFile() {
    if (!this.data) {
      console.error(`❌ No database data found to save.`);
      return null;
    }

    const dump = this.database.exportDump();
    this.activeFileHandle = await this.fs.saveToFile(dump, this.activeFileHandle);
    return { dump, fileHandle: this.activeFileHandle };
  }

  // Thin pass-through - reading the file lives on FileSystemAdapter, applying
  // it to the in-memory/localStorage state lives on Database.importDump().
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
