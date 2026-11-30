# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Learn to Game**, a top-down, Stardew-style farming game: Phaser 4 + React 19 + Vite + TypeScript. The project owner writes in Lao
and has Claude do the implementation, including maps and pixel art.

`README.md` introduces the game to visitors (the repository is public): keep its features, keys and commands
current. **Pushing to `main` publishes the game** to https://kittisayst.github.io/learn-to-game/ for testers
(`.github/workflows/pages.yml`, which skips the e2e tests, so run them first); their saves live in their browsers and
must keep loading. The project's own docs are `docs/MAPS.md` (maps, tiles,
farming, money, saving) and `art/README.md` (art sources and rebuilding). `docs/adr/` records why the main architectural
choices were made (read before changing them), `docs/plans/` the feature plans. `docs/game/` lists what is in the
game with its numbers (tools and weapons, animals and beasts, combat moves, `skills.md`, and `village.md` for
villagers, guards, pets, gear, barn, seasons and prices); `tests/docs.test.ts` fails when a table there disagrees
with the code, so change both.

## Commands

```bash
npm run dev            # dev server on http://localhost:8080
npm run build          # production build into dist/
npx tsc --noEmit       # typecheck (covers src/ only; Vite does not typecheck)
npm test               # game rules, saves and maps (Node's runner, tests/*.test.ts)
npm run test:e2e       # Playwright, tests/e2e/*.spec.ts (starts its own server on 8081; about 2 minutes)
npm run art -- check   # do the art sources still give what the game uses? (`build <name>` to rebuild)
npm run map:check      # validate maps, tileset order and item icons (add `-- --show` for ASCII maps)
```

`npm test` covers the Phaser-free modules only; scenes and rendering are checked by `test:e2e` and in a browser (see
below). When a change alters HUD text, sprite frame names or what an item needs, update the e2e tests too. Run one
file with `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/save.test.ts`. A new rule belongs in a
pure module with a test; a new saved field must also be listed in `tests/save.test.ts` (a test fails until it is).
Node strips types without checking them, and `tsc` does not cover `tests/`.

`npx eslint` fails (ESLint 9 with only a legacy `.eslintrc.cjs`).

## Architecture

**React shell around a Phaser game.** `App.tsx` renders the canvas (`PhaserGame.tsx`) and `DebugPanel.tsx` (F2).
The two sides talk through `EventBus` (event names: `DebugEvent` in `game/debug/debugStore.ts`, `GameEvent` in
`game/config.ts`) and through module-level stores.

**Scenes** (registered in `game/main.ts`, keys in `config.ts`): `Preloader → MainMenu → Game`. `Game` launches `UI`
(HUD) alongside itself; the menus (`Pause`, `Dialogue`, and those built on `Overlay`: `Shop`, `Smith`, `Quests`,
`LibraryBook`, `Inventory`, `Character`, `Skills`, `Crafting`, `Pets`, `WorldMap`, `Town`, `Book`, `Controls`) pause
`Game`, which also stops the clock because time only advances in `Game.update`. Changing map is `scene.restart({ map, spawn | at })`, so anything that must survive
it cannot live on the scene.

**Lessons** (the point of the game; terms in `CONTEXT.md`, decisions in `docs/adr/0006`-`0008`, reference
`docs/game/learning.md`, which a test keeps in step). Lesson files are `public/lessons/*.json`, loaded by `Preloader`
and treated as untrusted (`learning/lesson.ts`); rules `learning/rules.ts`, progress and rewards `state/learning.ts`
(its own save field). The screens are React (`src/learning/LearningScreen.tsx`) over the paused `Game`: open them with
`Game.openLearning`, which waits for `GameEvent.LearningClosed`. They swallow key presses and clicks so the game does
not hear them. Sleeping restores only part of the energy on purpose. Question and lesson ids are the save keys.

**State** lives in `game/state/` as module singletons (`clock`, `soil`, `nature` = felled trees/rocks, `placed` = chests/sprinklers/fences, `storage` = the maps' storage boxes, `social` = flags and friendship, `animals` = hens, feed and eggs, `upgrades` = tool levels, `collection` = what has been caught, `energy` = strength, `gates` = shut gates, `weather` = today and tomorrow,
`hotbar` = the 36-slot inventory whose first 12 are the hotbar, `wallet`, `progress` = experience and stat points, `health`, `hives` = robbed beehives).
Newer systems (`skills`, `pets`, `livestock`, `equipment`, `house`, `greenhouse`, `guardUpgrades`, `berries`,
`fruitTrees`, `forage`, `quests`, raid victories) have **no field of their own in the save**: they keep their data as
prefixed strings in `social`'s flags (`skill:…`, `pet:…`, `barn:…`, `equip:…`), read by scanning
`social.snapshot()`. Mind this before changing a prefix (it is the save format) or adding a flag per day (they are
never removed). `buffs`, pets' health and `economy` (the shops' NPC-supplied stock) are not saved at all.
Level and what stats are worth are derived (`state/stats.ts`), never stored. While playing, add experience and
spend points through `state/growth.ts`, which also hands over any new energy room.
Maps are static data; everything the player changes is in these stores. `Game` subscribes to `soil` and `nature`
and redraws changed tiles; the HUD reads the others.

**Acting on a tile** is split so rules stay testable:
`systems/ActionSystem.ts` (input, targeting, walk-then-act, applying effects) asks
`systems/Farming.ts` `resolveAction(item, tile)` (pure: returns an `Effect` plus message, changes nothing).
A new interaction usually means a new `Effect`, a rule there, and a case in `ActionSystem.apply`.
`clock.nextDay()` is the one place a day rolls over (crop growth, soil drying, egg laying, regrowth, shipping payout).

**Timed activities** that span frames (fishing, `systems/Fishing.ts`) own their input while active: `Game` and
`ActionSystem` forward clicks and E to it. Keep the rules in a pure module (`systems/Reel.ts`) so they can be tested.

**Dangerous animals** follow the same split: `beasts/species.ts` (data), `beasts/brain.ts` (pure), drawn by
`systems/Beasts.ts`; the player's attacks are `systems/Combat.ts`, poison and angry bees `systems/Wilds.ts`.

**Skills and gating.** `skills/skillTree.ts` (data) and `state/skills.ts` (points, unlocking). Most items, tool tiers
and weapons are locked until their node is unlocked: ask `skills.gateReason(id)` / `canUseItem(id)` wherever a new
way of using or making something is added, and give a new item a node in `unlocksItems` (a test checks this).
[V] skills and [B] buffs run through `systems/Combat.ts`, `state/buffs.ts` and `systems/PlayerAura.ts`.

**Village life.** Guards and goblin raid nights: `guards/guardBrain.ts`, `guards/raid.ts` (pure), `systems/Guards.ts`;
defenses `systems/Defenses.ts`. Pets: `pets/petBrain.ts`, `state/pets.ts`, `systems/PetCompanion.ts`. Barn cows and
sheep: `state/livestock.ts`, `systems/Livestock.ts`. Villagers' own work (farming, foraging, hunting) is under
`npcs/` and feeds the shops through `state/economy.ts`. Seasons (14 days) are derived from the day
(`state/seasons.ts`).

**Wild creatures** are not state: `critters/species.ts` (data) and `critters/brain.ts` (pure, testable under Node)
drive `systems/Critters.ts`; habitats come from `Level.habitats()`.

**Feedback.** `audio/sfx.ts` synthesizes sounds with WebAudio (a few are recordings in `public/assets/audio`, see `docs/credits.md`; `renderSound` also works on an
`OfflineAudioContext` to measure levels). `systems/Effects.ts` is cosmetic only. Tool effects are applied when the
swing lands (`IMPACT_AT`), not on click, so a test must step past `useMs`.
The item in hand is drawn by `systems/HeldItem.ts` from `entities/held.ts` (pure: position, mirroring and
behind/in front per facing); it hides while the player is locked or fishing.

**Villagers.** Defined with daily schedules in `npcs/npcs.ts` and moved by `systems/Villagers.ts` (maps don't list them); `dialogue/runner.ts` (pure) walks the JSON graphs and
reaches the game only through its `World` interface (`dialogue/world.ts`). All text is string ids.

**World.** `world/MapData.ts` parses and validates `maps/*.json` (shared with the Node checker), `world/maps.ts`
loads them via `import.meta.glob`, `world/Level.ts` turns one into tile layers and is also the pathfinding grid.
Depths: ground, soil, crops, objects < player (10) < tile highlight (11) < `above` layer (30) < night (35).
Anything that should stay bright after dark must sit above 35.

**Saving** (`state/save.ts`): one `localStorage` slot, autosaved by `Game`. To persist something new: add it to
`SaveData`, `write`, `parseSave`, `load` and `startNew`, give the store `restore`/`reset`, bump `VERSION` and
upgrade older versions in `parseSave` (players have existing saves). Stored data is validated as untrusted.
`soil.restore` does not notify listeners, so restart the scene after loading.

**Registries that must stay in step** (tiles and item icons are checked by `map:check`):

| Code | Art source → built file in `public/assets/` |
|---|---|
| `TILES` in `world/tiles.ts` (order = tile id; only append) | `art/tiles.px.js` → `tiles.png`, `tiles.json` |
| `ITEMS` in `items/items.ts` (id = icon frame name) | `art/items.px.js` → `items.png`, `items.json` |
| `entities/playerSprite.ts` (frame names) | `scripts/build-player-atlas.py` → `player.png`, `player.json` |

Art drawn as code is built with `pxl` from `../ai-assets/claude-pxl`, a sibling folder outside this repo. Edit the
`.px.js` source and run `npm run art -- build <name>` (Python with Pillow); **never copy `art/out/` by hand**, and run
`npm run art -- check` before committing art. Some frames are images kept in `art/imported/` and win over code of the
same name, and some pictures have no source at all: `art/README.md` lists both.

## Conventions

- Code that Node can run (`config.ts`, `items/`, `state/` except the HUD's `hotbarLayout.ts`, `world/MapData.ts`,
  `world/tiles.ts`, the pure `systems/`) must not import Phaser, and its relative value imports need the `.ts`
  extension. Node only strips types, so no `constructor (private x)` parameter properties or enums there.
- Allman braces, 4-space indent, CRLF (`.editorconfig`).
- `Game` removes its `EventBus` and store subscriptions on `shutdown`; `window`/`document` listeners also on
  `destroy`, because destroying the whole game (React remount) does not fire `shutdown`.
- For fades that must not be dropped while another fade runs, use `camera.fade(..., true)`, and hold input with the
  `busy` flag in `Game`.
- HUD elements over the world must be excluded from world input (see `isOverHotbar`).

## Checking in a browser

Dev builds expose the Phaser game as `window.__game`. In a hidden or background pane `requestAnimationFrame` is
throttled, so drive frames yourself: `g.step((t += 16.67), 16.67)`. Synthetic mouse events must be dispatched on
`g.input.mouse.target` (StrictMode can leave a second canvas), and synthetic key events need `keyCode` for
`keydown-X` handlers. The save is `localStorage['top-down-farm.save']`; the debug panel can skip days, teleport,
give any item and money, and start a new game. The panel is currently part of production builds too.
