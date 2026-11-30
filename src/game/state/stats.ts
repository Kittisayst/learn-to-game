// What level and stats are worth. Nothing here is stored: it is worked out from state/progress.ts each time,
// so a number can never drift from the points that made it. Pure: no Phaser.
import { buffs } from './buffs.ts';
import { equipment } from './equipment.ts';
import { progress } from './progress.ts';
import { skills } from './skills.ts';

export const BASE_ENERGY = 100;

export const BASE_HEALTH = 100;
export const maxHealthFor = (level: number, vitality: number): number => BASE_HEALTH + 5 * (level - 1) + 10 * vitality;

export const maxEnergyFor = (level: number, endurance: number): number => BASE_ENERGY + 2 * (level - 1) + 6 * endurance;

export const stats = {
    get maxHealth (): number { return maxHealthFor(progress.level, progress.stat('vitality')); },
    /** What a blow of `raw` costs: each point of defense adds the same toughness, never immunity. */
    damageFrom (raw: number): number
    {
        const def = progress.stat('defense') + buffs.defenseBonus + equipment.defenseBonus + skills.defenseBonus;
        return Math.max(1, Math.round(raw * 30 / (30 + 2 * def)));
    },
    get maxEnergy (): number { return maxEnergyFor(progress.level, progress.stat('endurance')); },
    /** Multiplies walking speed. */
    get walkFactor (): number { return (1 + 0.02 * progress.stat('agility')) * buffs.speedFactor * equipment.speedFactor; },
    /** Swings fewer to bring down a tree or break a rock. */
    get fewerSwings (): number { return Math.floor(progress.stat('strength') / 5) + skills.extraFewerSwings; },
    /** Chance of one item more when gathering or harvesting. */
    get luckChance (): number { return 0.03 * progress.stat('luck') + equipment.luckBonus; },
    /** Multiplies weapon damage from equipped rings (e.g. Iridium Band) and active [B] Power Buffs. */
    get attackFactor (): number { return equipment.attackFactor * buffs.attackFactor; },
};
