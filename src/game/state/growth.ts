// Gaining experience and spending points, with what follows from them: when the most energy grows, the energy
// in hand grows by as much. Go through here rather than `progress` while playing. Pure: no Phaser.
import { energy } from './energy.ts';
import { progress, type Stat } from './progress.ts';
import { stats } from './stats.ts';

export interface Gain
{
    xp: number;
    /** Levels reached by this gain, usually 0. */
    levels: number;
}

type Listener = (gain: Gain) => void;

const listeners = new Set<Listener>();

/** Run a change to the player and hand over any room it made. */
function grow<T> (change: () => T): T
{
    const before = stats.maxEnergy;
    const result = change();
    if (stats.maxEnergy > before) { energy.restoreBy(stats.maxEnergy - before); }
    return result;
}

export const growth = {
    gain (xp: number)
    {
        if (xp <= 0) { return; }

        const levels = grow(() => progress.gain(xp));
        listeners.forEach(listener => listener({ xp, levels }));
    },

    spend (stat: Stat): boolean
    {
        return grow(() => progress.spend(stat));
    },

    /** Hear about experience as it comes in. */
    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
