// Experience, level and the points the player puts into stats. Only the experience and the points are stored;
// the level and everything that follows from it is worked out. Pure: no Phaser.

export const MAX_LEVEL = 20;
/** Most points one stat can hold. */
export const STAT_CAP = 10;

export const STATS = ['vitality', 'endurance', 'strength', 'defense', 'agility', 'luck'] as const;
export type Stat = (typeof STATS)[number];
export type Points = Partial<Record<Stat, number>>;

/** Experience needed to go from this level to the next. */
export const xpToNext = (level: number): number => 100 + 50 * (level - 1) + 10 * (level - 1) ** 2;

/** Experience in all at the last level: nothing is counted past it. */
export const MAX_XP = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => xpToNext(i + 1)).reduce((sum, n) => sum + n, 0);

/** The level reached with this much experience, and how far along the next one. */
export function levelFor (xp: number): { level: number; into: number }
{
    let level = 1;
    let into = xp;
    while (level < MAX_LEVEL && into >= xpToNext(level))
    {
        into -= xpToNext(level);
        level++;
    }
    return { level, into };
}

type Listener = () => void;

let xp = 0;
let spent: Points = {};
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

export const progress = {
    get xp (): number { return xp; },
    get level (): number { return levelFor(xp).level; },
    /** Experience gathered toward the next level. */
    get into (): number { return levelFor(xp).into; },
    /** Experience the next level asks for, or null at the top. */
    get next (): number | null { return this.level < MAX_LEVEL ? xpToNext(this.level) : null; },
    /** Points still to hand out: one for each level after the first. */
    get points (): number { return this.level - 1 - STATS.reduce((sum, stat) => sum + this.stat(stat), 0); },

    stat (name: Stat): number
    {
        return spent[name] ?? 0;
    },

    /** Add experience. Returns the number of levels gained. */
    gain (amount: number): number
    {
        const before = this.level;
        xp = Math.min(MAX_XP, xp + Math.max(0, amount));
        emit();
        return this.level - before;
    },

    /** Put a point into a stat. False with none to spend or the stat full. */
    spend (name: Stat): boolean
    {
        if (this.points <= 0 || this.stat(name) >= STAT_CAP) { return false; }

        spent[name] = this.stat(name) + 1;
        emit();
        return true;
    },

    snapshot (): { xp: number; spent: Points }
    {
        return { xp, spent: { ...spent } };
    },

    restore (savedXp: number, savedSpent: Points)
    {
        xp = savedXp;
        spent = { ...savedSpent };
        emit();
    },

    reset ()
    {
        this.restore(0, {});
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
