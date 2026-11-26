// Villagers: the farmer's standing frames in other colours. See art/README.md to rebuild.
// Frame names are "<npc id>_<facing>", matching src/game/npcs/npcs.ts.
include("player.px.js")

// New keys to swap the farmer's colours into (h/H/r hat, b/B hair, t/T shirt, o/O overalls).
pal({
    A: "#3d2a3c", C: "#2a1d2b", D: "#e86a8c",   // Mali: dark hair, pink ribbon
    E: "#5e9c48", G: "#3f7338",                 //       green top
    I: "#c2587a", J: "#933f5c",                 //       rose skirt
    K: "#c4ad83", L: "#97825c", M: "#5c5a68",   // Kham: faded hat
    N: "#d6d6de", P: "#a3a3b0",                 //       grey hair
    Q: "#eadbbc", R: "#c3ae8a",                 //       undyed shirt
    U: "#7a6450", V: "#564537",                 //       brown trousers
    W: "#4a86c8", X: "#335f93", Y: "#f2c94c",   // Noy: blue cap
    Z: "#f2b134", z: "#c98a1e",                 //       yellow shirt
    q: "#3f9c92",                               //       teal shorts
    w: "#2d736c",
})

// Mali wears no hat: her own heads (rows 0-10), drawn in the farmer's hair keys so the swap colours them.
sprite("_bun_down", { mx: true }, `
.......
....BBB
..BBbbb
.Bbbbbb
.Bbbbbb
.Bbbbbb
.Bbbbss
.Bbssks
.BbSsks
.BB.Sss
.B..SSS`)

sprite("_bun_up", { mx: true }, `
.......
....BBB
..BBbbb
.Bbbbbb
.Bbbbbb
.Bbbbbb
.Bbbbbb
.Bbbbbb
.BBbbbb
..BBBbb
....SSS`)

sprite("_bun_side", `
..............
.....BBBB.....
...BBbbbbb....
..Bbbbbbbbb...
..Bbbbbbbbbb..
..Bbbbbbbbbb..
..Bbbbbbbssb..
..Bbbbbsssks..
..BbbbSsssss..
..BBbbSssss...
...BB.SSS.....`)

const frame = { w: 14, h: 22, outline: "k" }
const flower = [px(2, 3, "D"), px(3, 2, "D"), px(3, 3, "Y"), px(4, 3, "D"), px(3, 4, "D")]
for (const dir of ["down", "up"]) {
    sprite(`_mali_${dir}`, frame, stamp("_legs_front", 0, 17), stamp(`_body_${dir}`, 0, 11), stamp(`_bun_${dir}`, 0, 0), ...flower)
}
sprite("_mali_right", frame, stamp("_legs_side", 0, 17), stamp("_body_side", 0, 11), stamp("_bun_side", 0, 0), ...flower)
sprite("_mali_left", { base: "_mali_right", flip: "x" })

// walking frames, composed like the farmer's (see player.px.js)
const lifted = (dir) => [stamp(`_body_${dir}`, 0, 12), stamp(`_bun_${dir}`, 0, 1), ...flower.map((_, i) => px(...[[2, 4], [3, 3], [3, 4], [4, 4], [3, 5]][i], i === 2 ? "Y" : "D"))]
for (const dir of ["down", "up"]) {
    for (const [step, flip] of [["a", undefined], ["b", "x"]]) {
        sprite(`_mali_${dir}_${step}`, frame, stamp("_legs_front_step", 0, 18, flip ? { flip } : {}), ...lifted(dir),
            grid(step === "a" ? 1 : 12, 16, "_"), grid(step === "a" ? 12 : 1, 17, "s"))
    }
}
for (const step of ["a", "b"]) {
    sprite(`_mali_right_${step}`, frame, stamp(`_legs_side_${step}`, 0, 18), stamp("_body_side", 0, 12), stamp("_bun_side", 0, 1),
        px(2, 4, "D"), px(3, 3, "D"), px(3, 4, "Y"), px(4, 4, "D"), px(3, 5, "D"))
    sprite(`_mali_left_${step}`, { base: `_mali_right_${step}`, flip: "x" })
}

const looks = {
    mali: { b: "A", B: "C", t: "E", T: "G", o: "I", O: "J" },
    kham: { h: "K", H: "L", r: "M", b: "N", B: "P", t: "Q", T: "R", o: "U", O: "V" },
    noy: { h: "W", H: "X", r: "Y", b: "b", B: "B", t: "Z", T: "z", o: "q", O: "w" },
}
const facings = ["down", "left", "right", "up"]

for (const [npc, swap] of Object.entries(looks)) {
    for (const dir of facings) {
        sprite(`${npc}_${dir}`, { base: npc === "mali" ? `_mali_${dir}` : `${dir}_stand`, swap })
        for (const step of ["a", "b"]) {
            sprite(`${npc}_${dir}_${step}`, { base: npc === "mali" ? `_mali_${dir}_${step}` : `${dir}_${step}`, swap })
        }
    }
}

sheet("npcs", Object.keys(looks).flatMap(npc =>
    facings.flatMap(dir => [`${npc}_${dir}`, `${npc}_${dir}_a`, `${npc}_${dir}_b`])), { cols: 12, pad: 0 })
