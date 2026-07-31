// Character manager: character sheets, stats, meters, debilities, XP.
// Depends on data_helpers.js (Table, DataManager) being loaded first.

class CharacterManager {
  constructor(dataManager, campaignManager = null) {
    this.dataManager = dataManager;
    this.campaignManager = campaignManager;

    this.characters = new Table(() => this.dataManager.data, 'characters', {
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
    this.dataManager.persist();

    console.log(`✨ Created Character [%c${newCharacter._id}%c] "${newCharacter.name}" in storage`, 'color: #10b981;', '');

    if (campaignIdOrName && this.campaignManager) {
      this.campaignManager.addCharacterToCampaign(campaignIdOrName, newCharacter._id);
    }

    return this.getCharacter(newCharacter._id);
  }

  deleteCharacter(characterId) {
    const character = this.characters.softDelete(characterId);
    if (!character) return null;
    this.dataManager.persist();
    return character;
  }

  updateCharacter(characterId, field, value) {
    const character = this.dataManager.data.characters?.[characterId];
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

    this.dataManager.persist();
    console.log(`📝 Updated "%c${field}%c" on Character [%c${characterId}%c]`, 'color: #38bdf8; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  updateStat(characterId, statName, newValue) {
    const character = this.dataManager.data.characters?.[characterId];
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
    this.dataManager.persist();
    console.log(`📊 Updated stat "%c${cleanStat}%c" to %c${numVal}%c on Character [%c${characterId}%c]`, 'color: #38bdf8;', '', 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  setMeter(characterId, meterName, value) {
    const character = this.dataManager.data.characters?.[characterId];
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
    this.dataManager.persist();
    console.log(`🔋 Meter "%c${cleanMeter}%c" set to %c${clamped}%c (${clamped}/${max}) on Character [%c${characterId}%c]`, 'color: #38bdf8;', '', 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  increaseHealth(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'health', (char.meters.health.current || 0) + Number(amount));
  }

  decreaseHealth(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'health', (char.meters.health.current || 0) - Number(amount));
  }

  increaseSpirit(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'spirit', (char.meters.spirit.current || 0) + Number(amount));
  }

  decreaseSpirit(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'spirit', (char.meters.spirit.current || 0) - Number(amount));
  }

  increaseSupply(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'supply', (char.meters.supply.current || 0) + Number(amount));
  }

  decreaseSupply(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'supply', (char.meters.supply.current || 0) - Number(amount));
  }

  increaseMomentum(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'momentum', (char.meters.momentum.current || 0) + Number(amount));
  }

  decreaseMomentum(characterId, amount = 1) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    return this.setMeter(characterId, 'momentum', (char.meters.momentum.current || 0) - Number(amount));
  }

  resetMomentum(characterId) {
    const char = this.dataManager.data.characters?.[characterId];
    if (!char) return null;
    const resetVal = char.meters.momentum.reset ?? 2;
    return this.setMeter(characterId, 'momentum', resetVal);
  }

  applyDebility(characterId, debilityName) {
    const character = this.dataManager.data.characters?.[characterId];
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
    this.dataManager.persist();
    console.log(`⚠️ Applied debility "%c${cleanDebility}%c" to Character [%c${characterId}%c]`, 'color: #ef4444; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  removeDebility(characterId, debilityName) {
    const character = this.dataManager.data.characters?.[characterId];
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
    this.dataManager.persist();
    console.log(`✨ Cleared debility "%c${cleanDebility}%c" from Character [%c${characterId}%c]`, 'color: #10b981; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  addExperience(characterId, amount = 1) {
    const character = this.dataManager.data.characters?.[characterId];
    if (!character) {
      console.error(`❌ Character "${characterId}" not found.`);
      return null;
    }

    const qty = Math.max(0, Number(amount) || 0);
    character.experience.earned = (character.experience.earned || 0) + qty;
    this.dataManager.persist();
    console.log(`⭐ Added %c${qty}%c XP earned (Total Earned: ${character.experience.earned}) to Character [%c${characterId}%c]`, 'color: #f59e0b; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }

  spendExperience(characterId, amount = 1) {
    const character = this.dataManager.data.characters?.[characterId];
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
    this.dataManager.persist();
    console.log(`🌟 Spent %c${qty}%c XP (Total Spent: ${character.experience.spent}/${earned}) on Character [%c${characterId}%c]`, 'color: #38bdf8; font-weight: bold;', '', 'color: #10b981;', '');
    return this.getCharacter(characterId);
  }
}


  // // characters: per the outline, this is "prob CharacterManager" - i.e. these
  // // sub-methods likely just delegate straight to this.characterManager
  // // (existing methods from character_manager.js) rather than being
  // // reimplemented here.
  // characters = {
  //   list: () => {
  //     // TODO: probably this.characterManager.getAllCharacters(), scoped to
  //     // the open story's characterIds.
  //   },
  //   view: (characterId) => {
  //     // TODO: probably this.characterManager.getCharacter(characterId).
  //   },
  //   addAsset: (characterId, assetId) => {
  //     // TODO: no equivalent method exists on CharacterManager yet - assets
  //     // aren't currently attached to characters anywhere in the engine, this
  //     // may be new ground, not a delegation.
  //   },
  //   removeAsset: (characterId, assetId) => {
  //     // TODO: same as addAsset - likely new, not an existing delegation.
  //   },
  //   updateAsset: (characterId, assetId, data) => {
  //     // TODO: same as addAsset - likely new, not an existing delegation.
  //   }
  // };