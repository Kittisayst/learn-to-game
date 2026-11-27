// Furniture indoors. Frame names match world/furniture.ts (the fireplace has three, for its fire);
// `sleeper` is the head on the pillow of whoever is in a bed. See art/README.md to rebuild.
pal({
    k: "#2a1c26",
    n: "#b07d4d", N: "#8d5f3a", m: "#cf9d66", M: "#5f3d27", d: "#432a1c",    // wood
    x: "#f4ead2", c: "#e4d5b5", C: "#c3ae8a",                                  // linen
    r: "#c24a38", R: "#8f2f2c", o: "#e0744c",                                  // red
    u: "#4a79bd", U: "#2f548c", v: "#8ab6e8",                                  // blue
    g: "#5e9c48", G: "#3d7036", l: "#8cc463",                                  // green
    s: "#a8a2a8", S: "#77717c", t: "#cfc9cf",                                  // stone and metal
    y: "#f2c94c", Y: "#c99a2e", F: "#f58a2a", w: "#fff6c8",                    // gold and fire
    p: "#e8a0b8", P: "#b0627e", h: "#b07ac4",                                  // flowers
})

sprite("window", { w: 18, h: 22, outline: "k" },
    rect(0, 0, 18, 20, "n"), rect(2, 2, 14, 16, "v"), vline(8, 2, 16, "n"), vline(9, 2, 16, "n"), hline(2, 10, 14, "n"),
    rect(3, 3, 3, 4, "x"), rect(11, 3, 3, 4, "x"), rect(0, 20, 18, 2, "m"))
sprite("painting", { w: 20, h: 14, outline: "k" },
    rect(0, 0, 20, 14, "Y"), rect(2, 2, 16, 10, "v"), poly([2, 11, 7, 5, 12, 11], "g"), poly([8, 11, 13, 7, 17, 11], "G"), ellipse(14, 4, 1, 1, "w"))
sprite("clock", { w: 12, h: 14, outline: "k" }, ellipse(6, 6, 5, 5, "N"), ellipse(6, 6, 3, 3, "x"), vline(6, 4, 3, "k"), hline(6, 6, 2, "k"), rect(5, 11, 2, 3, "y"))
sprite("stove", { w: 14, h: 26, outline: "k" },
    rect(3, 0, 3, 8, "S"), rect(0, 8, 14, 18, "S"), hline(0, 8, 14, "t"), rect(1, 9, 12, 3, "s"),
    ellipse(4, 10, 2, 1, "d"), ellipse(10, 10, 2, 1, "d"), rect(3, 15, 8, 7, "d"), rect(5, 18, 4, 3, "F"), px(2, 13, "r"), px(11, 13, "r"))
sprite("counter", { w: 30, h: 22, outline: "k" },
    rect(0, 4, 30, 5, "t"), hline(0, 4, 30, "x"), rect(0, 9, 30, 13, "n"), hline(0, 9, 30, "M"),
    vline(10, 10, 12, "N"), vline(20, 10, 12, "N"), px(5, 14, "y"), px(15, 14, "y"), px(25, 14, "y"),
    rect(2, 0, 6, 4, "v"), ellipse(15, 3, 4, 2, "S"), rect(22, 1, 3, 3, "r"), rect(26, 0, 2, 4, "g"))
sprite("dresser", { w: 30, h: 26, outline: "k" },
    rect(0, 2, 30, 24, "n"), rect(0, 2, 30, 3, "m"), ...[8, 16].flatMap(y => [hline(1, y, 28, "M"), px(10, y + 4, "y"), px(19, y + 4, "y")]),
    vline(15, 5, 20, "N"), rect(3, 0, 4, 2, "v"), ellipse(22, 1, 3, 1, "x"))
sprite("bookshelf", { w: 28, h: 40, outline: "k" },
    rect(0, 0, 28, 40, "N"), hline(0, 0, 28, "m"), ...[3, 15, 27].flatMap(y => [rect(2, y, 24, 10, "d"),
    rect(3, y + 2, 3, 8, "r"), rect(6, y + 3, 2, 7, "u"), rect(8, y + 1, 3, 9, "g"), rect(12, y + 2, 2, 8, "y"), rect(15, y + 4, 3, 6, "h"), rect(19, y + 2, 3, 8, "u"), rect(23, y + 3, 2, 7, "o")]), rect(1, 38, 26, 2, "M"))
sprite("table", { w: 30, h: 24, outline: "k" },
    rect(0, 2, 30, 14, "n"), hline(0, 2, 30, "m"), hline(0, 15, 30, "M"), rect(2, 16, 3, 8, "N"), rect(25, 16, 3, 8, "N"),
    ellipse(8, 8, 4, 3, "x"), ellipse(8, 8, 2, 1, "o"), ellipse(21, 8, 4, 3, "x"), rect(13, 4, 4, 5, "r"), px(14, 2, "l"), px(15, 3, "g"))
sprite("chair", { w: 12, h: 20, outline: "k" },
    rect(1, 0, 10, 10, "N"), rect(3, 2, 6, 7, "M"), rect(0, 10, 12, 5, "n"), hline(0, 10, 12, "m"), rect(1, 15, 2, 5, "N"), rect(9, 15, 2, 5, "N"))
sprite("plant_big", { w: 16, h: 26, outline: "k" },
    ellipse(8, 8, 7, 7, "g"), ellipse(5, 6, 3, 3, "l"), ellipse(11, 12, 3, 3, "G"), px(4, 10, "l"), px(12, 5, "l"), rect(7, 14, 2, 4, "G"), poly([2, 17, 14, 17, 12, 26, 4, 26], "o"), hline(2, 17, 12, "r"))
sprite("flower_pot", { w: 14, h: 18, outline: "k" },
    px(3, 3, "p"), ellipse(4, 4, 2, 2, "p"), px(4, 4, "y"), ellipse(10, 2, 2, 2, "h"), px(10, 2, "y"), ellipse(8, 7, 2, 2, "r"), px(8, 7, "y"), vline(4, 6, 6, "g"), vline(8, 9, 4, "g"), vline(10, 4, 8, "g"), poly([2, 11, 12, 11, 10, 18, 4, 18], "o"))
sprite("sleeper", { w: 10, h: 8, outline: "k" },
    ellipse(5, 3, 4, 3, "N"), rect(2, 3, 6, 5, "c"), rect(1, 2, 8, 2, "N"), hline(2, 5, 2, "k"), hline(6, 5, 2, "k"), px(5, 7, "r"))

const bed = (name, quilt, dark, light) => sprite(name, { w: 30, h: 46, outline: "k" },
    rect(0, 0, 30, 10, "N"), hline(0, 0, 30, "m"), rect(3, 3, 24, 5, "n"), rect(0, 0, 3, 12, "M"), rect(27, 0, 3, 12, "M"),
    rect(2, 9, 26, 32, "x"),
    rect(6, 11, 18, 8, "t"), rect(7, 12, 16, 6, "x"),
    rect(1, 20, 28, 22, quilt), rect(1, 20, 28, 3, "x"), hline(1, 23, 28, dark),
    ...[8, 15, 22].flatMap(x => [vline(x, 24, 17, dark)]), ...[29, 35].flatMap(y => [hline(1, y, 28, light)]),
    rect(0, 41, 30, 5, "N"), hline(0, 41, 30, "m"), rect(0, 38, 3, 8, "M"), rect(27, 38, 3, 8, "M"))
bed("bed_red", "r", "R", "o")
bed("bed_flower", "p", "P", "x")
bed("bed_blue", "u", "U", "v")

const rug = (name, w, h, edge, mid, centre) => sprite(name, { w, h },
    rect(0, 0, w, h, edge), rect(2, 2, w - 4, h - 4, "x"), rect(4, 4, w - 8, h - 8, mid),
    poly([w / 2, 6, w - 8, h / 2, w / 2, h - 6, 8, h / 2], centre), ellipse(w / 2, h / 2, 3, 3, "y"))
rug("rug_red", 48, 32, "R", "r", "o")
rug("rug_green", 48, 32, "G", "g", "l")
rug("rug_blue", 48, 32, "U", "u", "v")
sprite("mat", { w: 28, h: 10 }, rect(0, 0, 28, 10, "M"), rect(2, 2, 24, 6, "n"), ...[4, 8, 12, 16, 20, 24].flatMap(x => [vline(x, 3, 4, "N")]))

sprite("fireplace_a", { w: 30, h: 54, outline: "k" },
    rect(7, 0, 16, 26, "S"), ...[2, 8, 14, 20].flatMap(y => [hline(7, y, 16, "s"), vline(y % 4 ? 12 : 17, y, 6, "s")]),
    rect(0, 24, 30, 6, "M"), hline(0, 24, 30, "m"),
    rect(2, 30, 26, 24, "S"), ...[32, 40, 48].flatMap(y => [hline(2, y, 26, "s"), vline(6, y, 8, "s"), vline(23, y, 8, "s")]),
    rect(7, 34, 16, 18, "d"), ellipse(15, 45, 5, 6, "F"), ellipse(15, 47, 3, 4, "y"), ellipse(15, 49, 1, 2, "w"),
    rect(8, 50, 14, 2, "N"), rect(10, 48, 4, 2, "M"))
sprite("fireplace_b", { w: 30, h: 54, outline: "k" },
    rect(7, 0, 16, 26, "S"), ...[2, 8, 14, 20].flatMap(y => [hline(7, y, 16, "s"), vline(y % 4 ? 12 : 17, y, 6, "s")]),
    rect(0, 24, 30, 6, "M"), hline(0, 24, 30, "m"),
    rect(2, 30, 26, 24, "S"), ...[32, 40, 48].flatMap(y => [hline(2, y, 26, "s"), vline(6, y, 8, "s"), vline(23, y, 8, "s")]),
    rect(7, 34, 16, 18, "d"), ellipse(14, 44, 5, 7, "F"), ellipse(16, 47, 3, 4, "y"), ellipse(15, 49, 2, 1, "w"), px(11, 37, "F"),
    rect(8, 50, 14, 2, "N"), rect(10, 48, 4, 2, "M"))
sprite("fireplace_c", { w: 30, h: 54, outline: "k" },
    rect(7, 0, 16, 26, "S"), ...[2, 8, 14, 20].flatMap(y => [hline(7, y, 16, "s"), vline(y % 4 ? 12 : 17, y, 6, "s")]),
    rect(0, 24, 30, 6, "M"), hline(0, 24, 30, "m"),
    rect(2, 30, 26, 24, "S"), ...[32, 40, 48].flatMap(y => [hline(2, y, 26, "s"), vline(6, y, 8, "s"), vline(23, y, 8, "s")]),
    rect(7, 34, 16, 18, "d"), ellipse(16, 46, 5, 5, "F"), ellipse(14, 46, 3, 5, "y"), ellipse(15, 49, 1, 2, "w"), px(19, 36, "r"),
    rect(8, 50, 14, 2, "N"), rect(10, 48, 4, 2, "M"))

sprite("pot", { w: 22, h: 20, outline: "k" },
    rect(1, 5, 20, 12, "S"), rect(0, 4, 22, 3, "s"), ellipse(11, 4, 9, 2, "F"), px(7, 3, "g"), px(13, 3, "r"), px(11, 4, "y"),
    rect(3, 17, 3, 3, "d"), rect(16, 17, 3, 3, "d"), hline(2, 12, 18, "t"), px(8, 0, "t"), px(12, 1, "t"))
sprite("tools_rack", { w: 28, h: 18, outline: "k" },
    rect(0, 3, 28, 3, "M"), line(4, 3, 4, 16, "n", 2), rect(1, 14, 8, 3, "s"), line(13, 3, 13, 15, "n", 2), poly([13, 12, 19, 10, 19, 16, 14, 16], "s"), line(23, 3, 23, 16, "n", 2), rect(20, 3, 7, 3, "S"))
sprite("rocker", { w: 20, h: 24, outline: "k" },
    rect(3, 0, 12, 14, "N"), vline(6, 2, 11, "m"), vline(9, 2, 11, "m"), vline(12, 2, 11, "m"), rect(2, 13, 16, 5, "r"), rect(3, 18, 2, 4, "M"), rect(15, 18, 2, 4, "M"), line(0, 21, 10, 23, "M", 2), line(10, 23, 19, 20, "M", 2))
sprite("toy", { w: 12, h: 10, outline: "k" }, rect(1, 2, 8, 5, "u"), rect(7, 0, 4, 4, "r"), ellipse(3, 8, 1, 1, "y"), ellipse(8, 8, 1, 1, "y"))
sprite("loom", { w: 30, h: 24, outline: "k" },
    rect(1, 0, 3, 24, "N"), rect(26, 0, 3, 24, "N"), rect(0, 2, 30, 3, "n"), rect(0, 19, 30, 3, "n"), ...[6, 9, 12, 15, 18, 21, 24].flatMap(x => [vline(x, 5, 14, "c")]), rect(5, 12, 21, 7, "o"), hline(5, 14, 21, "y"), hline(5, 17, 21, "r"))
sprite("basket", { w: 14, h: 12, outline: "k" },
    rect(1, 4, 12, 8, "m"), ...[5, 8, 11].flatMap(y => [hline(1, y, 12, "N")]), ...[3, 6, 9, 12].flatMap(x => [vline(x, 4, 8, "n")]), rect(0, 3, 14, 2, "n"), px(3, 1, "l"), px(4, 2, "g"), px(9, 2, "l"), px(10, 1, "g"))
sprite("bed_small", { w: 14, h: 30, outline: "k" },
    rect(0, 0, 14, 6, "N"), hline(0, 0, 14, "m"), rect(1, 5, 12, 21, "x"), rect(3, 7, 8, 5, "t"),
    rect(1, 13, 12, 14, "y"), hline(1, 13, 12, "x"), hline(1, 19, 12, "Y"), vline(7, 14, 13, "Y"), rect(0, 26, 14, 4, "N"), hline(0, 26, 14, "m"))

sheet("furniture", ["window", "painting", "clock", "stove", "counter", "dresser", "bookshelf", "table", "chair",
    "plant_big", "flower_pot", "bed_red", "sleeper", "rug_red", "mat", "fireplace_a", "fireplace_b", "fireplace_c",
    "bed_flower", "bed_blue", "rug_green", "rug_blue", "pot", "tools_rack", "rocker", "toy", "loom", "basket", "bed_small"], { cols: 6, pad: 1 })
