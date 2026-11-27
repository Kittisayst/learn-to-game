// What level and stats are worth. Nothing here is stored: it is worked out from state/progress.ts each time,
// so a number can never drift from the points that made it. Pure: no Phaser.
import { progress } from './progress.ts';

export const BASE_ENERGY = 100;

export const maxEnergyFor = (level: number, endurance: number): number => BASE_ENERGY + 2 * (level - 1) + 6 * endurance;

export const stats = {
    get maxEnergy (): number { return maxEnergyFor(progress.level, progress.stat('endurance')); },
    /** Multiplies walking speed. */
    get walkFactor (): number { return 1 + 0.02 * progress.stat('agility'); },
    /** Swings fewer to bring down a tree or break a rock. */
    get fewerSwings (): number { return Math.floor(progress.stat('strength') / 5); },
    /** Chance of one item more when gathering or harvesting. */
    get luckChance (): number { return 0.03 * progress.stat('luck'); },
};
