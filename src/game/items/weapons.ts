// What can strike a beast, and how hard (documented in docs/game/tools-and-weapons.md). Pure data and the
// two sums that go with it. Weapons are `tool` items in items.ts.
import { BEASTS, type BeastId } from '../beasts/species.ts';

export interface WeaponDef
{
    damage: number;
    /** Pixels from the player to what can be hit. */
    reach: number;
    /** Ms for one attack: the player stands for it. */
    cooldown: number;
    /** `thrust` stabs forward; `swing` sweeps; `ranged` fires an arrow. */
    style: 'swing' | 'thrust' | 'ranged';
}

export const WEAPONS: Record<string, WeaponDef> = {
    axe: { damage: 4, reach: 20, cooldown: 500, style: 'swing' },
    pickaxe: { damage: 4, reach: 20, cooldown: 500, style: 'swing' },
    spear: { damage: 12, reach: 28, cooldown: 620, style: 'thrust' },
    sword: { damage: 22, reach: 21, cooldown: 400, style: 'swing' },
    iron_sword: { damage: 34, reach: 23, cooldown: 360, style: 'swing' },
    iridium_sword: { damage: 52, reach: 26, cooldown: 320, style: 'swing' },
    bow: { damage: 16, reach: 160, cooldown: 420, style: 'ranged' },
};

export function getWeapon (itemId: string | undefined): WeaponDef | undefined
{
    return itemId !== undefined && Object.prototype.hasOwnProperty.call(WEAPONS, itemId) ? WEAPONS[itemId] : undefined;
}

/** Each point of strength adds 8%. */
export const attackDamage = (weapon: WeaponDef, strength: number): number => Math.round(weapon.damage * (1 + 0.08 * strength));

/** What a beast leaves: item id and count. Luck may add one to each thing it does leave. */
export function rollDrops (beast: BeastId, luck: number, random: () => number = Math.random): { item: string; count: number }[]
{
    return BEASTS[beast].drops
        .filter(drop => random() < drop.chance)
        .map(drop => ({
            item: drop.item,
            count: drop.min + Math.floor(random() * (drop.max - drop.min + 1)) + (random() < luck ? 1 : 0),
        }));
}
