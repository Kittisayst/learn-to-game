// The farm shop stall (48x48: three tiles wide, three tall), drawn over its row of shop_stall tiles.
// Same direction as the tiles: dark plum outline, light from the top-left.

pal({
    k: "#2a1c26",                                       // outline
    n: "#b07d4d", N: "#8d5f3a", m: "#c5935f", M: "#5f3d27",   // wood
    r: "#c24a38", R: "#94342e", o: "#da6a4b",           // red
    x: "#f4ead2", c: "#e4d5b5", C: "#c3ae8a",           // canvas
    y: "#f2c94c", Y: "#c99a2e",                         // gold
    g: "#5e9c48", G: "#3f7338",                         // leaves
    h: "#b07ac4", H: "#855a9c",                         // turnip
    d: "#3b2a30",                                       // shade under the awning
})

/** 46x46 of drawing plus the 1px outline = 48x48. */
const stall = { w: 46, h: 46, outline: "k" }

sprite("stall", stall,
    // sign
    rect(10, 0, 26, 9, "N"), rect(11, 1, 24, 7, "m"), hline(11, 1, 24, "x"), hline(10, 8, 26, "M"),
    text(23, 2, "SHOP", "M", { align: "c" }),

    // shade behind the counter, posts
    rect(4, 18, 38, 12, "d"),
    rect(2, 14, 3, 20, "N"), vline(2, 14, 20, "m"), rect(41, 14, 3, 20, "N"), vline(41, 14, 20, "m"),

    // goods on the counter: turnips, tomatoes, a seed sack
    ...[[8, 27], [12, 28], [10, 24]].map(([x, y]) => [circ(x, y, 2, "h"), px(x - 1, y - 1, "x"), vline(x, y - 4, 2, "g")]).flat(),
    ...[[21, 28], [25, 28], [23, 25]].map(([x, y]) => [circ(x, y, 2, "r"), px(x - 1, y - 1, "o"), px(x, y - 3, "G")]).flat(),
    rect(32, 22, 8, 9, "c"), hline(32, 22, 8, "x"), vline(39, 22, 9, "C"), rect(33, 21, 6, 2, "C"),
    rect(34, 25, 4, 3, "g"),

    // striped awning with a scalloped hem
    poly([4, 9, 42, 9, 46, 18, 0, 18], "r"),
    ...[0, 1, 2, 3].map(i => poly([9 + i * 9, 9, 14 + i * 9, 9, 15 + i * 10, 18, 9 + i * 10, 18], "x")),
    hline(4, 9, 38, "o"),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => circ(3 + i * 6, 19, 3, i % 2 ? "x" : "r")),
    hline(0, 18, 46, "R"),

    // counter
    rect(1, 31, 44, 4, "m"), hline(1, 31, 44, "x"), hline(1, 34, 44, "M"),
    rect(3, 35, 40, 11, "N"), ...[3, 11, 19, 27, 35].map(x => [vline(x, 35, 11, "n"), vline(x + 7, 35, 11, "M")]).flat(),
    hline(3, 45, 40, "M"),
    // coin plaque
    circ(23, 40, 4, "Y"), circ(22, 39, 3, "y"), vline(23, 38, 5, "Y"))
