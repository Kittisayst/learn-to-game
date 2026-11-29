// The villagers and their specialized village roles. Pure data (no Phaser). Each one needs:
//   - a daily schedule below (checked by `npm run map:check`)
//   - dialogue/<id>.json (conversation graph) and its lines in dialogue/strings.en.json
//   - frames "<id>_<facing>", "<id>_<facing>_a" and "_b" in art/npcs.px.js

export type NpcRole = 'farmer' | 'rancher' | 'herbalist' | 'lumberjack' | 'hunter' | 'blacksmith' | 'librarian' | 'merchant';
export type NpcActivity = 'idle' | 'farm' | 'ranch' | 'forage' | 'chop' | 'saw' | 'hunt' | 'butcher' | 'forge' | 'mine' | 'read' | 'sell' | 'trade';

/** From this time of day, be here. */
export interface Stop
{
    /** Minutes since midnight. */
    from: number;
    map: string;
    x: number;
    y: number;
    facing: 'up' | 'down' | 'left' | 'right';
    /** While idle, stroll up to this many tiles from the spot (0 = stand still). */
    roam: number;
    /** Job activity performed at this stop (drives work animations & UI status). */
    activity?: NpcActivity;
}

export interface NpcDef
{
    id: string;
    name: string;
    role: NpcRole;
    title: string;
    bio: string;
    /** Item ids that make a favourite gift. */
    loves: string[];
    /** What this villager sells to and buys from Dao's General Store during `trade` stops. */
    trades?: { sells: string; buys: string };
    /**
     * In time order, the first at the start of the day. Two stops in a row on different maps
     * need a warp between those maps, which is how the villager walks across.
     */
    schedule: Stop[];
}

const at = (
    hour: number,
    map: string,
    x: number,
    y: number,
    roam: number,
    facing: Stop['facing'] = 'down',
    activity: NpcActivity = 'idle'
): Stop => ({ from: hour * 60, map, x, y, facing, roam, activity });

export const NPCS: Record<string, NpcDef> = {
    mali: {
        id: 'mali',
        name: 'Mali',
        role: 'farmer',
        title: 'Village Farmer',
        bio: 'Tends the fenced Village Farm & greenhouse, then sells fresh crops at Dao’s store.',
        loves: ['turnip', 'tomato', 'pumpkin'],
        trades: { sells: 'turnip', buys: 'tomato_seeds' },
        schedule: [
            at(6,  'village', 20, 22, 3, 'down', 'farm'),    // morning farming in her fenced crop plot
            at(11, 'village', 32, 9, 1, 'up', 'trade'),      // sells turnips & buys seeds at Dao's store
            at(13, 'village', 22, 23, 3, 'down', 'farm'),    // afternoon hoeing & watering
            at(19, 'house_mali', 5, 5, 2, 'down', 'idle'),
        ],
    },
    kham: {
        id: 'kham',
        name: 'Uncle Kham',
        role: 'rancher',
        title: 'Rancher',
        bio: 'Looks after the village barn and trades fresh eggs for chicken feed at the shop.',
        loves: ['tomato', 'egg', 'honey'],
        trades: { sells: 'egg', buys: 'chicken_feed' },
        schedule: [
            at(6,  'village', 41, 18, 2, 'up', 'ranch'),     // tends the Village Barn
            at(11, 'village', 34, 9, 1, 'up', 'trade'),      // sells eggs & buys feed at Dao's store
            at(13, 'village', 41, 18, 2, 'up', 'ranch'),     // afternoon barn chores
            at(18, 'house_kham', 4, 5, 2, 'down', 'idle'),
        ],
    },
    noy: {
        id: 'noy',
        name: 'Noy',
        role: 'librarian',
        title: 'Town Librarian',
        bio: 'Curates the Town Library shelves and records village lore & discoveries.',
        loves: ['fiber', 'bird_egg', 'butterfly'],
        trades: { sells: 'butterfly', buys: 'wild_berry' },
        schedule: [
            at(6,  'village', 16, 18, 1, 'up', 'idle'),      // opens the library
            at(8,  'library', 10, 6, 2, 'left', 'read'),     // tends the bookshelves
            at(16, 'village', 34, 9, 1, 'up', 'trade'),      // afternoon snack stop at Dao's shop
            at(18, 'village', 17, 10, 2, 'down', 'idle'),    // evening square stroll
            at(19, 'house_kham', 4, 8, 1, 'down', 'read'),
        ],
    },
    somsi: {
        id: 'somsi',
        name: 'Somsi',
        role: 'herbalist',
        title: 'Herbalist',
        bio: 'Gathers wild herbs & berries across the village and forest, trades potions at Dao’s shop, and brews at the Apothecary.',
        loves: ['moonflower', 'glow_mushroom', 'wild_herb'],
        trades: { sells: 'health_potion', buys: 'honey' },
        schedule: [
            at(6,  'apothecary', 5, 6, 1, 'left', 'forage'), // morning cauldron prep
            at(8,  'village', 30, 19, 4, 'right', 'forage'), // morning village wild herb & berry patrol!
            at(11, 'forest', 12, 13, 4, 'down', 'forage'),   // deep forest herb & mushroom foraging
            at(15, 'village', 32, 9, 1, 'up', 'trade'),      // sells potions & buys honey at Dao's store
            at(17, 'apothecary', 5, 6, 2, 'left', 'forage'), // brews potions all evening
        ],
    },
    boun: {
        id: 'boun',
        name: 'Boun',
        role: 'lumberjack',
        title: 'Lumberjack',
        bio: 'Saws timber at the Carpenter yard, chops logs in the forest, and sells lumber at Dao’s store.',
        loves: ['wood', 'hard_fence', 'stamina_tonic'],
        trades: { sells: 'wood', buys: 'stamina_tonic' },
        schedule: [
            at(6,  'village', 30, 18, 1, 'up', 'saw'),       // morning log-sawing at the Carpenter side-yard sawhorse
            at(9,  'forest', 8, 15, 3, 'right', 'chop'),     // logging in the forest
            at(13, 'village', 34, 9, 1, 'up', 'trade'),      // sells timber & buys tonic at Dao's store
            at(15, 'village', 30, 18, 1, 'up', 'saw'),       // afternoon sawing timber into planks
            at(19, 'village', 31, 19, 1, 'down', 'idle'),    // resting by the shop
        ],
    },
    kaeo: {
        id: 'kaeo',
        name: 'Kaeo',
        role: 'hunter',
        title: 'Forest Hunter',
        bio: 'Hunts wild beasts in the forest, prepares meat & hides at his Ranger Cabin, and trades at Dao’s store.',
        loves: ['boar_meat', 'fang', 'arrow'],
        trades: { sells: 'boar_meat', buys: 'arrow' },
        schedule: [
            at(6,  'forest', 17, 10, 1, 'right', 'butcher'), // morning meat prep & hide curing at cabin
            at(9,  'forest', 28, 12, 5, 'right', 'hunt'),    // active forest wildlife hunt!
            at(15, 'forest', 17, 10, 1, 'right', 'butcher'), // skinning & butchering hunted game at cabin
            at(17, 'village', 32, 9, 1, 'up', 'trade'),      // sells meat & restocks arrows at Dao's shop
            at(19, 'forest', 17, 10, 1, 'right', 'butcher'), // evening hide tanning & cabin watch
        ],
    },
    thong: {
        id: 'thong',
        name: 'Thong',
        role: 'blacksmith',
        title: 'Blacksmith & Miner',
        bio: 'Mines copper and iron in Mine L1, trades bars at Dao’s shop, and forges tools.',
        loves: ['iron_bar', 'gold_bar', 'coal'],
        trades: { sells: 'copper_bar', buys: 'coal' },
        schedule: [
            at(6,  'village', 44, 7, 1, 'up', 'forge'),      // lights the village forge & hammers at the anvil
            at(9,  'village', 56, 4, 1, 'up', 'idle'),       // walks up the Village East Mine Road
            at(10, 'mine', 18, 3, 4, 'right', 'mine'),       // mines copper & coal veins in Mine L1
            at(14, 'village', 34, 9, 1, 'up', 'trade'),      // sells ingots & buys coal at Dao's store
            at(16, 'village', 44, 7, 1, 'up', 'forge'),      // afternoon smithing & anvil forging
            at(20, 'village', 39, 9, 1, 'down', 'idle'),     // closes forge for the night
        ],
    },
    dao: {
        id: 'dao',
        name: 'Dao',
        role: 'merchant',
        title: 'Village Merchant',
        bio: 'Runs the General Store — buys crops, lumber, herbs & ores from villagers and sells daily supplies.',
        loves: ['pumpkin', 'honey', 'diamond'],
        schedule: [
            at(6,  'village', 33, 8, 1, 'down', 'idle'),     // sets up the storefront
            at(8,  'village', 33, 7, 0, 'down', 'sell'),     // open for business all day (08:00–20:00)
            at(20, 'village', 51, 25, 2, 'up', 'idle'),      // unwinds by the Village Saloon in the evening
        ],
    },
};

export function getNpc (id: string): NpcDef | undefined
{
    return Object.prototype.hasOwnProperty.call(NPCS, id) ? NPCS[id] : undefined;
}

/** Where a villager should be now, and where they were before that (the night before wraps around). */
export function stopsAt (npc: NpcDef, minutes: number): { now: Stop; previous: Stop }
{
    const { schedule } = npc;
    let index = schedule.length - 1;
    schedule.forEach((stop, i) => { if (stop.from <= minutes) { index = i; } });

    return { now: schedule[index], previous: schedule[(index + schedule.length - 1) % schedule.length] };
}
