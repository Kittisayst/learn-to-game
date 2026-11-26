// The torch with its flame in two poses: held (slanting, like the tools) and standing on the ground.
// Frames hand_a, hand_b, stand_a, stand_b. hand_a is also the `torch` icon in items.px.js.
pal({ k: "#2a1c26", n: "#b07d4d", N: "#8d5f3a", b: "#5f3d27", r: "#d9432f", F: "#f58a2a", y: "#ffd23e", w: "#fff6c8" })

const icon = { w: 14, h: 14, outline: "k" }

sprite("_flame_a", `
...r...
...F...
..FFF..
.FFyFF.
.FyyyF.
.FywyF.
..FyF..`)

sprite("_flame_b", `
....r..
..r....
...FF..
..FyFF.
.FyyyF.
.FywyF.
..FyF..`)

sprite("_blaze_a", `
..r...
..FF..
.FFyF.
FFyyFF
FyywyF
.FyyF.
..FF..`)

sprite("_blaze_b", `
...r..
.r.F..
..FFF.
.FyyFF
FywyyF
.FyyF.
..FF..`)

// held: the stick runs up to the right
const slant = [line(1, 12, 7, 7, "N", 2), line(1, 12, 7, 7, "n"), rect(6, 6, 4, 3, "b")]
sprite("hand_a", icon, ...slant, stamp("_flame_a", 5, 0))
sprite("hand_b", icon, ...slant, stamp("_flame_b", 5, 0))

// standing: pushed upright into the ground
const post = [rect(6, 8, 2, 6, "n"), vline(7, 8, 6, "N"), rect(5, 7, 4, 2, "b")]
sprite("stand_a", icon, ...post, stamp("_blaze_a", 4, 0))
sprite("stand_b", icon, ...post, stamp("_blaze_b", 4, 0))

sheet("torch", ["hand_a", "hand_b", "stand_a", "stand_b"], { cols: 4, pad: 0 })
