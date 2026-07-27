# Ironsworn Data Engine (v11 Architecture)

A headless, browser-console-driven data engine for [Ironsworn](https://www.ironswornrpg.com/). Everything lives in a single file, [ironsworn_headless_engine.html](ironsworn_headless_engine.html), which sets up a global `app` object in the console with full CRUD, soft deletion (`isDeleted`, `deletedAt`, `deletedBy`), and LocalStorage persistence.

## Getting started

1. Open `ironsworn_headless_engine.html` in a browser.
2. Open DevTools (`F12` or `Cmd+Option+I`) and select the **Console** tab.
3. On load, the engine fetches the official `@datasworn/ironsworn-classic` dataset from CDN (or restores it from LocalStorage) and initializes `window.app`.
4. Type `app.help()` to list top-level modules, or `app.listAllMethods()` to print every method (with parameters) across every module.

## Architecture

`app` is an `IronswornApp` instance composed of five managers plus storage/file adapters:

| Module | Class | Responsibility |
|---|---|---|
| `app.rules` | `RulesetManager` | Rulesets, Moves, Assets, Oracles — the Global Library |
| `app.world` | `WorldManager` | World Settings, Truths, Regions, Places, Beings |
| `app.characters` | `CharacterManager` | Character sheets, stats, meters, debilities, XP |
| `app.campaigns` | `CampaignManager` | Campaigns, ruleset/world content resolution, truth selection, character linking |
| `app.vows` | `VowManager` | Vows, ranks, progress ticks, player linking |
| `app.storage` | `StorageAdapter` | LocalStorage read/write/clear |
| `app.fs` | `FileSystemAdapter` | Save/load full DB snapshots to/from disk (`.json`) |

Each manager exposes a `.help()` method (e.g. `app.rules.help()`) that prints its own command reference to the console.

Getters like `getRuleset`, `getCharacter`, `getCampaign`, `getVow`, and `getWorldSettings` return the raw record plus bound convenience methods, so you can chain calls, e.g. `app.vows.getVow('my-vow').markProgress()`.

## App-level methods

- `app.init()` — loads the core dataset and initializes all managers (runs automatically on page load)
- `app.help()` — prints the top-level module directory
- `app.listAllMethods()` — prints every method (with params) on every module
- `app.clearAllData()` — wipes LocalStorage and reloads the page
- `app.save()` — saves a full database snapshot (library, rulesets, world settings, campaigns) to a `.json` file
- `app.load()` — opens a file picker to restore a full DB snapshot from disk

## RulesetManager (`app.rules`)

Manages the Global Library (moves, assets, oracles, truths, regions, places, beings, characters, vows) and ruleset manifests (ID arrays pointing into the library).

- `getRuleset(idOrName)` / `getAllRulesets()`
- `createRuleset(newName, sourceIdOrName)` / `cloneRuleset(sourceIdOrName, newName)`
- `updateRuleset(rulesetIdOrName, field, value)` / `deleteRuleset(rulesetIdOrName)` *(soft delete)*
- `createMove(rulesetIdOrName, data)` / `updateMove(moveId, field, value)` / `deleteMove(moveId)`
- `createAsset(rulesetIdOrName, data)` / `updateAsset(assetId, field, value)` / `deleteAsset(assetId)`
- `createOracle(rulesetIdOrName, data)` / `updateOracle(oracleId, field, value)` / `deleteOracle(oracleId)`
- `addToRuleset(rulesetIdOrName, entityId)` / `removeFromRuleset(rulesetIdOrName, entityId)`
- `clone(rulesetIdOrName, entityId)` — clone a library entity and append it to a ruleset
- `cloneAndReplace(rulesetIdOrName, entityId)` — clone a library entity and replace the original in the ruleset
- `loadCoreDataset()` / `refreshCoreLibrary()` — fetch/refresh the official Datasworn dataset from CDN

Core (non-custom) rulesets and entities are immutable — mutating methods are guarded and will error unless you clone first.

## WorldManager (`app.world`)

Same clone/CRUD/soft-delete pattern as `RulesetManager`, applied to world setting manifests (truths, regions, places, beings).

- `getWorldSettings(idOrName)` / `getAllWorldSettings()`
- `createWorldSettings(newName, sourceIdOrName)` / `cloneWorldSettings(sourceIdOrName, newName)`
- `updateWorldSettings(worldIdOrName, field, value)` / `deleteWorldSettings(worldIdOrName)`
- `createTruth(worldIdOrName, data)` / `updateTruth(truthId, field, value)` / `deleteTruth(truthId)`
- `createRegion(worldIdOrName, data)` / `updateRegion(regionId, field, value)` / `deleteRegion(regionId)`
- `createPlace(worldIdOrName, data)` / `updatePlace(placeId, field, value)` / `deletePlace(placeId)`
- `createBeing(worldIdOrName, data)` / `updateBeing(beingId, field, value)` / `deleteBeing(beingId)`
- `addToWorldSettings(worldIdOrName, entityId)` / `removeFromWorldSettings(worldIdOrName, entityId)`
- `clone(worldIdOrName, entityId)` / `cloneAndReplace(worldIdOrName, entityId)`

## CharacterManager (`app.characters`)

- `getCharacter(idOrName)` / `getAllCharacters()`
- `createCharacter(data, campaignIdOrName)` — optionally links the new character to a campaign
- `updateCharacter(characterId, field, value)` — `name`/`description`
- `updateStat(characterId, statName, newValue)` — `edge`, `heart`, `iron`, `shadow`, `wits`
- `increaseHealth` / `decreaseHealth(characterId, amount)`
- `increaseSpirit` / `decreaseSpirit(characterId, amount)`
- `increaseSupply` / `decreaseSupply(characterId, amount)`
- `increaseMomentum` / `decreaseMomentum(characterId, amount)`
- `resetMomentum(characterId)`
- `applyDebility` / `removeDebility(characterId, debilityName)`
- `addExperience` / `spendExperience(characterId, amount)`
- `deleteCharacter(characterId)` *(soft delete)*

## CampaignManager (`app.campaigns`)

Binds a ruleset and world setting together, links characters, and resolves active content for the campaign.

- `getCampaign(idOrName)` / `getAllCampaigns()`
- `createCampaign(data)` — bound to a ruleset & world setting
- `updateCampaign(campaignId, field, value)` — `name`, `description`, `rulesetId`, `worldId`
- `addCharacterToCampaign` / `removeCharacterFromCampaign(campaignIdOrName, characterIdOrName)`
- `getCampaignMoves` / `getCampaignMove(campaignIdOrName, [moveId])`
- `getCampaignAssets` / `getCampaignAsset(campaignIdOrName, [assetId])`
- `getCampaignOracles` / `getCampaignOracle(campaignIdOrName, [oracleId])`
- `getCampaignTruths` / `getCampaignTruth(campaignIdOrName, [truthId])`
- `getCampaignRegions` / `getCampaignRegion(campaignIdOrName, [regionId])`
- `getCampaignPlaces` / `getCampaignPlace(campaignIdOrName, [placeId])`
- `getCampaignBeings` / `getCampaignBeing(campaignIdOrName, [beingId])`
- `selectTruth(campaignIdOrName, truthId, optionIdOrText)` — records the chosen truth option (pass `null` to clear)
- `getSelectedTruths(campaignIdOrName)` — summary of active truth categories and selections
- `deleteCampaign(campaignId)` *(soft delete)*

## VowManager (`app.vows`)

- `getVow(idOrName)` / `getAllVows(campaignIdFilter)`
- `createVow(campaignIdOrName, data, characterIds)` — linked to a campaign and zero or more players
- `updateVow(vowId, field, value)` — `name`, `description`, `rank`
- `markProgress(vowId, steps)` — advances ticks by rank (Troublesome +12, Dangerous +8, Formidable +4, Extreme +2, Epic +1)
- `setTicks(vowId, amount)` — sets ticks directly (0–40)
- `fulfillVow(vowId)` / `forsakeVow(vowId)`
- `addPlayer` / `asPlayer(vowId, characterIdOrName)` / `removePlayer(vowId, characterIdOrName)`
- `deleteVow(vowId)` *(soft delete)*
