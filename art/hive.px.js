// A beehive hanging from a bough: frames empty (dull) and full (golden, dripping honey). 12x16.
pal({ k: "#2a1c26", n: "#b07d4d", N: "#8d5f3a", m: "#c5935f", y: "#ffd23e", Y: "#c99a2e", F: "#f58a2a", w: "#fff6c8" })

const hive = { w: 10, h: 14, outline: "k" }

sprite("empty", hive, `
....NN....
....NN....
...mmmm...
..mmmmmm..
..NNNNNN..
.mmmmmmmm.
.mnnnnnnm.
.NNNNNNNN.
.nnnkknnn.
..nkkkkn..
..NNNNNN..
...nnnn...
..........
..........`)

sprite("full", hive, `
....NN....
....NN....
...yyyy...
..ywyyyy..
..YYYYYY..
.yywyyyyy.
.yyyyyyyy.
.YYYYYYYY.
.FyykkyyF.
..ykkkky..
..YYYYYY..
...yFFy...
....F.....
....w.....`)

sheet("hive", ["empty", "full"], { cols: 2, pad: 0 })
