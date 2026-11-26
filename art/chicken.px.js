// Hens (16x16), facing left; the game mirrors them to face right. See art/README.md to rebuild.
// Frames: <colour>_stand, _step (walking) and _peck.

pal({
    k: "#2a1c26",
    w: "#f6f2ea", x: "#ffffff", c: "#d8ccb8",           // white hen
    n: "#b8743e", m: "#d89a5c", N: "#8a5230",           // brown hen
    r: "#d9432f", y: "#f2b23c", Y: "#c98a22",
})

const hen = (colour, light, mid, dark) => {
    // head at (hx, hy); the body stays put
    const bird = (hx, hy, legs) => [
        // tail
        poly([10, 9, 14, 4, 14, 11], mid), line(11, 8, 13, 5, light),
        ellipse(8, 10, 5, 3, mid), ellipse(7, 9, 4, 2, light), ellipse(9, 11, 3, 2, dark),
        // wing
        ellipse(9, 10, 2, 1, mid), hline(8, 11, 4, dark),
        // neck and head
        line(hx + 1, hy + 1, 6, 9, mid, 3), circ(hx, hy, 2, light),
        px(hx - 1, hy - 1, "k"), rect(hx - 1, hy - 4, 3, 2, "r"), px(hx - 3, hy, "y"), px(hx - 3, hy + 1, "Y"),
        px(hx - 1, hy + 2, "r"),
        ...legs,
    ]
    const frame = { w: 14, h: 14, outline: "k" }
    sprite(`${colour}_stand`, frame, ...bird(4, 5, [vline(6, 13, 1, "y"), vline(9, 13, 1, "y")]))
    sprite(`${colour}_step`, frame, ...bird(4, 4, [px(5, 13, "y"), px(10, 12, "y"), px(10, 13, "Y")]))
    sprite(`${colour}_peck`, frame, ...bird(3, 10, [vline(6, 13, 1, "y"), vline(9, 13, 1, "y")]))
}

hen("white", "x", "w", "c")
hen("brown", "m", "n", "N")

sheet("chicken", ["white_stand", "white_step", "white_peck", "brown_stand", "brown_step", "brown_peck"],
    { cols: 3, pad: 0 })
