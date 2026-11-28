# Art sources

Pixel art is written as code with `pxl` (`../ai-assets/claude-pxl`, next to this project; needs Node 22.18+).
The game only needs the built PNGs in `public/assets/`, which are committed.

## Player

`player.px.js` → `public/assets/player.png` (16×24 frames; rows down/left/right/up/down_left/down_right/up_left/up_right, columns stand/step A/step B).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/player.px.js --out art/out
Copy-Item art/out/player.png public/assets/player.png
```

Upscaled previews are written to `art/out/_preview/` (not committed). The frame layout is mirrored in
`src/game/entities/playerSprite.ts`.

## Tiles

`tiles.px.js` → `public/assets/tiles.png` + `tiles.json` (16×16, 8 per row, same order as `TILES` in
`src/game/world/tiles.ts`; `npm run map:check` compares the two).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/tiles.px.js --out art/out
Copy-Item art/out/tiles.png, art/out/tiles.json public/assets/
```

`art/out/_preview/board.png` shows ground tiles repeated and objects side by side.

## Torch

`torch.px.js` → `public/assets/torch.png` (16×16 frames: held a, b, standing a, b). Held a is repeated as the `torch`
icon in `items.px.js`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/torch.px.js --out art/out
Copy-Item art/out/torch.png public/assets/torch.png
```

## Campfire

`campfire.px.js` → `public/assets/campfire.png` (16×24 frames: out, then three burning; anchored at the bottom of
its tile). Dish icons are in `items.px.js`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/campfire.px.js --out art/out
Copy-Item art/out/campfire.png public/assets/campfire.png
```

## Workbench

`workbench.px.js` → `public/assets/workbench.png` (18×24 sprite with tool rack, blueprint, vise and drawer; anchored at
the bottom of its tile, with a ground shadow drawn in `world/Level.ts`). Its 16×16 icon is in `items.px.js`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/workbench.px.js --out art/out
Copy-Item art/out/sprites/workbench.png public/assets/workbench.png
```

## Beehive

`hive.px.js` → `public/assets/hive.png` (12×16 frames: empty, full).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/hive.px.js --out art/out
Copy-Item art/out/hive.png public/assets/hive.png
```

## Dangerous animals

`beasts.px.js` → `public/assets/beasts.png` + `beasts.json` (24×18 frames `<id>_a`, `<id>_b`, facing left).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/beasts.px.js --out art/out
Copy-Item art/out/beasts.png, art/out/beasts.json public/assets/
```

## Furniture

`furniture.px.js` → `public/assets/furniture.png` + `furniture.json`: one frame per type in `world/furniture.ts`
(three for the fireplace's fire) and `sleeper`, the head on the pillow. `npm run map:check` looks for them all.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/furniture.px.js --out art/out
Copy-Item art/out/furniture.png, art/out/furniture.json public/assets/
```

## Villagers

`npcs.px.js` (reuses the farmer's parts from `player.px.js`) → `public/assets/npcs.png` + `npcs.json`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/npcs.px.js --out art/out
Copy-Item art/out/npcs.png, art/out/npcs.json public/assets/
```

## Trees

`trees.px.js` → `public/assets/trees.png` + `trees.json` (48x64 frames `pine` and `oak`, anchored at the foot).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/trees.px.js --out art/out
Copy-Item art/out/trees.png, art/out/trees.json public/assets/
```

## Shop stall

`shop.px.js` → `public/assets/shop.png` (48x48, anchored at the bottom).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/shop.px.js --out art/out
Copy-Item art/out/sprites/stall.png public/assets/shop.png
```

## Tall grass

`grass.px.js` → `public/assets/grass.png` + `grass.json` (16x14 clumps). `art/out/_preview/grass_patch.png` shows a
patch laid out as in the game.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/grass.px.js --out art/out
Copy-Item art/out/grass.png, art/out/grass.json public/assets/
```

## Water

`water.px.js` → `public/assets/water.png` + `water.json` (16x16 bank pieces and plants). The four water animation
frames are tiles, in `tiles.px.js`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/water.px.js --out art/out
Copy-Item art/out/water.png, art/out/water.json public/assets/
```

## Grass edges

`edges.px.js` → `public/assets/edges.png` + `edges.json` (fringes over dirt, path and sand).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/edges.px.js --out art/out
Copy-Item art/out/edges.png, art/out/edges.json public/assets/
```

## Rocks and bushes (small & large)

`props.px.js` → `public/assets/props.png` + `props.json` (`rock`, `rock_big`, `bush`, `bush_big`, anchored at the foot
of their tile with ground shadows drawn in `world/Level.ts`).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/props.px.js --out art/out
Copy-Item art/out/props.png, art/out/props.json public/assets/
```

## Clutter, stump and shadows

`decor.px.js` → `public/assets/decor.png` + `decor.json` and `shadow_*.png`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/decor.px.js --out art/out
Copy-Item art/out/decor.png, art/out/decor.json, art/out/sprites/shadow_*.png public/assets/
```

## Map border

`border.px.js` → `public/assets/border.png` + `border.json`: the cliff face, the steps through it and hedges.
The border's trees (including `blossom`) are in `trees.px.js`.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/border.px.js --out art/out
Copy-Item art/out/border.png, art/out/border.json public/assets/
```

## Buildings

`buildings.px.js` → `public/assets/buildings.png` + `buildings.json`: homes, town shops and farm buildings,
built from shared parts (walls, roofs, windows, doors). The kinds follow those found in farming games such as
Stardew Valley; the art itself is drawn here.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/buildings.px.js --out art/out
Copy-Item art/out/buildings.png, art/out/buildings.json public/assets/
```

## Hens

`chicken.px.js` → `public/assets/chicken.png` + `chicken.json` (white and brown: stand, step, peck).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/chicken.px.js --out art/out
Copy-Item art/out/chicken.png, art/out/chicken.json public/assets/
```

## Wild creatures

`critters.px.js` → `public/assets/critters.png` + `critters.json`: birds, butterflies, cricket, bat, firefly.

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/critters.px.js --out art/out
Copy-Item art/out/critters.png, art/out/critters.json public/assets/
```

## Fences

`fences.px.js` → `public/assets/fences.png` + `fences.json`: four kinds, each with all 16 ways of joining its
neighbours, and the gate (across and along, open and shut).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/fences.px.js --out art/out
Copy-Item art/out/fences.png, art/out/fences.json public/assets/
```

## Item icons

`items.px.js` → `public/assets/items.png` + `items.json` (16×16, one frame per item, named by item id;
`npm run map:check` verifies every item has one).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/items.px.js --out art/out
Copy-Item art/out/items.png, art/out/items.json public/assets/
```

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

