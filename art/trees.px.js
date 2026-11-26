// Big trees (48x64, three tiles wide and four tall), drawn over their trunk tile. See art/README.md.
// Same direction as the tiles: dark plum outline, light from the top-left.

pal({
    k: "#2a1c26",                                           // outline
    l: "#8cc45f", g: "#68a64a", G: "#4c8640", e: "#2f6e3a", E: "#245532",   // leaves, light -> dark
    m: "#b07d4d", n: "#8d5f3a", N: "#6b4429", M: "#4c2f1e",  // bark
})

/** 46x62 of drawing plus the 1px outline = 48x64. The trunk's foot is the bottom centre. */
const tree = { w: 46, h: 62, outline: "k" }

const trunk = (top) => [
    rect(19, top, 8, 60 - top, "n"), vline(19, top, 60 - top, "m"), vline(20, top, 60 - top, "m"),
    rect(24, top, 3, 60 - top, "N"), vline(26, top, 60 - top, "M"),
    poly([14, 62, 19, 55, 27, 55, 32, 62], "n"), poly([24, 55, 27, 55, 32, 62, 26, 62], "N"),
    px(22, top + 8, "M"), px(23, top + 9, "M"), px(21, top + 14, "M"),
]

/** One tier of pine boughs: a skirt with a ragged lower edge. */
const bough = (top, bottom, half) => [
    poly([23, top, 23 + half, bottom, 23 - half, bottom], "G"),
    poly([23, top, 23 + half, bottom, 25, bottom], "e"),
    ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => {
        const x = 23 + Math.round(i * half / 4.5)
        return poly([x - 3, bottom - 1, x + 3, bottom - 1, x, bottom + 3], i > 1 ? "e" : "G")
    }),
    line(23, top + 3, 23 - half + 5, bottom - 3, "g", 2),
    line(21, top + 8, 23 - half + 9, bottom - 4, "l"),
    hline(23 - half + 4, bottom + 1, half * 2 - 8, "E"),
]

sprite("pine", tree,
    ...trunk(44),
    ...bough(24, 47, 21),
    ...bough(12, 33, 17),
    ...bough(0, 19, 12))

/** A clump of leaves lit from the top-left. */
const clump = (x, y, r) => [
    circ(x, y, r, "e"), circ(x - 1, y - 1, r - 1, "G"), circ(x - 3, y - 3, r - 4, "g"),
    circ(x - 4, y - 4, Math.max(1, r - 8), "l"),
]

sprite("oak", tree,
    ...trunk(34),
    line(23, 42, 12, 32, "n", 3), line(23, 40, 34, 30, "N", 3),
    ...clump(11, 30, 11),
    ...clump(34, 29, 11),
    ...clump(23, 35, 11),
    ...clump(15, 17, 12),
    ...clump(31, 16, 12),
    ...clump(23, 12, 12),
    ...clump(23, 25, 10),
    ...[[8, 26], [18, 9], [28, 7], [38, 24], [30, 32], [14, 36], [24, 20], [35, 13]].map(([x, y]) => px(x, y, "l")),
    ...[[13, 41], [27, 44], [40, 34], [20, 28], [33, 22], [9, 35]].map(([x, y]) => px(x, y, "E")))

sheet("trees", ["pine", "oak"], { cols: 2, pad: 0 })
