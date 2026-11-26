// Shared by the tests. Run them with `npm test` (Node's own runner; types are stripped, not checked).
import { saveGame } from '../src/game/state/save.ts';
import { weather } from '../src/game/state/weather.ts';
import type { FarmTile } from '../src/game/systems/Farming.ts';

/** An in-memory stand-in for localStorage. */
export function fakeStore ()
{
    let stored: string | null = null;
    return {
        getItem: () => stored,
        setItem: (_key: string, value: string) => { stored = value; },
        removeItem: () => { stored = null; },
    };
}

/** Put every state store back to how a new game starts, with fine weather ahead so tests don't depend on chance. */
export function newGame ()
{
    saveGame.startNew(fakeStore());
    weather.restore({ today: 'sunny', tomorrow: 'sunny' });
}

/** A repeatable random source, so tests about chance give the same answer every time. */
export function seeded (seed: number): () => number
{
    return () =>
    {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** An empty patch of grass, with whatever differs. */
export function tile (changes: Partial<FarmTile> = {}): FarmTile
{
    return {
        ground: 'grass', objects: null, tillable: false, soil: null, crop: null, placed: null, canPlace: false,
        ownBed: false, npc: null, resource: null, hen: false, coop: false, water: false, service: null,
        ...changes,
    };
}
