// Save / load: one slot in localStorage holding the clock, inventory, money, farm, felled trees/rocks,
// what villagers remember, placed objects (with chest contents) and the player location.
// Whatever is read back is treated as untrusted (hand-edited, old version, removed items). Pure: no Phaser.
import { CHEST_SIZE, DAY_END_MINUTES, DAY_START_MINUTES, HOTBAR_SIZE, INVENTORY_SIZE, START_MONEY } from '../config.ts';
import { COLLECTIBLES } from '../items/collectibles.ts';
import { CROPS } from '../items/crops.ts';
import { getItem, ITEMS } from '../items/items.ts';
import { animals, MAX_AFFECTION, MAX_EGGS, MAX_FEED, MAX_HENS, type Coop, type Hen } from './animals.ts';
import { clock } from './clock.ts';
import { collection, type Book, type Entry } from './collection.ts';
import { economy } from './economy.ts';
import { equipment } from './equipment.ts';
import { energy } from './energy.ts';
import { gates } from './gates.ts';
import { health } from './health.ts';
import { hives, type HiveMoves } from './hives.ts';
import { hunting, type Hunt } from './hunt.ts';
import { hotbar, type Slot } from './hotbar.ts';
import { parseLearning, type LessonProgress } from '../learning/rules.ts';
import { learning } from './learning.ts';
import { livestock } from './livestock.ts';
import { nature, type Spot } from './nature.ts';
import { pets } from './pets.ts';
import { skills } from './skills.ts';
import { placed, type Placed } from './placed.ts';
import { levelFor, MAX_XP, progress, STAT_CAP, STATS, type Points } from './progress.ts';
import { BASE_ENERGY, maxEnergyFor, maxHealthFor } from './stats.ts';
import type { Container } from './containers.ts';
import { MAX_FRIENDSHIP, social, type Friend } from './social.ts';
import { soil, type SoilCell } from './soil.ts';
import { storage } from './storage.ts';
import { LEVELS, UPGRADABLE, upgrades } from './upgrades.ts';
import { wallet } from './wallet.ts';
import { weather, type Sky, type Weather } from './weather.ts';

const KEY = 'top-down-farm.save';
/** A save that couldn't be read is copied here before anything overwrites it. */
const BROKEN_KEY = `${KEY}.broken`;
/** Bump when the shape of SaveData changes, and convert old versions in parseSave. */
// 2 money and bin, 3 gathered resources, 4 villagers, 5 placed objects, 6 storage boxes, 7 hens, 8 tool upgrades,
// 9 collection book, 10 energy, 11 gates, 12 weather, 13 campfire fuel (absent = out, so nothing to convert),
// 14 experience and stat points, 15 health and robbed beehives, 16 beasts killed today,
// 17 hives carried off and hung up, 18 lessons studied
const VERSION = 18;

export interface PlayerLocation
{
    map: string;
    /** Tile coordinates. */
    x: number;
    y: number;
}

export interface SaveData
{
    version: typeof VERSION;
    day: number;
    minutes: number;
    selected: number;
    slots: (Slot | null)[];
    farms: Record<string, SoilCell[]>;
    money: number;
    /** Shipped today, paid overnight: item id -> count. */
    bin: Record<string, number>;
    /** Hit or missing trees, rocks, etc. per map. */
    nature: Record<string, Spot[]>;
    social: { flags: string[]; friends: Record<string, Friend> };
    placed: Record<string, Placed[]>;
    /** Contents of the maps' storage boxes, by "map:x,y". */
    storage: Record<string, Container>;
    animals: Coop;
    /** Tool item id -> upgrade level. */
    upgrades: Record<string, number>;
    collection: Book;
    energy: number;
    /** Experience, and the stat points handed out. */
    progress: { xp: number; spent: Points };
    health: number;
    /** "map:x,y" of a beehive -> the day its honey was taken. */
    hives: Record<string, number>;
    hiveMoves: HiveMoves;
    hunt: Hunt;
    /** Shut gates, by "map:x,y". */
    gates: string[];
    weather: Weather;
    /** What has been read and answered, by lesson id. */
    learning: Record<string, LessonProgress>;
    player: PlayerLocation;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

let lastSavedAt: Date | null = null;

export const saveGame = {
    /** When this session last wrote the save. */
    get lastSavedAt (): Date | null { return lastSavedAt; },

    /** Save the current state. Returns false if the browser refused (storage blocked or full). */
    write (player: PlayerLocation, store?: Store): boolean
    {
        const data: SaveData = {
            version: VERSION,
            day: clock.day,
            minutes: clock.minutes,
            selected: hotbar.selected,
            slots: hotbar.slots.map(slot => (slot ? { ...slot } : null)),
            farms: soil.snapshot(),
            money: wallet.money,
            bin: wallet.snapshotBin(),
            nature: nature.snapshot(),
            social: social.snapshot(),
            placed: placed.snapshot(),
            storage: storage.snapshot(),
            animals: animals.snapshot(),
            upgrades: upgrades.snapshot(),
            collection: collection.snapshot(),
            energy: energy.value,
            progress: progress.snapshot(),
            health: health.value,
            hives: hives.snapshot(),
            hiveMoves: hives.snapshotMoves(),
            hunt: hunting.snapshot(),
            gates: gates.snapshot(),
            weather: weather.snapshot(),
            learning: learning.snapshot(),
            player,
        };

        try
        {
            (store ?? localStorage).setItem(KEY, JSON.stringify(data));
            lastSavedAt = new Date();
            return true;
        }
        catch (error)
        {
            console.warn('Could not save the game', error);
            return false;
        }
    },

    /** The stored save, or null if there is none (or it can't be used). */
    read (store?: Store): SaveData | null
    {
        try
        {
            const target = store ?? localStorage;
            const raw = target.getItem(KEY);
            if (raw === null) { return null; }

            const data = parseSave(raw);
            if (!data)
            {
                console.warn(`Unreadable save; a copy is kept in "${BROKEN_KEY}"`);
                target.setItem(BROKEN_KEY, raw);
            }
            return data;
        }
        catch (error)
        {
            console.warn('Could not read the save', error);
            return null;
        }
    },

    /** Put a save back into the game stores. Call before (re)starting the Game scene. */
    load (data: SaveData)
    {
        clock.restore(data.day, data.minutes);
        hotbar.restore(data.slots, data.selected);
        soil.restore(data.farms);
        wallet.restore(data.money, data.bin);
        nature.restore(data.nature);
        social.restore(data.social.flags, data.social.friends);
        placed.restore(data.placed);
        storage.restore(data.storage);
        animals.restore(data.animals);
        upgrades.restore(data.upgrades);
        collection.restore(data.collection);
        // Before energy: the level decides how much of it there can be.
        progress.restore(data.progress.xp, data.progress.spent);
        energy.restore(data.energy);
        health.restore(data.health);
        hives.restore(data.hives, data.hiveMoves);
        hunting.restore(data.hunt);
        gates.restore(data.gates);
        weather.restore(data.weather);
        learning.restore(data.learning);
    },

    /** Erase the save and reset the game stores. */
    startNew (store?: Store)
    {
        try { (store ?? localStorage).removeItem(KEY); }
        catch (error) { console.warn('Could not erase the save', error); }

        lastSavedAt = null;
        clock.reset();
        hotbar.reset();
        soil.reset();
        wallet.reset();
        nature.reset();
        social.reset();
        placed.reset();
        storage.reset();
        animals.reset();
        livestock.reset();
        pets.reset();
        skills.reset();
        economy.reset();
        equipment.reset();
        upgrades.reset();
        collection.reset();
        progress.reset();
        energy.reset();
        health.reset();
        hives.reset();
        hunting.reset();
        gates.reset();
        weather.reset();
        learning.reset();
    },
};

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Own keys only, so a save naming "toString" or "__proto__" is not taken for an item. */
const hasKey = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key);

const isInt = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/**
 * Validate a stored save. A structurally broken save gives null; unknown items or crops
 * (removed from the game since) are just dropped.
 */
export function parseSave (raw: string): SaveData | null
{
    let json: unknown;
    try { json = JSON.parse(raw); }
    catch { return null; }

    if (!isObject(json) || !isInt(json.version, 1, VERSION)) { return null; }

    // Fill in what older versions didn't have.
    let upgraded = json;
    if (json.version < 2) { upgraded = { ...upgraded, money: START_MONEY, bin: {} }; }
    if (json.version < 3) { upgraded = { ...upgraded, nature: {} }; }
    if (json.version < 4) { upgraded = { ...upgraded, social: { flags: [], friends: {} } }; }
    if (json.version < 5) { upgraded = { ...upgraded, placed: {} }; }
    if (json.version < 6) { upgraded = { ...upgraded, storage: {} }; }
    if (json.version < 7) { upgraded = { ...upgraded, animals: { hens: [], feed: 0, eggs: {} } }; }

    const { day, minutes, selected, slots, farms, player, money, bin, nature: spots, social: memory, placed: things, storage: boxes } = upgraded;
    if (json.version < 8) { upgraded = { ...upgraded, upgrades: {} }; }
    if (json.version < 9) { upgraded = { ...upgraded, collection: { entries: {}, rewarded: false } }; }
    if (json.version < 10) { upgraded = { ...upgraded, energy: BASE_ENERGY }; }
    if (json.version < 11) { upgraded = { ...upgraded, gates: [] }; }
    if (json.version < 12) { upgraded = { ...upgraded, weather: { today: 'sunny', tomorrow: 'sunny' } }; }
    if (json.version < 14) { upgraded = { ...upgraded, progress: { xp: 0, spent: {} } }; }
    const coop = upgraded.animals;
    const skies = upgraded.weather;
    if (!isObject(skies)) { return null; }
    const shut = upgraded.gates;
    if (!Array.isArray(shut)) { return null; }
    const book = upgraded.collection;
    if (!isObject(book) || !isObject(book.entries)) { return null; }
    const tools = upgraded.upgrades;
    if (!isObject(tools)) { return null; }
    if (!isObject(coop) || !Array.isArray(coop.hens) || !isObject(coop.eggs)) { return null; }
    if (!isInt(money, 0) || !isObject(bin) || !isObject(spots)) { return null; }
    if (!isObject(memory) || !Array.isArray(memory.flags) || !isObject(memory.friends)) { return null; }
    if (!isObject(things) || !isObject(boxes)) { return null; }
    if (!isInt(day, 1) || !isInt(minutes, DAY_START_MINUTES, DAY_END_MINUTES)) { return null; }
    if (!isInt(selected, 0, HOTBAR_SIZE - 1) || !Array.isArray(slots) || !isObject(farms)) { return null; }
    if (!isObject(player) || typeof player.map !== 'string' || !isInt(player.x, 0) || !isInt(player.y, 0)) { return null; }

    const parsedFarms: Record<string, SoilCell[]> = {};
    for (const [map, cells] of Object.entries(farms))
    {
        if (!Array.isArray(cells)) { return null; }
        parsedFarms[map] = cells.map(parseCell).filter(cell => cell !== null);
    }

    const inventory = Array.from({ length: INVENTORY_SIZE }, (_, i) => parseSlot(slots[i]));
    // Saves from before fishing get the rod that new games start with.
    const free = inventory.indexOf(null);
    if (json.version < 7 && free >= 0) { inventory[free] = { id: 'fishing_rod', count: 1 }; }

    const growth = parseProgress(upgraded.progress);
    const mostEnergy = maxEnergyFor(levelFor(growth.xp).level, growth.spent.endurance ?? 0);
    const mostHealth = maxHealthFor(levelFor(growth.xp).level, growth.spent.vitality ?? 0);

    return {
        version: VERSION,
        day,
        minutes,
        selected,
        slots: inventory,
        farms: parsedFarms,
        money,
        bin: parseBin(bin),
        nature: Object.fromEntries(Object.entries(spots).map(([map, list]) =>
            [map, Array.isArray(list) ? list.map(parseSpot).filter(spot => spot !== null) : []])),
        social: {
            flags: memory.flags.filter((flag): flag is string => typeof flag === 'string'),
            friends: parseFriends(memory.friends),
        },
        placed: Object.fromEntries(Object.entries(things).map(([map, list]) =>
            [map, Array.isArray(list) ? list.map(parsePlaced).filter(p => p !== null) : []])),
        storage: Object.fromEntries(Object.entries(boxes).map(([key, box]) =>
            [key, Array.from({ length: CHEST_SIZE }, (_, i) => parseSlot(Array.isArray(box) ? box[i] : null))])),
        animals: parseCoop(coop.hens, coop.feed, coop.eggs),
        upgrades: Object.fromEntries(Object.entries(tools).filter((entry): entry is [string, number] =>
            hasKey(UPGRADABLE, entry[0]) && isInt(entry[1], 1, LEVELS.length))),
        collection: parseBook(book.entries, book.rewarded),
        energy: isInt(upgraded.energy, 0, mostEnergy) ? upgraded.energy : mostEnergy,
        progress: growth,
        // Saves from before health, and nonsense, wake up well.
        health: isInt(upgraded.health, 1, mostHealth) ? upgraded.health : mostHealth,
        hives: parseHives(upgraded.hives),
        hiveMoves: parseMoves(upgraded.hiveMoves),
        hunt: parseHunt(upgraded.hunt),
        gates: shut.filter((key): key is string => typeof key === 'string' && /^\w+:\d+,\d+$/.test(key)),
        weather: { today: parseSky(skies.today), tomorrow: parseSky(skies.tomorrow) },
        learning: parseLearning(upgraded.learning),
        player: { map: player.map, x: player.x, y: player.y },
    };
}

/** More points than the level has earned means the save was edited: they are all handed back. */
function parseProgress (value: unknown): { xp: number; spent: Points }
{
    if (!isObject(value) || !isInt(value.xp, 0, MAX_XP)) { return { xp: 0, spent: {} }; }

    const saved = isObject(value.spent) ? value.spent : {};
    const spent: Points = {};
    for (const stat of STATS)
    {
        const points = saved[stat];
        if (isInt(points, 1, STAT_CAP)) { spent[stat] = points; }
    }
    const total = Object.values(spent).reduce((sum, n) => sum + n, 0);
    return { xp: value.xp, spent: total < levelFor(value.xp).level ? spent : {} };
}

function parseHives (value: unknown): Record<string, number>
{
    if (!isObject(value)) { return {}; }
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] =>
        /^\w+:\d+,\d+$/.test(entry[0]) && isInt(entry[1], 1)));
}

function parseHunt (value: unknown): Hunt
{
    if (!isObject(value) || !isInt(value.day, 0) || !Array.isArray(value.dead)) { return { day: 0, dead: [] }; }
    return { day: value.day, dead: value.dead.filter((id): id is string => typeof id === 'string') };
}

function parseMoves (value: unknown): HiveMoves
{
    if (!isObject(value)) { return { gone: {}, hung: [] }; }

    const hung = Array.isArray(value.hung) ? value.hung : [];
    return {
        gone: parseHives(value.gone),
        hung: hung.filter((key): key is string => typeof key === 'string' && /^\w+:\d+,\d+$/.test(key)),
    };
}

const parseSky = (value: unknown): Sky => (value === 'rain' ? 'rain' : 'sunny');

function parseBook (entries: Record<string, unknown>, rewarded: unknown): Book
{
    const known = Object.entries(entries).filter((pair): pair is [string, Entry] =>
    {
        const entry = pair[1];
        return COLLECTIBLES.some(c => c.item === pair[0]) && isObject(entry) && isInt(entry.count, 1) && isInt(entry.firstDay, 1);
    });

    return {
        entries: Object.fromEntries(known.map(([item, { count, firstDay }]) => [item, { count, firstDay }])),
        rewarded: rewarded === true,
    };
}

function parseCoop (hens: unknown[], feed: unknown, eggs: Record<string, unknown>): Coop
{
    const parsed = hens.filter((hen): hen is Hen => isObject(hen)
        && isInt(hen.id, 1) && isInt(hen.affection, 0, MAX_AFFECTION) && isInt(hen.pettedDay, 0));
    const count = (value: unknown, max: number) => (isInt(value, 0, max) ? value : 0);

    return {
        hens: parsed.slice(0, MAX_HENS).map(({ id, affection, pettedDay }) => ({ id, affection, pettedDay })),
        feed: count(feed, MAX_FEED),
        eggs: { egg: count(eggs.egg, MAX_EGGS), large_egg: count(eggs.large_egg, MAX_EGGS) },
    };
}

/** Keeps only things that can still be sold. */
function parseBin (bin: Record<string, unknown>): Record<string, number>
{
    return Object.fromEntries(Object.entries(bin).filter((entry): entry is [string, number] =>
        hasKey(ITEMS, entry[0]) && getItem(entry[0])?.sellPrice !== undefined && isInt(entry[1], 1)));
}

function parseFriends (friends: Record<string, unknown>): Record<string, Friend>
{
    return Object.fromEntries(Object.entries(friends).filter((entry): entry is [string, Friend] =>
    {
        const f = entry[1];
        return isObject(f) && isInt(f.points, 0, MAX_FRIENDSHIP) && isInt(f.talkDay, 0) && isInt(f.giftDay, 0);
    }));
}

function parsePlaced (value: unknown): Placed | null
{
    if (!isObject(value) || !isInt(value.x, 0) || !isInt(value.y, 0)) { return null; }
    if (typeof value.item !== 'string' || !hasKey(ITEMS, value.item) || getItem(value.item)?.kind !== 'placeable') { return null; }

    const thing: Placed = { x: value.x, y: value.y, item: value.item };
    if (value.item === 'chest')
    {
        const contents = Array.isArray(value.contents) ? value.contents : [];
        thing.contents = Array.from({ length: CHEST_SIZE }, (_, i) => parseSlot(contents[i]));
    }
    if (value.item === 'campfire' && isInt(value.fuelUntil, 0)) { thing.fuelUntil = value.fuelUntil; }
    return thing;
}

function parseSpot (value: unknown): Spot | null
{
    if (!isObject(value) || !isInt(value.x, 0) || !isInt(value.y, 0) || !isInt(value.hits, 0)) { return null; }
    if (value.regrowDay !== null && !isInt(value.regrowDay, 1)) { return null; }

    return { x: value.x, y: value.y, hits: value.hits, regrowDay: value.regrowDay };
}

function parseSlot (value: unknown): Slot | null
{
    if (!isObject(value) || typeof value.id !== 'string' || !hasKey(ITEMS, value.id)) { return null; }
    return isInt(value.count, 1) ? { id: value.id, count: value.count } : null;
}

function parseCell (value: unknown): SoilCell | null
{
    if (!isObject(value) || !isInt(value.x, 0) || !isInt(value.y, 0)) { return null; }
    if (value.state !== 'tilled' && value.state !== 'watered') { return null; }

    const crop = value.crop;
    const known = isObject(crop) && typeof crop.id === 'string' && hasKey(CROPS, crop.id) && isInt(crop.days, 0);

    return {
        x: value.x,
        y: value.y,
        state: value.state,
        crop: known
            ? { id: crop.id as string, days: Math.min(crop.days as number, CROPS[crop.id as string].growDays) }
            : null,
    };
}
