// Save / load: one slot in localStorage holding the clock, inventory, farm and player location.
// Whatever is read back is treated as untrusted (hand-edited, old version, removed items). Pure: no Phaser.
import { DAY_END_MINUTES, DAY_START_MINUTES, HOTBAR_SIZE } from '../config.ts';
import { CROPS } from '../items/crops.ts';
import { ITEMS } from '../items/items.ts';
import { clock } from './clock.ts';
import { hotbar, type Slot } from './hotbar.ts';
import { soil, type SoilCell } from './soil.ts';

const KEY = 'top-down-farm.save';
/** A save that couldn't be read is copied here before anything overwrites it. */
const BROKEN_KEY = `${KEY}.broken`;
/** Bump when the shape of SaveData changes, and convert old versions in parseSave. */
const VERSION = 1;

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

    if (!isObject(json) || json.version !== VERSION) { return null; }

    const { day, minutes, selected, slots, farms, player } = json;
    if (!isInt(day, 1) || !isInt(minutes, DAY_START_MINUTES, DAY_END_MINUTES)) { return null; }
    if (!isInt(selected, 0, HOTBAR_SIZE - 1) || !Array.isArray(slots) || !isObject(farms)) { return null; }
    if (!isObject(player) || typeof player.map !== 'string' || !isInt(player.x, 0) || !isInt(player.y, 0)) { return null; }

    const parsedFarms: Record<string, SoilCell[]> = {};
    for (const [map, cells] of Object.entries(farms))
    {
        if (!Array.isArray(cells)) { return null; }
        parsedFarms[map] = cells.map(parseCell).filter(cell => cell !== null);
    }

    return {
        version: VERSION,
        day,
        minutes,
        selected,
        slots: Array.from({ length: HOTBAR_SIZE }, (_, i) => parseSlot(slots[i])),
        farms: parsedFarms,
        player: { map: player.map, x: player.x, y: player.y },
    };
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
