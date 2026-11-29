// The dangerous animals (documented in docs/game/animals.md). Pure data. A new kind is an entry here, frames
// "<id>_a" and "<id>_b" in art/beasts.px.js, and a count in a map's "beasts"; it needs new code only if it
// attacks in a way these don't.

export type BeastId =
    | 'snake' | 'boar' | 'dhole'
    | 'slime' | 'cave_bat' | 'slime_king' | 'obsidian_golem'
    | 'goblin_scout' | 'goblin_raider' | 'goblin_chief';

export interface Drop
{
    item: string;
    min: number;
    max: number;
    /** 0 to 1. */
    chance: number;
}

export interface BeastDef
{
    id: BeastId;
    name: string;
    health: number;
    /** What one bite or charge takes, before the player's defense. */
    damage: number;
    xp: number;
    /** `bite`: closes in and bites. `charge`: stops to take aim, then runs straight through. */
    attack: 'bite' | 'charge';
    /** Pixels per second: pottering, and coming for the player. The player walks 90. */
    roamSpeed: number;
    rushSpeed: number;
    /** Tiles: it takes an interest this close, and loses it this far. */
    notice: number;
    giveUp: number;
    /** Only about from this time of day (minutes since midnight). */
    from?: number;
    /** Hunts together: when one sets off, those nearby follow. */
    pack?: boolean;
    /** Keeps to tall grass. */
    lurks?: boolean;
    /** Boss monster: larger sprite, deep chamber spawn, top-of-screen boss HP bar. */
    boss?: boolean;
    /** Night raid invader spawned in waves by guards/raid.ts (not statically in map.beasts). */
    raider?: boolean;
    drops: Drop[];
}

export const BEASTS: Record<BeastId, BeastDef> = {
    snake: {
        id: 'snake', name: 'Snake', health: 20, damage: 8, xp: 10, attack: 'bite',
        roamSpeed: 8, rushSpeed: 48, notice: 2, giveUp: 4.5, lurks: true,
        drops: [{ item: 'snake_skin', min: 1, max: 1, chance: 1 }],
    },
    dhole: {
        id: 'dhole', name: 'Dhole', health: 35, damage: 10, xp: 18, attack: 'bite',
        roamSpeed: 22, rushSpeed: 72, notice: 5.5, giveUp: 9, from: 18 * 60, pack: true,
        drops: [{ item: 'fang', min: 1, max: 1, chance: 0.5 }, { item: 'hide', min: 1, max: 1, chance: 0.5 }],
    },
    boar: {
        id: 'boar', name: 'Wild Boar', health: 60, damage: 15, xp: 30, attack: 'charge',
        roamSpeed: 14, rushSpeed: 150, notice: 4.5, giveUp: 8,
        drops: [{ item: 'boar_meat', min: 1, max: 2, chance: 1 }, { item: 'hide', min: 1, max: 1, chance: 0.5 }],
    },
    slime: {
        id: 'slime', name: 'Cave Slime', health: 32, damage: 9, xp: 16, attack: 'bite',
        roamSpeed: 16, rushSpeed: 54, notice: 4, giveUp: 7,
        drops: [{ item: 'slime_gel', min: 1, max: 2, chance: 1 }],
    },
    cave_bat: {
        id: 'cave_bat', name: 'Cave Bat', health: 44, damage: 13, xp: 26, attack: 'bite',
        roamSpeed: 28, rushSpeed: 76, notice: 5.5, giveUp: 9,
        drops: [{ item: 'bat_wing', min: 1, max: 2, chance: 1 }, { item: 'coal', min: 1, max: 1, chance: 0.5 }],
    },
    slime_king: {
        id: 'slime_king', name: 'Slime King', health: 220, damage: 22, xp: 150, attack: 'charge',
        roamSpeed: 18, rushSpeed: 135, notice: 7, giveUp: 13, boss: true,
        drops: [
            { item: 'diamond', min: 1, max: 2, chance: 1 },
            { item: 'iridium_ore', min: 2, max: 4, chance: 1 },
            { item: 'slime_gel', min: 4, max: 6, chance: 1 },
        ],
    },
    obsidian_golem: {
        id: 'obsidian_golem', name: 'Obsidian Golem', health: 360, damage: 28, xp: 260, attack: 'charge',
        roamSpeed: 15, rushSpeed: 125, notice: 8, giveUp: 14, boss: true,
        drops: [
            { item: 'iridium_ore', min: 3, max: 5, chance: 1 },
            { item: 'diamond', min: 2, max: 3, chance: 1 },
            { item: 'iridium_band', min: 1, max: 1, chance: 0.35 },
        ],
    },
    goblin_scout: {
        id: 'goblin_scout', name: 'Goblin Scout', health: 40, damage: 10, xp: 20, attack: 'bite',
        roamSpeed: 42, rushSpeed: 74, notice: 8, giveUp: 13, from: 19 * 60, pack: true, raider: true,
        drops: [
            { item: 'goblin_tooth', min: 1, max: 1, chance: 1 },
            { item: 'iron_ore', min: 1, max: 2, chance: 0.35 },
        ],
    },
    goblin_raider: {
        id: 'goblin_raider', name: 'Goblin Raider', health: 75, damage: 16, xp: 35, attack: 'bite',
        roamSpeed: 36, rushSpeed: 64, notice: 8, giveUp: 13, from: 19 * 60, pack: true, raider: true,
        drops: [
            { item: 'goblin_tooth', min: 1, max: 2, chance: 1 },
            { item: 'gold_ore', min: 1, max: 2, chance: 0.4 },
        ],
    },
    goblin_chief: {
        id: 'goblin_chief', name: 'Goblin War Chief', health: 260, damage: 24, xp: 180, attack: 'charge',
        roamSpeed: 32, rushSpeed: 120, notice: 10, giveUp: 16, from: 19 * 60, boss: true, raider: true,
        drops: [
            { item: 'goblin_banner', min: 1, max: 1, chance: 1 },
            { item: 'gold_ore', min: 2, max: 4, chance: 1 },
            { item: 'diamond', min: 1, max: 1, chance: 0.4 },
        ],
    },
};

export const isOut = (def: BeastDef, minutes: number): boolean => def.from === undefined || minutes >= def.from;
