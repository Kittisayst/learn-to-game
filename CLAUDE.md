# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A top-down, Stardew-style farming game: Phaser 4 + React 19 + Vite + TypeScript. The project owner writes in Lao
and has Claude do the implementation, including maps and pixel art.

`README.md` is still the upstream Phaser React template. The project's own docs are `docs/MAPS.md` (maps, tiles,
farming, money, saving) and `art/README.md` (art sources and rebuilding). `docs/adr/` records why the main architectural
choices were made (read before changing them), `docs/plans/` the feature plans. `docs/game/` lists the tools and the
animals with their numbers; `tests/docs.test.ts` fails when a table there disagrees with the code, so change both.

## Commands

```bash
npm run dev-nolog      # dev server on http://localhost:8080
npm run build-nolog    # production build into dist/
npx tsc --noEmit       # typecheck (covers src/ only; Vite does not typecheck)
npm test               # game rules, saves and maps (Node's runner, tests/*.test.ts)
npm run map:check      # validate maps, tileset order and item icons (add `-- --show` for ASCII maps)
```

Use the `-nolog` scripts: plain `dev` / `build` also run `log.js`, which calls an external server.

`npm test` covers the Phaser-free modules only; scenes and rendering are checked in a browser (see below). Run one
file with `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/save.test.ts`. A new rule belongs in a
pure module with a test; a new saved field must also be listed in `tests/save.test.ts` (a test fails until it is).
Node strips types without checking them, and `tsc` does not cover `tests/`.

`npx eslint` fails (ESLint 9 with only a legacy `.eslintrc.cjs`).

## Architecture

**React shell around a Phaser game.** `App.tsx` renders the canvas (`PhaserGame.tsx`) and `DebugPanel.tsx` (F2).
The two sides talk through `EventBus` (event names: `DebugEvent` in `game/debug/debugStore.ts`, `GameEvent` in
`game/config.ts`) and through module-level stores.

**Scenes** (registered in `game/main.ts`, keys in `config.ts`): `Preloader → MainMenu → Game`. `Game` launches `UI`
(HUD) alongside itself; `Pause`, `Shop`, `Dialogue`, `Inventory` and `Crafting` are overlays that pause `Game`, which also stops the clock because time
only advances in `Game.update`. Changing map is `scene.restart({ map, spawn | at })`, so anything that must survive
it cannot live on the scene.

**State** lives in `game/state/` as module singletons (`clock`, `soil`, `nature` = felled trees/rocks, `placed` = chests/sprinklers/fences, `storage` = the maps' storage boxes, `social` = flags and friendship, `animals` = hens, feed and eggs, `upgrades` = tool levels, `collection` = what has been caught, `energy` = strength, `gates` = shut gates, `weather` = today and tomorrow,
`hotbar` = the 36-slot inventory whose first 12 are the hotbar, `wallet`, `progress` = experience and stat points, `health`, `hives` = robbed beehives).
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

**Wild creatures** are not state: `critters/species.ts` (data) and `critters/brain.ts` (pure, testable under Node)
drive `systems/Critters.ts`; habitats come from `Level.habitats()`.

**Feedback.** `audio/sfx.ts` synthesizes every sound with WebAudio (no audio files; `renderSound` also works on an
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

**Registries that must stay in step** (all checked by `map:check` except the player sheet):

| Code | Art source → built file in `public/assets/` |
|---|---|
| `TILES` in `world/tiles.ts` (order = tile id; only append) | `art/tiles.px.js` → `tiles.png`, `tiles.json` |
| `ITEMS` in `items/items.ts` (id = icon frame name) | `art/items.px.js` → `items.png`, `items.json` |
| `entities/playerSprite.ts` (frame layout) | `art/player.px.js` → `player.png` |

Art is built with `pxl` from `../ai-assets/claude-pxl`, a sibling folder outside this repo. Edit the `.px.js`
source, rebuild into `art/out/` and copy to `public/assets/`; don't edit the PNGs.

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
