// Wild creatures, tiny and facing left (the game mirrors them). See art/README.md to rebuild.
// Frames are "<variant>_<pose>"; src/game/critters/species.ts lists the variants.

pal({
    k: "#2a1c26",
    n: "#8a5a34", m: "#c28a52", c: "#eadbbc",       // sparrow
    u: "#325490", v: "#5a8ed0", w: "#f6f2ea",       // bluebird
    y: "#f2b23c",
    o: "#e8823a", O: "#ffc45a",                     // butterflies
    p: "#a85ab8", P: "#eaaaf0",
    q: "#5aa0d8", Q: "#cfeaff",
    g: "#5c7f30", G: "#86b042", l: "#c0dc6a",       // cricket
    b: "#40305a", B: "#6e5292", r: "#ff7a6a",       // bat
    d: "#4a4430", f: "#f6ff9a", e: "#8a8458",       // firefly
})

/** A sprite from rows of palette keys ('.' = empty), optionally recoloured. */
const art = (name, rows, swap = {}) => sprite(name, { w: rows[0].length, h: rows.length }, (canvas) => {
    rows.forEach((row, y) => [...row].forEach((key, x) => { if (key !== ".") canvas.px(x, y, swap[key] ?? key) }))
})

const BIRD = {
    sit: [
        "..kkk....",
        ".knnnk...",
        "yknknnk.k",
        ".knnmmnkk",
        "..kccmnk.",
        "..kcccnk.",
        "...kkkk..",
        "...y.y...",
    ],
    peck: [
        "........k",
        "......kkk",
        "..kkkkmnk",
        ".knnnmmnk",
        "knknncnk.",
        "yknkccnk.",
        ".kkkkkk..",
        "...y.y...",
    ],
    up: [
        "....kk...",
        "...kmk...",
        "....kmk..",
        ".kkkmmk..",
        "yknnmmnkk",
        "..knnnnnk",
        "...kkkkk.",
        ".........",
    ],
    down: [
        ".........",
        ".kkk.....",
        "yknkkkkk.",
        ".knnnnnnk",
        "..kmmmkkk",
        "...kmmk..",
        "....kmk..",
        ".....k...",
    ],
}
const BLUE = { n: "u", m: "v", c: "w" }
for (const [pose, rows] of Object.entries(BIRD)) {
    art(`sparrow_${pose}`, rows)
    art(`bluebird_${pose}`, rows, BLUE)
}

const BUTTERFLY = {
    open: [
        "..k...k..",
        ".kk.k.kk.",
        "kookkkook",
        "koOokoOok",
        ".kookook.",
        ".kOOkOOk.",
        "..kk.kk..",
    ],
    half: [
        "..k...k..",
        "...k.k...",
        "..kokok..",
        "..kOkOk..",
        "..kokok..",
        "..kOkOk..",
        "...k.k...",
    ],
    shut: [
        "...k.k...",
        "....k....",
        "...kok...",
        "...kok...",
        "...kOk...",
        "...kOk...",
        "....k....",
    ],
}
for (const [pose, rows] of Object.entries(BUTTERFLY)) {
    art(`orange_${pose}`, rows)
    art(`purple_${pose}`, rows, { o: "p", O: "P" })
    art(`sky_${pose}`, rows, { o: "q", O: "Q" })
}

art("cricket_sit", [
    "..k.....k.",
    "...k...kgk",
    ".kkGGGGkgk",
    "kGkGllGGk.",
    ".kGGGGGkk.",
    "..k.k.k..k",
])
art("cricket_crouch", [
    "..........",
    "..kk......",
    "....kk.kkk",
    "..kGGllGgk",
    ".kGkGGGGk.",
    "..k.k.k.k.",
])
art("cricket_leap", [
    ".kk.......",
    "..kGk.....",
    "..kGlk...k",
    "...kGlk.k.",
    "....kGGk..",
    "...k.kk..k",
])

art("bat_up", [
    "k...........k",
    "kk.........kk",
    "kBk..k.k..kBk",
    ".kBk.kbk.kBk.",
    ".kBBkbbbkBBk.",
    "..kkkrbrkkk..",
    "....kbbbk....",
    ".....kkk.....",
])
art("bat_level", [
    ".............",
    ".....k.k.....",
    ".....kbk.....",
    "kkkkkbbbkkkkk",
    "kBBBkrbrkBBBk",
    ".kBkkbbbkkBk.",
    "..k..kkk..k..",
    ".............",
])
art("bat_down", [
    ".............",
    ".....k.k.....",
    ".....kbk.....",
    "...kkbbbkk...",
    "..kBkrbrkBk..",
    ".kBBkbbbkBBk.",
    "kBk..kkk..kBk",
    "kk.........kk",
])
art("bat_hang", [
    "......k......",
    ".....kbk.....",
    "....kBbBk....",
    "....kBbBk....",
    "....kBbBk....",
    "....krbrk....",
    ".....kbk.....",
    "......k......",
])

art("firefly_off", [".k.k.", "ekdke", ".kdk.", ".kek.", "..k.."])
art("firefly_on", [".k.k.", "ekdke", ".kfk.", ".kfk.", "..k.."])

const NAMES = [
    ...["sparrow", "bluebird"].flatMap(v => ["sit", "peck", "up", "down"].map(p => `${v}_${p}`)),
    ...["orange", "purple", "sky"].flatMap(v => ["open", "half", "shut"].map(p => `${v}_${p}`)),
    "cricket_sit", "cricket_crouch", "cricket_leap",
    "bat_up", "bat_level", "bat_down", "bat_hang",
    "firefly_off", "firefly_on",
]
sheet("critters", NAMES, { cols: 5, pad: 1 })

// ---------- review board (not shipped) ----------

scene("critters_board", { w: 5 * 18, h: Math.ceil(NAMES.length / 5) * 13, bg: "#5e9c48" },
    ...NAMES.map((name, i) => stamp(name, 2 + (i % 5) * 18, 2 + Math.floor(i / 5) * 13)))
