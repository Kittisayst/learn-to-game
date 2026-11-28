// Player sprite sheet, drawn with pxl (ai-assets/claude-pxl). See art/README.md to rebuild.
// Frames are 16x24 (14x22 drawn + 1px outline).
// Sheet layout: one row per direction (down, left, right, up, down_left, down_right, up_left, up_right),
// columns: stand, step A, step B.

pal({
    k: "#2a1c26",                           // outline, eyes
    h: "#ecca6a", H: "#c0943a", r: "#b4452f", // straw hat, band
    s: "#f5c7a0", S: "#d29874",             // skin
    b: "#7a4a2a", B: "#51301c",             // hair
    t: "#dd5f43", T: "#a83e36",             // shirt
    o: "#4a79bd", O: "#325490",             // overalls
    y: "#ffd75e",                           // buttons
    f: "#6a432c", F: "#432a1c",             // boots
})

// ---------- heads (rows 0-10) ----------

sprite("_head_down", { mx: true }, `
....HHH
...Hhhh
...Hhhh
...rrrr
HHhhhhh
.HHHHHH
..bbbss
..bssks
..bSsks
...Ssss
....SSS`)

sprite("_head_up", { mx: true }, `
....HHH
...Hhhh
...Hhhh
...rrrr
HHhhhhh
.HHHHHH
..bbbbb
..bbbbb
..Bbbbb
...BBbb
....SSS`)

sprite("_head_side", `
....HHHHH.....
...Hhhhhhh....
...Hhhhhhh....
...rrrrrrr....
.HHhhhhhhhhhH.
..HHHHHHHHHH..
...bbbbbssb...
...bbbsssks...
...bbbSsssss..
....bBSssss...
......SSS.....`)

// ---------- bodies (6 rows) ----------

sprite("_body_down", { mx: true }, `
.Ttttot
.Ttttyo
.Ttoooo
.sToooo
.sOoooo
..Ooooo`)

sprite("_body_up", { mx: true }, `
.Ttttot
.Ttttto
.Ttoooo
.sToooo
.sOoooo
..Ooooo`)

sprite("_body_side", `
....ttTTtt....
....ttTTto....
....ooTToo....
....Oossoo....
....Oooooo....
....Oooooo....`)

// ---------- legs: standing is 5 rows, stepping 4 (the body dips 1px) ----------

sprite("_legs_front", { mx: true }, `
...Oooo
...Ooo.
...Ooo.
...Fff.
..Ffff.`)

sprite("_legs_front_step", `
...Ooo..ooO...
..Ffff..ooO...
........ffF...
........fffF..`)

sprite("_legs_side", `
.....Oooo.....
.....Oooo.....
.....Oooo.....
.....Ffff.....
.....Ffffff...`)

sprite("_legs_side_a", `
....OOoooo....
...OOO..ooo...
..FFF....fff..
..FF.....ffff.`)

sprite("_legs_side_b", `
....ooOOOO....
...ooo..OOO...
..fff....FFF..
..ff.....FFFF.`)

// ---------- frames ----------

const frame22 = { w: 14, h: 22, outline: "k" }

for (const dir of ["down", "up"]) {
    sprite(`${dir}_stand`, frame22,
        stamp(`_legs_front`, 0, 17), stamp(`_body_${dir}`, 0, 11), stamp(`_head_${dir}`, 0, 0))

    // A and B are mirror images: one foot lifted, the other planted.
    for (const [step, flip] of [["a", undefined], ["b", "x"]]) {
        sprite(`${dir}_${step}`, frame22,
            stamp("_legs_front_step", 0, 18, flip ? { flip } : {}),
            stamp(`_body_${dir}`, 0, 12), stamp(`_head_${dir}`, 0, 1),
            // arms swing: one hand rides up, the other reaches down
            grid(step === "a" ? 1 : 12, 16, "_"), grid(step === "a" ? 12 : 1, 17, "s"))
    }
}

sprite("right_stand", frame22,
    stamp("_legs_side", 0, 17), stamp("_body_side", 0, 11), stamp("_head_side", 0, 0))
for (const step of ["a", "b"]) {
    sprite(`right_${step}`, frame22,
        stamp(`_legs_side_${step}`, 0, 18), stamp("_body_side", 0, 12), stamp("_head_side", 0, 1))
}
for (const step of ["stand", "a", "b"]) {
    sprite(`left_${step}`, { base: `right_${step}`, flip: "x" })
}

// ---------- 3/4 diagonal views (down_right & up_right; *_left are horizontal mirrors) ----------

sprite("_head_down_right", `
....HHHHH.....
...Hhhhhhh....
...Hhhhhhh....
...rrrrrrr....
.HHhhhhhhhhhH.
..HHHHHHHHHH..
..bbbbsssss...
..bbbssksks...
..bbSssksks...
...bSSssss....
.....SSSS.....`)

sprite("_head_up_right", `
....HHHHH.....
...Hhhhhhh....
...Hhhhhhh....
...rrrrrrr....
.HHhhhhhhhhhH.
..HHHHHHHHHH..
..bbbbbbbbb...
..bbbbbbbbbs..
..Bbbbbbbbs...
...BBbbbbS....
.....SSSS.....`)

sprite("_body_down_right", `
..Ttttoott....
..Ttttyoyt....
..Ttoooooo....
..sToooooO....
..sOoooooO....
...OoooooO....`)

sprite("_body_up_right", `
..Ttttoott....
..Tttttttt....
..Ttoooooo....
..sToooooO....
..sOoooooO....
...OoooooO....`)

sprite("_legs_diag_stand", `
...OooooO.....
...Ooo.ooO....
...Ooo.ooO....
...Fff.ffF....
...Ffff.fff...`)

sprite("_legs_diag_a", `
...OOoooo.....
..OOO..ooo....
..FFF...fff...
..FF....ffff..`)

sprite("_legs_diag_b", `
....ooooOO....
...ooo..OOO...
...fff...FFF..
..ffff....FF..`)

for (const dir of ["down_right", "up_right"]) {
    sprite(`${dir}_stand`, frame22,
        stamp("_legs_diag_stand", 0, 17), stamp(`_body_${dir}`, 0, 11), stamp(`_head_${dir}`, 0, 0))
    for (const step of ["a", "b"]) {
        sprite(`${dir}_${step}`, frame22,
            stamp(`_legs_diag_${step}`, 0, 18), stamp(`_body_${dir}`, 0, 12), stamp(`_head_${dir}`, 0, 1),
            grid(step === "a" ? 2 : 10, 16, "_"), grid(step === "a" ? 10 : 2, 17, "s"))
    }
}
for (const [mirror, base] of [["down_left", "down_right"], ["up_left", "up_right"]]) {
    for (const step of ["stand", "a", "b"]) {
        sprite(`${mirror}_${step}`, { base: `${base}_${step}`, flip: "x" })
    }
}

sheet("player", [
    "down", "left", "right", "up",
    "down_left", "down_right", "up_left", "up_right",
].flatMap(d => [`${d}_stand`, `${d}_a`, `${d}_b`]), { cols: 3, pad: 0 })
