// The campfire: logs inside a ring of stones. Frames out (only the stones and ash), then lit_a, lit_b, lit_c.
// 16x24, anchored at the bottom of its tile.
pal({
    k: "#2a1c26",
    n: "#b07d4d", N: "#8d5f3a", m: "#c5935f",
    s: "#aaaab4", S: "#74737f", t: "#dcdce4",
    a: "#4a3330", A: "#66464a",                         // ash
    r: "#d9432f", F: "#f58a2a", y: "#ffd23e", w: "#fff6c8",
})

const part = { outline: "k" }

sprite("_stone", { w: 3, h: 2, ...part }, `
.tt
sSS`)
sprite("_stone2", { w: 3, h: 2, ...part }, `
tt.
ssS`)

// two crossed logs, their cut ends showing
sprite("_logs", { w: 10, h: 6, ...part },
    line(0, 0, 8, 4, "N", 2), line(0, 0, 8, 4, "n"),
    line(0, 4, 8, 0, "n", 2), line(0, 4, 8, 0, "m"),
    px(9, 5, "m"), px(9, 1, "m"))

const flame = (name, lean) => sprite(name, { w: 9, h: 14, ...part },
    poly([4 + lean, 0, 8, 7, 7, 13, 1, 13, 0, 8], "F"),
    poly([3 - lean, 4, 6, 9, 6, 13, 2, 13, 2, 9], "y"),
    ellipse(4 + lean, 11, 1, 2, "w"))
flame("_flame_a", 0)
flame("_flame_b", 1)
flame("_flame_c", -1)

// the ring: back stones first, then what is inside, then the front stones over it
const back = [stamp("_stone", 5, 11), stamp("_stone2", 2, 12), stamp("_stone", 9, 12),
    stamp("_stone", 0, 15), stamp("_stone2", 11, 15)]
const front = [stamp("_stone2", 1, 18), stamp("_stone", 10, 18), stamp("_stone", 5, 20)]
const ash = [ellipse(7, 17, 4, 3, "a"), px(5, 16, "A"), px(8, 18, "A"), px(10, 17, "A"), px(6, 19, "A")]

const full = { w: 16, h: 24 }
sprite("out", full, ...back, ...ash, ...front)

const lit = (name, fire, ...sparks) => sprite(name, full, ...back, ...ash,
    stamp("_logs", 2, 13), stamp(fire, 2, 2), ...front, ...sparks)
lit("lit_a", "_flame_a", px(4, 3, "r"), px(11, 2, "F"))
lit("lit_b", "_flame_b", px(3, 6, "F"), px(8, 0, "r"), px(12, 5, "r"))
lit("lit_c", "_flame_c", px(5, 0, "F"), px(12, 7, "r"))

sheet("campfire", ["out", "lit_a", "lit_b", "lit_c"], { cols: 4, pad: 0 })
