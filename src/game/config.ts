// Central place for tunable numbers and scene keys.
// NOTE: this file must stay free of Phaser imports, because the map checker
// (scripts/check-maps.ts) runs it under plain Node.

// Tile art is 16px (see art/tiles.px.js).
export const TILE_SIZE = 16;
/** Shadows lie on the ground: over soil and crops, under objects and characters. */
export const SHADOW_DEPTH = 0.8;

// Logical resolution. The canvas is scaled to fit the window (see main.ts).
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

// The world is drawn small and magnified, Stardew-style (3x => 320x180 world px on screen).
export const DEFAULT_ZOOM = 3;

export const PLAYER_SPEED = 90; // px / second (~5.5 tiles/s)
/** Holding Shift: this much of the speed, and creatures notice at this much of their usual distance. */
export const SNEAK = { speed: 0.4, noticed: 0.5 };

export const START_MAP = 'farm';
/** The player's house: its bed ends the day, and passing out wakes you there. */
export const HOME_MAP = 'house';

// How many tiles away (Chebyshev, from the player's tile) a tool can reach. Farther tiles are walked to first.
export const TOOL_REACH = 1;
/** How far (Chebyshev, in tiles) a fishing line can be cast. */
export const CAST_RANGE = 4;

export const HOTBAR_SIZE = 12;
/** Hotbar plus backpack, in rows of HOTBAR_SIZE. Chests hold as much. */
export const INVENTORY_SIZE = HOTBAR_SIZE * 3;
export const CHEST_SIZE = HOTBAR_SIZE * 3;
/** Keyboard keys that select hotbar slots, in order. */
export const HOTBAR_KEYS = '1234567890-=';
export const START_MONEY = 500;

// Day cycle. Minutes are counted from midnight, so 26:00 = 2 a.m.
export const DAY_START_MINUTES = 6 * 60;
export const DAY_END_MINUTES = 26 * 60; // pass out if still up
export const MS_PER_TEN_MINUTES = 7000; // real time, as in Stardew (a full day is 14 min)

/** EventBus names for gameplay -> HUD messages. */
export const GameEvent = {
    Toast: 'game-toast', // Game -> UI: (text: string)
    Hurt: 'game-hurt', // Game -> UI: (health lost: number)
    Struck: 'game-struck', // Game -> UI: (world x, world y, damage, tag?: 'crit' | 'finisher')
    Dodged: 'game-dodged', // Game -> UI: a blow was rolled out of the way
    Boss: 'game-boss', // Game -> UI: ({ name, hp, max } | null) for the top boss health bar
    Raid: 'game-raid', // Game -> UI: (RaidHudState | null) for Blood/Goblin Raid Night banner
    OpenLearning: 'learning-open', // Game -> lesson screens (React): (LearningRequest)
    CloseLearning: 'learning-close', // Game -> lesson screens: the scene is going away
    LearningClosed: 'learning-closed', // lesson screens -> Game: (then?: 'almanac')
} as const;

export const SceneKey = {
    Preloader: 'Preloader',
    MainMenu: 'MainMenu',
    Game: 'Game',
    UI: 'UI',
    Pause: 'Pause',
    Shop: 'Shop',
    Dialogue: 'Dialogue',
    Inventory: 'Inventory',
    Crafting: 'Crafting',
    Smith: 'Smith',
    Quests: 'Quests',
    Map: 'Map',
    Town: 'Town',
    LibraryBook: 'LibraryBook',
    Controls: 'Controls',
    Book: 'Book',
    Character: 'Character',
    Skills: 'Skills',
    Pets: 'Pets',
} as const;

// Texture keys of the images in public/assets.
export const TextureKey = {
    Tiles: 'tiles',
    Player: 'player',
    /** Atlas of item icons, one frame per item id. */
    Items: 'items',
    /** Atlas of the big trees. */
    Trees: 'trees',
    /** Atlas of harvestable Apple & Orange fruit trees (ripe & bare frames). */
    FruitTrees: 'fruit-trees',
    ShopStall: 'shop-stall',
    /** Atlas of tall grass clumps. */
    Grass: 'grass',
    /** Atlas of pond banks and water plants. */
    Water: 'water',
    /** Atlas of coastal beach sand, rolling surf waves, ocean depth bands, wooden pier & palms. */
    Beach: 'beach',
    /** Seamless 64x64 pixel-art ocean surface ripple glints for TileSprite scrolling. */
    OceanRipples: 'ocean-ripples',
    /** Seamless 64x64 pixel-art ocean caustic swells for TileSprite scrolling. */
    OceanCaustics: 'ocean-caustics',
    /** Atlas of grass fringes over bare ground. */
    Edges: 'edges',
    /** Atlas of ground clutter and the tree stump. */
    Decor: 'decor',
    /** Atlas of village wooden props, forest logs/stumps, and orthographic market stalls. */
    WorldProps: 'world-props',
    /** Atlas of 4-frame animated waterfalls, splash foam, stone arch bridge, mossy cliffs & stairs. */
    Waterfall: 'waterfall',
    /** Atlas of the cliff face and hedges around outdoor maps. */
    Border: 'border',
    /** Atlas of houses, shops and farm buildings. */
    Buildings: 'buildings',
    /** Atlas of hen frames, facing left. */
    Chicken: 'chicken',
    /** Atlas of barn livestock (cow & sheep frames, facing left). */
    Livestock: 'livestock',
    /** Atlas of companion pets (dog, cat, bird walking & sleeping frames, facing left). */
    Pets: 'pets',
    /** Torch frames: held (0, 1) and standing (2, 3). */
    Torch: 'torch',
    /** Campfire frames: out (0), burning (1 to 3). */
    Campfire: 'campfire',
    /** Detailed carpenter's workbench sprite (18x24, anchored at foot). */
    Workbench: 'workbench',
    /** Detailed stone smelting furnace sprite (18x24, anchored at foot). */
    Furnace: 'furnace',
    /** Bubbling iron alchemy cauldron sprite (22x26, anchored at foot). */
    Cauldron: 'cauldron',
    /** Wild berry bush 2-frame atlas: ripe (with berries) and bare (after harvest). */
    BerryBush: 'berry-bush',
    /** Carpenter's wooden sawhorse with timber log and sawdust (24x20, anchored at foot). */
    Sawhorse: 'sawhorse',
    /** Hunter's hide-tanning rack and butcher block with cleaver (28x22, anchored at foot). */
    TanningRack: 'tanning-rack',
    /** Blacksmith's heavy iron anvil on oak stump with glowing ingot (22x22, anchored at foot). */
    Anvil: 'anvil',
    /** Wooden cheese press artisan machine (18x24, anchored at foot). */
    CheesePress: 'cheese-press',
    /** Wooden spinning loom artisan machine (22x24, anchored at foot). */
    Loom: 'loom',
    /** Wooden village arrow watchtower (26x36, anchored at foot). */
    Watchtower: 'watchtower',
    /** Sharpened timber spike barricade (24x20, anchored at foot). */
    SpikeBarricade: 'spike-barricade',
    /** Timber-framed mine cave entrance archway (40x32, anchored at foot). */
    MineEntrance: 'mine-entrance',
    /** Village wooden quest notice board with roof and pinned flyers (36x36, anchored at foot). */
    QuestBoard: 'quest-board',
    /** Atlas of large natural resources (rock_big, bush_big). */
    Props: 'props',
    /** Atlas of mine ore and gem nodes (copper_node..diamond_node). */
    MineNodes: 'mine-nodes',
    /** Beehive frames: empty (0), full of honey (1). */
    Hive: 'hive',
    /** Atlas of dangerous animals, facing left. */
    Beasts: 'beasts',
    /** Atlas of Giant Slime King boss (40x34 frames, facing left). */
    SlimeKing: 'slime-king',
    /** Atlas of Obsidian Golem boss (44x40 frames, facing left). */
    ObsidianGolem: 'obsidian-golem',
    /** Atlas of Village Guard soldiers (24x28 frames: 4 directions + kneel). */
    Guards: 'guards',
    /** Atlas of raiding Goblin Scouts, Raiders, and War Chief (facing left). */
    Goblins: 'goblins',
    /** Straw combat training dummy (22x26, anchored at foot). */
    Dummy: 'dummy',
    /** Atlas of indoor furniture, and the sleeper's head. */
    Furniture: 'furniture',
    /** Atlas of connecting fences and the gate. */
    Fences: 'fences',
    /** Atlas of wild creatures, facing left. */
    Critters: 'critters',
    ShadowActor: 'shadow-actor',
    ShadowTree: 'shadow-tree',
    ShadowStall: 'shadow-stall',
    /** Atlas of villagers, frames "<npc id>_<facing>". */
    Npcs: 'npcs',
} as const;

/** Where testers of the published game report problems. */
export const ISSUES_URL = 'https://github.com/Kittisayst/learn-to-game/issues/new';
