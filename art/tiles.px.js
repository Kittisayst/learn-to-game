// World tileset, drawn with pxl (ai-assets/claude-pxl). See art/README.md to rebuild.
// The sheet order at the bottom MUST match TILES in src/game/world/tiles.ts (checked by `npm run map:check`).
//
// Direction, shared with player.px.js: 3/4 top-down, light from the top-left, dark plum outline on
// objects (ground tiles have none), 2-4 shades per material.

pal({
    k: "#2a1c26",                                       // outline
    g: "#5e9c48", G: "#4c8640", l: "#74b355", L: "#93c764",   // grass / leaves
    e: "#2f6e3a", E: "#245532",                         // deep foliage
    d: "#9a704a", D: "#82593c", j: "#ad835a",           // dirt
    p: "#c8aa78", P: "#b09164", q: "#d9bf8f",           // path
    a: "#e6d298", A: "#cfb97e",                         // sand
    w: "#3f7fbd", W: "#346ba6", v: "#74b2e0",           // water
    n: "#b07d4d", N: "#8d5f3a", m: "#c5935f", M: "#5f3d27",   // wood
    c: "#e4d5b5", C: "#c3ae8a", x: "#f4ead2",           // plaster / linen
    r: "#c24a38", R: "#94342e", o: "#da6a4b",           // red: roof, rug, tomato
    s: "#8a8994", S: "#66646f", t: "#aaaab4",           // stone
    y: "#f2c94c", Y: "#c99a2e",                         // gold
    u: "#4a79bd", U: "#325490",                         // blue cloth
    h: "#b07ac4", H: "#855a9c",                         // turnip skin
    i: "#e86a8c",                                       // pink petals
    z: "#66452c", Z: "#4d3221",                         // tilled soil
    b: "#4a3330", B: "#362528",                         // wet soil
})

const full = { w: 16, h: 16 }
/** Objects: 14x14 of drawing plus the outline. */
const obj = { w: 14, h: 14, outline: "k" }
const dots = (c, ...points) => points.map(([x, y]) => px(x, y, c))
/** sprite() that accepts nested arrays of ops (from dots and the maps below). */
const draw = (name, opts, ...items) => sprite(name, opts, ...items.flat(Infinity))

// ---------- ground ----------

draw("grass", full, rect(0, 0, 16, 16, "g"),
    // a few blade tufts, uneven so the repeat is hard to spot
    dots("l", [2, 3], [4, 3], [3, 4], [11, 10], [13, 10], [12, 11]),
    dots("G", [3, 5], [12, 12], [9, 2], [10, 3], [5, 12], [14, 6]),
    dots("L", [7, 8]))

draw("dirt", full, rect(0, 0, 16, 16, "d"),
    hline(2, 3, 2, "D"), hline(10, 6, 2, "D"), hline(5, 12, 2, "D"), dots("D", [13, 14], [1, 9]),
    dots("j", [2, 2], [10, 5], [5, 11], [8, 9], [14, 1]))

draw("path", full, rect(0, 0, 16, 16, "p"),
    rect(2, 3, 3, 2, "q"), hline(2, 5, 3, "P"), rect(10, 9, 2, 2, "q"), hline(10, 11, 2, "P"),
    dots("P", [9, 2], [13, 5], [5, 10], [3, 13], [14, 14]), dots("q", [7, 6], [12, 2]))

draw("sand", full, rect(0, 0, 16, 16, "a"),
    dots("A", [3, 4], [4, 4], [11, 9], [12, 9], [7, 13], [13, 2]), dots("x", [6, 7], [14, 12]))

// Four frames of drifting ripples: crests slide sideways and breathe. The game cycles them.
const waterFrame = (name, phase) => {
    const at = (x) => (x + phase * 2) % 16
    const sway = [0, 1, 0, -1][phase]
    const crest = (x, y, w) => Array.from({ length: w }, (_, i) =>
        px(at(x + i), y + (i === 0 || i === w - 1 ? 1 : 0) , "v"))
    const trough = (x, y) => [0, 1, 2].map(i => px((x - phase * 2 + i + 32) % 16, y, "W"))
    draw(name, full, rect(0, 0, 16, 16, "w"),
        crest(1, 4 + sway, phase % 2 ? 4 : 6), crest(8, 11 - sway, phase % 2 ? 6 : 4),
        trough(10, 2), trough(2, 9), trough(7, 14))
}
waterFrame("water", 0)

// long boards, with just one butt joint per tile so it doesn't read as brickwork
draw("wood_floor", full, rect(0, 0, 16, 16, "n"),
    hline(0, 7, 16, "N"), hline(0, 15, 16, "N"), hline(0, 0, 16, "m"), hline(0, 8, 16, "m"),
    vline(11, 1, 6, "N"))

// ---------- walls and door ----------

// upright boards between beams, darker than the floor so the house reads as a wall
draw("house_wall", full, rect(0, 0, 16, 16, "N"),
    [0, 4, 8, 12].map(x => [vline(x, 0, 16, "M"), vline(x + 1, 0, 16, "n")]),
    hline(0, 0, 16, "M"), hline(0, 1, 16, "m"), dots("M", [2, 4], [6, 11], [10, 6], [14, 13]))

// striped wallpaper: no horizontal trim, so it also works as a side wall
draw("plaster_wall", full, rect(0, 0, 16, 16, "c"),
    [1, 9].map(x => [vline(x, 0, 16, "x"), vline(x + 1, 0, 16, "x")]),
    dots("C", [5, 3], [13, 11], [5, 11], [13, 3]))

draw("door", full, rect(0, 0, 16, 16, "M"),
    rect(2, 2, 12, 14, "N"), rect(3, 3, 10, 13, "n"),
    vline(6, 3, 13, "N"), vline(10, 3, 13, "N"), hline(3, 3, 10, "m"),
    rect(11, 9, 2, 2, "y"), px(12, 10, "Y"))

// ---------- nature ----------

// A pine over two tiles: the lowest branches and the trunk here, the crown in tree_top above.
draw("tree_trunk", full,
    rect(5, 6, 6, 10, "k"), rect(6, 6, 4, 9, "N"), vline(6, 6, 9, "n"), vline(9, 6, 9, "M"),
    poly([3, 16, 5, 13, 11, 13, 13, 16], "k"), poly([5, 15, 6, 14, 10, 14, 11, 15], "N"),
    poly([1, 0, 15, 0, 16, 8, 0, 8], "k"),
    poly([2, 0, 14, 0, 15, 7, 1, 7], "G"), poly([8, 0, 14, 0, 15, 7, 8, 7], "e"),
    dots("g", [3, 3], [4, 4], [5, 2]), dots("E", [3, 6], [6, 6], [10, 6], [13, 6], [11, 3]))

// Small rock (compact pebble, distinct from rock_big)
draw("rock", obj,
    ellipse(7, 9, 4, 3, "s"), ellipse(8, 10, 3, 2, "S"), ellipse(6, 8, 3, 2, "s"),
    px(5, 7, "t"), px(6, 7, "t"), px(9, 9, "S"))

// Small bush (compact leafy tuft, distinct from bush_big)
draw("bush", obj,
    circ(7, 9, 4, "G"), circ(5, 8, 2, "g"), circ(9, 8, 2, "g"), circ(7, 10, 2, "e"),
    dots("l", [5, 7], [8, 6], [6, 8]), dots("e", [9, 10], [5, 11]))

draw("flowers", full,
    vline(3, 9, 4, "e"), vline(11, 7, 4, "e"), vline(7, 12, 3, "e"),
    dots("G", [2, 11], [12, 9], [8, 13]),
    [[3, 8, "i"], [11, 6, "y"], [7, 11, "x"]].map(([x, y, c]) =>
        [px(x - 1, y, c), px(x + 1, y, c), px(x, y - 1, c), px(x, y + 1, c), px(x, y, "Y")]))

// rails run edge to edge so neighbours join
draw("fence", full,
    [5, 10].map(y => [rect(0, y - 1, 16, 4, "k"), hline(0, y, 16, "m"), hline(0, y + 1, 16, "N")]),
    rect(5, 1, 6, 15, "k"), rect(6, 2, 4, 13, "n"), vline(6, 2, 13, "m"), vline(9, 2, 13, "N"), hline(6, 2, 4, "m"))

// ---------- furniture ----------

draw("bed", obj,
    rect(0, 0, 14, 14, "N"), hline(0, 0, 14, "m"),
    rect(1, 2, 12, 11, "x"), rect(3, 2, 8, 3, "c"), hline(3, 2, 8, "x"),
    rect(1, 6, 12, 7, "u"), hline(1, 6, 12, "x"), rect(1, 11, 12, 2, "U"), vline(4, 7, 4, "U"))

draw("table", obj,
    rect(0, 2, 14, 8, "n"), hline(0, 2, 14, "m"), hline(0, 9, 14, "N"), hline(0, 10, 14, "M"),
    rect(1, 11, 2, 3, "N"), rect(11, 11, 2, 3, "N"),
    ellipse(7, 5, 2, 2, "x"), px(7, 5, "c"))

// no border: the rug covers several tiles, so the pattern just repeats
draw("rug", full, rect(0, 0, 16, 16, "R"),
    poly([8, 1, 15, 8, 8, 15, 1, 8], "r"), poly([8, 5, 11, 8, 8, 11, 5, 8], "o"),
    dots("y", [7, 7], [8, 8], [0, 0], [15, 15], [0, 15], [15, 0]))

// ---------- above the player ----------

draw("tree_top", full,
    poly([8, 0, 13, 8, 11, 8, 16, 16, 0, 16, 5, 8, 3, 8], "k"),
    poly([8, 2, 11, 7, 9, 7, 14, 16, 2, 16, 7, 7, 5, 7], "G"),
    poly([8, 2, 11, 7, 9, 7, 14, 16, 8, 16], "e"),
    dots("g", [7, 4], [6, 5], [6, 11], [5, 12], [4, 13]), dots("l", [7, 3], [6, 10]),
    dots("E", [8, 8], [9, 9], [4, 15], [11, 14], [7, 15]))

// shingle courses with offset joints
draw("roof", full, rect(0, 0, 16, 16, "r"),
    [0, 4, 8, 12].map((y, row) => [
        hline(0, y, 16, "o"), hline(0, y + 3, 16, "R"),
        [0, 8].map(x => vline((x + (row % 2 ? 4 : 0)) % 16, y + 1, 2, "R")),
    ]))

// ---------- farm soil (transparent rim lets the dirt show) ----------

draw("soil_tilled", full, rect(1, 1, 14, 14, "z"),
    [3, 7, 11].map(y => [hline(2, y - 1, 12, "d"), hline(2, y, 12, "Z"), hline(2, y + 1, 12, "Z")]))
draw("soil_watered", { base: "soil_tilled", swap: { z: "b", Z: "B", d: "z" } },
    dots("v", [4, 5], [11, 9]))

// ---------- crops (drawn over the soil) ----------

draw("crop_seed", full,
    [[4, 6], [10, 8], [6, 11]].map(([x, y]) => [hline(x, y, 2, "a"), hline(x, y + 1, 2, "A")]))

draw("crop_sprout", obj,
    vline(6, 7, 5, "e"), ellipse(4, 6, 2, 1, "l"), ellipse(9, 6, 2, 1, "g"), px(4, 5, "L"), px(6, 6, "e"))

draw("turnip_growing", obj,
    vline(6, 7, 5, "e"), ellipse(3, 7, 3, 2, "g"), ellipse(10, 7, 3, 2, "G"), ellipse(6, 4, 2, 3, "l"),
    dots("L", [6, 2], [2, 6]), ellipse(6, 11, 2, 1, "x"))

draw("turnip_ripe", obj,
    ellipse(3, 4, 2, 2, "g"), ellipse(10, 4, 2, 2, "G"), ellipse(7, 3, 2, 3, "l"), px(7, 1, "L"),
    ellipse(7, 9, 5, 4, "h"), ellipse(7, 11, 4, 2, "x"), ellipse(8, 9, 3, 2, "h"),
    dots("H", [10, 7], [11, 8], [11, 9]), dots("x", [4, 7], [5, 7]))

draw("tomato_growing", obj,
    vline(6, 2, 11, "e"), vline(7, 2, 11, "G"),
    ellipse(3, 5, 3, 2, "g"), ellipse(10, 7, 3, 2, "G"), ellipse(4, 10, 2, 1, "g"), ellipse(7, 2, 2, 1, "l"),
    dots("y", [10, 3], [3, 8]))

draw("tomato_ripe", obj,
    vline(6, 2, 11, "e"), vline(7, 2, 11, "G"),
    ellipse(3, 4, 3, 2, "g"), ellipse(10, 5, 3, 2, "G"), ellipse(7, 2, 3, 1, "l"),
    [[3, 8], [10, 10], [6, 11], [10, 2]].map(([x, y]) =>
        [circ(x, y, 2, "r"), px(x - 1, y - 1, "o"), px(x + 1, y + 1, "R")]))

// broad leaves, then the potatoes pushing out of the ridge
draw("potato_growing", obj,
    vline(6, 6, 6, "e"), ellipse(3, 8, 3, 2, "G"), ellipse(10, 8, 3, 2, "g"), ellipse(6, 5, 3, 3, "g"),
    dots("l", [5, 3], [2, 7], [10, 7]), dots("x", [6, 2], [9, 4]))
draw("potato_ripe", obj,
    ellipse(4, 4, 3, 2, "G"), ellipse(10, 4, 3, 2, "g"), ellipse(7, 3, 2, 2, "l"), dots("x", [7, 1], [11, 3], [2, 3]),
    [[4, 10], [10, 10], [7, 12]].map(([x, y]) => [ellipse(x, y, 2, 2, "a"), px(x - 1, y - 1, "x"), px(x + 1, y + 1, "A")]))

// a sprawling vine; ripe, one fat pumpkin
draw("pumpkin_growing", obj,
    ellipse(3, 8, 3, 3, "G"), ellipse(10, 6, 3, 3, "g"), ellipse(7, 10, 3, 2, "e"), line(2, 11, 12, 9, "e"),
    dots("l", [2, 6], [10, 4]), dots("y", [7, 4], [6, 4], [7, 3]))
draw("pumpkin_ripe", obj,
    ellipse(7, 8, 6, 5, "Y"), ellipse(4, 8, 2, 4, "o"), ellipse(7, 8, 2, 4, "Y"), ellipse(6, 7, 1, 3, "y"),
    vline(3, 6, 5, "o"), vline(10, 5, 7, "R"), rect(6, 1, 2, 3, "e"), ellipse(10, 2, 2, 1, "g"))

// ---------- farm buildings ----------

draw("shipping_bin", obj,
    rect(0, 3, 14, 11, "n"), rect(0, 2, 14, 4, "m"), hline(0, 2, 14, "x"), hline(0, 6, 14, "M"),
    vline(3, 7, 7, "N"), vline(10, 7, 7, "N"), hline(0, 13, 14, "N"),
    rect(5, 8, 4, 3, "y"), hline(5, 10, 4, "Y"))

draw("shop_stall", obj,
    rect(0, 8, 14, 6, "N"), rect(0, 8, 14, 2, "m"), vline(1, 4, 4, "M"), vline(12, 4, 4, "M"),
    rect(0, 0, 14, 4, "r"), [2, 7, 12].map(x => rect(x, 0, 2, 4, "x")),
    [0, 4, 9].map(x => px(x, 4, "R")), [2, 7, 12].map(x => px(x, 4, "c")),
    circ(4, 7, 1, "r"), circ(7, 7, 1, "h"), circ(10, 7, 1, "y"))

// fence running north-south
draw("fence_post", full,
    rect(6, 0, 4, 16, "k"), vline(7, 0, 16, "m"), vline(8, 0, 16, "N"),
    rect(5, 1, 6, 11, "k"), rect(6, 2, 4, 9, "n"), vline(6, 2, 9, "m"), vline(9, 2, 9, "N"), hline(6, 2, 4, "m"))

// tufts taller than the grass floor, so they read as something to cut
draw("tall_grass", full,
    [[2, 15, 7], [4, 14, 4], [7, 15, 5], [10, 14, 6], [13, 15, 4], [9, 12, 3]].map(([x, y, h]) => [
        line(x, y, x - 2, y - h, "E"), line(x, y, x, y - h - 2, "G"), line(x, y, x + 2, y - h, "e"),
        px(x, y - h - 2, "L"), px(x - 2, y - h, "l"),
    ]))

// a framed pane set into the house wall
draw("window", { base: "house_wall" },
    rect(2, 3, 12, 10, "M"), rect(3, 4, 10, 8, "x"), rect(4, 5, 8, 6, "u"),
    vline(7, 5, 6, "x"), hline(4, 8, 8, "x"), px(5, 6, "v"), px(9, 6, "v"), hline(2, 13, 12, "m"))

draw("door_shut", { base: "door" })

// ---------- things the player puts down ----------

draw("chest", obj,
    rect(0, 3, 14, 11, "N"), rect(0, 3, 14, 4, "m"), hline(0, 3, 14, "x"), hline(0, 7, 14, "M"),
    vline(2, 3, 11, "M"), vline(11, 3, 11, "M"), rect(5, 6, 4, 4, "y"), rect(6, 8, 2, 1, "Y"))

draw("sprinkler", full,
    rect(5, 9, 6, 6, "k"), rect(6, 10, 4, 4, "s"), hline(6, 10, 4, "t"), rect(7, 5, 2, 5, "S"),
    rect(4, 3, 8, 3, "k"), hline(5, 4, 6, "t"), dots("v", [2, 2], [13, 2], [1, 5], [14, 5], [7, 1], [9, 0]))

// flagstones over whatever ground is there
draw("stone_path", full,
    [[1, 1, 6, 5], [9, 2, 6, 5], [2, 8, 6, 7], [10, 9, 5, 6]].map(([x, y, w, h]) =>
        [rect(x, y, w, h, "S"), rect(x, y, w, h - 1, "s"), hline(x, y, w - 1, "t")]))

// the box beside the house: a broad lidded crate with iron bands and a latch
draw("storage_box", obj,
    rect(0, 2, 14, 12, "n"), rect(0, 2, 14, 5, "m"), hline(0, 2, 14, "x"), hline(0, 7, 14, "M"),
    [2, 11].map(x => [vline(x, 2, 12, "S"), vline(x + 1, 2, 12, "s")]),
    rect(6, 6, 3, 4, "y"), px(7, 8, "Y"), hline(0, 13, 14, "N"))

// later frames of the water animation
for (const phase of [1, 2, 3]) waterFrame(`water_${phase + 1}`, phase)

// a lantern on a post: lit by the game after dark
draw("lamp", full,
    rect(5, 0, 6, 2, "k"), rect(4, 2, 8, 7, "k"), rect(5, 2, 6, 6, "y"), rect(6, 3, 2, 4, "x"),
    vline(8, 2, 6, "M"), hline(5, 8, 6, "M"), rect(5, 1, 6, 1, "S"),
    rect(6, 9, 4, 7, "k"), vline(7, 9, 6, "n"), vline(8, 9, 6, "N"), hline(5, 15, 6, "k"))

// the other fences and the gate are drawn by art/fences.px.js; these are only stand-ins in the tileset
draw("fence_hard", { base: "fence", swap: { m: "y", n: "n", N: "Y" } })
draw("fence_stone", { base: "fence", swap: { m: "t", n: "s", N: "S" } })
draw("fence_iron", { base: "fence", swap: { m: "S", n: "k", N: "k" } })
draw("gate", full, rect(1, 4, 14, 10, "k"), rect(2, 5, 12, 8, "n"), hline(2, 7, 12, "N"), hline(2, 11, 12, "N"))
draw("gate_open", full, rect(1, 3, 4, 12, "k"), rect(2, 4, 2, 10, "n"), rect(12, 3, 3, 12, "k"), rect(13, 4, 1, 10, "n"))

// a torch pushed into the ground; the game draws the burning one from torch.px.js over this stand-in
draw("torch", full,
    rect(6, 8, 4, 8, "k"), vline(7, 9, 6, "n"), vline(8, 9, 6, "N"), rect(5, 2, 6, 7, "k"), rect(6, 3, 4, 5, "o"), rect(7, 5, 2, 3, "y"))

// a campfire; the game draws it from campfire.px.js over this stand-in
draw("campfire", full, rect(1, 9, 14, 6, "k"), rect(2, 10, 12, 4, "S"), hline(3, 10, 10, "t"), rect(6, 4, 4, 7, "o"), rect(7, 7, 2, 3, "y"))

// stand-in: the game draws purple clumps (grass.px.js) over it
draw("poison_grass", { base: "tall_grass", swap: { g: "h", G: "H", l: "h" } })

// a wooden warning board on a post
draw("sign", full,
    rect(2, 2, 12, 8, "k"), rect(3, 3, 10, 6, "m"), hline(3, 3, 10, "x"), hline(3, 8, 10, "N"),
    rect(7, 4, 2, 3, "r"), rect(7, 8, 2, 1, "r"), rect(6, 10, 4, 6, "k"), vline(7, 10, 5, "n"), vline(8, 10, 5, "N"))

// indoors: a tall wall in three rows (beam, paper, skirting) and the wooden edge round a room
draw("wall_top", full, rect(0, 0, 16, 16, "x"), vline(3, 0, 16, "c"), vline(11, 0, 16, "C"),
    rect(0, 0, 16, 5, "M"), hline(0, 1, 16, "n"), hline(0, 4, 16, "M"))
draw("wall_paper", full, rect(0, 0, 16, 16, "c"), vline(3, 0, 16, "x"), vline(4, 0, 16, "x"), vline(11, 0, 16, "C"))
draw("wall_skirt", full, rect(0, 0, 16, 16, "N"), rect(0, 0, 16, 2, "c"), hline(0, 2, 16, "m"), hline(0, 3, 16, "M"),
    vline(0, 4, 10, "M"), vline(8, 4, 10, "M"), vline(1, 4, 10, "n"), vline(9, 4, 10, "n"), rect(0, 14, 16, 2, "M"))
draw("edge_left", full, rect(0, 0, 16, 16, "k"), rect(12, 0, 3, 16, "n"), vline(12, 0, 16, "m"))
draw("edge_right", full, rect(0, 0, 16, 16, "k"), rect(1, 0, 3, 16, "n"), vline(1, 0, 16, "m"))
draw("edge_bottom", full, rect(0, 0, 16, 16, "k"), rect(0, 1, 16, 3, "n"), hline(0, 1, 16, "m"))

// Mali's walls: green paper with little flowers
const bloom = (x, y) => [px(x, y, "i"), px(x - 1, y + 1, "i"), px(x + 1, y + 1, "i"), px(x, y + 2, "i"), px(x, y + 1, "y"), px(x, y + 3, "G")]
draw("mali_top", full, rect(0, 0, 16, 16, "L"), ...bloom(4, 8), ...bloom(12, 11),
    rect(0, 0, 16, 5, "M"), hline(0, 1, 16, "n"), hline(0, 4, 16, "M"))
draw("mali_paper", full, rect(0, 0, 16, 16, "L"), ...bloom(4, 1), ...bloom(12, 9))
draw("mali_skirt", { base: "wall_skirt", swap: { c: "L" } })
// Uncle Kham's: upright boards all the way up
draw("kham_top", full, rect(0, 0, 16, 16, "n"), ...[0, 8].flatMap(x => [vline(x, 0, 16, "M"), vline(x + 1, 0, 16, "m")]),
    rect(0, 0, 16, 5, "M"), hline(0, 1, 16, "n"), hline(0, 4, 16, "M"))
draw("kham_paper", full, rect(0, 0, 16, 16, "n"), ...[0, 8].flatMap(x => [vline(x, 0, 16, "M"), vline(x + 1, 0, 16, "m")]), px(4, 6, "M"), px(12, 13, "M"))
draw("kham_skirt", { base: "wall_skirt", swap: { c: "n" } })
draw("floor_check", full, rect(0, 0, 16, 16, "x"), rect(0, 0, 8, 8, "C"), rect(8, 8, 8, 8, "C"))
draw("floor_dark", full, rect(0, 0, 16, 16, "N"), hline(0, 0, 16, "n"), hline(0, 7, 16, "M"),
    hline(0, 8, 16, "n"), hline(0, 15, 16, "M"), vline(10, 0, 8, "M"), vline(3, 8, 8, "M"))

// a carpenter's workbench: stout wooden bench with tools and a blueprint on top
draw("workbench", full,
    rect(0, 3, 16, 6, "k"),
    rect(1, 4, 14, 4, "m"), hline(1, 4, 14, "x"), hline(1, 7, 14, "N"),
    // blueprint sheet on the right, hammer head on the left
    rect(9, 4, 5, 3, "c"), px(10, 5, "b"), px(12, 5, "b"),
    rect(3, 4, 3, 2, "s"), px(3, 4, "t"), hline(4, 6, 3, "n"),
    // apron, lower shelf and legs
    rect(1, 9, 14, 7, "k"),
    rect(2, 9, 2, 6, "n"), rect(12, 9, 2, 6, "N"),
    rect(4, 9, 8, 2, "N"), rect(4, 12, 8, 2, "n"), hline(4, 12, 8, "m"),
    // metal vise on the left edge
    rect(0, 8, 3, 3, "S"), px(1, 8, "t"))

// stand-ins for large rock and large bush (drawn from props.px.js over these tiles)
draw("rock_big", obj, ellipse(7, 8, 6, 5, "s"), ellipse(8, 10, 5, 3, "S"), ellipse(5, 5, 2, 1, "t"))
draw("bush_big", obj, circ(7, 8, 6, "G"), circ(4, 6, 3, "g"), circ(9, 5, 3, "g"), dots("r", [5, 8], [10, 7]))

// mine cavern ground, solid rock walls, cave archway entrance, and smelting furnace
draw("cave_floor", full,
    rect(0, 0, 16, 16, "S"),
    dots("k", [2, 3], [9, 1], [13, 7], [5, 11], [11, 14], [1, 13]),
    dots("s", [4, 5], [11, 4], [7, 9], [14, 12], [3, 14]))
draw("cave_wall", full,
    rect(0, 0, 16, 16, "k"),
    rect(1, 1, 14, 10, "S"),
    hline(2, 2, 12, "s"), hline(1, 11, 14, "k"),
    dots("s", [3, 4], [10, 5], [6, 8], [12, 7]),
    dots("k", [5, 3], [11, 9], [2, 10], [8, 6]))
draw("mine_entrance", full,
    rect(0, 0, 16, 16, "S"),
    rect(1, 0, 14, 14, "s"),
    rect(2, 1, 12, 13, "S"),
    rect(4, 4, 8, 12, "k"),
    rect(5, 3, 6, 2, "k"),
    hline(3, 2, 10, "n"), vline(3, 3, 13, "n"), vline(12, 3, 13, "n"),
    px(4, 3, "m"), px(11, 3, "m"))
draw("furnace", full,
    rect(2, 1, 12, 14, "k"),
    rect(3, 2, 10, 12, "S"),
    rect(4, 2, 8, 3, "s"),
    hline(4, 2, 8, "t"),
    // chimney & glowing firebox
    rect(5, 0, 6, 3, "k"), rect(6, 1, 4, 2, "S"),
    rect(5, 8, 6, 5, "k"),
    rect(6, 9, 4, 3, "r"), rect(7, 10, 2, 2, "y"),
    dots("s", [4, 6], [11, 6], [4, 12], [11, 12]))

// stand-ins for mine ore nodes (drawn from mine_nodes.png over these solid tiles)
for (const [name, accent] of [
    ["copper_node", "m"], ["iron_node", "t"], ["gold_node", "y"],
    ["iridium_node", "b"], ["coal_node", "k"], ["geode_node", "c"],
    ["quartz_node", "x"], ["gem_node", "r"], ["diamond_node", "b"],
])
{
    draw(name, obj, ellipse(7, 8, 5, 4, "S"), ellipse(6, 7, 3, 2, "s"), dots(accent, [5, 7], [9, 6], [8, 9]))
}

// quality sprinkler (gold & iron nozzle watering 8 tiles) and bright brass mining lantern
draw("quality_sprinkler", obj,
    rect(4, 5, 8, 8, "S"), rect(5, 6, 6, 6, "s"),
    rect(6, 3, 4, 3, "y"), rect(6, 12, 4, 2, "y"),
    rect(2, 7, 3, 3, "y"), rect(11, 7, 3, 3, "y"),
    rect(6, 7, 4, 4, "b"), px(7, 8, "t"))
draw("lantern", obj,
    hline(6, 2, 4, "m"), vline(5, 3, 2, "m"), vline(10, 3, 2, "m"),
    rect(4, 4, 8, 2, "n"),
    rect(5, 6, 6, 6, "y"), rect(6, 7, 4, 4, "x"),
    vline(5, 6, 6, "m"), vline(10, 6, 6, "m"),
    rect(4, 12, 8, 2, "n"), hline(5, 14, 6, "k"))

// mine ladders: down into a dark pit, and up toward the surface
draw("ladder_down", obj,
    rect(2, 2, 12, 12, "k"),
    rect(3, 3, 10, 10, "k"),
    vline(4, 2, 12, "n"), vline(11, 2, 12, "n"),
    vline(5, 2, 12, "m"), vline(10, 2, 12, "m"),
    hline(5, 4, 6, "m"), hline(5, 7, 6, "m"), hline(5, 10, 6, "m"), hline(5, 13, 6, "n"))
draw("ladder_up", obj,
    rect(3, 0, 10, 15, "S"),
    rect(4, 0, 8, 14, "k"),
    vline(4, 0, 15, "n"), vline(11, 0, 15, "n"),
    vline(5, 0, 15, "m"), vline(10, 0, 15, "m"),
    hline(5, 2, 6, "x"), hline(5, 5, 6, "m"), hline(5, 8, 6, "m"), hline(5, 11, 6, "m"), hline(5, 14, 6, "n"))

// village notice board: wooden frame with pinned daily quest notes
draw("quest_board", obj,
    rect(1, 2, 14, 10, "k"),
    rect(2, 3, 12, 8, "n"),
    rect(3, 4, 10, 6, "m"),
    // pinned parchment notes + red pushpins
    rect(4, 5, 3, 4, "x"), px(5, 5, "r"),
    rect(9, 4, 3, 4, "c"), px(10, 4, "r"),
    rect(7, 7, 3, 3, "x"), px(8, 7, "y"),
    // wooden posts
    rect(3, 12, 2, 4, "n"), rect(11, 12, 2, 4, "n"),
    vline(3, 12, 4, "k"), vline(12, 12, 4, "k"))

// ---------- sheet (same order as TILES) ----------

const ORDER = [
    "grass", "dirt", "path", "sand", "water", "wood_floor",
    "house_wall", "plaster_wall", "door", "tree_trunk", "rock", "bush", "fence", "flowers", "bed", "table", "rug",
    "tree_top", "roof",
    "soil_tilled", "soil_watered",
    "crop_seed", "crop_sprout", "turnip_growing", "turnip_ripe", "tomato_growing", "tomato_ripe",
    "shipping_bin", "shop_stall",
    "fence_post", "tall_grass", "window", "door_shut",
    "chest", "sprinkler", "stone_path",
    "storage_box",
    "water_2", "water_3", "water_4",
    "potato_growing", "potato_ripe", "pumpkin_growing", "pumpkin_ripe",
    "lamp",
    "fence_hard", "fence_stone", "fence_iron", "gate", "gate_open",
    "torch", "campfire", "poison_grass", "sign",
    "wall_top", "wall_paper", "wall_skirt", "edge_left", "edge_right", "edge_bottom",
    "mali_top", "mali_paper", "mali_skirt", "kham_top", "kham_paper", "kham_skirt", "floor_check", "floor_dark",
    "workbench", "rock_big", "bush_big",
    "cave_floor", "cave_wall", "mine_entrance", "furnace",
    "copper_node", "iron_node", "gold_node", "iridium_node", "coal_node", "geode_node", "quartz_node", "gem_node", "diamond_node",
    "quality_sprinkler", "lantern", "ladder_down", "ladder_up", "quest_board",
]
sheet("tiles", ORDER, { cols: 8, pad: 0 })

// ---------- review board (not shipped): repeats and objects on their ground ----------

const patch = (name, x, y, cols = 3, rows = 3) => tile(name, x, y, cols, rows)
scene("board", { w: 192, h: 112, bg: "k" },
    patch("grass", 0, 0), patch("dirt", 48, 0), patch("path", 96, 0), patch("water", 144, 0),
    patch("roof", 0, 48), patch("house_wall", 48, 48), patch("rug", 96, 48), patch("wood_floor", 144, 48),
    tile("grass", 0, 96, 12, 1), tile("grass", 0, 80, 1, 1), stamp("tree_top", 0, 80),
    ...["tree_trunk", "rock", "bush", "flowers", "fence", "fence_post", "shipping_bin", "shop_stall", "bed", "table", "door"]
        .map((name, i) => stamp(name, i * 16, 96)))
