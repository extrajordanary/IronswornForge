// App entry point: IronswornApp wires up DataManager + StoryTeller (the
// primary controller), plus the bootstrap. RulesetManager/WorldManager/
// CampaignManager are no longer constructed here - StoryTeller doesn't rely
// on them. Depends on data_helpers.js, character_manager.js, and
// campaign_and_vow.js (for VowManager, via StoryTeller) being loaded first.

class IronswornApp {
  constructor() {
    this.dataManager = new DataManager('ironsworn_engine_data_v2');
    this.storyteller = new StoryTeller(this.dataManager);
  }

  async init() {
    await this.dataManager.init();
    console.log('%c🚀 Ironsworn Data Engine Initialized Successfully!', 'color: #10b981; font-weight: bold; font-size: 14px;');
    this.help();
  }

  help() {
    console.group('%c Ironsworn Core Engine Root Help', 'color: #38bdf8; font-weight: bold; font-size: 14px;');
    console.log('%capp.storyteller', 'color: #8b5cf6; font-weight: bold;', '- Primary controller: stories, narration, moves, characters, vows (see app.listAllMethods())');
    console.log('%capp.dataManager', 'color: #38bdf8; font-weight: bold;', '- The only interface to load/save/persist data (moves, assets, oracles, truths, regions, creatures, characters, vows, narrations, events)');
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
      { name: 'app.dataManager (DataManager)', ref: this.dataManager },
      { name: 'app.storyteller (StoryTeller)', ref: this.storyteller },
      { name: 'app.storyteller.characterManager (CharacterManager)', ref: this.storyteller?.characterManager },
      { name: 'app.storyteller.vowManager (VowManager)', ref: this.storyteller?.vowManager }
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
    this.dataManager.clear();
    console.log('%c🗑️ Cleared all stored data. Reloading page...', 'color: #ef4444; font-weight: bold;');
    location.reload();
  }

  async save() {
    return await this.dataManager.saveToFile();
  }

  async load() {
    return await this.dataManager.loadFromFile();
  }
}

// Launch application
window.app = new IronswornApp();
window.onload = () => {
  window.app.init();
};
