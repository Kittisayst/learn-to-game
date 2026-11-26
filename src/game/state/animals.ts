// The hens, their feed trough and the eggs waiting in the coop. Pure: no Phaser.
// Overnight each hen eats one feed and lays one egg; with no feed it lays nothing.

export const MAX_HENS = 4;
export const MAX_FEED = 20;
export const MAX_EGGS = 40;
export const MAX_AFFECTION = 10;

export type EggKind = 'egg' | 'large_egg';

export interface Hen
{
    id: number;
    /** Raised by petting, lowered by going hungry: the chance of a large egg. */
    affection: number;
    /** Day it was last petted (0 = never). */
    pettedDay: number;
}

export interface Coop
{
    hens: Hen[];
    feed: number;
    eggs: Record<EggKind, number>;
}

type Listener = () => void;

const empty = (): Coop => ({ hens: [], feed: 0, eggs: { egg: 0, large_egg: 0 } });

let coop = empty();
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

/** Chance of a large egg for a hen this fond of you. */
export const largeEggChance = (affection: number): number => affection * 0.05;

export const animals = {
    get hens (): readonly Readonly<Hen>[] { return coop.hens; },
    get feed (): number { return coop.feed; },
    get eggs (): Readonly<Record<EggKind, number>> { return coop.eggs; },
    get eggCount (): number { return coop.eggs.egg + coop.eggs.large_egg; },

    /** A new hen moves in. False if the coop is full. */
    addHen (): boolean
    {
        if (coop.hens.length >= MAX_HENS) { return false; }

        const id = coop.hens.reduce((max, hen) => Math.max(max, hen.id), 0) + 1;
        coop.hens.push({ id, affection: 0, pettedDay: 0 });
        emit();
        return true;
    },

    /** Put feed in the trough; returns how much fitted. */
    addFeed (count: number): number
    {
        const added = Math.max(0, Math.min(count, MAX_FEED - coop.feed));
        coop.feed += added;
        if (added > 0) { emit(); }
        return added;
    },

    /** Pet a hen. Only the first time each day counts. */
    pet (id: number, today: number): boolean
    {
        const hen = coop.hens.find(h => h.id === id);
        if (!hen || hen.pettedDay === today) { return false; }

        hen.pettedDay = today;
        hen.affection = Math.min(MAX_AFFECTION, hen.affection + 1);
        emit();
        return true;
    },

    /** Take every egg of a kind out of the nests. */
    takeEggs (kind: EggKind): number
    {
        const count = coop.eggs[kind];
        coop.eggs[kind] = 0;
        if (count > 0) { emit(); }
        return count;
    },

    /** Overnight. */
    newDay (random: () => number = Math.random)
    {
        for (const hen of coop.hens)
        {
            if (coop.feed === 0)
            {
                hen.affection = Math.max(0, hen.affection - 1);
                continue;
            }

            coop.feed--;
            if (coop.eggs.egg + coop.eggs.large_egg >= MAX_EGGS) { continue; }
            coop.eggs[random() < largeEggChance(hen.affection) ? 'large_egg' : 'egg']++;
        }
        emit();
    },

    snapshot (): Coop
    {
        return { hens: coop.hens.map(h => ({ ...h })), feed: coop.feed, eggs: { ...coop.eggs } };
    },

    restore (saved: Coop)
    {
        coop = { hens: saved.hens.map(h => ({ ...h })), feed: saved.feed, eggs: { ...saved.eggs } };
        emit();
    },

    reset ()
    {
        this.restore(empty());
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
