// Farm Barn livestock (Cows & Sheep), hay trough, petting, and daily milk/wool production. Pure: no Phaser.
// Persisted inside social.flags so SaveData stays 100% backward compatible with all existing saves.
import { social } from './social.ts';

export const MAX_BARN_ANIMALS = 4;
export const MAX_HAY = 24;
export const MAX_BARN_AFFECTION = 10;
/** Sheep regrow wool every 2 fed days; cows produce fresh milk every fed day. */
export const SHEEP_WOOL_DAYS = 2;

export type LivestockKind = 'cow' | 'sheep';

export interface BarnAnimal
{
    id: number;
    kind: LivestockKind;
    affection: number;
    /** Day it was last petted (0 = never). */
    pettedDay: number;
    /** True when ready to be milked (cow) or sheared (sheep). */
    ready: boolean;
    /** Fed days accumulated since last shear (used by sheep). */
    woolDays: number;
}

const FLAG_PREFIX = 'barn:';
const HAY_PREFIX = 'barnhay:';

type Listener = () => void;
const listeners = new Set<Listener>();
function emit () { listeners.forEach(l => l()); }

function replaceFlags (drop: (flag: string) => boolean, add?: string)
{
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !drop(f));
    if (add) { next.push(add); }
    social.restore(next, snap.friends);
}

function parseAnimals (): BarnAnimal[]
{
    const list: BarnAnimal[] = [];
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(FLAG_PREFIX)) { continue; }
        const parts = flag.slice(FLAG_PREFIX.length).split(':');
        if (parts.length < 6) { continue; }
        const id = Number(parts[0]);
        const kind = parts[1] as LivestockKind;
        if (!Number.isInteger(id) || (kind !== 'cow' && kind !== 'sheep')) { continue; }
        list.push({
            id,
            kind,
            affection: Number(parts[2]) || 0,
            pettedDay: Number(parts[3]) || 0,
            ready: parts[4] === '1',
            woolDays: Number(parts[5]) || 0,
        });
    }
    list.sort((a, b) => a.id - b.id);
    return list;
}

function saveAnimal (a: BarnAnimal)
{
    const prefix = `${FLAG_PREFIX}${a.id}:`;
    replaceFlags(
        f => f.startsWith(prefix),
        `${FLAG_PREFIX}${a.id}:${a.kind}:${a.affection}:${a.pettedDay}:${a.ready ? 1 : 0}:${a.woolDays}`
    );
}

function readHay (): number
{
    for (const flag of social.snapshot().flags)
    {
        if (flag.startsWith(HAY_PREFIX)) { return Math.max(0, Number(flag.slice(HAY_PREFIX.length)) || 0); }
    }
    return 0;
}

function writeHay (count: number)
{
    const clamped = Math.min(MAX_HAY, Math.max(0, count));
    replaceFlags(f => f.startsWith(HAY_PREFIX), clamped > 0 ? `${HAY_PREFIX}${clamped}` : undefined);
}

export const livestock = {
    get animals (): BarnAnimal[] { return parseAnimals(); },
    get hay (): number { return readHay(); },

    /** Add a new cow or sheep to the Farm Barn. Starts ready to produce the morning after being fed (or ready right away? starts ready on day 1 after first feed). */
    add (kind: LivestockKind): boolean
    {
        const current = parseAnimals();
        if (current.length >= MAX_BARN_ANIMALS) { return false; }

        const id = current.reduce((max, a) => Math.max(max, a.id), 0) + 1;
        // New cows & sheep arrive well-fed and fluffy/ready on their first day so players get immediate joy!
        saveAnimal({ id, kind, affection: 0, pettedDay: 0, ready: true, woolDays: kind === 'sheep' ? SHEEP_WOOL_DAYS : 0 });
        emit();
        return true;
    },

    /** Put hay in the Farm Barn trough; returns how much fitted. */
    addHay (count: number): number
    {
        const current = readHay();
        const added = Math.max(0, Math.min(count, MAX_HAY - current));
        if (added > 0)
        {
            writeHay(current + added);
            emit();
        }
        return added;
    },

    /** Pet a cow or sheep once per day. */
    pet (id: number, today: number): boolean
    {
        const animal = parseAnimals().find(a => a.id === id);
        if (!animal || animal.pettedDay === today) { return false; }

        animal.pettedDay = today;
        animal.affection = Math.min(MAX_BARN_AFFECTION, animal.affection + 1);
        saveAnimal(animal);
        emit();
        return true;
    },

    /** Milk a ready cow or shear a ready sheep. Returns the harvested item id ('milk' | 'wool') or null. */
    harvest (id: number): 'milk' | 'wool' | null
    {
        const animal = parseAnimals().find(a => a.id === id);
        if (!animal || !animal.ready) { return null; }

        animal.ready = false;
        animal.woolDays = 0;
        saveAnimal(animal);
        emit();
        return animal.kind === 'cow' ? 'milk' : 'wool';
    },

    /** Overnight: each animal eats 1 hay. Fed cows become ready to milk; fed sheep grow wool every SHEEP_WOOL_DAYS. */
    newDay ()
    {
        const list = parseAnimals();
        if (list.length === 0) { return; }

        let hayLeft = readHay();
        for (const a of list)
        {
            if (hayLeft <= 0)
            {
                a.affection = Math.max(0, a.affection - 1);
                saveAnimal(a);
                continue;
            }
            hayLeft--;
            if (a.kind === 'cow')
            {
                a.ready = true;
            }
            else if (!a.ready)
            {
                a.woolDays++;
                if (a.woolDays >= SHEEP_WOOL_DAYS) { a.ready = true; }
            }
            saveAnimal(a);
        }
        writeHay(hayLeft);
        emit();
    },

    reset ()
    {
        replaceFlags(f => f.startsWith(FLAG_PREFIX) || f.startsWith(HAY_PREFIX));
        emit();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
