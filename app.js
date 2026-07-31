// App entry point: IronswornApp wires up Database and all managers, plus
// the bootstrap. Depends on data_helpers.js, rules_and_world.js,
// character_manager.js, and campaign_and_vow.js being loaded first.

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
    console.log('%capp.world.help()', 'color: #ec4899; font-weight: bold;', '- World Settings, Truths, Regions, Places, Creatures API');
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
