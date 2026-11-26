// Houses, shops and farm buildings. See art/README.md to rebuild.
// Each frame is as wide as its footprint in src/game/world/buildings.ts (w * 16) and is anchored by its
// bottom edge; it may be taller than the footprint. A door is centred on its footprint column.
// Same light as everything else: from the top-left.

pal({
    k: "#2a1c26",                                                           // outline
    a: "#6e3f22", b: "#9a5b2e", c: "#c07a3c", d: "#e0a05a", e: "#f0c078",   // timber
    f: "#a98d68", g: "#d3b88e", h: "#ead7ae", i: "#f8eccc",                 // plaster
    j: "#4e4b58", l: "#716f7c", m: "#96969e", n: "#bdbdc4",                 // stone
    A: "#5c1c1e", B: "#8a2a26", C: "#b23c30", D: "#d4583e", E: "#ee8058",   // red
    F: "#1e2a52", G: "#2c427a", H: "#3e62a4", I: "#5a86c4", J: "#86b0de",   // blue
    K: "#173a2c", L: "#245a3c", M: "#347c48", N: "#4e9e52", O: "#7cc066",   // green
    P: "#3a2418", Q: "#59371f", R: "#7a4c2a", S: "#9c6636", T: "#c08a4c",   // brown
    U: "#35213f", V: "#53345f", W: "#75497f", X: "#9c679f", Y: "#c291bf",   // purple
    o: "#2c4a6e", p: "#4f7fae", q: "#8fc0e4", r: "#e2f3ff",                 // glass
    s: "#a87a2a", t: "#d2a640", u: "#f2d36a",                               // gold, straw
    1: "#6e2f28", 2: "#964034", 3: "#b45844", 4: "#cd785a",                 // brick
    w: "#f6f2ea", x: "#241820", z: "#e86a8c",
})

const ROOF = { red: "ABCDE", blue: "FGHIJ", green: "KLMNO", brown: "PQRST", purple: "UVWXY", slate: "jjlmn" }
const WALL = { log: "abcde", plank: "abcd", plaster: "fghi", stone: "jlmn", brick: "1234", red: "ABCD", white: "ghiw" }

const rnd = (a, b, salt = 0) => {
    let v = Math.imul(a + 37, 374761393) ^ Math.imul(b + 91, 668265263) ^ Math.imul(salt + 5, 2246822519)
    v = Math.imul(v ^ (v >>> 13), 1274126177)
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// ---------- canvas ----------

/** A W x H grid of palette keys with the drawing helpers every building shares. */
const canvas = (W, H) => {
    const cells = Array.from({ length: H }, () => new Array(W).fill(null))
    const g = { W, H, cells }
    g.get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? cells[y][x] : null)
    g.set = (x, y, key) => {
        x = Math.round(x); y = Math.round(y)
        if (x >= 0 && y >= 0 && x < W && y < H) cells[y][x] = key
    }
    g.rect = (x, y, w, h, key) => {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, key)
    }
    /** A rectangle with its own dark frame. */
    g.box = (x, y, w, h, key, edge = "k") => { g.rect(x, y, w, h, edge); g.rect(x + 1, y + 1, w - 2, h - 2, key) }
    g.disc = (cx, cy, rx, ry, key) => {
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
            for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
                if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) g.set(x, y, key)
            }
        }
    }
    return g
}

/** Outline the shape and add it as a sprite. */
const emit = (name, g) => {
    const rim = []
    for (let y = 0; y < g.H; y++) {
        for (let x = 0; x < g.W; x++) {
            if (!g.get(x, y)) continue
            const open = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => !g.get(x + dx, y + dy))
            if (open) rim.push([x, y])
        }
    }
    for (const [x, y] of rim) g.cells[y][x] = "k"
    sprite(name, { w: g.W, h: g.H }, (c) => {
        g.cells.forEach((row, y) => row.forEach((key, x) => { if (key) c.px(x, y, key) }))
    })
}

// ---------- walls ----------

/** The colour of one wall pixel. */
const wallPixel = (style, x, y) => {
    const r = WALL[style]
    if (style === "log") {
        const row = y % 5
        const tone = row === 0 ? 4 : row === 1 ? 3 : row === 4 ? 0 : 2
        return r[tone === 2 && rnd(x >> 2, y, 3) < 0.15 ? 1 : tone]
    }
    if (style === "plank" || style === "red" || style === "white") {
        const col = x % 5
        const tone = col === 0 ? 0 : col === 1 ? 3 : 2
        return r[tone === 2 && rnd(x, y >> 2, 4) < 0.12 ? 1 : tone]
    }
    if (style === "plaster") return r[rnd(x, y, 7) < 0.05 ? 1 : rnd(x, y, 8) < 0.05 ? 3 : 2]
    // masonry: courses with offset joints, each block its own shade
    const h = style === "brick" ? 4 : 6
    const w = style === "brick" ? 8 : 9
    const course = Math.floor(y / h)
    const shift = x + (course % 2) * Math.floor(w / 2)
    if (y % h === h - 1 || shift % w === 0) return r[0]
    const tone = rnd(Math.floor(shift / w), course, 9) < 0.3 ? 1 : 2
    return r[y % h === 0 ? tone + 1 : tone]
}

const walls = (g, x0, y0, x1, y1, style, covered = () => y0 - 1) => {
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const edge = covered(x)
            if (y <= edge) continue
            // shade just under the roof and down the right side
            const shade = y - edge <= 4 || x >= x1 - 3
            const key = wallPixel(style, x, y)
            const ramp = WALL[style]
            g.set(x, y, shade ? ramp[Math.max(0, ramp.indexOf(key) - 1)] : key)
        }
    }
}

/** Corner posts and a stone footing. */
const frame = (g, x0, y0, x1, y1, footing = true) => {
    for (const x of [x0, x1 - 4]) {
        g.rect(x, y0, 4, y1 - y0, "k")
        g.rect(x + 1, y0, 1, y1 - y0, "c")
        g.rect(x + 2, y0, 1, y1 - y0, "b")
    }
    if (!footing) return
    for (let y = y1 - 5; y < y1; y++) for (let x = x0; x < x1; x++) g.set(x, y, wallPixel("stone", x, y - y1 + 6))
    g.rect(x0, y1 - 6, x1 - x0, 1, "k")
}

// ---------- roofs ----------

/** One roof pixel: scalloped shingles in rows that follow `v` (distance up from the eave). */
const shingle = (ramp, x, v, lit) => {
    const row = Math.floor(v / 5)
    const along = (x + row * 4 + 800) % 7
    const within = ((v % 5) + 5) % 5          // 0 = the lower lip of the shingle
    const base = lit ? 2 : 1
    if (within === 0) return ramp[along === 0 || along === 6 ? 0 : base - 1]
    if (along === 0) return ramp[within < 3 ? 0 : base]
    if (within === 1) return ramp[base + 2 > 4 ? 4 : base + 1]
    return ramp[rnd(Math.floor((x + row * 4) / 7), row, 2) < 0.2 ? base + 1 : base]
}

/**
 * A front-facing gable: two roof planes meeting at a ridge, over a pointed wall.
 * `eave` is where the roof meets the sides, `depth` how much of the roof we see from above,
 * `barn` gives it the double slope of a barn. Returns the lower edge of the roof for the walls.
 */
const gable = (W, eave, depth, barn) => {
    const mid = (W - 1) / 2
    const top = depth + 1
    return (x) => {
        const from = Math.min(x, W - 1 - x) / mid        // 0 at a side, 1 at the ridge
        if (!barn) return Math.round(eave - (eave - top) * from)
        const knee = 0.42
        const kneeY = eave - (eave - top) * 0.68
        return Math.round(from < knee ? eave - (eave - kneeY) * (from / knee)
            : kneeY - (kneeY - top) * ((from - knee) / (1 - knee)))
    }
}

const gableRoof = (g, edge, depth, colour) => {
    const ramp = ROOF[colour]
    const mid = (g.W - 1) / 2
    for (let x = 0; x < g.W; x++) {
        const front = edge(x)
        const lit = x <= mid
        for (let y = front - depth; y <= front; y++) g.set(x, y, shingle(ramp, x, front - 4 - y, lit))
        // the thick front edge of the roof
        g.set(x, front - 3, ramp[lit ? 4 : 3])
        g.set(x, front - 2, ramp[lit ? 3 : 2])
        g.set(x, front - 1, ramp[1])
        g.set(x, front, ramp[0])
        g.set(x, front + 1, "k")
        g.set(x, front - depth, "k")
        g.set(x, front - depth + 1, ramp[lit ? 4 : 2])
    }
    // the ridge running back
    const ridge = edge(Math.floor(mid))
    for (let y = ridge - depth; y <= ridge; y++) {
        g.set(Math.floor(mid) - 1, y, ramp[4])
        g.set(Math.floor(mid), y, ramp[3])
        g.set(Math.floor(mid) + 1, y, ramp[0])
        g.set(Math.floor(mid) + 2, y, ramp[0])
    }
}

/** A roof sloping towards us, narrower at the back. */
const slopeRoof = (g, top, eave, colour, inset = 7) => {
    const ramp = ROOF[colour]
    for (let y = top; y <= eave; y++) {
        const t = (eave - y) / (eave - top)
        const side = Math.round(inset * t)
        for (let x = side; x < g.W - side; x++) g.set(x, y, shingle(ramp, x, eave - 4 - y, x < g.W * 0.7))
        g.set(side, y, ramp[0]); g.set(side + 1, y, ramp[4])
        g.set(g.W - 1 - side, y, ramp[0]); g.set(g.W - 2 - side, y, ramp[1])
    }
    g.rect(inset, top, g.W - 2 * inset, 1, "k")
    g.rect(inset, top + 1, g.W - 2 * inset, 2, ramp[4])
    g.rect(inset, top + 3, g.W - 2 * inset, 1, ramp[1])
    g.rect(0, eave - 3, g.W, 1, ramp[4])
    g.rect(0, eave - 2, g.W, 2, ramp[2])
    g.rect(0, eave, g.W, 1, ramp[0])
    g.rect(1, eave + 1, g.W - 2, 1, "k")
}

// ---------- fittings ----------

const window_ = (g, cx, y, opts = {}) => {
    const { w = 12, h = 12, box = false, shutters = null } = opts
    const x = Math.round(cx - w / 2)
    g.box(x - 1, y - 1, w + 2, h + 2, "c")
    g.box(x, y, w, h, "p", "a")
    g.rect(x + 1, y + 1, w - 2, 2, "o")
    g.rect(x + 1, y + h - 4, w - 2, 3, "q")
    g.rect(x + Math.floor(w / 2) - 1, y + 1, 2, h - 2, "e")
    g.rect(x + 1, y + Math.floor(h / 2) - 1, w - 2, 1, "e")
    for (const [dx, dy] of [[2, 4], [3, 3], [4, 2]]) g.set(x + dx, y + dy, "r")
    g.rect(x - 2, y + h + 1, w + 4, 1, "e")
    g.rect(x - 2, y + h + 2, w + 4, 1, "a")
    if (shutters) {
        for (const sx of [x - 5, x + w + 1]) {
            g.box(sx, y - 1, 4, h + 2, ROOF[shutters][2])
            g.rect(sx + 1, y + 3, 2, 1, ROOF[shutters][0])
            g.rect(sx + 1, y + h - 4, 2, 1, ROOF[shutters][0])
        }
    }
    if (box) {
        g.box(x - 2, y + h + 2, w + 4, 5, "b")
        for (let i = -1; i < w + 1; i++) {
            g.set(x + i, y + h + 1, i % 2 ? "N" : "M")
            if (i % 3 === 0) { g.set(x + i, y + h, i % 2 ? "z" : "u"); g.set(x + i, y + h + 1, "M") }
        }
    }
}

const door = (g, cx, bottom, opts = {}) => {
    const { w = 14, h = 22, colour = "brown", arch = true, double = false } = opts
    const ramp = ROOF[colour]
    const x = Math.round(cx - w / 2)
    const y = bottom - h
    const inArch = (i, j, grow) => !arch || j >= 4
        || ((i + 0.5 - w / 2) / (w / 2 + grow)) ** 2 + ((j - 4) / (5 + grow)) ** 2 <= 1
    for (let j = -2; j < h; j++) {
        for (let i = -2; i < w + 2; i++) {
            if (inArch(i, j, 2.5) && (arch || j >= -2)) g.set(x + i, y + j, i < -1 || i > w || j < -1 ? "k" : "d")
        }
    }
    for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
            if (!inArch(i, j, 0)) continue
            const plank = i % 4
            g.set(x + i, y + j, plank === 0 ? ramp[0] : plank === 1 ? ramp[3] : ramp[2])
        }
    }
    g.rect(x, y + 6, w, 1, ramp[0]); g.rect(x, bottom - 6, w, 1, ramp[0])
    if (double) {
        g.rect(x + w / 2 - 1, y + 1, 2, h - 1, "k")
        g.rect(x + w / 2 - 3, y + 12, 1, 3, "u"); g.rect(x + w / 2 + 2, y + 12, 1, 3, "u")
    } else {
        g.rect(x + w - 4, y + 12, 2, 2, "u"); g.set(x + w - 3, y + 13, "s")
    }
    // doorstep
    g.rect(x - 3, bottom - 1, w + 6, 1, "n")
}

const chimney = (g, x, top, bottom, style = "stone") => {
    for (let y = top; y < bottom; y++) for (let i = 0; i < 10; i++) {
        const key = wallPixel(style, i + 3, y)
        g.set(x + i, y, i > 6 ? WALL[style][0] : key)
    }
    g.rect(x, top, 1, bottom - top, "k"); g.rect(x + 9, top, 1, bottom - top, "k")
    g.box(x - 1, top - 3, 12, 4, "m")
    g.rect(x + 2, top - 3, 6, 1, "x")
}

/** A hanging board with a small picture of the trade. */
const signboard = (g, cx, y, icon) => {
    g.box(cx - 9, y, 18, 14, "d")
    g.rect(cx - 8, y + 1, 16, 1, "e")
    g.rect(cx - 8, y + 12, 16, 1, "b")
    const at = (list, key) => list.forEach(([i, j]) => g.set(cx + i, y + j, key))
    const fill = (i, j, w, h, key) => g.rect(cx + i, y + j, w, h, key)
    if (icon === "apple") {
        g.disc(cx, y + 8, 4, 3.6, "C"); at([[-2, 6], [-1, 6]], "E"); at([[0, 4], [0, 3]], "R"); at([[1, 3], [2, 3]], "N")
    } else if (icon === "mug") {
        fill(-4, 4, 7, 8, "s"); fill(-3, 5, 5, 6, "u"); fill(-4, 3, 7, 3, "w"); fill(3, 6, 2, 1, "s")
        fill(4, 7, 1, 3, "s"); fill(3, 10, 2, 1, "s")
    } else if (icon === "anvil") {
        fill(-6, 4, 11, 3, "j"); fill(-5, 4, 9, 1, "n"); fill(5, 4, 2, 1, "j"); fill(-2, 7, 4, 3, "j"); fill(-4, 10, 8, 2, "j")
    } else if (icon === "cross") {
        fill(-2, 2, 4, 10, "M"); fill(-5, 5, 10, 4, "M"); fill(-1, 3, 1, 8, "O")
    } else if (icon === "saw") {
        fill(-6, 5, 9, 3, "n"); for (let i = -6; i < 3; i += 2) g.set(cx + i, y + 8, "m"); fill(3, 4, 4, 6, "R"); fill(4, 6, 2, 2, "d")
    }
}

const awning = (g, x0, x1, y, colour) => {
    const ramp = ROOF[colour]
    for (let x = x0; x < x1; x++) {
        const stripe = Math.floor((x - x0) / 6) % 2 === 0
        const scallop = [0, 1, 2, 2, 1, 0][(x - x0) % 6]
        for (let j = 0; j < 8 + scallop; j++) g.set(x, y + j, stripe ? ramp[j < 2 ? 3 : j > 7 ? 1 : 2] : j > 7 ? "g" : "w")
        g.set(x, y + 8 + scallop, "k")
    }
    g.rect(x0, y - 1, x1 - x0, 1, "k")
}

const roundVent = (g, cx, cy) => {
    g.disc(cx, cy, 8, 8, "k"); g.disc(cx, cy, 7, 7, "d"); g.disc(cx, cy, 5, 5, "o")
    g.rect(cx - 5, cy - 1, 10, 1, "e"); g.rect(cx - 1, cy - 5, 1, 10, "e"); g.set(cx - 3, cy - 3, "q")
}

/** A potted bush, a barrel: things that make a front lived in. */
const barrel = (g, x, bottom) => {
    g.box(x, bottom - 13, 11, 13, "c")
    g.rect(x + 2, bottom - 12, 2, 11, "d"); g.rect(x + 8, bottom - 12, 2, 11, "b")
    g.rect(x, bottom - 10, 11, 1, "j"); g.rect(x, bottom - 4, 11, 1, "j")
}
const shrub = (g, cx, bottom) => {
    g.disc(cx, bottom - 6, 6, 6, "L"); g.disc(cx - 1, bottom - 7, 4.5, 4.5, "M"); g.disc(cx - 2, bottom - 8, 2, 2, "N")
    g.set(cx - 3, bottom - 9, "O"); g.set(cx + 2, bottom - 5, "z"); g.set(cx - 1, bottom - 4, "z")
}

// ---------- houses with a front gable ----------

/**
 * The common house: `w` footprint tiles wide, `height` px tall, a door on footprint column `doorAt`
 * (null for none).
 */
const gableHouse = (name, o) => {
    const W = o.w * 16
    const H = o.height
    const g = canvas(W, H)
    const depth = o.depth ?? 22
    const eave = o.eave ?? H - 36
    const edge = gable(W, eave, depth, o.barn)

    if (o.chimneyBehind !== undefined) chimney(g, o.chimneyBehind, Math.max(4, edge(o.chimneyBehind) - depth - 8), H - 20, o.chimneyStyle)
    walls(g, 4, 0, W - 4, H, o.wall, edge)
    frame(g, 4, edge(5) + 2, W - 4, H)
    // a tie beam across the foot of the gable
    g.rect(4, eave + 1, W - 8, 1, "k"); g.rect(4, eave + 2, W - 8, 2, "c"); g.rect(4, eave + 4, W - 8, 1, "a")
    gableRoof(g, edge, depth, o.roof)
    if (o.chimney !== undefined) chimney(g, o.chimney, edge(o.chimney + 5) - depth - 4, edge(o.chimney + 5) - 8, o.chimneyStyle)
    o.extra?.(g, { W, H, eave, edge })
    return g
}

const doorX = (column) => column * 16 + 8

// the farmhouse: log walls, red shingles, a porch roof over the door
emit("farmhouse", gableHouse("farmhouse", {
    w: 8, height: 112, wall: "log", roof: "red", eave: 72, depth: 24, chimney: 94,
    extra: (g, { H }) => {
        window_(g, 64, 46, { w: 14, h: 11 })
        door(g, doorX(3), H - 1, { colour: "red" })
        window_(g, 22, H - 26, { box: true })
        window_(g, 86, H - 26, { box: true })
        window_(g, 110, H - 26, {})
        // porch roof
        for (let x = doorX(3) - 14; x < doorX(3) + 14; x++) {
            g.set(x, H - 33, "k"); g.set(x, H - 32, "E"); g.set(x, H - 31, "C"); g.set(x, H - 30, "C")
            g.set(x, H - 29, "A"); g.set(x, H - 28, "k")
        }
        shrub(g, doorX(3) + 18, H)
    },
}))

const cottage = (name, roof, wall, extra) => emit(name, gableHouse(name, {
    w: 6, height: 96, wall, roof, eave: 60, depth: 22, chimney: 68,
    extra: (g, p) => {
        window_(g, 48, 36, { w: 10, h: 10 })
        door(g, doorX(2), p.H - 1, { colour: roof })
        window_(g, 18, p.H - 26, { box: true })
        window_(g, 70, p.H - 26, { shutters: roof })
        extra?.(g, p)
    },
}))
cottage("cottage_blue", "blue", "plaster")
cottage("cottage_green", "green", "plank")
cottage("cottage_purple", "purple", "white", (g, { H }) => shrub(g, 57, H))

emit("cabin", gableHouse("cabin", {
    w: 5, height: 88, wall: "log", roof: "brown", eave: 54, depth: 20, chimneyBehind: 58,
    extra: (g, { H }) => {
        door(g, doorX(2), H - 1, { colour: "brown", arch: false })
        window_(g, 17, H - 25, { w: 10 })
        window_(g, 63, H - 25, { w: 10 })
        roundVent(g, 40, 38)
    },
}))

// ---------- town shops ----------

const shop = (name, o) => emit(name, gableHouse(name, {
    w: o.w, height: 100, wall: o.wall, roof: o.roof, eave: 62, depth: 22, chimney: o.chimney, chimneyStyle: o.chimneyStyle,
    extra: (g, p) => {
        const mid = p.W / 2
        signboard(g, mid, 34, o.icon)
        door(g, doorX(o.door), p.H - 1, { colour: o.roof, double: o.double, w: o.double ? 18 : 14 })
        o.front(g, p)
    },
}))

shop("general_store", {
    w: 7, wall: "plaster", roof: "green", door: 3, icon: "apple", double: true,
    front: (g, { H }) => {
        window_(g, 24, H - 25, { w: 18 }); window_(g, 88, H - 25, { w: 18 })
        awning(g, 8, 40, H - 38, "green"); awning(g, 72, 104, H - 38, "green")
        for (const x of [17, 22, 27, 83, 89, 94]) g.disc(x, H - 16, 2, 2, x % 3 ? "C" : "u")
    },
})
shop("saloon", {
    w: 7, wall: "plank", roof: "purple", door: 3, icon: "mug", double: true, chimney: 18, chimneyStyle: "brick",
    front: (g, { H }) => {
        window_(g, 24, H - 27, { w: 16, h: 14, shutters: "purple" }); window_(g, 88, H - 27, { w: 16, h: 14, shutters: "purple" })
        for (const x of [24, 88]) g.rect(x - 6, H - 22, 12, 6, "t")
        barrel(g, 36, H); barrel(g, 66, H)
    },
})
shop("blacksmith", {
    w: 6, wall: "stone", roof: "slate", door: 2, icon: "anvil", chimney: 66, chimneyStyle: "brick",
    front: (g, { H }) => {
        window_(g, 17, H - 25, { w: 12 })
        // the forge: an open hearth with a fire
        g.box(57, H - 28, 28, 27, "x")
        g.rect(58, H - 29, 26, 3, "2")
        for (let x = 60; x < 82; x++) {
            const flame = 4 + Math.floor(rnd(x, 1, 5) * 8)
            for (let j = 0; j < flame; j++) g.set(x, H - 7 - j, j < flame * 0.35 ? "u" : j < flame * 0.7 ? "E" : "C")
        }
        g.rect(58, H - 7, 26, 6, "j"); g.rect(58, H - 7, 26, 1, "n")
    },
})
shop("clinic", {
    w: 6, wall: "white", roof: "blue", door: 2, icon: "cross",
    front: (g, { H }) => {
        window_(g, 18, H - 26, { w: 14, h: 13 }); window_(g, 70, H - 26, { w: 14, h: 13 })
        shrub(g, 57, H); shrub(g, 86, H)
    },
})
shop("carpenter", {
    w: 7, wall: "log", roof: "brown", door: 3, icon: "saw", chimney: 84,
    front: (g, { H }) => {
        window_(g, 24, H - 26, { w: 14 })
        window_(g, 90, H - 26, { w: 14 })
        // stacked timber
        for (const [x, y] of [[68, H - 6], [76, H - 6], [72, H - 12]]) {
            g.disc(x, y + 1, 4.5, 4.5, "k"); g.disc(x, y + 1, 3.5, 3.5, "d"); g.disc(x, y + 1, 1.5, 1.5, "b")
        }
    },
})

// ---------- farm buildings ----------

/** Big white-trimmed doors with cross braces, as barns have. */
const barnDoor = (g, cx, bottom, w, h, ramp) => {
    const x = cx - w / 2
    const y = bottom - h
    g.box(x - 2, y - 2, w + 4, h + 2, "w")
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, i % 4 === 0 ? ramp[0] : ramp[1])
    for (const half of [0, w / 2]) {
        for (let j = 0; j < h; j++) {
            const i = Math.round(j * (w / 2 - 1) / (h - 1))
            g.set(x + half + i, y + j, "w"); g.set(x + half + w / 2 - 1 - i, y + j, "w")
        }
        g.rect(x + half, y, w / 2, 1, "w"); g.rect(x + half, bottom - 2, w / 2, 1, "w")
    }
    g.rect(cx - 1, y, 2, h, "k")
}

emit("barn", gableHouse("barn", {
    w: 7, height: 100, wall: "red", roof: "slate", barn: true, eave: 66, depth: 22,
    extra: (g, { H }) => {
        // hay loft
        g.box(46, 36, 20, 18, "w"); g.rect(48, 38, 16, 14, "x")
        for (let x = 48; x < 64; x++) for (let j = 0; j < 3 + Math.floor(rnd(x, 2) * 4); j++) g.set(x, 51 - j, j > 2 ? "u" : "t")
        barnDoor(g, doorX(3), H - 1, 28, 28, "AB")
        window_(g, 20, H - 24, { w: 10, h: 10 })
        window_(g, 92, H - 24, { w: 10, h: 10 })
    },
}))

emit("coop", gableHouse("coop", {
    w: 6, height: 76, wall: "plank", roof: "red", eave: 46, depth: 18,
    extra: (g, { H }) => {
        door(g, doorX(2), H - 1, { w: 12, h: 18, colour: "brown", arch: false })
        window_(g, 17, H - 22, { w: 10, h: 9 })
        // nesting boxes with straw, and the hens' little ramp
        g.box(58, H - 22, 28, 14, "b")
        for (const x of [60, 69, 77]) { g.rect(x, H - 20, 7, 9, "x"); g.rect(x, H - 14, 7, 3, "t"); g.rect(x + 1, H - 15, 4, 1, "u") }
        for (let i = 0; i < 12; i++) g.rect(62 + i, H - 8 + Math.floor(i / 2), 4, 2, i % 3 ? "c" : "a")
    },
}))

emit("shed", gableHouse("shed", {
    w: 5, height: 72, wall: "plank", roof: "green", eave: 44, depth: 18,
    extra: (g, { H }) => {
        door(g, doorX(2), H - 1, { w: 16, h: 22, colour: "brown", arch: false, double: true })
        window_(g, 17, H - 21, { w: 8, h: 8 })
        barrel(g, 60, H)
    },
}))

emit("slime_hutch", gableHouse("slime_hutch", {
    w: 7, height: 88, wall: "stone", roof: "green", eave: 56, depth: 20, chimneyBehind: 84,
    extra: (g, { H }) => {
        roundVent(g, 56, 38)
        door(g, doorX(3), H - 1, { colour: "green" })
        for (const cx of [26, 88]) {
            g.disc(cx, H - 16, 10, 9, "k"); g.disc(cx, H - 16, 9, 8, "n"); g.disc(cx, H - 16, 6, 5, "o")
            // a slime peering out
            g.disc(cx, H - 14, 4, 3, "N"); g.set(cx - 2, H - 15, "x"); g.set(cx + 1, H - 15, "x"); g.set(cx - 1, H - 17, "O")
        }
        // moss creeping up the stones
        for (let x = 6; x < 106; x++) if (rnd(x, 3) < 0.4) for (let j = 0; j < rnd(x, 4) * 6; j++) g.set(x, H - 3 - j, j > 2 ? "N" : "M")
    },
}))

// open-fronted stable
{
    const g = canvas(64, 68)
    walls(g, 4, 28, 60, 68, "plank")
    g.rect(8, 36, 48, 31, "x")
    for (let x = 8; x < 56; x++) for (let j = 0; j < 3 + Math.floor(rnd(x, 6) * 5); j++) g.set(x, 66 - j, j > 3 ? "u" : rnd(x, j) < 0.3 ? "s" : "t")
    // half door and feed trough
    g.box(8, 52, 20, 15, "b"); for (let x = 12; x < 27; x += 5) g.rect(x, 53, 1, 13, "a"); g.rect(9, 53, 18, 1, "d")
    frame(g, 4, 32, 60, 68, false)
    g.rect(28, 36, 4, 32, "k"); g.rect(29, 36, 1, 32, "c"); g.rect(30, 36, 1, 32, "b")
    slopeRoof(g, 6, 35, "brown", 6)
    emit("stable", g)
}

// silo: a banded drum under a dome
{
    const g = canvas(48, 104)
    const mid = 24
    for (let y = 26; y < 104; y++) {
        for (let x = 3; x < 45; x++) {
            const across = (x + 0.5 - mid) / 21
            const stave = x % 6 === 0
            const tone = across < -0.6 ? 2 : across < -0.1 ? 3 : across < 0.45 ? 2 : 1
            g.set(x, y, "abcd"[Math.max(0, tone - (stave ? 1 : 0))])
        }
    }
    for (let y = 40; y < 100; y += 18) {
        for (let x = 3; x < 45; x++) {
            const sag = Math.round(2 * (1 - ((x + 0.5 - mid) / 21) ** 2))
            g.set(x, y + sag, x < 20 ? "n" : "m"); g.set(x, y + sag + 1, "l"); g.set(x, y + sag + 2, "j")
        }
    }
    for (let y = 99; y < 104; y++) for (let x = 3; x < 45; x++) g.set(x, y, wallPixel("stone", x, y - 98))
    // dome
    for (let y = 4; y <= 30; y++) {
        const t = (30 - y) / 26
        const half = Math.round(23 * Math.sqrt(Math.max(0, 1 - t * t)))
        for (let x = mid - half; x < mid + half; x++) {
            const across = (x + 0.5 - mid) / 23
            const rib = Math.abs(((across * 4 + 40) % 1) - 0.5) < 0.08
            g.set(x, y, rib ? "B" : across < -0.45 ? "D" : across < -0.1 ? "E" : across < 0.45 ? "C" : "B")
        }
    }
    g.rect(1, 28, 46, 1, "E"); g.rect(1, 29, 46, 2, "B"); g.rect(1, 31, 46, 1, "k")
    g.rect(22, 0, 4, 6, "j"); g.rect(22, 0, 2, 6, "n")
    g.box(18, 46, 12, 14, "x"); g.rect(19, 47, 10, 1, "d")
    g.box(18, 80, 12, 18, "R"); g.rect(23, 82, 1, 14, "Q"); g.rect(26, 88, 2, 2, "u")
    emit("silo", g)
}

// stone well with a little roof, windlass and bucket
{
    const g = canvas(48, 56)
    for (const x of [7, 37]) { g.box(x, 14, 5, 30, "c"); g.rect(x + 3, 15, 1, 28, "b") }
    g.box(10, 24, 28, 4, "b"); g.rect(11, 25, 26, 1, "d")
    g.rect(23, 28, 1, 8, "T"); g.box(19, 34, 10, 9, "c"); g.rect(19, 37, 10, 1, "j")
    g.disc(24, 41, 20, 7, "k"); g.disc(24, 41, 19, 6, "n"); g.disc(24, 41.5, 14, 4, "x"); g.disc(24, 43, 11, 2, "o")
    for (let y = 42; y < 56; y++) {
        for (let x = 4; x < 44; x++) {
            const curve = Math.round(5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 24) / 20.5) ** 2)))
            if (y >= 42 + curve && y < 49 + curve) g.set(x, y, wallPixel("stone", x, y - curve))
        }
    }
    g.box(19, 34, 10, 9, "c"); g.rect(20, 35, 2, 7, "d"); g.rect(19, 37, 10, 1, "j"); g.rect(21, 35, 6, 1, "o")
    slopeRoof(g, 1, 17, "red", 9)
    emit("well", g)
}

// greenhouse: panes in a white frame, with plants inside
{
    const W = 112
    const H = 104
    const g = canvas(W, H)
    const edge = gable(W, 62, 26, false)
    const pane = (x, y) => (x + y) % 23 < 3 ? "r" : (x + y) % 23 < 9 ? "q" : "p"
    for (let x = 4; x < W - 4; x++) for (let y = edge(x) + 1; y < H; y++) g.set(x, y, pane(x, y))
    // greenery behind the glass
    for (let i = 0; i < 26; i++) {
        const x = 12 + Math.floor(rnd(i, 1, 8) * 88)
        const r = 4 + rnd(i, 2, 8) * 5
        g.disc(x, H - 12 - rnd(i, 3, 8) * 8, r, r, i % 3 ? "M" : "L")
        g.set(x - 2, H - 16 - Math.floor(rnd(i, 4) * 8), i % 4 ? "N" : "z")
    }
    for (let x = 4; x < W - 4; x += 13) for (let y = edge(x) + 1; y < H; y++) { g.set(x, y, "w"); g.set(x + 1, y, "g") }
    for (const y of [66, 82]) { g.rect(4, y, W - 8, 1, "w"); g.rect(4, y + 1, W - 8, 1, "g") }
    // glass roof
    for (let x = 0; x < W; x++) {
        const front = edge(x)
        for (let y = front - 26; y <= front; y++) {
            const bar = x % 11 === 0 || (front - y) % 13 === 0
            g.set(x, y, bar ? "w" : x < W / 2 ? pane(x, y) : "p")
        }
        g.set(x, front, "w"); g.set(x, front - 1, "w"); g.set(x, front + 1, "g"); g.set(x, front - 26, "w")
    }
    for (let y = edge(55) - 26; y <= edge(55); y++) g.rect(54, y, 3, 1, "w")
    for (let y = 98; y < H; y++) for (let x = 4; x < W - 4; x++) g.set(x, y, wallPixel("brick", x, y - 98))
    g.rect(4, 97, W - 8, 1, "k")
    door(g, doorX(3), H - 1, { colour: "green", arch: true })
    g.box(doorX(3) - 4, H - 19, 8, 8, "q", "w")
    emit("greenhouse", g)
}

// windmill: a tapering timber tower with four sails
{
    const g = canvas(64, 128)
    const mid = 32
    for (let y = 42; y < 128; y++) {
        const half = Math.round(15 + (y - 42) * 14 / 86)
        for (let x = mid - half; x < mid + half; x++) {
            const key = wallPixel("plank", x, y)
            const side = (x - mid) / half
            g.set(x, y, side > 0.55 ? WALL.plank[Math.max(0, WALL.plank.indexOf(key) - 1)] : key)
        }
    }
    for (const y of [78, 104]) {
        const half = Math.round(15 + (y - 42) * 14 / 86)
        g.rect(mid - half, y, half * 2, 1, "k"); g.rect(mid - half, y + 1, half * 2, 3, "c"); g.rect(mid - half, y + 4, half * 2, 1, "a")
    }
    for (let y = 121; y < 128; y++) for (let x = 3; x < 61; x++) g.set(x, y, wallPixel("stone", x, y - 121))
    // pointed cap
    for (let y = 8; y <= 46; y++) {
        const half = Math.round(4 + (y - 8) * 16 / 38)
        for (let x = mid - half; x < mid + half; x++) g.set(x, y, shingle(ROOF.brown, x, 46 - y, x < mid))
    }
    g.rect(mid - 20, 45, 40, 2, "T"); g.rect(mid - 20, 47, 40, 1, "k")
    window_(g, mid, 58, { w: 10, h: 10 })
    door(g, doorX(1) + 8, 127, { w: 14, h: 20, colour: "brown" })
    // sails
    const hub = 30
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        for (let i = 3; i < 26; i++) {
            const x = mid + dx * i
            const y = hub + dy * i
            g.set(x, y, "a"); g.set(x, y + 1, "a")
            if (i > 7) {
                for (let j = 1; j <= 6; j++) {
                    const cloth = i % 5 === 0 || j === 6 ? "b" : j < 3 ? "w" : "h"
                    g.set(x - dx * j, y, cloth)
                }
            }
        }
    }
    g.disc(mid, hub, 4.5, 4.5, "k"); g.disc(mid, hub, 3, 3, "m"); g.set(mid - 1, hub - 1, "n")
    emit("mill", g)
}

// ---------- sheet ----------

const NAMES = [
    "farmhouse", "cottage_blue", "cottage_green", "cottage_purple", "cabin",
    "general_store", "saloon", "blacksmith", "clinic", "carpenter",
    "barn", "coop", "shed", "stable", "silo", "well", "greenhouse", "mill", "slime_hutch",
]
sheet("buildings", NAMES, { cols: 5, pad: 1 })

// ---------- review board (not shipped) ----------

scene("buildings_board", { w: 640, h: 500, bg: "#5e9c48" },
    stamp("farmhouse", 8, 8), stamp("cottage_blue", 146, 24), stamp("cottage_green", 252, 24),
    stamp("cottage_purple", 358, 24), stamp("cabin", 464, 32), stamp("well", 560, 64),
    stamp("general_store", 8, 130), stamp("saloon", 130, 130), stamp("blacksmith", 252, 130),
    stamp("clinic", 358, 130), stamp("carpenter", 464, 130),
    stamp("barn", 8, 250), stamp("coop", 130, 274), stamp("shed", 236, 278), stamp("stable", 326, 282),
    stamp("slime_hutch", 400, 262), stamp("silo", 524, 246),
    stamp("greenhouse", 8, 380), stamp("mill", 140, 360))
