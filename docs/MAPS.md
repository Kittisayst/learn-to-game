# Maps

Maps are plain JSON files in `src/game/maps/<name>.json`. Every file in that folder is picked up
automatically (no registration) and hot-reloads in `npm run dev`.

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
  "warps":  [{ "x": 2, "y": 0, "to": "house", "spawn": "door" }],
  "buildings": [{ "type": "barn", "x": 4, "y": 3 }],  // optional, see Buildings
  "border": true                      // optional, outdoors: a cliff and woods around the map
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

Fences: `f` wood, `h` hardwood, `S` stone, `n` iron (and `v`, an older name for wood). Each joins whatever
fence or gate is beside it, so just lay them in lines (`world/Fences.ts`, art in `art/fences.px.js`). `G` is a gate:
in a map it stands open until the player shuts it; one the player puts down starts shut (`state/gates.ts`).

A tree is one `T` (trunk, objects, solid). The game draws a big tree sprite there (48x64: one tile either side and
three above), so leave room for the crown; only the trunk blocks.

## Buildings

Houses, shops and farm buildings are one sprite each, listed in a map's `buildings` (not painted tile by tile).
`x`,`y` is the top-left of the footprint; types and footprints are in `src/game/world/buildings.ts`:

| Type | Footprint | Door column |
|---|---|---|
| `farmhouse` | 8x6 | 3 |
| `cottage_blue`, `cottage_green`, `cottage_purple` | 6x4 | 2 |
| `cabin` | 5x4 | 2 |
| `general_store`, `saloon`, `carpenter` | 7x4 | 3 |
| `blacksmith`, `clinic` | 6x4 | 2 |
| `barn`, `slime_hutch` | 7x4 | 3 |
| `coop` | 6x3 | 2 |
| `shed` | 5x3 | 2 |
| `greenhouse` | 7x5 | 3 |
| `stable`, `mill` | 4x3 | none |
| `silo` | 3x3 | none |
| `well` | 3x2 | none |

The footprint must be empty on `objects`; all of it blocks. To make a building enterable, put a warp on its door
(footprint column from the table, bottom row) and give the interior map a warp back. The art stands up to a few
tiles above the footprint, so leave room; it fades when the player is behind it. None of them do anything else yet
(no animals, no town services). To add one: a frame in `art/buildings.px.js`, `w * 16` px wide, and an entry in
`buildings.ts`.

## Rooms and furniture

A room has three rows of wall at the top (tiles `wall_top`, `wall_paper`, `wall_skirt`: legend `1` `2` `3`; `mali_*` is `4` `5` `6` and
`kham_*` is `7` `8` `9`), the
floor, and a wooden edge round it (`[`, `]`, `_`) with the `door` in the bottom row. Furniture is listed like
buildings: `"furniture": [{ "type": "bed_red", "x": 15, "y": 3 }]`, x,y being the top-left tile of the footprint
(kinds and sizes in `world/furniture.ts`). Solid pieces block and may not overlap anything; floor and wall pieces
block nothing. The player's bed needs a spawn named `bed` beside it, where one gets out.

## Day and night

Outdoor maps (`"border": true`) darken through the evening; interiors only a little. Colours and hours are in
`world/daylight.ts`, drawing in `systems/Lighting.ts`. Light comes from `lamp` tiles (legend `L`, also a craftable
and shop item the player can place), building windows (listed per type in `world/buildings.ts`; shops go dark at
20:00, neighbours at midnight), the farm stall, the smithy's forge, torches the player has stuck in the ground
(walked past, not blocking), burning campfires and the player, who sees little without a torch in hand.

A campfire can only be put down outdoors. One log (right click with wood in hand) keeps it burning 12 game hours,
it holds two at most, and it cooks the dishes in `items/cooking.ts` only while burning (`state/fire.ts`).

## Health and beehives

Health drops from bee stings (later also beasts); sleeping restores it and food restores half its energy value in
health. At zero the player faints: home the next day, half health and energy, a tenth of the money gone (500g at
most). A map lists its natural beehives as `"hives": [{ "x": 10, "y": 10 }]`; each must be on a `tree_trunk` tile.
Felling the tree gives the hive, which can be sold or hung on any other tree (`state/hives.ts`); a natural one is
built again after a while.

## Wild places

A map may list dangerous animals (`"beasts": { "snake": 4 }`, kinds in `beasts/species.ts`) and set
`"angryBees": true` so that its hives sting passers-by. The forest (`maps/forest.json`, east of the farm) does both
and has `poison_grass` (legend `q`). Beasts appear at least 8 tiles from the map's `default` spawn, and one killed
stays dead until the next day. The `sign` tile (legend `j`) is read with a click.

## Wild creatures

Birds and butterflies by day; fireflies, crickets and bats by night, on outdoor maps. They live where the map has
their habitat: birds and bats in trees, butterflies at `flowers` and daisies, fireflies over water near the bank,
crickets in tall grass. They flee the player and villagers. Kinds, hours and numbers are in `critters/species.ts`,
behaviour in `critters/brain.ts` (pure), drawing and sounds in `systems/Critters.ts`. Nothing about them is saved.

**Collection book** (`J`): the kinds listed in `items/collectibles.ts`, recorded when caught with the net or rod
(`state/collection.ts`), with a one-time reward for all of them.

**Catching:** the `net` (general store; the blacksmith lengthens its reach) takes butterflies, fireflies and
crickets, which can be sold (`systems/NetCatching.ts`). Only a creature that hasn't noticed you can be caught:
holding Shift walks slowly and halves how near they notice. Birds and bats are planned (see `docs/plans/`).

## Layers and depth

`ground` (0) < `objects` (1) < player (10) < `above` (30). Debug overlays draw on top.

## Villagers and dialogue

Villagers follow a daily `schedule` in `npcs/npcs.ts` (time, map, tile, facing, and `roam`: how far they stroll
around the spot while there). They walk between stops, and
between maps through a warp, so consecutive stops on different maps need warps both ways. A standing villager
blocks its tile. To add one: an entry with a schedule, frames `<id>_<facing>`, `_a` and `_b` in `art/npcs.px.js`, `dialogue/<id>.json`, and the lines in
`dialogue/strings.en.json` (including `<id>.gift_loved` and `<id>.gift_liked`).

A dialogue graph has `entry` (checked in order; the first condition that holds starts the talk) and `nodes`.
A node has `text` (one string id, or several that rotate by day) and either `next`, `choices`, or nothing
(the end). `"gift": true` lets the held item be given there. Conditions: `flag`, `notFlag`, `hasItem` + `count`,
`friendship`. Choice effects (`do`): `set`, `take`, `money`, `friendship`. Nodes may only `set` flags, so costs
and rewards can't repeat. `npm run map:check` validates all of it.

## Placed objects and crafting

The player can craft (`items/recipes.ts`) and put down items of kind `placeable`; each names the tile it shows.
They are saved state (`state/placed.ts`, with chest contents), not part of the map. Axe or pickaxe picks them up.
Sprinklers water the four neighbouring soil tiles every morning.

## Farm soil and crops

Maps only say **where** farming is possible: a ground tile flagged `tillable` (currently `dirt`) with nothing on
the `objects` layer can be hoed. Tilled/watered soil and crops are game state (`src/game/state/soil.ts`, per map),
never written into the map file. The `soil_*` and crop tiles are drawn from that state; don't use them in maps.
Rules for tools, planting, harvesting and beds are in `src/game/systems/Farming.ts`.

A `bed` tile on the `objects` layer lets the player sleep (ends the day). Passing out at 02:00 wakes the player in
map `house` (`HOME_MAP`) at spawn `bed`. Beds on other maps are not usable.

**Gathering:** `tree_trunk` (axe), `rock` (pickaxe), `bush` and `tall_grass` (scythe, legend `a`) on the
`objects` layer can be gathered for wood, stone or fiber, and grow back after some days (`items/resources.ts`).
The outermost ring of a map is never gatherable or built on. The whole tree sprite goes with its trunk. Which spots are damaged or empty is saved state
(`state/nature.ts`), keyed by tile coordinates.

The shop stall is three `M` in a row; the game draws one 48x48 stall over them, reaching two tiles above.

A `storage_box` tile (legend `k`) is a box that belongs to the map: it opens like a chest (36 slots, saved by its
position, `state/storage.ts`) and can't be picked up. Left-clicking a box, chest or shop walks over and opens it.

`tall_grass` (`a`) is walkable and drawn as clumps (`art/grass.px.js`) that hide a character's legs and sway when
stepped into; use it freely in patches.

Banks, a darker deep middle, water plants and ripples are added automatically around `water` ground
(`world/Water.ts`, `world/shore.ts`, `art/water.px.js`); maps only say which tiles are water. Ponds look best at
least 3 tiles wide.

Where `grass` meets `dirt`, `path` or `sand` the grass is drawn spilling over the edge (`world/Edges.ts`,
`art/edges.px.js`), so lay ground out in plain rectangles or blobs and don't worry about borders.

Sticks, pebbles, mushrooms and tufts are scattered over empty `grass`, `path` and `sand` automatically
(`world/Decor.ts`); they are decoration only. A felled tree leaves a stump until it grows back.

With `"border": true`, `world/Border.ts` draws scenery outside the map: a cliff with woods on top to the north,
hedges and trees on the other sides (`art/border.px.js`). It is outside the tile grid, so it needs no room in the
layers and the map edge can be left open. A warp on an edge tile gets a way through: steps up the cliff, or a gap
with the path carrying on. Leave interiors without it.

**Hens** (`state/animals.ts`, `systems/Hens.ts`): a map with a `coop` building has them. Buy hens at the shop (up
to 4), hold `chicken_feed` (shop, or crafted from fiber) and right-click the coop to fill the trough. Each night
every hen eats one feed and lays an egg; collect by clicking the coop. Petting once a day makes large eggs more
likely. Hens roam the four rows below the coop, one tile wider on each side, and are indoors from 19:00.

**Fishing** (`systems/Fishing.ts`, rules in `systems/Reel.ts`, fish in `items/fish.ts`): right-click water with the
rod (it walks within 4 tiles), click / E / space when `!` appears, then hold to raise the catch zone and keep the
fish inside. Any `water` ground works. Catfish only bite from 17:00.

**Village shops:** `general_store` and `blacksmith` buildings open by clicking them, 08:00-20:00
(`items/shops.ts`: who stocks what; the farm stall is always open). The blacksmith upgrades tools twice
(`state/upgrades.ts`: costs and what each level does). An upgraded hoe, can or scythe covers more tiles
(`systems/ToolArea.ts`); the hotbar shows a copper or gold mark.

**Energy** (`state/energy.ts`): 100, spent by real work with a tool (a swing at nothing is free), casting the rod
and swinging the net. At 0, tools stop working; walking, harvesting by hand and talking don't. `F` eats the held
food (`energy` in `items/items.ts`). Sleeping refills it; passing out wakes you with half.

**Weather** (`state/weather.ts`): one day in five is rainy, never the first, and tomorrow's is decided today (shown
under the money from 18:00). Rain waters all tilled soil, hides birds and butterflies and makes fish bite sooner.
Drawn by `systems/Rain.ts` on outdoor maps.

**Money:** put produce in a `shipping_bin` tile (paid overnight), or trade at a `shop_stall` tile: buy seeds, or
sell goods for the same price paid at once (both on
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
