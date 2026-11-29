// Persistent regrowing wild berry bushes. Pure: no Phaser.
// Ready-day per bush is stored in `social` flags (`berry:<map>:<x>,<y>:<readyDay>`) so it persists
// across scene restarts and saves without changing SaveData's version.
import type { SeasonId } from './seasons.ts';
import { social } from './social.ts';

export const BERRY_REGROW_DAYS = 3;
export const SUMMER_BERRY_REGROW_DAYS = 2;

type Listener = (map: string, x: number, y: number) => void;
const listeners = new Set<Listener>();

function prefixFor (map: string, x: number, y: number): string
{
    return `berry:${map}:${x},${y}:`;
}

/** Highest scheduled readyDay for this bush from saved flags, or 1 if never picked. */
function readyDayFor (map: string, x: number, y: number): number
{
    const prefix = prefixFor(map, x, y);
    let ready = 1;
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(prefix)) { continue; }
        const n = Number(flag.slice(prefix.length));
        if (Number.isFinite(n) && n > ready) { ready = n; }
    }
    return ready;
}

export const berries = {
    /** True when the bush has plump berries ready to harvest on `day`. */
    isRipe (map: string, x: number, y: number, day: number): boolean
    {
        return day >= readyDayFor(map, x, y);
    },

    /** Days remaining until berries regrow (0 = ripe right now). */
    daysLeft (map: string, x: number, y: number, day: number): number
    {
        return Math.max(0, readyDayFor(map, x, y) - day);
    },

    /** Harvest berries from this bush; leaves the bare bush to regrow in 2 (Summer) or 3 days. */
    pick (map: string, x: number, y: number, day: number, season?: SeasonId): boolean
    {
        if (!this.isRipe(map, x, y, day)) { return false; }
        const wait = season === 'summer' ? SUMMER_BERRY_REGROW_DAYS : BERRY_REGROW_DAYS;
        social.setFlag(`${prefixFor(map, x, y)}${day + wait}`);
        listeners.forEach(fn => fn(map, x, y));
        return true;
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
