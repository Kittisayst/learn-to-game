// Item icons for the hotbar and shop, drawn with pxl. See art/README.md to rebuild.
// One 16x16 frame per item, named by its id in src/game/items/items.ts (checked by `npm run map:check`).
// Same direction as the tiles: dark plum outline, light from the top-left.

pal({
    k: "#2a1c26",                                   // outline
    n: "#b07d4d", N: "#8d5f3a", m: "#c5935f",       // wood
    s: "#aaaab4", S: "#74737f", t: "#dcdce4",       // metal
    u: "#4a79bd", U: "#325490", v: "#74b2e0",       // blue
    g: "#5e9c48", G: "#4c8640", l: "#74b355",       // leaves
    c: "#e4d5b5", C: "#c3ae8a", x: "#f4ead2",       // paper
    r: "#d9432f", R: "#9c2f2a", o: "#f0765a",       // red
    h: "#b07ac4", H: "#855a9c", y: "#f2c94c",       // turnip, gold
    F: "#f58a2a",                                   // flame
    M: "#5f3d27", Y: "#c99a2e", w: "#fff6c8", E: "#2f6e3a", O: "#c8641e",   // cooked food
})

const icon = { w: 14, h: 14, outline: "k" }

/** Diagonal wooden handle from the bottom-left to (x, y). */
const handle = (x, y) => [line(1, 12, x, y, "n", 2), line(1, 12, x, y, "m")]

// ---------- tools ----------

// a thin neck, then a flat blade turned down at a right angle
sprite("hoe", icon, ...handle(11, 2),
    rect(6, 1, 7, 2, "S"), hline(6, 1, 7, "s"),
    poly([3, 1, 7, 1, 6, 8, 1, 7], "s"), line(3, 1, 6, 1, "t"), line(1, 6, 5, 7, "t"))

// a broad wedge on one side of the handle, red cheek behind a bright edge
sprite("axe", icon, ...handle(11, 2),
    poly([8, 0, 12, 3, 9, 6, 8, 5, 6, 9, 1, 4, 5, 1], "s"),
    poly([8, 0, 12, 3, 9, 6, 6, 3], "r"), line(8, 0, 11, 3, "o"),
    line(1, 4, 5, 8, "t", 2))

sprite("pickaxe", icon, ...handle(10, 3),
    line(3, 2, 7, 1, "s", 2), line(7, 1, 11, 3, "s", 2), line(11, 3, 12, 10, "s", 2),
    line(4, 1, 7, 1, "t"), px(2, 3, "S"), px(12, 11, "S"), line(11, 5, 12, 9, "S"))

// upright snath with a side grip, and one long blade sweeping down to a point
sprite("scythe", icon,
    line(11, 13, 11, 1, "n", 2), vline(11, 1, 13, "m"), line(8, 8, 11, 9, "N", 2),
    poly([13, 0, 6, 0, 2, 3, 0, 10, 4, 5, 8, 4, 13, 3], "s"),
    line(6, 0, 12, 0, "t"), line(5, 1, 2, 4, "t"), line(4, 5, 11, 3, "S"))

sprite("watering_can", icon,
    ring(8, 5, 4, "U"),                                          // handle
    rect(4, 5, 8, 8, "u"), vline(4, 5, 8, "v"), vline(11, 5, 8, "U"), hline(4, 12, 8, "U"),
    hline(4, 5, 8, "v"), hline(4, 9, 8, "U"),
    line(4, 10, 1, 5, "u", 2), rect(0, 3, 3, 2, "s"), px(0, 3, "t"),
    px(0, 7, "v"), px(1, 9, "v"))

// ---------- seeds: a paper packet showing what grows ----------

const packet = [
    rect(2, 1, 10, 13, "c"), vline(2, 1, 13, "x"), vline(11, 1, 13, "C"), hline(2, 13, 10, "C"),
    rect(2, 1, 10, 3, "n"), hline(2, 1, 10, "m"), hline(2, 3, 10, "N"),
]

sprite("turnip_seeds", icon, ...packet,
    ellipse(7, 9, 3, 3, "h"), ellipse(7, 11, 2, 1, "x"), px(5, 8, "x"), vline(6, 4, 3, "G"), px(5, 5, "l"), px(8, 5, "l"), px(7, 6, "g"))

sprite("tomato_seeds", icon, ...packet,
    circ(7, 9, 3, "r"), px(5, 8, "o"), px(6, 7, "o"), px(8, 11, "R"), px(9, 10, "R"),
    hline(5, 6, 5, "G"), vline(7, 4, 2, "g"))

sprite("potato_seeds", icon, ...packet,
    ellipse(7, 9, 3, 2, "m"), px(6, 8, "x"), px(8, 10, "N"), vline(7, 4, 3, "G"), px(6, 5, "l"), px(8, 5, "l"))

sprite("pumpkin_seeds", icon, ...packet,
    ellipse(7, 9, 4, 3, "y"), vline(5, 7, 5, "o"), vline(9, 7, 5, "o"), px(5, 8, "x"), rect(6, 4, 2, 2, "G"))

// ---------- produce ----------

sprite("potato", icon,
    ellipse(6, 8, 5, 4, "m"), ellipse(8, 10, 4, 2, "N"), ellipse(6, 7, 4, 3, "m"), ellipse(10, 5, 3, 3, "m"),
    px(4, 5, "c"), px(5, 5, "c"), px(10, 3, "c"), px(5, 9, "N"), px(9, 7, "N"), px(11, 5, "N"))

sprite("pumpkin", icon,
    ellipse(7, 8, 6, 5, "y"), ellipse(3, 8, 2, 4, "o"), ellipse(11, 8, 2, 4, "o"), vline(4, 5, 7, "o"),
    vline(10, 5, 7, "o"), px(6, 5, "x"), px(6, 6, "x"), rect(6, 0, 2, 4, "G"), px(8, 1, "l"), px(9, 1, "l"))

sprite("turnip", icon,
    ellipse(4, 3, 2, 2, "g"), ellipse(10, 3, 2, 2, "G"), ellipse(7, 2, 1, 2, "l"), vline(7, 4, 2, "G"),
    ellipse(7, 9, 5, 4, "h"), ellipse(7, 11, 4, 2, "x"), ellipse(8, 9, 3, 2, "h"),
    px(4, 7, "x"), px(5, 7, "x"), px(11, 9, "H"), px(10, 7, "H"), vline(7, 13, 1, "C"))

sprite("tomato", icon,
    ellipse(7, 8, 6, 5, "r"), ellipse(8, 10, 4, 2, "R"), ellipse(6, 8, 4, 3, "r"),
    ellipse(4, 6, 1, 1, "o"), px(5, 5, "x"),
    hline(4, 3, 7, "G"), px(5, 4, "g"), px(9, 4, "g"), vline(7, 0, 3, "g"), px(8, 0, "l"))

// ---------- materials ----------

// a short log seen from the cut end
sprite("wood", icon,
    rect(3, 3, 10, 8, "N"), hline(3, 3, 10, "m"), hline(3, 10, 10, "k"), hline(5, 6, 7, "n"), hline(6, 8, 6, "n"),
    ellipse(3, 7, 3, 4, "c"), ellipse(3, 7, 2, 2, "m"), px(3, 7, "N"))

sprite("stone", icon,
    ellipse(5, 9, 5, 4, "S"), ellipse(5, 8, 4, 3, "s"), px(3, 6, "t"), px(4, 6, "t"),
    ellipse(10, 6, 3, 3, "S"), ellipse(10, 5, 2, 2, "s"), px(9, 4, "t"),
    ellipse(9, 11, 3, 2, "s"), hline(7, 12, 5, "S"))

// a tied bundle of cut stems
sprite("fiber", icon,
    line(3, 13, 7, 6, "G"), line(7, 6, 11, 0, "l"), line(6, 13, 7, 6, "g"), line(7, 6, 7, 0, "l"),
    line(9, 13, 7, 6, "G"), line(7, 6, 3, 1, "g"), line(11, 12, 7, 7, "g"), line(7, 7, 13, 3, "l"),
    rect(5, 7, 5, 2, "y"))

// ---------- things to put down ----------

sprite("chest", icon,
    rect(1, 3, 12, 10, "N"), rect(1, 3, 12, 4, "m"), hline(1, 3, 12, "c"), hline(1, 7, 12, "k"),
    vline(3, 3, 10, "n"), vline(10, 3, 10, "n"), rect(5, 6, 4, 4, "y"))

sprite("sprinkler", icon,
    rect(4, 9, 6, 4, "s"), hline(4, 9, 6, "t"), rect(6, 5, 2, 4, "S"), rect(3, 3, 8, 2, "s"), hline(3, 3, 8, "t"),
    px(1, 2, "v"), px(12, 2, "v"), px(0, 5, "v"), px(13, 5, "v"), px(6, 0, "v"), px(8, 1, "v"))

sprite("fence", icon,
    rect(0, 4, 14, 2, "m"), rect(0, 9, 14, 2, "m"), hline(0, 5, 14, "N"), hline(0, 10, 14, "N"),
    rect(2, 1, 3, 13, "n"), rect(9, 1, 3, 13, "n"), vline(2, 1, 13, "m"), vline(9, 1, 13, "m"))

sprite("lamp", icon,
    rect(4, 0, 6, 2, "S"), rect(3, 2, 8, 7, "N"), rect(4, 2, 6, 6, "y"), rect(5, 3, 2, 4, "x"), vline(7, 2, 6, "N"),
    rect(6, 9, 2, 4, "n"), hline(4, 13, 6, "N"))

// each fence's icon shows its post and rails
sprite("hard_fence", { base: "fence", swap: { m: "y", n: "y", N: "N" } })
sprite("stone_fence", icon,
    rect(0, 7, 14, 6, "S"), hline(0, 7, 14, "t"), hline(0, 10, 14, "S"), vline(4, 7, 3, "k"), vline(9, 10, 3, "k"),
    rect(4, 2, 6, 11, "s"), hline(4, 2, 6, "t"), hline(4, 6, 6, "S"), vline(7, 7, 3, "S"), hline(4, 10, 6, "S"))
sprite("iron_fence", icon,
    ...[1, 5, 9, 12].flatMap(x => [vline(x, 2, 11, "S"), px(x, 1, "t")]), hline(0, 4, 14, "S"), hline(0, 10, 14, "S"),
    hline(0, 5, 14, "k"))
sprite("gate", icon,
    rect(0, 2, 3, 12, "n"), vline(0, 2, 12, "m"), rect(11, 2, 3, 12, "n"), vline(11, 2, 12, "m"),
    rect(3, 4, 8, 2, "m"), rect(3, 9, 8, 2, "m"), line(3, 9, 10, 5, "N"))

sprite("stone_path", icon,
    ellipse(4, 3, 3, 2, "s"), ellipse(10, 6, 3, 2, "s"), ellipse(5, 10, 4, 2, "s"),
    hline(2, 2, 4, "t"), hline(8, 5, 4, "t"), hline(2, 9, 5, "t"), px(11, 7, "S"), px(7, 11, "S"))

// ---------- animals and fishing ----------

// a tied sack with grain spilling from it
sprite("chicken_feed", icon,
    poly([3, 4, 10, 4, 12, 12, 1, 12], "c"), vline(3, 5, 7, "x"), line(10, 4, 12, 12, "C", 2),
    rect(4, 2, 6, 3, "C"), hline(4, 4, 6, "N"), hline(4, 1, 2, "c"), hline(8, 1, 2, "c"),
    circ(6, 9, 2, "y"), px(5, 8, "x"), px(10, 13, "y"), px(12, 13, "y"), px(8, 13, "y"))

sprite("hen", icon,
    ellipse(8, 9, 5, 4, "x"), ellipse(9, 10, 3, 2, "c"), poly([10, 7, 13, 2, 13, 8], "x"),
    circ(4, 5, 2, "x"), px(3, 4, "k"), rect(3, 1, 3, 2, "r"), px(1, 5, "y"), px(1, 6, "y"), px(3, 8, "r"),
    px(6, 13, "y"), px(10, 13, "y"))

sprite("egg", icon,
    ellipse(7, 8, 4, 5, "x"), ellipse(8, 10, 3, 3, "c"), ellipse(7, 7, 3, 3, "x"), px(5, 5, "t"), px(5, 6, "t"))

sprite("large_egg", icon,
    ellipse(7, 7, 5, 6, "x"), ellipse(8, 9, 4, 4, "c"), ellipse(7, 6, 4, 4, "x"), px(5, 3, "t"), px(4, 4, "t"),
    px(4, 5, "t"), px(11, 1, "y"), px(12, 2, "y"), px(11, 3, "y"), px(10, 2, "y"))

// a long handle and a hoop of netting
sprite("net", icon, ...handle(7, 6),
    ring(9, 4, 4, "n"), line(7, 3, 11, 3, "c"), line(7, 5, 11, 5, "c"), line(8, 2, 8, 7, "x"), line(10, 2, 10, 6, "x"),
    ring(9, 4, 4, "m"))

// what the net brings home
sprite("butterfly", icon,
    ellipse(4, 5, 3, 3, "y"), ellipse(10, 5, 3, 3, "y"), ellipse(4, 10, 2, 2, "o"), ellipse(10, 10, 2, 2, "o"),
    px(3, 4, "x"), px(11, 4, "x"), vline(7, 3, 9, "k"), line(7, 3, 5, 0, "k"), line(7, 3, 9, 0, "k"))

sprite("firefly", icon,
    ellipse(7, 9, 4, 4, "y"), ellipse(7, 9, 2, 2, "x"), ellipse(7, 4, 2, 2, "N"), vline(7, 2, 5, "N"),
    ellipse(3, 5, 2, 1, "t"), ellipse(11, 5, 2, 1, "t"), line(6, 2, 4, 0, "S"), line(8, 2, 10, 0, "S"))

sprite("cricket", icon,
    ellipse(8, 8, 5, 3, "G"), hline(6, 6, 6, "l"), circ(3, 8, 2, "g"), px(2, 7, "k"),
    line(3, 6, 1, 1, "G"), line(4, 6, 7, 1, "G"), line(10, 10, 12, 4, "G"), line(12, 4, 13, 12, "G"),
    vline(5, 11, 2, "G"), vline(8, 11, 2, "G"))

// grip bottom-left, tip top-right, the line hanging from the tip
sprite("fishing_rod", icon,
    line(1, 12, 12, 1, "n", 2), line(1, 12, 12, 1, "m"), line(1, 13, 3, 11, "r", 2), circ(5, 10, 1, "s"),
    vline(13, 2, 7, "t"), px(12, 9, "s"), px(12, 10, "s"), px(11, 10, "s"))

/** A fish swimming left: body, tail, belly and eye. */
const fish = (name, back, belly, ...extra) => sprite(name, icon,
    ellipse(6, 7, 5, 3, back), ellipse(6, 8, 4, 2, belly), poly([10, 7, 13, 3, 13, 11], back),
    poly([5, 4, 8, 2, 8, 4], back), px(3, 6, "k"), px(1, 8, "k"), ...extra)

fish("carp", "n", "y", px(6, 6, "m"), px(8, 6, "m"))
fish("perch", "g", "x", vline(5, 5, 3, "G"), vline(7, 5, 4, "G"), vline(9, 5, 3, "G"), px(6, 10, "r"))
fish("catfish", "S", "s", line(2, 8, 0, 12, "S"), line(3, 9, 4, 12, "S"), px(6, 5, "t"))

sprite("old_boot", icon,
    rect(3, 1, 5, 9, "N"), vline(3, 1, 9, "n"), hline(3, 1, 5, "m"), rect(3, 8, 10, 4, "N"), hline(7, 8, 4, "n"),
    hline(2, 12, 12, "k"), px(5, 3, "c"), px(5, 5, "c"), px(5, 7, "c"), px(11, 10, "v"), px(1, 13, "v"))

// the torch as held (hand_a in torch.px.js)
sprite("_flame", `
...r...
...F...
..FFF..
.FFyFF.
.FyyyF.
.FyxyF.
..FyF..`)
sprite("torch", icon, line(1, 12, 7, 7, "N", 2), line(1, 12, 7, 7, "n"), rect(6, 6, 4, 3, "N"), stamp("_flame", 5, 0))

// ---------- cooked dishes ----------

sprite("grilled_fish", icon, `
..............
..........NN..
.........Nmm..
.......mmmkm..
......mNmmmm..
.....mmmNmm...
....mNmmmmN...
...mmmNmmm....
...mmmmNm.....
.NNNmmmm......
..NNNmm.......
...NNN........
..MNNNN.......
.MM...........`)

sprite("fried_egg", icon, `
..............
..............
.....xxxx.....
...xxxxxxxx...
..xxxxxxxxxx..
..xxxyyyyxxxx.
.xxxywwyyyxxx.
.xxxywyyyyxxx.
.xxxyyyyyYxxx.
.cxxxyyyYxxxc.
..cxxxxxxxxc..
...ccxxxccc...
....CCCCC.....
..............`)

sprite("baked_potato", icon, `
..............
..............
..............
.......yy.....
......yyyy....
....wwwyyww...
...nwwwwwwwn..
..nnnwwwwwnnn.
.nnnnnnwnnnnnn
.nNnnnnnnnnNnn
.NNnnnnnnnnnNn
..NNNnnnnNNNN.
...NNNNNNNN...
..............`)

sprite("tomato_omelette", icon, `
..............
..............
..............
.....yyyy.....
...yyyyyyyy...
..yyyryyyyyy..
.yyyyyyyygryy.
.yryygyyyyyyy.
.YYYYYYYYYYYY.
ccrYYrYYYrYYcc
xxxxxxxxxxxxxx
.CxxxxxxxxxxC.
...CCCCCCCC...
..............`)

sprite("fish_soup", icon, `
..............
..............
.ss...ss......
.sSs.sSs......
..sSSSs.......
...sSS........
..ccsScccccc..
.cFFsSFrrFFFc.
.crFFsSFggrFc.
.cxxxxxxxxxxc.
..cxxxxxxxxC..
..CcxxxxxxCC..
...CCccccCC...
....CCCCCC....`)

sprite("grilled_catfish", icon, `
..............
..............
..........r...
.........rr...
....SSSSSg....
..sSSSSSSS..S.
.stSSMMSSSS.SS
.sssSSSMMSSSS.
k.ssssssSSS.SS
.k..ssss....S.
..rEggggggggE.
.EgggllllggE..
..EEEgggEEE...
..............`)

sprite("vegetable_stew", icon, `
..............
..............
..............
..............
......rr......
...hhrrrr.yy..
..hhhFrrFyyyF.
.nFgghFyyFFgFn
.nnFFyFrrFFFnn
.mnnnnnnnnnnnN
..mnnnnnnnnNN.
..NmnnnnnnNN..
...NNNNNNNN...
....MMMMMM....`)

sprite("pumpkin_custard", icon, `
..............
..............
......yy......
.....ywyy.....
....yywyyy....
....FyyyyF....
...FFyyyyFF...
...FFyyyyFF...
..FFFyyyyFFF..
..FFFOyyOFFF..
.gFFFFOOFFFFE.
.gggFFFFFFgEE.
..EggggggEEE..
....EEEEEE....`)

// a ring of stones with a small fire in it
sprite("campfire", icon, ellipse(7, 10, 6, 3, "S"), ellipse(7, 10, 4, 1, "M"),
    line(3, 11, 10, 8, "n", 2), line(3, 8, 10, 11, "N", 2),
    poly([7, 1, 10, 6, 9, 9, 5, 9, 4, 6], "F"), poly([7, 4, 9, 7, 8, 9, 6, 9, 5, 7], "y"),
    ...[1, 4, 7, 10].flatMap(x => [rect(x, 12, 3, 2, "s"), px(x, 12, "t")]))

// a hive carried off its tree
sprite("beehive", icon, `
..............
......NN......
......NN......
.....yyyy.....
....ywyyyy....
....YYYYYY....
...yywyyyyy...
...yyyyyyyy...
...YYYYYYYY...
...FyykkyyF...
....ykkkky....
....YYYYYY....
.....yFFy.....
..............`)

// a jar of honey
sprite("honey", icon, `
..............
....NNNNNN....
....nnnnnn....
...xxxxxxxx...
..xyyyyyyyyx..
..yywyyyyyyy..
..ywyyyyyyYy..
..yycccccyYy..
..yycFFFcyYy..
..yycccccyYy..
..yyyyyyyYYy..
...YyyyyYYY...
....YYYYYY....
..............`)

// ---------- weapons, and what beasts leave ----------

sprite("spear", icon, `
..........t...
.........tts..
........ttss..
.......ssss...
.......sMs....
......mMM.....
.....mn.......
....mn........
...mn.........
..mn..........
.mn...........
mn............
n.............
..............`)

sprite("sword", icon, `
...........tt.
..........tts.
.........tts..
........tts...
.......tts....
......tts.....
.....tts......
.y..tts.......
.yyttS........
..yyy.........
..nyy.........
.nn.yy........
MM............
..............`)

sprite("snake_skin", icon, `
..............
..llll........
.lggggl.......
.gEggEgl......
..ggEggll.....
...lgggEgl....
....lEgggEl...
.....lggEggl..
......lEgggEl.
.......lggEgl.
........lgggl.
.........lll..
..............
..............`)

sprite("hide", icon, `
..............
.nn.......nn..
.nnn.nnn.nnn..
..nnnnmnnnn...
..nmmmmmmmn...
.nnmmmMmmmnn..
.nmmmMMMmmmn..
.nnmmmMmmmnn..
..nmmmmmmmn...
..nnnnmnnnn...
.nnn.nnn.nnn..
.nn.......nn..
..............
..............`)

sprite("fang", icon, `
..............
..............
....ccccc.....
...cxxxxxc....
...CcccccC....
....xxxxc.....
....xxxxc.....
.....xxxC.....
.....xxC......
......xC......
......xC......
.......C......
..............
..............`)

sprite("boar_meat", icon, `
..............
..............
.....rrrr.....
...rrrFFrrr...
..rrFxxFrrrr..
..rrFxxxFrRr..
.rrrFFxFrrRr..
.rrrrFFrrRRr..
.RrrrrrrRRR...
..RRrrRRRR.cc.
....RRRR..cxxc
..........cxc.
..............
..............`)

sprite("grilled_boar", icon, `
..............
..........cc..
.........cxxc.
.......MMMcc..
.....MMnnnM...
....MnnmnnM...
...MnnMnnnM...
...MnnnnMnM...
...MnMnnnnM...
....MnnnMM....
.....MMMM.....
..xxxxxxxxxx..
...CCCCCCCC...
..............`)

sprite("boar_stew", icon, `
..............
....C.........
.....C...C....
....C...C.....
..............
..SSSSSSSSSS..
.SrRMnrRyMnrS.
.SRnRRyRRnMRS.
.sSSSSSSSSSSs.
.sSSSSSSSSSSS.
..SSSSSSSSSS..
...SSSSSSSS...
....kk..kk....
..............`)

sprite("workbench", icon, `
..n.ss........
..N.st..r.....
.mmmmmmmmmmmm.
mttmrmvuuvvum.
mStmnnvxuvxum.
mnnnnnnnnnnnN.
SMMMMMMMMMMMM.
sSnNnnnyynNMM.
tSnNnnMMMMNMM.
..nNmmmmmmNMM.
..nNnnnnnnNMM.
..nNMMMMMMNMM.
..nN......NM..
..NM......MM..`)

sprite("furnace", icon, `
....kkkkkk....
....kSSSSk....
..kkSSSSSSkk..
..kSssssssSk..
..kSSttttSSk..
..kSSSSSSSSk..
..kSSkkkkSSk..
..kSkRRRRkSk..
..kSkRyyRkSk..
..kSkRyyRkSk..
..kSSkkkkSSk..
..kSSSSSSSSk..
..kkkkkkkkkk..
..............`)

// Stand-ins for mine ore/bar/gem icons (overlaid from NanoBanana public/assets/mine_items.png after build)
for (const [name, c] of [
    ["copper_ore", "m"], ["iron_ore", "s"], ["gold_ore", "y"],
    ["copper_bar", "m"], ["iron_bar", "t"], ["gold_bar", "y"],
    ["iridium_ore", "v"], ["coal", "S"], ["diamond", "u"],
])
{
    sprite(name, icon, `
..............
..............
....cccccc....
...cccccccc...
..cccccccccc..
..cccccccccc..
..cccccccccc..
..cccccccccc..
...cccccccc...
....cccccc....
..............
..............
..............
..............`.replaceAll("c", c))
}

sprite("quality_sprinkler", icon, `
..............
.....yyyy.....
.....ySSy.....
....kSSSSk....
..yykSssSkyy..
..ySkSuusSkY..
..ySkSuxsSkY..
..yykSssSkyy..
....kSSSSk....
.....ySSy.....
.....yyyy.....
..............
..............
..............`.replaceAll("Y", "y"))

sprite("iron_sword", icon, `
...........tt.
..........ttt.
.........ttst.
........ttss..
.......ttss...
......ttss....
.....ttss.....
...yytts......
....yyts......
...nnyy.......
..nnn.y.......
.nmn..........
.mm...........
..............`)

sprite("lantern", icon, `
.....mmmm.....
....m....m....
...kkkkkkkk...
...kmmmmmmk...
....kmyymk....
....kmyxmk....
....kmyxmk....
....kmyymk....
....kmyymk....
...kmmmmmmk...
...kkkkkkkk...
....kkkkkk....
..............
..............`)

sheet("items", [
    "hoe", "watering_can", "axe", "pickaxe", "scythe",
    "turnip_seeds", "tomato_seeds", "turnip", "tomato",
    "wood", "stone", "fiber",
    "chest", "sprinkler", "fence", "stone_path",
    "chicken_feed", "hen", "egg", "large_egg",
    "fishing_rod", "carp", "perch", "catfish", "old_boot",
    "potato_seeds", "pumpkin_seeds", "potato", "pumpkin",
    "lamp",
    "net", "butterfly", "firefly", "cricket",
    "hard_fence", "stone_fence", "iron_fence", "gate",
    "torch", "campfire",
    "grilled_fish", "fried_egg", "baked_potato", "tomato_omelette", "fish_soup", "grilled_catfish", "vegetable_stew", "pumpkin_custard",
    "honey",
    "spear", "sword", "snake_skin", "hide", "fang", "boar_meat", "grilled_boar", "boar_stew",
    "beehive", "workbench",
    "furnace",
    "copper_ore", "iron_ore", "gold_ore", "copper_bar", "iron_bar", "gold_bar", "iridium_ore", "coal", "diamond",
    "quality_sprinkler", "iron_sword", "lantern",
], { cols: 5, pad: 0 })
