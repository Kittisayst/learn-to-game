// Tall grass clumps (16x14), several drawn over each tall_grass tile so characters wade through them.
// See art/README.md to rebuild. Original art in a farming-game style; light from the top-left.

pal({
    // green: darkest at the root, lightest at the tips
    a: "#24582f", b: "#2f7a37", c: "#45993f", d: "#6dbb4a", e: "#a8dc6a",
    // blue-green variety
    A: "#1f4d5c", B: "#2a6c7c", C: "#368b96", D: "#55aeb0", E: "#93d6cc",
    p: "#f3b6d2", w: "#fdf3f7", y: "#f2d36b",       // tiny blossoms
    F: "#3a1f4a", G: "#5f2f78", H: "#8a46a8", I: "#c07fd8", R: "#e0503c",   // poison grass
})

const size = { w: 16, h: 14 }

/** One blade from its root (x, 13) leaning to the tip, shaded from `dark` up to `light`. */
const blade = (x, lean, top, [dark, mid, light, tip]) => {
    const midY = Math.round((13 + top) / 2), midX = x + Math.round(lean / 3)
    return [
        line(x, 13, midX, midY, dark, 2),
        line(midX, midY, x + lean, top + 1, mid),
        line(midX - 1, midY, x + lean - 1, top + 2, light),
        px(x + lean, top, tip),
    ]
}

const GREEN = ["a", "b", "c", "d"]
const BLUE = ["A", "B", "C", "D"]
const PURPLE = ["F", "G", "H", "I"]

/** Back blades first (darker), front blades last. */
const clump = (colors, blades) => blades.flatMap(([x, lean, top, back]) =>
    blade(x, lean, top, back ? [colors[0], colors[0], colors[1], colors[2]] : [colors[0], colors[1], colors[2], colors[3]]))

const A = [[4, -3, 3, true], [11, 3, 2, true], [7, 1, 0, true], [2, -1, 6], [6, -2, 4], [9, 1, 3], [13, 1, 5], [8, 3, 7], [4, 1, 8]]
const B = [[8, -4, 2, true], [5, 0, 1, true], [12, 0, 3, true], [3, -2, 5], [7, 2, 2], [11, 3, 4], [14, 0, 7], [9, -2, 6], [5, 2, 8]]
const C = [[3, 1, 2, true], [10, -2, 1, true], [13, 2, 3, true], [2, -2, 7], [5, 2, 5], [8, -1, 3], [11, 1, 6], [13, -1, 8], [7, 3, 8]]

const blossoms = (...points) => points.flatMap(([x, y]) => [px(x, y, "p"), px(x + 1, y, "w"), px(x, y + 1, "p")])
/** A ragged tussock under the blades, so a clump really hides what is behind its base. */
const roots = (dark, mid) => [
    poly([2, 14, 3, 10, 5, 11, 6, 8, 8, 10, 10, 8, 11, 11, 13, 10, 14, 14], mid),
    px(3, 13, dark), hline(6, 13, 3, dark), px(12, 13, dark), px(5, 12, dark), px(10, 12, dark),
]

sprite("green_a", size, ...roots("a", "b"), ...clump(GREEN, A), px(7, 0, "e"), px(9, 3, "e"), ...blossoms([3, 6], [11, 4]))
sprite("green_b", size, ...roots("a", "b"), ...clump(GREEN, B), px(7, 2, "e"), px(11, 4, "e"), ...blossoms([12, 8]))
sprite("green_c", size, ...roots("a", "b"), ...clump(GREEN, C), px(8, 3, "e"), px(5, 5, "e"), px(11, 6, "y"))
sprite("blue_a", size, ...roots("A", "B"), ...clump(BLUE, A), px(7, 0, "E"), px(9, 3, "E"), px(4, 5, "w"), px(12, 6, "w"))
sprite("blue_b", size, ...roots("A", "B"), ...clump(BLUE, B), px(7, 2, "E"), px(11, 4, "E"), px(5, 6, "w"), px(10, 3, "E"))

// poison grass: purple with red seed heads, so it can be told apart at a glance
sprite("poison_a", size, ...roots("F", "G"), ...clump(PURPLE, A), px(7, 0, "R"), px(9, 3, "R"), px(4, 5, "R"), px(12, 6, "R"))
sprite("poison_b", size, ...roots("F", "G"), ...clump(PURPLE, B), px(7, 2, "R"), px(11, 4, "R"), px(5, 6, "R"), px(10, 3, "R"))

sheet("grass", ["green_a", "green_b", "green_c", "blue_a", "blue_b", "poison_a", "poison_b"], { cols: 7, pad: 0 })

// review board (not shipped): a patch as the game lays it out, on the lawn colour
scene("grass_patch", { w: 96, h: 64, bg: "#5e9c48" },
    ...[0, 1, 2, 3].flatMap(row => [0, 1, 2, 3, 4].flatMap(col => {
        const x = 8 + col * 16 + ((row * 5 + col * 3) % 3) - 1
        const names = col > 2 && row > 1 ? ["blue_a", "blue_b"] : ["green_a", "green_b", "green_c"]
        return [
            stamp(names[(row + col) % names.length], x, row * 13 - 2),
            stamp(names[(row + col * 2 + 1) % names.length], x - 5, row * 13 + 4),
        ]
    })))
