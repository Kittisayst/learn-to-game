// The carpenter's workbench: 18x24 sprite anchored at the bottom of its tile.
// 3/4 top-down, light from top-left, dark plum outline, internal overhang shadows.
pal({
    k: "#2a1c26",                                         // dark plum outline
    x: "#f4ead2", c: "#e4d5b5", C: "#c3ae8a",             // highlight / parchment
    m: "#d4a36a", n: "#b07d4d", N: "#8d5f3a",             // warm oak wood
    M: "#5f3d27", d: "#3f271b",                           // deep wood shadow
    t: "#dcdce4", s: "#9fa0ad", S: "#676573",             // steel / iron
    v: "#74b2e0", u: "#4a79bd", U: "#2f548c",             // blueprint blue
    y: "#f2c94c", Y: "#c99a2e",                           // brass knob / trim
    r: "#c24a38", R: "#8f2f2c",                           // red tool handle
})

// 16x22 art -> 18x24 with 1px dark plum outline around the silhouette.
sprite("workbench", { w: 16, h: 22, outline: "k" }, `
................
.NNNNNNNNNNNNNN.
.NntNsttNnNnrNN.
.NMtNsssNnNnRNN.
.NMMNSttNNNMNNN.
.mmmmmmmmmmmmmm.
mxmttmmmvuuvvum.
mmSttmrnvxuvxum.
mmnmmmnnvuuuuvm.
mnnnnnnnnnnnnnN.
mNNNNNNNNNNNNNM.
SMMMMMMMMMMMMMM.
sSnNnnnnnnnnNMd.
tSnNnnMnnMnnNMd.
.SnNnnMyYmnnNMd.
..nNnnMMMMnnNMd.
..nNMMMMMMMMNMd.
..nNmmmmmmmmNMd.
..nNnnnnnnnnNMd.
..nNddddddddNMd.
..nN........NM..
..NM........Md..
`)
