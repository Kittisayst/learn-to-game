# Art sources

Pixel art is written as code with `pxl` (`../ai-assets/claude-pxl`, next to this project; needs Node 22.18+).
The game only needs the built PNGs in `public/assets/`, which are committed.

## Building

Always build through `scripts/art.py` (needs Python with Pillow, and `pxl`). Never copy `art/out/` into
`public/assets/` by hand: several sheets also hold frames the code does not draw, and a plain copy loses them.

```powershell
npm run art -- check
```

```powershell
npm run art -- build items tiles
```

`check` fails when any source would give something other than what the game uses; run it before committing art.
`build` takes the names of the `.px.js` files (or `player`, or `--all`) and writes only what changed. Frames the
game already has keep their place; new ones go after the last.

### Imported frames

`art/imported/` keeps, as images, what was made outside the drawing code. **An imported frame wins over code of
the same name**: to redraw one in code, delete it from `art/imported/<sheet>.png` + `.json` (or change the image
there directly).

| Sheet | Imported frames |
|---|---|
| `beasts` | `slime_a`, `slime_b`, `cave_bat_a`, `cave_bat_b` |
| `furniture` | `pet_bed` |
| `items` | `hoe`, `axe`, `furnace`, `copper_ore`, `iron_ore`, `gold_ore`, `copper_bar`, `iron_bar`, `gold_bar`, `iridium_ore`, `coal`, `diamond`, `bow`, `arrow`, `cauldron`, `wild_herb`, `wild_berry`, `red_mushroom`, `bird_egg`, `glow_mushroom`, `moonflower`, `health_potion`, `stamina_tonic`, `hay`, `cow`, `sheep`, `milk`, `wool`, `cheese`, `cloth`, `cheese_press`, `loom`, `iridium_bar`, `iridium_sword`, `leather_boots`, `iron_greaves`, `ocean_striders`, `glow_ring`, `lucky_pearl_ring`, `iridium_band`, `seashell`, `coral`, `pearl`, `snapper`, `tuna`, `lobster`, `seafood_platter`, `lobster_bisque`, `goblin_tooth`, `goblin_banner`, `watchtower`, `spike_barricade`, `golden_cheese_tart`, `royal_feast`, `apple`, `orange`, `orchard_pie` |
| `npcs` | `boun` (every frame), `dao` (every frame), `kaeo` (every frame), `somsi` (every frame), `thong` (every frame) |
| `props` | `rock`, `rock_big`, `bush`, `bush_big` |
| `tiles` | `chest`, `stone_path`, `cave_floor`, `cave_wall`, `mine_entrance`, `furnace`, `cauldron`, `berry_bush`, `sawhorse`, `tanning_rack`, `anvil`, `cheese_press`, `loom`, `watchtower`, `spike_barricade` |
| `workbench` | the whole picture |

### Pictures with no source here

These are images only; edit the PNG (and its `.json`) in `public/assets/`: `anvil`, `beach`, `berry_bush`,
`cauldron`, `cheese_press`, `dummy`, `fruit_trees`, `furnace`, `goblins`, `guards`, `livestock`, `loom`,
`mine_entrance`, `mine_items`, `mine_nodes`, `obsidian_golem`, `ocean_caustics`, `ocean_ripples`, `pets`,
`quest_board`, `sawhorse`, `slime_king`, `spike_barricade`, `tanning_rack`, `watchtower`, `waterfall`,
`world_props`.

## Player

`scripts/build-player-atlas.py` → `public/assets/player.png` + `player.json` (24×28 frames named by action and
direction, e.g. `walk_down_right_2`; build with `npm run art -- build player`). The names are used by
`src/game/entities/playerSprite.ts`. `player.px.js` only holds the parts the villagers are built from.

## Tiles

`tiles.px.js` → `public/assets/tiles.png` + `tiles.json` (16×16, 8 per row, same order as `TILES` in
`src/game/world/tiles.ts`; `npm run map:check` compares the two).

`art/out/_preview/board.png` shows ground tiles repeated and objects side by side.

## Browser tab icon

`favicon.px.js` → `public/favicon.png` (a 16×16 turnip, scaled up 4×).

## Torch

`torch.px.js` → `public/assets/torch.png` (16×16 frames: held a, b, standing a, b). Held a is repeated as the `torch`
icon in `items.px.js`.

## Campfire

`campfire.px.js` → `public/assets/campfire.png` (16×24 frames: out, then three burning; anchored at the bottom of
its tile). Dish icons are in `items.px.js`.

## Workbench

`workbench.px.js` → `public/assets/workbench.png` (18×24 sprite with tool rack, blueprint, vise and drawer; anchored at
the bottom of its tile, with a ground shadow drawn in `world/Level.ts`). Its 16×16 icon is in `items.px.js`.

## Beehive

`hive.px.js` → `public/assets/hive.png` (12×16 frames: empty, full).

## Dangerous animals

`beasts.px.js` → `public/assets/beasts.png` + `beasts.json` (24×18 frames `<id>_a`, `<id>_b`, facing left).

## Furniture

`furniture.px.js` → `public/assets/furniture.png` + `furniture.json`: one frame per type in `world/furniture.ts`
(three for the fireplace's fire) and `sleeper`, the head on the pillow. `npm run map:check` looks for them all.

## Villagers

`npcs.px.js` (reuses the farmer's parts from `player.px.js`) → `public/assets/npcs.png` + `npcs.json`.

## Trees

`trees.px.js` → `public/assets/trees.png` + `trees.json` (48x64 frames `pine` and `oak`, anchored at the foot).

## Shop stall

`shop.px.js` → `public/assets/shop.png` (48x48, anchored at the bottom).

## Tall grass

`grass.px.js` → `public/assets/grass.png` + `grass.json` (16x14 clumps). `art/out/_preview/grass_patch.png` shows a
patch laid out as in the game.

## Water

`water.px.js` → `public/assets/water.png` + `water.json` (16x16 bank pieces and plants). The four water animation
frames are tiles, in `tiles.px.js`.

## Grass edges

`edges.px.js` → `public/assets/edges.png` + `edges.json` (fringes over dirt, path and sand).

## Rocks and bushes (small & large)

`props.px.js` → `public/assets/props.png` + `props.json` (`rock`, `rock_big`, `bush`, `bush_big`, anchored at the foot
of their tile with ground shadows drawn in `world/Level.ts`).

## Clutter, stump and shadows

`decor.px.js` → `public/assets/decor.png` + `decor.json` and `shadow_*.png`.

## Map border

`border.px.js` → `public/assets/border.png` + `border.json`: the cliff face, the steps through it and hedges.
The border's trees (including `blossom`) are in `trees.px.js`.

## Buildings

`buildings.px.js` → `public/assets/buildings.png` + `buildings.json`: homes, town shops and farm buildings,
built from shared parts (walls, roofs, windows, doors). The kinds follow those found in farming games such as
Stardew Valley; the art itself is drawn here.

## Hens

`chicken.px.js` → `public/assets/chicken.png` + `chicken.json` (white and brown: stand, step, peck).

## Wild creatures

`critters.px.js` → `public/assets/critters.png` + `critters.json`: birds, butterflies, cricket, bat, firefly.

## Fences

`fences.px.js` → `public/assets/fences.png` + `fences.json`: four kinds, each with all 16 ways of joining its
neighbours, and the gate (across and along, open and shut).

## Item icons

`items.px.js` → `public/assets/items.png` + `items.json` (16×16, one frame per item, named by item id;
`npm run map:check` verifies every item has one).

## Mine ores & minerals (ready for future mine map)

Generated with NanoBanana (Gemini image generation) and packed into Phaser JSON atlases:

- `public/assets/mine_nodes.png` + `mine_nodes.json`: 9 mine rock nodes (~20×20) — `copper_node`, `iron_node`, `gold_node`, `iridium_node`, `coal_node`, `geode_node`, `quartz_node`, `gem_node`, `diamond_node`.
- `public/assets/mine_items.png` + `mine_items.json`: 9 inventory icons (16×16) — `copper_ore`, `iron_ore`, `gold_ore`, `copper_bar`, `iron_bar`, `gold_bar`, `iridium_ore`, `coal`, `diamond` (also overlaid into `public/assets/items.png`).
- `public/assets/furnace.png` (18×24) and `public/assets/mine_entrance.png` (40×32), plus earthy `cave_floor`/`cave_wall`/`mine_entrance` tiles in `public/assets/tiles.png`.

## Provenance

Most art here was drawn for this project as pxl code written by AI at the project owner's request.
`public/assets/props.png`, `public/assets/workbench.png`, `public/assets/mine_nodes.png`, and `public/assets/mine_items.png`
were generated with Gemini image generation (NanoBanana) and downscaled/quantized to the game's pixel grid with Pillow.
No third-party art is included. Keep this note up to date if outside assets are added (it matters for
licences and for store AI-content disclosures).

