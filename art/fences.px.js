// Fences and gates. See art/README.md to rebuild.
// Frames are 16x24, anchored at the bottom of their tile (so the top 8px reach into the tile above).
// A fence frame is "<kind>_<mask>", the mask saying which neighbours it joins: north 1, east 2, south 4, west 8.
// Gate frames are "gate_<h|v>_<closed|open>".

pal({
    k: "#2a1c26",
    a: "#4e2a1c", b: "#74402a", c: "#9c5c34", d: "#c4824a",     // weathered wood
    e: "#8a4a18", f: "#b86a1e", g: "#dd9430", h: "#f7c058",     // hardwood
    j: "#55525e", l: "#74737f", m: "#98979f", n: "#c2c1c8",     // stone
    o: "#17151c", p: "#34313d", q: "#585469", r: "#8d889e",     // iron
    s: "#00000038",
})

const W = 16
const H = 24
/** The tile is rows 8..23; things stand on row 21. */
const FOOT = 21

const canvas = () => {
    const cells = Array.from({ length: H }, () => new Array(W).fill(null))
    const g = { cells }
    g.set = (x, y, key) => { if (x >= 0 && y >= 0 && x < W && y < H) cells[y][x] = key }
    g.rect = (x, y, w, h, key) => {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, key)
    }
    return g
}

const emit = (name, g) => sprite(name, { w: W, h: H }, (c) => {
    g.cells.forEach((row, y) => row.forEach((key, x) => { if (key) c.px(x, y, key) }))
})

/** A rail running east or west: lit top, shaded bottom, outlined. `x0..x1` exclusive of x1. */
const beam = (g, x0, x1, y, thick, [dark, mid, light]) => {
    g.rect(x0, y - 1, x1 - x0, 1, "k")
    g.rect(x0, y, x1 - x0, 1, light)
    g.rect(x0, y + 1, x1 - x0, thick - 2, mid)
    g.rect(x0, y + thick - 1, x1 - x0, 1, dark)
    g.rect(x0, y + thick, x1 - x0, 1, "k")
}

/** A rail running north or south, seen end-on. */
const spine = (g, y0, y1, [dark, mid, light]) => {
    g.rect(5, y0, 1, y1 - y0, "k")
    g.rect(6, y0, 1, y1 - y0, light)
    g.rect(7, y0, 2, y1 - y0, mid)
    g.rect(9, y0, 1, y1 - y0, dark)
    g.rect(10, y0, 1, y1 - y0, "k")
}

/** A rounded post: outline, lit left side, a cap on top. */
const post = (g, x, top, w, [dark, mid, light, shine]) => {
    g.rect(x + 1, top, w - 2, 1, "k")
    g.rect(x, top + 1, w, FOOT - top, "k")
    g.rect(x + 1, top + 1, w - 2, FOOT - top - 1, mid)
    g.rect(x + 1, top + 1, 1, FOOT - top - 1, light)
    g.rect(x + w - 2, top + 1, 1, FOOT - top - 1, dark)
    g.rect(x + 1, top + 1, w - 2, 2, light)
    g.rect(x + 2, top + 1, w - 4, 1, shine)
    g.rect(x + 1, top + 3, w - 2, 1, dark)
}

const ground = (g) => { g.rect(3, FOOT + 1, 10, 1, "s"); g.rect(4, FOOT + 2, 8, 1, "s") }

// ---------- the four kinds ----------

const KINDS = {
    // two round rails through a squat log post
    wood: (g, n, e, s, w) => {
        const tones = ["a", "b", "c"]
        if (n) spine(g, 0, 12, tones)
        for (const y of [11, 16]) {
            if (w) beam(g, 0, 6, y, 3, tones)
            if (e) beam(g, 10, 16, y, 3, tones)
        }
        ground(g)
        post(g, 5, 6, 6, ["a", "b", "c", "d"])
        g.rect(6, 12, 4, 1, "a"); g.set(7, 17, "a"); g.set(8, 8, "d")
        if (s) spine(g, FOOT, H, tones)
    },
    // thick squared planks and a golden post with pegs
    hard: (g, n, e, s, w) => {
        const tones = ["e", "f", "g"]
        if (n) spine(g, 0, 11, tones)
        if (w) { beam(g, 0, 5, 10, 4, tones); beam(g, 0, 5, 17, 3, tones) }
        if (e) { beam(g, 11, 16, 10, 4, tones); beam(g, 11, 16, 17, 3, tones) }
        ground(g)
        post(g, 4, 5, 8, ["e", "f", "g", "h"])
        for (const y of [10, 16]) { g.rect(5, y, 6, 1, "e"); g.set(6, y + 1, "h"); g.set(9, y + 1, "h") }
        g.rect(6, 4, 4, 1, "k"); g.rect(7, 5, 2, 1, "h")
        if (s) spine(g, FOOT, H, tones)
    },
    // a dry-stone wall with a taller pillar at each tile
    stone: (g, n, e, s, w) => {
        const stone = (x, y, sw, sh, key) => {
            g.rect(x, y, sw, sh, "j")
            g.rect(x, y, sw - 1, sh - 1, key)
            g.rect(x, y, sw - 2 > 0 ? sw - 2 : 1, 1, "n")
        }
        if (n) { spine(g, 0, 13, ["j", "l", "m"]); for (let y = 2; y < 12; y += 4) g.rect(6, y, 4, 1, "j") }
        const wall = (x0, x1) => {
            g.rect(x0, 12, x1 - x0, 1, "k")
            for (let x = x0; x < x1; x += 3) { stone(x, 13, Math.min(4, x1 - x), 4, "m"); stone(x - 1 < x0 ? x : x - 1, 17, Math.min(4, x1 - x), 4, "l") }
            g.rect(x0, FOOT, x1 - x0, 1, "k")
        }
        if (w) wall(0, 5)
        if (e) wall(11, 16)
        ground(g)
        g.rect(4, 8, 8, 14, "k"); g.rect(5, 7, 6, 1, "k")
        stone(5, 8, 6, 3, "m"); stone(5, 11, 3, 4, "l"); stone(8, 11, 3, 4, "m")
        stone(5, 15, 4, 3, "m"); stone(9, 15, 2, 3, "l"); stone(5, 18, 2, 3, "l"); stone(7, 18, 4, 3, "m")
        if (s) { spine(g, FOOT, H, ["j", "l", "m"]); g.rect(6, FOOT + 1, 4, 1, "j") }
    },
    // black railings with pointed bars
    iron: (g, n, e, s, w) => {
        const bar = (x, top) => {
            g.set(x, top - 1, "k"); g.set(x, top, "r"); g.rect(x, top + 1, 1, FOOT - top - 1, "p")
            g.rect(x - 1, top, 1, FOOT - top, "k"); g.rect(x + 1, top, 1, FOOT - top, "k")
        }
        if (n) { g.rect(7, 0, 2, 10, "p"); g.rect(7, 0, 1, 10, "q"); g.rect(6, 0, 1, 10, "k"); g.rect(9, 0, 1, 10, "k") }
        const run = (x0, x1, bars) => {
            for (const x of bars) bar(x, 11)
            for (const y of [13, 18]) { g.rect(x0, y - 1, x1 - x0, 1, "k"); g.rect(x0, y, x1 - x0, 1, "q"); g.rect(x0, y + 1, x1 - x0, 1, "p") }
        }
        if (w) run(0, 6, [2])
        if (e) run(10, 16, [13])
        ground(g)
        g.rect(5, 8, 6, FOOT - 7, "k"); g.rect(6, 9, 4, FOOT - 9, "p"); g.rect(6, 9, 1, FOOT - 9, "q")
        g.rect(5, 8, 6, 2, "k"); g.rect(6, 8, 4, 1, "r")
        g.rect(7, 5, 2, 3, "p"); g.set(7, 4, "r"); g.set(8, 4, "q"); g.set(6, 6, "k"); g.set(9, 6, "k"); g.set(7, 3, "k"); g.set(8, 3, "k")
        g.rect(6, 15, 4, 1, "o")
        if (s) { g.rect(7, FOOT, 2, H - FOOT, "p"); g.rect(6, FOOT, 1, H - FOOT, "k"); g.rect(9, FOOT, 1, H - FOOT, "k") }
    },
}

const NAMES = []
for (const [kind, draw] of Object.entries(KINDS)) {
    for (let mask = 0; mask < 16; mask++) {
        const g = canvas()
        draw(g, !!(mask & 1), !!(mask & 2), !!(mask & 4), !!(mask & 8))
        emit(`${kind}_${mask}`, g)
        NAMES.push(`${kind}_${mask}`)
    }
}

// ---------- gates ----------

const GOLD = ["e", "f", "g", "h"]
const WOOD = ["a", "b", "c"]

/** East-west gate: a post at each side of the tile, the leaf between them. */
const gateH = (name, open) => {
    const g = canvas()
    g.rect(1, FOOT + 1, 14, 1, "s")
    if (!open) {
        for (const x of [4, 7, 10]) { g.rect(x, 10, 3, 11, "k"); g.rect(x, 11, 2, 9, "c"); g.rect(x, 11, 1, 9, "d") }
        beam(g, 3, 13, 12, 2, WOOD)
        beam(g, 3, 13, 18, 2, WOOD)
        for (let i = 0; i < 10; i++) g.set(3 + i, 18 - Math.round(i * 5 / 9), "a")
    } else {
        // swung away from us on the left hinge
        for (let y = 3; y < 16; y++) { g.set(3, y, "k"); g.set(4, y, "c"); g.set(5, y, "b"); g.set(6, y, "k") }
        for (const y of [5, 11]) g.rect(3, y, 4, 1, "a")
    }
    for (const x of [0, 12]) post(g, x, 6, 4, GOLD)
    emit(name, g)
    NAMES.push(name)
}

/** North-south gate: the posts are at the top and bottom of the tile. */
const gateV = (name, open) => {
    const g = canvas()
    post(g, 5, 0, 6, GOLD)
    if (!open) {
        spine(g, 9, 20, WOOD)
        for (const y of [11, 15]) g.rect(5, y, 6, 2, "a")
    } else {
        // swung to the side
        beam(g, 7, 16, 8, 3, WOOD)
        beam(g, 7, 16, 13, 2, WOOD)
        g.rect(13, 7, 2, 10, "k"); g.rect(13, 8, 1, 8, "c")
    }
    // the near post, over the leaf
    const near = canvas()
    post(near, 5, 11, 6, GOLD)
    near.cells.forEach((row, y) => row.forEach((key, x) => { if (key) g.set(x, y + 2, key) }))
    emit(name, g)
    NAMES.push(name)
}

gateH("gate_h_closed", false)
gateH("gate_h_open", true)
gateV("gate_v_closed", false)
gateV("gate_v_open", true)

sheet("fences", NAMES, { cols: 16, pad: 0 })

// ---------- review board (not shipped): a pen of each kind with a gate ----------

const pen = (kind, ox) => {
    const cells = ["#####", "#...#", "#...#", "##G##"]
    const joined = (x, y) => { const c = cells[y]?.[x]; return c === "#" || c === "G" }
    return cells.flatMap((row, y) => [...row].map((c, x) => {
        if (c === "G") return stamp("gate_h_closed", ox + x * 16, 4 + y * 16)
        if (c !== "#") return null
        const mask = (joined(x, y - 1) ? 1 : 0) | (joined(x + 1, y) ? 2 : 0) | (joined(x, y + 1) ? 4 : 0) | (joined(x - 1, y) ? 8 : 0)
        return stamp(`${kind}_${mask}`, ox + x * 16, 4 + y * 16)
    })).filter(Boolean)
}

scene("fences_board", { w: 4 * 92 + 40, h: 84, bg: "#c8a866" },
    ...["wood", "hard", "stone", "iron"].flatMap((kind, i) => pen(kind, 6 + i * 92)),
    stamp("gate_h_open", 4 * 92 + 8, 4), stamp("gate_v_closed", 4 * 92 + 8, 30), stamp("gate_v_open", 4 * 92 + 8, 56))
