// The scenery around outdoor maps: the cliff face and hedges. See art/README.md to rebuild.
// Its trees are in trees.px.js; the grass above the cliff is the ordinary grass tile.

pal({
    k: "#2a1c26",                                                   // outline
    g: "#5e9c48", G: "#4c8640", l: "#74b355", L: "#93c764",         // lawn and leaves
    e: "#2f6e3a", E: "#245532",                                     // deep foliage
    r: "#a8743f", R: "#8a5a32", q: "#c58f52", Q: "#6b4227", D: "#4a2c1e",   // rock face, light -> crevice
    s: "#00000040",                                                 // shadow on the ground
})

// ---------- cliff (16 wide, 48 tall: lip, face, foot) ----------

/** One column of the rock face: buttresses lit from the left, with dark crevices between them. */
const face = (name, ridges, ledges) => sprite(name, { w: 16, h: 48 }, (c) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 16; x++) c.px(x, y, "R")

    for (const [x0, w, top] of ridges) {
        for (let y = top; y < 45; y++) {
            const wobble = Math.floor((y + x0 * 3) / 9) % 2
            for (let i = 0; i < w; i++) {
                const key = i === 0 ? "q" : i < w - 2 ? "r" : i === w - 2 ? "R" : "Q"
                c.px((x0 + i + wobble) % 16, y, key)
            }
            c.px((x0 + w + wobble) % 16, y, "D")
        }
    }
    for (const [x, y, w] of ledges) {
        for (let i = 0; i < w; i++) {
            c.px((x + i) % 16, y, "q")
            c.px((x + i) % 16, y + 1, "D")
        }
    }

    // the lawn on top hangs over the lip
    const hang = [6, 7, 7, 6, 5, 5, 7, 8, 8, 6, 5, 6, 6, 7, 6, 5]
    hang.forEach((h, x) => {
        for (let y = 0; y < h; y++) c.px(x, y, y === h - 1 ? "e" : y > 2 ? "G" : "g")
        c.px(x, h, "D")
        c.px(x, h + 1, "Q")
    })
    for (const [x, y] of [[3, 1], [9, 2], [12, 0], [6, 3]]) c.px(x, y, "l")

    // rubble and shadow at the foot
    for (let x = 0; x < 16; x++) {
        const h = [2, 3, 3, 2, 2, 4, 3, 2, 2, 3, 4, 3, 2, 2, 3, 2][x]
        for (let y = 48 - h; y < 48; y++) c.px(x, y, y === 48 - h ? "Q" : "D")
    }
})

face("cliff_a", [[0, 5, 8], [7, 6, 8]], [[2, 22, 4], [9, 33, 5]])
face("cliff_b", [[2, 7, 8], [11, 4, 8]], [[4, 28, 5], [12, 17, 3]])
face("cliff_c", [[1, 4, 8], [6, 4, 8], [11, 5, 8]], [[7, 38, 4]])

// the sides of a gap through the cliff, and the shaded path that climbs through it
sprite("cliff_end_w", { base: "cliff_b" }, vline(15, 6, 42, "D"), vline(14, 6, 42, "Q"))
sprite("cliff_end_e", { base: "cliff_a" }, vline(0, 6, 42, "D"), vline(1, 6, 42, "Q"))

sprite("steps", { w: 16, h: 48 },
    rect(0, 0, 16, 48, "r"),
    ...[2, 10, 18, 26, 34, 42].flatMap(y => [hline(0, y, 16, "q"), hline(0, y + 4, 16, "R"), hline(0, y + 5, 16, "Q")]),
    px(3, 6, "R"), px(11, 14, "R"), px(6, 30, "R"), px(13, 38, "R"))

// ---------- hedge: a low, thick run of shrubs ----------

const shrub = (x, y, r) => [circ(x, y, r, "e"), circ(x - 1, y - 1, r - 1, "G"), circ(x - 2, y - 2, Math.max(1, r - 4), "g")]

sprite("hedge_a", { w: 18, h: 18, outline: "k" },
    ...shrub(5, 10, 5), ...shrub(11, 9, 5), ...shrub(8, 6, 5), px(5, 4, "l"), px(11, 6, "l"), px(4, 8, "L"))
sprite("hedge_b", { w: 18, h: 18, outline: "k" },
    ...shrub(11, 11, 5), ...shrub(5, 9, 5), ...shrub(10, 7, 5), px(8, 4, "l"), px(3, 7, "l"), px(11, 5, "L"))

sheet("border", ["cliff_a", "cliff_b", "cliff_c", "cliff_end_w", "cliff_end_e", "steps", "hedge_a", "hedge_b"],
    { cols: 4, pad: 0 })

// ---------- review board (not shipped) ----------

scene("border_board", { w: 160, h: 112, bg: "g" },
    ...["cliff_a", "cliff_b", "cliff_c", "cliff_a", "cliff_end_w", "steps", "cliff_end_e", "cliff_c", "cliff_b", "cliff_a"]
        .map((name, i) => stamp(name, i * 16, 0)),
    stamp("hedge_a", 60, 60), stamp("hedge_b", 74, 60), stamp("hedge_a", 88, 60))
