// Pond banks and water plants (16x16), drawn over water tiles. See art/README.md to rebuild.
// Shore pieces are named for the side(s) where the land is; src/game/world/shore.ts picks them.
// The animated water itself is in tiles.px.js.

pal({
    d: "#c98a3e", l: "#e6b45e", D: "#8a5a2b",   // earth bank
    s: "#8d8c99", S: "#5d5c6a", t: "#bdbcc8",   // stones
    h: "#2b5a8f", v: "#74b2e0", f: "#cde9fa",   // shadow on the water, ripple, foam
    g: "#4c8640", G: "#2f6e3a", e: "#74b355",   // plants
    p: "#f3a6c8", w: "#fdf3f7", y: "#f2d36b",   // flower
    b: "#8d5f3a", B: "#5f3d27",                 // cattail
})

const piece = { w: 16, h: 16 }

// land to the north: we look at the face of the bank
sprite("edge_n", piece,
    rect(0, 0, 16, 3, "d"), hline(0, 0, 16, "l"), hline(0, 2, 16, "D"),
    ...[0, 5, 10].map((x, i) => [
        rect(x, 3, 5, 4, "s"), hline(x + 1, 3, 3, "t"), vline(x + 4, 3, 4, "S"), hline(x, 6, 5, "S"),
        px(x + (i % 2 ? 1 : 2), 5, "S"),
    ]).flat(),
    rect(15, 3, 1, 4, "s"), px(15, 6, "S"),
    hline(0, 7, 16, "h"), hline(0, 8, 16, "h"), hline(2, 9, 3, "v"), hline(10, 9, 3, "v"))

// land to the south: only the lip of the bank shows
sprite("edge_s", piece,
    hline(1, 11, 4, "f"), hline(9, 11, 4, "f"),
    hline(0, 12, 16, "S"), rect(0, 13, 16, 3, "d"), hline(0, 13, 16, "l"),
    px(3, 15, "D"), px(11, 14, "D"), hline(6, 12, 3, "s"), hline(13, 12, 2, "t"))

sprite("edge_w", piece,
    rect(0, 0, 3, 16, "d"), vline(0, 0, 16, "l"), vline(2, 0, 16, "D"),
    vline(3, 0, 16, "s"), vline(4, 0, 16, "S"), vline(5, 0, 16, "h"),
    ...[2, 8, 13].map(y => [hline(3, y, 2, "t"), px(3, y + 1, "t")]).flat(),
    ...[6, 11].map(y => hline(3, y, 2, "S")),
    vline(6, 3, 3, "v"), vline(6, 11, 2, "v"))
sprite("edge_e", { base: "edge_w", flip: "x" })

/** The rounded outer corner (land on two sides), drawn for the top-left and mirrored for the others. */
sprite("corner_nw", piece, (c) => {
    for (let y = 0; y < 9; y++) {
        for (let x = 0; x < 9; x++) {
            const r = Math.hypot(x - 9, y - 9)
            if (r > 11) c.px(x, y, "l")
            else if (r > 9.5) c.px(x, y, "d")
            else if (r > 8.5) c.px(x, y, "D")
            else if (r > 6.5) c.px(x, y, (x + y) % 4 === 0 ? "S" : "s")
            else if (r > 5.5) c.px(x, y, "h")
        }
    }
})
sprite("corner_ne", { base: "corner_nw", flip: "x" })
sprite("corner_sw", { base: "corner_nw", flip: "y" })
sprite("corner_se", { base: "corner_nw", flip: "xy" })

/** The little nub where land only touches diagonally. */
sprite("inner_nw", piece, (c) => {
    for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
            const r = Math.hypot(x, y)
            if (r < 2) c.px(x, y, "d")
            else if (r < 3) c.px(x, y, "D")
            else if (r < 4.8) c.px(x, y, "s")
            else if (r < 5.8) c.px(x, y, "h")
        }
    }
})
sprite("inner_ne", { base: "inner_nw", flip: "x" })
sprite("inner_sw", { base: "inner_nw", flip: "y" })
sprite("inner_se", { base: "inner_nw", flip: "xy" })

sprite("lily", piece,
    ellipse(7, 10, 5, 3, "G"), ellipse(7, 9, 5, 3, "g"), line(7, 9, 12, 8, "h"), hline(3, 8, 4, "e"),
    px(5, 6, "p"), px(7, 6, "p"), px(6, 5, "p"), px(6, 7, "w"), px(6, 6, "y"))

sprite("reeds", piece,
    line(4, 15, 3, 4, "G"), line(7, 15, 7, 2, "g"), line(10, 15, 12, 6, "G"), line(8, 15, 10, 8, "e"),
    rect(6, 2, 2, 4, "b"), vline(7, 2, 4, "B"), rect(2, 4, 2, 3, "b"), vline(3, 4, 3, "B"),
    hline(2, 15, 11, "h"))

sheet("water", [
    "edge_n", "edge_s", "edge_w", "edge_e",
    "corner_nw", "corner_ne", "corner_sw", "corner_se",
    "inner_nw", "inner_ne", "inner_sw", "inner_se",
    "lily", "reeds",
], { cols: 4, pad: 0 })
