// Grass spilling over the edges of dirt, paths and sand (16x16), drawn on top of those ground tiles.
// Frames are named for the side(s) the grass is on; src/game/world/shore.ts picks them.

pal({
    g: "#5e9c48",   // the lawn (matches the grass tile)
    G: "#4c8640", l: "#74b355",
    k: "#3b6e33",   // rim where the grass ends
    s: "#00000033", // soft shadow it casts on the ground
})

const piece = { w: 16, h: 16 }

/** Grass from the top edge down to depth[x] pixels, with a rim and a shadow under it. */
const fringe = (depth, flecks) => (c) => {
    depth.forEach((d, x) => {
        for (let y = 0; y < d; y++) c.px(x, y, y === d - 1 ? "k" : "g")
        c.px(x, d, "s")
    })
    for (const [x, y, key] of flecks) c.px(x, y, key)
}

// two variants of each straight edge so long borders don't visibly repeat
const A = [2, 2, 2, 3, 2, 1, 1, 2, 2, 2, 1, 3, 3, 2, 2, 2]
const B = [2, 3, 2, 2, 1, 2, 2, 3, 1, 1, 2, 3, 2, 2, 2, 2]
const flecksA = [[3, 1, "l"], [9, 0, "G"], [12, 1, "l"], [6, 0, "G"]]
const flecksB = [[1, 1, "l"], [7, 1, "l"], [11, 1, "G"], [4, 0, "G"]]

sprite("edge_n", piece, fringe(A, flecksA))
sprite("edge_n_b", piece, fringe(B, flecksB))
sprite("edge_s", { base: "edge_n", flip: "y" })
sprite("edge_s_b", { base: "edge_n_b", flip: "y" })
sprite("edge_w", { base: "edge_n", rot: 270 })
sprite("edge_w_b", { base: "edge_n_b", rot: 270 })
sprite("edge_e", { base: "edge_n", rot: 90 })
sprite("edge_e_b", { base: "edge_n_b", rot: 90 })

/** Where grass is on two sides: round off the ground's corner. Drawn for the top-left. */
sprite("corner_nw", piece, (c) => {
    for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 10; x++) {
            const r = Math.hypot(x - 10, y - 10)
            const edge = 9.6 + ((x * 7 + y * 3) % 3) * 0.4
            if (r > edge + 1) c.px(x, y, "g")
            else if (r > edge) c.px(x, y, "k")
            else if (r > edge - 1) c.px(x, y, "s")
        }
    }
})
sprite("corner_ne", { base: "corner_nw", flip: "x" })
sprite("corner_sw", { base: "corner_nw", flip: "y" })
sprite("corner_se", { base: "corner_nw", flip: "xy" })

/** A tuft where grass only touches diagonally. */
sprite("inner_nw", piece, (c) => {
    for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 6; x++) {
            const r = Math.hypot(x, y)
            if (r < 3) c.px(x, y, "g")
            else if (r < 4.2) c.px(x, y, "k")
            else if (r < 5) c.px(x, y, "s")
        }
    }
})
sprite("inner_ne", { base: "inner_nw", flip: "x" })
sprite("inner_sw", { base: "inner_nw", flip: "y" })
sprite("inner_se", { base: "inner_nw", flip: "xy" })

sheet("edges", [
    "edge_n", "edge_s", "edge_w", "edge_e",
    "edge_n_b", "edge_s_b", "edge_w_b", "edge_e_b",
    "corner_nw", "corner_ne", "corner_sw", "corner_se",
    "inner_nw", "inner_ne", "inner_sw", "inner_se",
], { cols: 4, pad: 0 })
