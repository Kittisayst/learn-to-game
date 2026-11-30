// Item registry. Pure data (no Phaser) so it can be shared by HUD, logic and the checker.
// Add new items by appending to ITEMS; inventory slots refer to them by id.

/** An `animal` is never carried: buying one sends it to the coop. */
export type ItemKind = 'tool' | 'seed' | 'produce' | 'placeable' | 'animal';

export interface ItemDef
{
    id: string;
    name: string;
    kind: ItemKind;
    /** Color of the tile highlight and swing flash. The icon is the frame named `id` in assets/items.png. */
    color: number;
    /** How long the player is locked in place while using it (ms). */
    useMs: number;
    /** Placeables only: the tile (world/tiles.ts) drawn where it is put down. */
    tile?: string;
    /** Seeds only: which crop (items/crops.ts) they plant. */
    crop?: string;
    /** Price in the shop. Items with one are for sale there. */
    buyPrice?: number;
    /** Paid per item overnight when put in the shipping bin. Items without one can't be shipped. */
    sellPrice?: number;
    /** Food only: energy back from eating one. */
    energy?: number;
}

export const ITEMS = {
    hoe:          { id: 'hoe',          name: 'Hoe',          kind: 'tool', color: 0x9a6b3f, useMs: 280 },
    watering_can: { id: 'watering_can', name: 'Watering Can', kind: 'tool', color: 0x3d7dd8, useMs: 320 },
    axe:          { id: 'axe',          name: 'Axe',          kind: 'tool', color: 0xc0504d, useMs: 350 },
    pickaxe:      { id: 'pickaxe',      name: 'Pickaxe',      kind: 'tool', color: 0x7f8c9a, useMs: 350 },
    scythe:       { id: 'scythe',       name: 'Scythe',       kind: 'tool', color: 0x6aa84f, useMs: 250 },

    net:          { id: 'net',          name: 'Net',          kind: 'tool', color: 0xeadbbc, useMs: 260, buyPrice: 250 },
    spear:        { id: 'spear',        name: 'Wooden Spear', kind: 'tool', color: 0xc5935f, useMs: 620 },
    sword:        { id: 'sword',        name: 'Sword',        kind: 'tool', color: 0xdcdce4, useMs: 400, buyPrice: 600 }, // at the smithy
    iron_sword:   { id: 'iron_sword',   name: 'Iron Sword',   kind: 'tool', color: 0xbec7d4, useMs: 360 },
    iridium_sword:{ id: 'iridium_sword',name: 'Iridium Sword',kind: 'tool', color: 0xb565f5, useMs: 320 },
    bow:          { id: 'bow',          name: 'Bow',          kind: 'tool', color: 0xb07d4d, useMs: 420, buyPrice: 450 },
    fishing_rod:  { id: 'fishing_rod',  name: 'Fishing Rod',  kind: 'tool', color: 0x74b2e0, useMs: 300 },

    turnip_seeds: { id: 'turnip_seeds', name: 'Turnip Seeds', kind: 'seed', color: 0xb9a15a, useMs: 150, crop: 'turnip', buyPrice: 20 },
    tomato_seeds: { id: 'tomato_seeds', name: 'Tomato Seeds', kind: 'seed', color: 0xa7763d, useMs: 150, crop: 'tomato', buyPrice: 50 },

    potato_seeds: { id: 'potato_seeds', name: 'Potato Seeds', kind: 'seed', color: 0xc9a26a, useMs: 150, crop: 'potato', buyPrice: 40 },
    pumpkin_seeds: { id: 'pumpkin_seeds', name: 'Pumpkin Seeds', kind: 'seed', color: 0xe08a3a, useMs: 150, crop: 'pumpkin', buyPrice: 100 },

    potato:       { id: 'potato',       name: 'Potato',       kind: 'produce', color: 0xc9a26a, useMs: 200, sellPrice: 120, energy: 30 },
    pumpkin:      { id: 'pumpkin',      name: 'Pumpkin',      kind: 'produce', color: 0xe08a3a, useMs: 200, sellPrice: 360, energy: 50 },
    turnip:       { id: 'turnip',       name: 'Turnip',       kind: 'produce', color: 0xa86fc0, useMs: 200, buyPrice: 110, sellPrice: 60, energy: 15 },
    tomato:       { id: 'tomato',       name: 'Tomato',       kind: 'produce', color: 0xd63a28, useMs: 200, sellPrice: 150, energy: 25 },
    apple:        { id: 'apple',        name: 'Crisp Apple',  kind: 'produce', color: 0xe03a3a, useMs: 200, buyPrice: 70,  sellPrice: 45, energy: 25 },
    orange:       { id: 'orange',       name: 'Sweet Orange', kind: 'produce', color: 0xf48c24, useMs: 200, buyPrice: 80,  sellPrice: 50, energy: 28 },

    wood:         { id: 'wood',         name: 'Wood',         kind: 'produce', color: 0xb07d4d, useMs: 200, buyPrice: 22, sellPrice: 10 },
    stone:        { id: 'stone',        name: 'Stone',        kind: 'produce', color: 0x9a99a4, useMs: 200, buyPrice: 18, sellPrice: 8 },
    fiber:        { id: 'fiber',        name: 'Fiber',        kind: 'produce', color: 0x74b355, useMs: 200, sellPrice: 4 },

    chicken_feed: { id: 'chicken_feed', name: 'Chicken Feed', kind: 'produce', color: 0xd2a640, useMs: 150, buyPrice: 15 },
    hen:          { id: 'hen',          name: 'Hen',          kind: 'animal',  color: 0xf6f2ea, useMs: 150, buyPrice: 400 },
    egg:          { id: 'egg',          name: 'Egg',          kind: 'produce', color: 0xf4ead2, useMs: 200, buyPrice: 95, sellPrice: 50, energy: 20 },
    large_egg:    { id: 'large_egg',    name: 'Large Egg',    kind: 'produce', color: 0xf4ead2, useMs: 200, sellPrice: 95, energy: 35 },
    hay:          { id: 'hay',          name: 'Hay',          kind: 'produce', color: 0xe3b84c, useMs: 150, buyPrice: 25, sellPrice: 10 },
    cow:          { id: 'cow',          name: 'Dairy Cow',    kind: 'animal',  color: 0xf6f2ea, useMs: 150, buyPrice: 800 },
    sheep:        { id: 'sheep',        name: 'Woolly Sheep', kind: 'animal',  color: 0xf8f4e8, useMs: 150, buyPrice: 700 },
    milk:         { id: 'milk',         name: 'Fresh Milk',   kind: 'produce', color: 0xf8fbff, useMs: 200, buyPrice: 145, sellPrice: 80, energy: 30 },
    wool:         { id: 'wool',         name: 'Soft Wool',    kind: 'produce', color: 0xf5efe2, useMs: 200, buyPrice: 180, sellPrice: 100 },
    cheese:       { id: 'cheese',       name: 'Artisan Cheese', kind: 'produce', color: 0xf4c430, useMs: 200, sellPrice: 240, energy: 65 },
    cloth:        { id: 'cloth',        name: 'Fine Cloth',   kind: 'produce', color: 0x9ad1ff, useMs: 200, sellPrice: 320 },

    butterfly:    { id: 'butterfly',    name: 'Butterfly',    kind: 'produce', color: 0xe8823a, useMs: 200, sellPrice: 60 },
    firefly:      { id: 'firefly',      name: 'Firefly',      kind: 'produce', color: 0xf6ff9a, useMs: 200, sellPrice: 25 },
    cricket:      { id: 'cricket',      name: 'Cricket',      kind: 'produce', color: 0x86b042, useMs: 200, sellPrice: 30 },

    carp:         { id: 'carp',         name: 'Carp',         kind: 'produce', color: 0xb98a4a, useMs: 200, sellPrice: 35, energy: 20 },
    perch:        { id: 'perch',        name: 'Perch',        kind: 'produce', color: 0x6aa84f, useMs: 200, sellPrice: 65, energy: 30 },
    catfish:      { id: 'catfish',      name: 'Catfish',      kind: 'produce', color: 0x6a6a7c, useMs: 200, sellPrice: 140, energy: 45 },
    snapper:      { id: 'snapper',      name: 'Red Snapper',  kind: 'produce', color: 0xe65c4f, useMs: 200, sellPrice: 95,  energy: 35 },
    tuna:         { id: 'tuna',         name: 'Ocean Tuna',   kind: 'produce', color: 0x4b89c8, useMs: 200, sellPrice: 160, energy: 45 },
    lobster:      { id: 'lobster',      name: 'Spiny Lobster',kind: 'produce', color: 0xd93829, useMs: 200, sellPrice: 210, energy: 50 },
    old_boot:     { id: 'old_boot',     name: 'Old Boot',     kind: 'produce', color: 0x7a4c2a, useMs: 200, sellPrice: 2 },

    torch:        { id: 'torch',        name: 'Torch',        kind: 'placeable', color: 0xf58a2a, useMs: 150, tile: 'torch', buyPrice: 20 },
    campfire:     { id: 'campfire',     name: 'Campfire',     kind: 'placeable', color: 0xf58a2a, useMs: 150, tile: 'campfire', buyPrice: 100 },
    // cooked at a campfire (items/cooking.ts)
    grilled_fish:    { id: 'grilled_fish',    name: 'Grilled Fish',    kind: 'produce', color: 0xc5935f, useMs: 200, sellPrice: 55,  energy: 35 },
    fried_egg:       { id: 'fried_egg',       name: 'Fried Egg',       kind: 'produce', color: 0xffd23e, useMs: 200, sellPrice: 75,  energy: 35 },
    baked_potato:    { id: 'baked_potato',    name: 'Baked Potato',    kind: 'produce', color: 0xb07d4d, useMs: 200, sellPrice: 160, energy: 45 },
    tomato_omelette: { id: 'tomato_omelette', name: 'Tomato Omelette', kind: 'produce', color: 0xf2c94c, useMs: 200, sellPrice: 260, energy: 65 },
    fish_soup:       { id: 'fish_soup',       name: 'Fish Soup',       kind: 'produce', color: 0xf58a2a, useMs: 200, sellPrice: 280, energy: 75 },
    grilled_catfish: { id: 'grilled_catfish', name: 'Grilled Catfish', kind: 'produce', color: 0x74737f, useMs: 200, sellPrice: 260, energy: 80 },
    vegetable_stew:  { id: 'vegetable_stew',  name: 'Vegetable Stew',  kind: 'produce', color: 0xd9432f, useMs: 200, sellPrice: 430, energy: 90 },
    pumpkin_custard: { id: 'pumpkin_custard', name: 'Pumpkin Custard', kind: 'produce', color: 0xffd23e, useMs: 200, sellPrice: 590, energy: 100 },
    seafood_platter: { id: 'seafood_platter', name: 'Seafood Platter', kind: 'produce', color: 0xf4a261, useMs: 200, sellPrice: 340, energy: 95 },
    lobster_bisque:  { id: 'lobster_bisque',  name: 'Lobster Bisque',  kind: 'produce', color: 0xe76f51, useMs: 200, sellPrice: 380, energy: 100 },
    golden_cheese_tart: { id: 'golden_cheese_tart', name: 'Golden Cheese Tart', kind: 'produce', color: 0xf6c94c, useMs: 200, sellPrice: 420, energy: 120 },
    royal_feast:        { id: 'royal_feast',        name: 'Royal Feast',        kind: 'produce', color: 0xd9432f, useMs: 200, sellPrice: 620, energy: 150 },
    orchard_pie:        { id: 'orchard_pie',        name: 'Orchard Fruit Pie',  kind: 'produce', color: 0xf4a23c, useMs: 200, sellPrice: 170, energy: 80 },

    // from beasts (beasts/species.ts); the meat is cooked first
    snake_skin:   { id: 'snake_skin',   name: 'Snake Skin',   kind: 'produce', color: 0x93c764, useMs: 200, buyPrice: 75, sellPrice: 40 },
    hide:         { id: 'hide',         name: 'Hide',         kind: 'produce', color: 0xb07d4d, useMs: 200, buyPrice: 130, sellPrice: 70 },
    fang:         { id: 'fang',         name: 'Fang',         kind: 'produce', color: 0xf4ead2, useMs: 200, buyPrice: 110, sellPrice: 60 },
    boar_meat:    { id: 'boar_meat',    name: 'Boar Meat',    kind: 'produce', color: 0xd9432f, useMs: 200, buyPrice: 165, sellPrice: 90 },
    grilled_boar: { id: 'grilled_boar', name: 'Grilled Boar', kind: 'produce', color: 0x8d5f3a, useMs: 200, buyPrice: 255, sellPrice: 140, energy: 70 },
    boar_stew:    { id: 'boar_stew',    name: 'Boar Stew',    kind: 'produce', color: 0xc24a38, useMs: 200, sellPrice: 470, energy: 100 },

    beehive:      { id: 'beehive',      name: 'Beehive',      kind: 'produce', color: 0xffd23e, useMs: 200, sellPrice: 300 }, // hang it or sell it
    honey:        { id: 'honey',        name: 'Honey',        kind: 'produce', color: 0xf2a33a, useMs: 200, sellPrice: 100, energy: 25 },

    lamp:         { id: 'lamp',         name: 'Lamp',         kind: 'placeable', color: 0xf2c94c, useMs: 150, tile: 'lamp', buyPrice: 120 },
    chest:        { id: 'chest',        name: 'Chest',        kind: 'placeable', color: 0xb07d4d, useMs: 150, tile: 'chest', buyPrice: 200 },
    workbench:    { id: 'workbench',    name: 'Workbench',    kind: 'placeable', color: 0xb07d4d, useMs: 150, tile: 'workbench', buyPrice: 400 },
    sprinkler:         { id: 'sprinkler',         name: 'Sprinkler',         kind: 'placeable', color: 0x74b2e0, useMs: 150, tile: 'sprinkler', buyPrice: 300 },
    quality_sprinkler: { id: 'quality_sprinkler', name: 'Quality Sprinkler', kind: 'placeable', color: 0xf2c94c, useMs: 150, tile: 'quality_sprinkler' },
    lantern:           { id: 'lantern',           name: 'Lantern',           kind: 'placeable', color: 0xffe066, useMs: 150, tile: 'lantern', buyPrice: 250 },
    fence:        { id: 'fence',        name: 'Wood Fence',   kind: 'placeable', color: 0xc5935f, useMs: 150, tile: 'fence', buyPrice: 15 },
    hard_fence:   { id: 'hard_fence',   name: 'Hardwood Fence', kind: 'placeable', color: 0xdd9430, useMs: 150, tile: 'fence_hard', buyPrice: 40 },
    stone_fence:  { id: 'stone_fence',  name: 'Stone Fence',  kind: 'placeable', color: 0x98979f, useMs: 150, tile: 'fence_stone', buyPrice: 25 },
    iron_fence:   { id: 'iron_fence',   name: 'Iron Fence',   kind: 'placeable', color: 0x585469, useMs: 150, tile: 'fence_iron', buyPrice: 60 },
    gate:         { id: 'gate',         name: 'Gate',         kind: 'placeable', color: 0xc4824a, useMs: 150, tile: 'gate', buyPrice: 80 },
    stone_path:   { id: 'stone_path',   name: 'Stone Path',   kind: 'placeable', color: 0xaaaab4, useMs: 150, tile: 'stone_path', buyPrice: 12 },
    furnace:      { id: 'furnace',      name: 'Furnace',      kind: 'placeable', color: 0xf58a2a, useMs: 150, tile: 'furnace', buyPrice: 350 },
    cauldron:     { id: 'cauldron',     name: 'Alchemy Cauldron', kind: 'placeable', color: 0x4ad66d, useMs: 150, tile: 'cauldron', buyPrice: 450 },
    cheese_press: { id: 'cheese_press', name: 'Cheese Press', kind: 'placeable', color: 0xf4c430, useMs: 150, tile: 'cheese_press', buyPrice: 420 },
    loom:         { id: 'loom',         name: 'Spinning Loom', kind: 'placeable', color: 0x9ad1ff, useMs: 150, tile: 'loom', buyPrice: 480 },
    watchtower:      { id: 'watchtower',      name: 'Arrow Watchtower', kind: 'placeable', color: 0x8d5f3a, useMs: 180, tile: 'watchtower', sellPrice: 220 },
    spike_barricade: { id: 'spike_barricade', name: 'Spike Barricade',  kind: 'placeable', color: 0x7a4e2d, useMs: 160, tile: 'spike_barricade', sellPrice: 95 },

    // mined ores, fuel, gems and smelted bars
    copper_ore:   { id: 'copper_ore',   name: 'Copper Ore',   kind: 'produce', color: 0xd08850, useMs: 200, sellPrice: 15 },
    iron_ore:     { id: 'iron_ore',     name: 'Iron Ore',     kind: 'produce', color: 0x9aa4b2, useMs: 200, sellPrice: 30 },
    gold_ore:     { id: 'gold_ore',     name: 'Gold Ore',     kind: 'produce', color: 0xf2c94c, useMs: 200, sellPrice: 60 },
    copper_bar:   { id: 'copper_bar',   name: 'Copper Bar',   kind: 'produce', color: 0xd08850, useMs: 200, buyPrice: 185, sellPrice: 100 },
    iron_bar:     { id: 'iron_bar',     name: 'Iron Bar',     kind: 'produce', color: 0xbec7d4, useMs: 200, sellPrice: 200 },
    gold_bar:     { id: 'gold_bar',     name: 'Gold Bar',     kind: 'produce', color: 0xffe066, useMs: 200, sellPrice: 400 },
    iridium_ore:  { id: 'iridium_ore',  name: 'Iridium Ore',  kind: 'produce', color: 0x9a5bb0, useMs: 200, sellPrice: 150 },
    iridium_bar:  { id: 'iridium_bar',  name: 'Iridium Bar',  kind: 'produce', color: 0xb565f5, useMs: 200, sellPrice: 900 },
    coal:         { id: 'coal',         name: 'Coal',         kind: 'produce', color: 0x3a3845, useMs: 200, sellPrice: 20 },
    diamond:      { id: 'diamond',      name: 'Diamond',      kind: 'produce', color: 0x7ce6ff, useMs: 200, sellPrice: 450 },
    slime_gel:    { id: 'slime_gel',    name: 'Slime Gel',    kind: 'produce', color: 0x4ad66d, useMs: 200, sellPrice: 35 },
    bat_wing:     { id: 'bat_wing',     name: 'Bat Wing',     kind: 'produce', color: 0x5c4f73, useMs: 200, sellPrice: 55 },
    goblin_tooth: { id: 'goblin_tooth', name: 'Goblin Tooth', kind: 'produce', color: 0xe6dcc5, useMs: 200, sellPrice: 55 },
    goblin_banner:{ id: 'goblin_banner',name: 'Goblin Banner',kind: 'produce', color: 0xc93b3b, useMs: 200, sellPrice: 380 },
    arrow:        { id: 'arrow',        name: 'Arrow',        kind: 'produce', color: 0xd08850, useMs: 150, buyPrice: 8, sellPrice: 4 },

    // wild forageables (state/forage.ts)
    wild_herb:     { id: 'wild_herb',     name: 'Wild Herb',     kind: 'produce', color: 0x5cb85c, useMs: 200, buyPrice: 40, sellPrice: 20 },
    wild_berry:    { id: 'wild_berry',    name: 'Wild Berry',    kind: 'produce', color: 0x6b4ca8, useMs: 200, buyPrice: 48, sellPrice: 25, energy: 15 },
    red_mushroom:  { id: 'red_mushroom',  name: 'Red Mushroom',  kind: 'produce', color: 0xd9432f, useMs: 200, buyPrice: 75, sellPrice: 40 },
    bird_egg:      { id: 'bird_egg',      name: 'Bird Egg',      kind: 'produce', color: 0x9ad1ff, useMs: 200, sellPrice: 45, energy: 18 },
    glow_mushroom: { id: 'glow_mushroom', name: 'Glow Mushroom', kind: 'produce', color: 0x4ce6d8, useMs: 200, buyPrice: 140, sellPrice: 75 },
    moonflower:    { id: 'moonflower',    name: 'Moonflower',    kind: 'produce', color: 0xd8c6ff, useMs: 200, buyPrice: 220, sellPrice: 120 },

    // brewed potions (items/alchemy.ts)
    health_potion:    { id: 'health_potion',    name: 'Health Potion',    kind: 'produce', color: 0xe63946, useMs: 200, buyPrice: 200, sellPrice: 110 },
    stamina_tonic:    { id: 'stamina_tonic',    name: 'Stamina Tonic',    kind: 'produce', color: 0xf4c430, useMs: 200, buyPrice: 380, sellPrice: 210 },
    antidote:         { id: 'antidote',         name: 'Antidote',         kind: 'produce', color: 0x2ec4b6, useMs: 200, buyPrice: 175, sellPrice: 95 },
    swiftness_elixir: { id: 'swiftness_elixir', name: 'Swiftness Elixir', kind: 'produce', color: 0x4cc9f0, useMs: 200, buyPrice: 275, sellPrice: 150 },
    ironbark_draught: { id: 'ironbark_draught', name: 'Ironbark Draught', kind: 'produce', color: 0xd9822b, useMs: 200, sellPrice: 240 },
    greater_elixir:   { id: 'greater_elixir',   name: 'Greater Elixir',   kind: 'produce', color: 0xb565f5, useMs: 200, sellPrice: 360 },

    // beach forageables (state/forage.ts)
    seashell:         { id: 'seashell',         name: 'Seashell',         kind: 'produce', color: 0xf7b2bd, useMs: 200, buyPrice: 65,  sellPrice: 35 },
    coral:            { id: 'coral',            name: 'Sea Coral',        kind: 'produce', color: 0xf27d65, useMs: 200, buyPrice: 120, sellPrice: 65 },
    pearl:            { id: 'pearl',            name: 'Ocean Pearl',      kind: 'produce', color: 0xf4f8ff, useMs: 200, buyPrice: 340, sellPrice: 190 },

    // equippable boots & rings (state/equipment.ts)
    leather_boots:    { id: 'leather_boots',    name: 'Leather Boots',    kind: 'produce', color: 0x9a6b3f, useMs: 150, buyPrice: 320,  sellPrice: 140 },
    iron_greaves:     { id: 'iron_greaves',     name: 'Iron Greaves',     kind: 'produce', color: 0x9aa4b2, useMs: 150, buyPrice: 750,  sellPrice: 320 },
    ocean_striders:   { id: 'ocean_striders',   name: 'Ocean Striders',   kind: 'produce', color: 0x2ec4b6, useMs: 150, buyPrice: 1100, sellPrice: 480 },
    glow_ring:        { id: 'glow_ring',        name: 'Glow Ring',        kind: 'produce', color: 0xffe066, useMs: 150, buyPrice: 450,  sellPrice: 200 },
    lucky_pearl_ring: { id: 'lucky_pearl_ring', name: 'Pearl Luck Ring',  kind: 'produce', color: 0xe6f2ff, useMs: 150, buyPrice: 900,  sellPrice: 400 },
    iridium_band:     { id: 'iridium_band',     name: 'Iridium Band',     kind: 'produce', color: 0xb565f5, useMs: 150, sellPrice: 950 },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export function getItem (id: string): ItemDef | undefined
{
    return (ITEMS as Record<string, ItemDef>)[id];
}
