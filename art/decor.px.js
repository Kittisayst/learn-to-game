// Ground clutter, the tree stump and soft shadows. See art/README.md to rebuild.
// Clutter and the stump are 16x16 frames of one sheet; each shadow is its own image.

pal({
    k: "#2a1c26",
    b: "#b07d4d", B: "#7d5233", m: "#c5935f", M: "#5f3d27",     // wood
    s: "#aaaab4", S: "#74737f", t: "#d4d4dc",                   // stone
    g: "#5e9c48", G: "#3f7338", l: "#7cbc58", L: "#a0d06c",     // greens
    r: "#c24a38", R: "#8f3428", c: "#eadbbc", C: "#c3ae8a",     // mushroom
    w: "#fdf3f7", y: "#f2c94c",
    h: "#00000040", H: "#00000026",                             // shadow, soft edge
})

const piece = { w: 16, h: 16 }

// fallen sticks
sprite("twig_a", piece, line(3, 11, 12, 7, "B", 2), line(3, 10, 12, 6, "b"), line(7, 9, 6, 5, "B"), px(13, 6, "m"),
    hline(4, 13, 8, "H"))
sprite("twig_b", piece, line(4, 7, 11, 12, "B", 2), line(4, 6, 11, 11, "b"), line(8, 9, 11, 8, "B"), px(3, 6, "m"))

// small stones, too little to break
sprite("pebbles_a", piece, ellipse(5, 10, 3, 2, "S"), ellipse(5, 9, 2, 1, "s"), px(4, 9, "t"),
    ellipse(11, 12, 2, 1, "S"), px(10, 11, "s"))
sprite("pebbles_b", piece, ellipse(10, 8, 2, 2, "S"), px(9, 7, "t"), px(10, 7, "s"), px(5, 11, "S"), px(6, 11, "s"),
    px(12, 12, "s"))

sprite("mushroom", piece, hline(5, 13, 7, "H"), rect(7, 9, 3, 4, "c"), vline(9, 9, 4, "C"),
    ellipse(8, 8, 4, 2, "r"), hline(5, 9, 7, "R"), px(6, 7, "w"), px(9, 6, "w"), px(10, 8, "w"))

// tufts of longer lawn
sprite("tuft_a", piece, line(6, 12, 4, 7, "G"), line(7, 12, 7, 6, "l"), line(8, 12, 10, 8, "G"), line(9, 12, 12, 10, "l"),
    px(7, 5, "L"))
sprite("tuft_b", piece, line(5, 9, 4, 6, "G"), line(6, 9, 7, 5, "l"), line(10, 13, 9, 10, "G"), line(11, 13, 12, 9, "l"),
    px(7, 4, "L"), px(12, 8, "L"))

sprite("daisy", piece,
    ...[[5, 6], [11, 10]].flatMap(([x, y]) => [vline(x, y + 2, 3, "G"),
        px(x - 1, y, "w"), px(x + 1, y, "w"), px(x, y - 1, "w"), px(x, y + 1, "w"), px(x, y, "y")]))

// what is left when a tree comes down
sprite("stump", piece,
    ellipse(8, 13, 7, 2, "h"),
    rect(4, 8, 9, 5, "k"), rect(5, 8, 7, 5, "B"), vline(5, 8, 5, "b"), vline(11, 8, 5, "M"),
    poly([2, 14, 4, 11, 6, 13], "B"), poly([14, 14, 12, 11, 10, 13], "M"),
    ellipse(8, 8, 5, 3, "k"), ellipse(8, 8, 4, 2, "m"), ellipse(8, 8, 2, 1, "b"), px(8, 8, "B"))

sheet("decor", ["twig_a", "twig_b", "pebbles_a", "pebbles_b", "mushroom", "tuft_a", "tuft_b", "daisy", "stump"],
    { cols: 5, pad: 0 })

// ---------- shadows ----------

const shadow = (name, w, h) => sprite(name, { w, h },
    ellipse(Math.floor(w / 2), Math.floor(h / 2), Math.floor(w / 2), Math.floor(h / 2), "H"),
    ellipse(Math.floor(w / 2), Math.floor(h / 2), Math.floor(w / 2) - 2, Math.max(1, Math.floor(h / 2) - 1), "h"))

shadow("shadow_actor", 13, 5)
shadow("shadow_tree", 37, 13)
shadow("shadow_stall", 47, 9)
