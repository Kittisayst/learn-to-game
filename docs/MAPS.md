# Maps

Maps are plain JSON files in `src/game/maps/<name>.json`. Every file in that folder is picked up
automatically (no registration) and hot-reloads in `npm run dev-nolog`.

**Workflow:** edit the JSON → `npm run map:check` (add `-- --show` for an ASCII overview) → look at it in the game.

## Format

```jsonc
{
  "legend": { "x": "rock" },          // optional: extra/overriding char -> tile name
  "layers": {
    "ground":  ["ggg", "gpg"],        // required, every cell filled. One string per row.
    "objects": ["...", ".T."],        // optional. Solid props, doors, furniture. "." = empty
    "above":   ["...", ".Y."]         // optional. Drawn OVER the player (roofs, tree tops)
  },
  "spawns": { "default": { "x": 1, "y": 1 } },        // "default" is required
  "warps":  [{ "x": 2, "y": 0, "to": "house", "spawn": "door" }]
}
```

- All layers must have the same number of rows and the same row width. Coordinates are tile x,y (0,0 = top-left).
- A cell is **solid** if its ground or objects tile is solid (see `tiles.ts`). The `above` layer never blocks.
- Stepping on a **warp** tile fades out and enters map `to` at its spawn `spawn`.
  A spawn must not sit on a warp tile (it would warp straight back); the checker enforces this.
- Pathfinding (click-to-move) refuses to route *through* a warp tile; it only enters one as the destination.

## Tiles and legend

Maps refer to tiles by **name**. `src/game/world/tiles.ts` is the one registry: each tile has a name,
flags (`solid`, `tillable`, `water`). `DEFAULT_LEGEND` in that file maps characters to
names (`g` grass, `T` tree trunk, `Y` tree top, ...). To add a tile: **append** it to `TILES` (the index is its
position in the tileset image), draw it at the same position in `art/tiles.px.js` (see `art/README.md`), then add
a legend char.

Fences: `f` for east-west runs and corners, `v` for north-south runs.

Trees are two tiles: trunk (`T`, objects, solid) with canopy (`Y`, above) one row higher.

## Layers and depth

`ground` (0) < `objects` (1) < player (10) < `above` (30). Debug overlays draw on top.

## Farm soil and crops

Maps only say **where** farming is possible: a ground tile flagged `tillable` (currently `dirt`) with nothing on
the `objects` layer can be hoed. Tilled/watered soil and crops are game state (`src/game/state/soil.ts`, per map),
never written into the map file. The `soil_*` and crop tiles are drawn from that state; don't use them in maps.
Rules for tools, planting, harvesting and beds are in `src/game/systems/Farming.ts`.

A `bed` tile on the `objects` layer lets the player sleep (ends the day). Passing out at 02:00 wakes the player in
map `house` at spawn `bed`.

**Gathering:** `tree_trunk` (axe), `rock` (pickaxe), `bush` and `tall_grass` (scythe, legend `a`) on the
`objects` layer can be gathered for wood, stone or fiber, and grow back after some days (`items/resources.ts`).
The outermost ring of a map is never gatherable, so it can serve as the boundary. A tree's crown (`tree_top` on
`above`, one tile up) disappears with its trunk. Which spots are damaged or empty is saved state
(`state/nature.ts`), keyed by tile coordinates.

**Money:** put produce in a `shipping_bin` tile (paid overnight) and buy seeds at a `shop_stall` tile (both on
the `objects` layer, legend `N` and `M`). Prices are `buyPrice` / `sellPrice` in `items/items.ts`; any item with a
`buyPrice` shows up in the shop.

**Adding a crop:** an entry in `items/crops.ts`, its seed and produce items in `items/items.ts` (with icons in
`art/items.px.js`), and its stage tiles appended to `TILES`.

## Saving

The game autosaves to `localStorage` (`src/game/state/save.ts`): on entering a map, every 5 seconds, when the day
ends, on pause, and when the tab is hidden or closed. Saved: day and time, money and shipping bin, inventory, farm soil/crops and gathered spots of every map,
and the player's map and tile. Maps themselves are not saved, so editing a map is safe: if the saved tile is no
longer walkable the player appears at the `default` spawn. Soil is stored by tile coordinates, so moving farm
ground in a map leaves saved soil where it was (use "New game" or "Clear tilled" in the debug panel).

If the shape of the save data changes, bump `VERSION` there and convert old saves in `parseSave`.

## Checker

`npm run map:check` validates: row widths, unknown legend chars/tiles, `default` spawn, spawns/warps in bounds and
not solid, warp targets (map + spawn exist), and that every spawn and warp is reachable from `default`.
It exits with code 1 on any error. The game runs the same validation when it loads a map and throws a readable error.

## Not yet implemented

NPCs and interactable objects (`npcs`, `interactables` lists), multiple tilesets, edge blending between ground types.
