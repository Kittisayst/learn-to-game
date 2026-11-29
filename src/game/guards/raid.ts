// Blood / Goblin Raid Night wave scheduler & victory state. Pure: no Phaser.
// Persists daily victory via `social` flag `raid_cleared:<day>` so SaveData remains backward-compatible.
import type { BeastId } from '../beasts/species.ts';
import { social } from '../state/social.ts';

export const RAID_INTERVAL_DAYS = 3;
export const RAID_START_MINUTES = 19 * 60;
export const RAID_REWARD_GOLD = 350;
export const RAID_REWARD_XP = 120;

export interface RaidSpawnSpec
{
    id: BeastId;
    /** Tile coordinates at the village outer road gates. */
    x: number;
    y: number;
    /** Target tile the goblin marches toward (Village Square / Plaza). */
    marchX: number;
    marchY: number;
}

/** Three escalating waves on every Blood/Raid Night (Day 3, 6, 9, ... at 19:00). */
export const RAID_WAVES: readonly (readonly RaidSpawnSpec[])[] = [
    // Wave 1: 4 nimble Goblin Scouts rushing from East Forest, Mine Road & Beach Road
    [
        { id: 'goblin_scout', x: 91, y: 10, marchX: 56, marchY: 10 },
        { id: 'goblin_scout', x: 90, y: 18, marchX: 56, marchY: 18 },
        { id: 'goblin_scout', x: 57, y: 3,  marchX: 32, marchY: 10 },
        { id: 'goblin_scout', x: 32, y: 49, marchX: 32, marchY: 28 },
    ],
    // Wave 2: 3 Scouts + 3 armored Goblin Raiders pinching from all approaches
    [
        { id: 'goblin_scout',  x: 91, y: 10, marchX: 32, marchY: 10 },
        { id: 'goblin_raider', x: 89, y: 10, marchX: 40, marchY: 10 },
        { id: 'goblin_scout',  x: 57, y: 3,  marchX: 32, marchY: 10 },
        { id: 'goblin_raider', x: 56, y: 4,  marchX: 32, marchY: 18 },
        { id: 'goblin_scout',  x: 32, y: 49, marchX: 32, marchY: 34 },
        { id: 'goblin_raider', x: 33, y: 48, marchX: 32, marchY: 28 },
    ],
    // Wave 3: 2 Scouts + 2 Raiders + Goblin War Chief (Boss)
    [
        { id: 'goblin_scout',  x: 91, y: 10, marchX: 32, marchY: 10 },
        { id: 'goblin_raider', x: 89, y: 10, marchX: 32, marchY: 10 },
        { id: 'goblin_chief',  x: 88, y: 10, marchX: 32, marchY: 10 },
        { id: 'goblin_scout',  x: 57, y: 3,  marchX: 32, marchY: 10 },
        { id: 'goblin_raider', x: 32, y: 49, marchX: 32, marchY: 28 },
    ],
];

export function isRaidDay (day: number): boolean
{
    return day > 0 && day % RAID_INTERVAL_DAYS === 0;
}

export function isRaidTime (day: number, minutes: number): boolean
{
    return isRaidDay(day) && minutes >= RAID_START_MINUTES;
}

export function isRaidCleared (day: number): boolean
{
    return social.hasFlag(`raid_cleared:${day}`);
}

export function markRaidCleared (day: number)
{
    social.setFlag(`raid_cleared:${day}`);
}

export interface RaidHudState
{
    status: 'idle' | 'warning' | 'active' | 'victory';
    wave: number;
    totalWaves: number;
    remaining: number;
}
