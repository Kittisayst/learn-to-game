// Big trees (48x64, three tiles wide and four tall), drawn over their trunk tile. See art/README.md.
// Foliage is built leaf by leaf on a small grid in code, lit from the top-left, with a dark rim in the
// leaves' own hue (bark keeps the plum outline of the other objects).

pal({
    k: "#2a1c26",                                                                               // bark rim
    // oak leaves, rim -> highlight
    0: "#16382a", 1: "#21533a", 2: "#2f6f40", 3: "#478f44", 4: "#6bb04a", 5: "#9ed15c",
    // pine needles
    A: "#102e2c", B: "#184438", C: "#225c44", D: "#31784b", E: "#4c9a52", F: "#7fc05c",
    // blossom
    P: "#5a2c62", Q: "#83437f", R: "#ad609f", S: "#d487bd", T: "#eeb2d8", U: "#fcdff0",
    // bark, dark -> light
    v: "#3b2418", w: "#59371f", x: "#7a4c2a", y: "#9c6636", z: "#c08a4c",
    // flower hearts
    Y: "#f6d365",
})

const W = 48
const H = 64
const OAK = "012345"
const PINE = "ABCDEF"
const BLOSSOM = "PQRSTU"
const BARK = "vwxyz"

/** Deterministic noise, so every build draws the same tree. */
const rnd = (a, b, salt = 0) => {
    let n = Math.imul(a + 37, 374761393) ^ Math.imul(b + 91, 668265263) ^ Math.imul(salt + 5, 2246822519)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/** A grid of palette keys (or null) to paint on, then emitted as one sprite. */
const grid = () => {
    const cells = Array.from({ length: H }, () => new Array(W).fill(null))
    const set = (x, y, key) => { if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) cells[y][x] = key }
    const get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? cells[y][x] : null)
    return { cells, set, get }
}

/** Rim every shape with a dark line in its own material, then draw. */
const emit = (name, g, leaves) => {
    const rim = []
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (g.get(x, y)) continue
            const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => g.get(x + dx, y + dy)).filter(Boolean)
            if (near.length) rim.push([x, y, near.some(key => leaves.includes(key)) ? leaves[0] : "k"])
        }
    }
    for (const [x, y, key] of rim) g.cells[y][x] = key
    sprite(name, { w: W, h: H }, (c) => {
        g.cells.forEach((row, y) => row.forEach((key, x) => { if (key) c.px(x, y, key) }))
    })
}

// ---------- trunk ----------

/** Bark from `top` down to the roots: rounded shading, furrows and flaring roots. */
const trunk = (g, top, half) => {
    const mid = 23.5
    for (let y = top; y <= 61; y++) {
        const flare = y > 52 ? Math.pow((y - 52) / 9, 2) * 5 : 0
        const w = half + flare
        for (let x = Math.round(mid - w); x <= Math.round(mid + w) - 1; x++) {
            const across = (x + 0.5 - mid) / w          // -1 .. 1
            let tone = across < -0.55 ? 3 : across < -0.05 ? 2 : across < 0.5 ? 1 : 0
            // furrows wander down the trunk; ridges catch light beside them
            const furrow = (x + Math.floor((y + x * 5) / 7)) % 3
            if (furrow === 0 && rnd(x, y >> 2, 1) < 0.8) tone -= 1
            else if (furrow === 1 && rnd(x, y >> 1, 2) < 0.45) tone += 1
            g.set(x, y, BARK[clamp(tone + 1, 0, 4)])
        }
    }
    // roots reaching out along the ground
    for (const [from, dir, len] of [[mid - half - 3, -1, 5], [mid + half + 2, 1, 5], [mid - 2, -1, 2]]) {
        for (let i = 0; i < len; i++) {
            const x = Math.round(from + dir * i)
            const y = 59 + Math.floor(i / 2)
            g.set(x, y, dir < 0 ? "y" : "w")
            g.set(x, y + 1, dir < 0 ? "x" : "v")
            if (i < len - 2) g.set(x, y + 2, "v")
        }
    }
}

/** A branch as a thick line, lit along its upper side. */
const branch = (g, x0, y0, x1, y1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= steps; i++) {
        const x = Math.round(x0 + (x1 - x0) * i / steps)
        const y = Math.round(y0 + (y1 - y0) * i / steps)
        g.set(x, y - 1, "y")
        g.set(x, y, "x")
        g.set(x, y + 1, "w")
        if (i < steps / 2) g.set(x, y + 2, "v")
    }
}

// ---------- round crowns (oak, blossom) ----------

/** One rounded mass of leaves: shaded ball, then individual leaves over it, dark where it turns under. */
const mass = (g, ramp, cx, cy, r, salt) => {
    const light = (x, y) => -((x - cx) * 0.55 + (y - cy) * 0.83) / r    // 1 = facing the light
    const edge = (x, y) => r + Math.sin(Math.atan2(y - cy, x - cx) * 9 + salt) * 1.1
    const inside = (x, y, slack = 0) => Math.hypot(x - cx, y - cy) <= edge(x, y) + slack

    // a crevice of shade where this mass overhangs the ones behind it
    for (let y = cy - r - 3; y <= cy + r + 4; y++) {
        for (let x = cx - r - 3; x <= cx + r + 4; x++) {
            if (inside(x, y) || !ramp.includes(g.get(x, y))) continue
            if (inside(x - 1, y - 2, 0.6)) g.set(x, y, ramp[0])
            else if (inside(x - 2, y - 3, 0.6)) g.set(x, y, ramp[1])
        }
    }
    for (let y = cy - r - 2; y <= cy + r + 2; y++) {
        for (let x = cx - r - 2; x <= cx + r + 2; x++) {
            if (!inside(x, y)) continue
            const under = y > cy && Math.hypot(x - cx, y - cy) > edge(x, y) - 2
            g.set(x, y, ramp[under ? 1 : clamp(Math.round(2.1 + light(x, y) * 1.7 - Math.max(0, y - 33) / 14), 1, 4)])
        }
    }
    // leaves on a jittered grid: a lit tip over a shadowed base
    for (let gy = cy - r; gy <= cy + r; gy += 3) {
        for (let gx = cx - r; gx <= cx + r; gx += 4) {
            const x = Math.round(gx + (Math.floor((gy - cy + r) / 3) % 2) * 2 + rnd(gx, gy, salt) * 2 - 1)
            const y = Math.round(gy + rnd(gy, gx, salt) * 2 - 1)
            if (!inside(x, y, -0.5)) continue

            const tone = clamp(Math.round(2.6 + light(x, y) * 2.6 - Math.max(0, y - 33) / 11 + (rnd(x, y, salt + 3) - 0.5)), 2, 5)
            const put = (dx, dy, t) => { if (inside(x + dx, y + dy, 0.8)) g.set(x + dx, y + dy, ramp[clamp(t, 1, 5)]) }
            put(0, -1, tone); put(1, -1, tone)
            put(-1, 0, tone); put(0, 0, tone); put(1, 0, tone - 1)
            put(-1, 1, tone - 1); put(2, 0, tone - 2)
            put(0, 1, tone - 2); put(1, 1, tone - 2)
        }
    }
    for (let x = cx - r + 2; x <= cx + r - 3; x++) {
        let y = cy - r - 2
        while (y < cy && !inside(x, y)) y++
        if (y >= cy - r * 0.45 || y >= cy || rnd(x, y, salt + 9) < 0.2) continue
        g.set(x, y + 1, ramp[x < cx + r * 0.3 ? 4 : 3])
        if (x % 3 !== 0) g.set(x, y + 2, ramp[x < cx ? 4 : 3])
    }
}

/** [centre x, centre y, radius], back to front: the crown first, then the masses hanging in front of it. */
const CROWN = [
    [23, 11, 10], [14, 14, 9], [33, 14, 9],
    [10, 23, 9], [37, 23, 9], [24, 19, 10],
    [16, 27, 9], [32, 28, 9],
    [11, 33, 8], [36, 33, 8], [23, 34, 10],
]

const roundTree = (ramp) => {
    const g = grid()
    trunk(g, 32, 4.5)
    branch(g, 21, 45, 11, 35)
    branch(g, 26, 43, 37, 34)
    CROWN.forEach(([x, y, r], i) => mass(g, ramp, x, y, r, i * 7 + 1))

    // the boughs show through a gap or two under the crown
    branch(g, 22, 46, 18, 40)
    // a hollow in the trunk and a little moss at the foot
    for (const [x, y, key] of [[22, 50, "v"], [23, 50, "v"], [22, 51, "k"], [23, 51, "k"], [22, 52, "v"], [23, 52, "w"],
        [21, 51, "y"], [24, 51, "y"], [22, 49, "z"], [23, 49, "y"]]) g.set(x, y, key)
    for (const [x, y] of [[19, 57], [20, 57], [20, 58], [19, 58], [18, 59], [26, 59], [21, 56]]) g.set(x, y, OAK[3])
    // the crown's shade falls on the top of the trunk
    for (let x = 18; x <= 29; x++) {
        for (let y = 42; y <= 47; y++) {
            const key = g.get(x, y)
            const tone = BARK.indexOf(key)
            if (key && tone > 0 && (y < 45 || (x + y) % 2 === 0)) g.set(x, y, BARK[tone - 1])
        }
    }
    return g
}

emit("oak", roundTree(OAK), OAK)

const blossom = roundTree(BLOSSOM)
// moss stays green, and the crown is dotted with open flowers
for (const [x, y] of [[19, 57], [20, 57], [20, 58], [19, 58], [18, 59], [26, 59], [21, 56]]) blossom.set(x, y, OAK[3])
for (const [x, y] of [[9, 18], [17, 8], [27, 6], [34, 12], [40, 22], [13, 29], [23, 19], [31, 24], [20, 35], [37, 33],
    [8, 33], [29, 37]]) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) blossom.set(x + dx, y + dy, "U")
    blossom.set(x, y, "Y")
}
emit("blossom", blossom, BLOSSOM)

// ---------- pine ----------

/**
 * One skirt of boughs from `top` to `bottom`: it widens downwards to `half`, ends in drooping points,
 * and is covered in needle sprigs.
 */
const skirt = (g, top, bottom, half, salt) => {
    const mid = 23.5
    const height = bottom - top
    const widthAt = (y) => 1.5 + (half - 1.5) * Math.pow(clamp((y - top) / height, 0, 1), 0.85)
    // each drooping point hangs a few pixels below the skirt
    const droop = (x) => {
        const span = 6
        const at = (((x - mid + half) % span) + span) % span
        return 3 - Math.abs(at - span / 2)
    }
    const filled = []

    for (let y = top; y <= bottom + 3; y++) {
        const w = widthAt(Math.min(y, bottom))
        for (let x = Math.floor(mid - w); x <= Math.ceil(mid + w); x++) {
            const dx = x + 0.5 - mid
            if (Math.abs(dx) > w + (y % 3 === 0 ? 0.8 : 0) || y > bottom + droop(x)) continue
            const across = dx / w
            const down = (y - top) / height
            let tone = across < -0.35 ? 3 : across < 0.3 ? 2 : 1
            if (down > 0.85 || y > bottom) tone -= 1
            g.set(x, y, PINE[clamp(tone, 1, 3)])
            filled.push(x + "," + y)
        }
    }
    const here = new Set(filled)
    // needles: short strokes fanning down and outwards from the middle
    for (let gy = top + 2; gy <= bottom + 1; gy += 3) {
        for (let gx = Math.floor(mid - half); gx <= mid + half; gx += 4) {
            const x = Math.round(gx + (Math.floor((gy - top) / 3) % 2) * 2 + rnd(gx, gy, salt) * 2 - 1)
            const y = Math.round(gy + rnd(gy, gx, salt) - 0.5)
            const out = x < mid ? -1 : 1
            const across = (x - mid) / widthAt(Math.min(y, bottom))
            const tone = clamp(Math.round(3.9 - across * 2.2 - ((y - top) / height) * 0.7), 2, 5)
            const put = (dx, dy, t) => {
                if (here.has((x + dx) + "," + (y + dy))) g.set(x + dx, y + dy, PINE[clamp(t, 0, 5)])
            }
            put(0, 0, tone); put(out, 1, tone); put(out * 2, 2, tone - 1)
            put(-out, 0, tone - 1); put(0, 1, tone - 2); put(out, 2, tone - 2)
        }
    }
    // lit ridge down the left shoulder
    for (let y = top + 1; y < bottom - 2; y += 2) {
        const x = Math.round(mid - widthAt(y) + 2)
        g.set(x, y, "F"); g.set(x + 1, y, "E")
    }
    // the shadow this skirt casts on the one below it
    for (let x = Math.floor(mid - half); x <= mid + half; x++) {
        for (let i = 1; i <= 3; i++) {
            const y = bottom + droop(x) + i
            const below = g.get(x, Math.round(y))
            if (below && PINE.includes(below)) g.set(x, Math.round(y), PINE[i === 1 ? 0 : 1])
        }
    }
}

const pine = grid()
trunk(pine, 40, 4)
skirt(pine, 33, 50, 22, 11)
skirt(pine, 24, 39, 19, 23)
skirt(pine, 15, 29, 16, 35)
skirt(pine, 8, 19, 12, 47)
skirt(pine, 2, 10, 7, 59)
pine.set(23, 1, "E")
emit("pine", pine, PINE)

sheet("trees", ["pine", "oak", "blossom"], { cols: 3, pad: 0 })

// ---------- review board (not shipped) ----------

scene("trees_board", { w: 168, h: 76, bg: "#5e9c48" },
    stamp("pine", 4, 6), stamp("oak", 60, 6), stamp("blossom", 116, 6))
