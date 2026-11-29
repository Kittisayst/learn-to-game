// Crafting recipes. Pure data plus the rules for making them (no Phaser).
import { copyContainer, type Container } from '../state/containers.ts';
import { hotbar } from '../state/hotbar.ts';
import { placed } from '../state/placed.ts';
import { storage } from '../state/storage.ts';

export interface Recipe
{
    /** Item id produced, and how many per craft. */
    item: string;
    makes: number;
    needs: Record<string, number>;
    about?: string;
}

export const RECIPES: Recipe[] = [
    { item: 'chicken_feed', makes: 1, needs: { fiber: 2 }, about: 'One hen, one day.' },
    { item: 'hay', makes: 1, needs: { fiber: 3 }, about: 'Feeds one cow or sheep for a day.' },
    { item: 'spear', makes: 1, needs: { wood: 5, stone: 2 }, about: 'Keeps wild animals at a distance.' },
    { item: 'bow', makes: 1, needs: { wood: 8, fiber: 6 }, about: 'Shoots arrows from afar.' },
    { item: 'arrow', makes: 10, needs: { wood: 2, stone: 1, fiber: 1 }, about: 'Ammo for the bow.' },
    { item: 'campfire', makes: 1, needs: { wood: 6, stone: 4 }, about: 'A fire to cook on. Feed it wood.' },
    { item: 'torch', makes: 2, needs: { wood: 1, fiber: 2 }, about: 'A light to carry or stick in the ground.' },
    { item: 'lamp', makes: 1, needs: { wood: 4, stone: 2 }, about: 'Lights the night.' },
    { item: 'chest', makes: 1, needs: { wood: 10 }, about: 'Stores 36 stacks.' },
    { item: 'workbench', makes: 1, needs: { wood: 15, stone: 5 }, about: 'Crafts using nearby chests too.' },
    { item: 'furnace', makes: 1, needs: { stone: 20, copper_ore: 5 }, about: 'Smelts ores and coal into metal bars.' },
    { item: 'cauldron', makes: 1, needs: { iron_bar: 2, stone: 10, coal: 3 }, about: 'Brews herbs, mushrooms & berries into potions.' },
    { item: 'cheese_press', makes: 1, needs: { wood: 15, stone: 10, copper_bar: 1 }, about: 'Turns fresh milk into artisan cheese.' },
    { item: 'loom', makes: 1, needs: { wood: 20, fiber: 10, iron_bar: 1 }, about: 'Weaves soft wool into fine cloth.' },
    { item: 'watchtower', makes: 1, needs: { wood: 12, iron_bar: 2, goblin_tooth: 2 }, about: 'Auto-fires arrows at nearby goblins & beasts (7-tile range).' },
    { item: 'spike_barricade', makes: 1, needs: { wood: 8, iron_bar: 1, goblin_tooth: 1 }, about: 'Blocks raiders and reflects 12 thorn damage on contact.' },
    { item: 'lantern', makes: 1, needs: { copper_bar: 2, coal: 2 }, about: 'Bright light to carry in mines or place down.' },
    { item: 'iron_sword', makes: 1, needs: { iron_bar: 3, copper_bar: 2, wood: 2 }, about: 'Forged steel blade: fast and deadly.' },
    { item: 'iridium_sword', makes: 1, needs: { iridium_bar: 4, diamond: 1, wood: 2 }, about: 'Legendary abyssal blade (52 DMG).' },
    { item: 'iron_greaves', makes: 1, needs: { iron_bar: 3, hide: 2 }, about: 'Equippable boots: +7 DEF, +5% Speed.' },
    { item: 'lucky_pearl_ring', makes: 1, needs: { pearl: 1, gold_bar: 1 }, about: 'Equippable ring: +12% Luck.' },
    { item: 'iridium_band', makes: 1, needs: { iridium_bar: 2, diamond: 1, glow_mushroom: 2 }, about: 'Equippable ring: +20% ATK, +10% Luck, Glow.' },
    { item: 'sprinkler', makes: 1, needs: { stone: 4, wood: 2, fiber: 4 }, about: 'Waters the 4 tiles around it every morning.' },
    { item: 'quality_sprinkler', makes: 1, needs: { iron_bar: 1, gold_bar: 1 }, about: 'Waters all 8 tiles around it every morning.' },
    { item: 'fence', makes: 2, needs: { wood: 2 }, about: 'Keeps things tidy.' },
    { item: 'stone_fence', makes: 2, needs: { stone: 3 }, about: 'A low dry-stone wall.' },
    { item: 'hard_fence', makes: 2, needs: { wood: 6 }, about: 'Thick golden timber.' },
    { item: 'iron_fence', makes: 2, needs: { stone: 6, wood: 2 }, about: 'Black railings with points.' },
    { item: 'gate', makes: 1, needs: { wood: 6 }, about: 'Opens and shuts in any fence.' },
    { item: 'stone_path', makes: 4, needs: { stone: 2 }, about: 'A path to walk on.' },
];

/** The 8 tiles surrounding a workbench, in Stardew order (SW -> S -> SE -> W -> E -> NW -> N -> NE). */
const NEIGHBOURS: readonly [number, number][] = [
    [-1, 1], [0, 1], [1, 1],
    [-1, 0],         [1, 0],
    [-1, -1], [0, -1], [1, -1],
];

/** Live containers of every placed chest or storage box touching (x, y) (including diagonals). */
export function nearbyChests (map: string, x: number, y: number): Container[]
{
    const result: Container[] = [];
    for (const [dx, dy] of NEIGHBOURS)
    {
        const box = placed.at(map, x + dx, y + dy)?.contents ?? storage.peek(map, x + dx, y + dy);
        if (box) { result.push(box); }
    }
    return result;
}

function countIn (container: readonly (Container[number])[], itemId: string): number
{
    return container.reduce((sum, slot) => sum + (slot?.id === itemId ? slot.count : 0), 0);
}

function removeFrom (container: Container, itemId: string, count: number): number
{
    let left = count;
    for (let i = 0; i < container.length && left > 0; i++)
    {
        const slot = container[i];
        if (slot?.id !== itemId) { continue; }

        const taken = Math.min(left, slot.count);
        left -= taken;
        container[i] = slot.count > taken ? { id: itemId, count: slot.count - taken } : null;
    }
    return count - left;
}

/** Total of `itemId` across the backpack and any linked containers (e.g. chests beside a workbench). */
export function countMaterial (itemId: string, extras: readonly Container[] = []): number
{
    return extras.reduce((sum, box) => sum + countIn(box, itemId), hotbar.count(itemId));
}

export const canAfford = (recipe: Recipe, extras: readonly Container[] = []): boolean =>
    Object.entries(recipe.needs).every(([item, count]) => countMaterial(item, extras) >= count);

/** Make one batch, pulling from the backpack first and then any linked containers. Nothing changes if it fails. */
export function craft (recipe: Recipe, extras: readonly Container[] = []): { ok: boolean; message: string }
{
    if (!canAfford(recipe, extras)) { return { ok: false, message: 'Not enough materials' }; }

    const beforeBag = hotbar.slots.map(slot => (slot ? { ...slot } : null));
    const beforeExtras = extras.map(box => copyContainer(box, box.length));
    const selected = hotbar.selected;

    for (const [item, count] of Object.entries(recipe.needs))
    {
        const fromBag = Math.min(count, hotbar.count(item));
        if (fromBag > 0) { hotbar.remove(item, fromBag); }

        let left = count - fromBag;
        for (const box of extras)
        {
            if (left === 0) { break; }
            left -= removeFrom(box, item, left);
        }
    }

    // Paying first may free the slot the result needs; undo everything if there is still no room.
    if (!hotbar.add(recipe.item, recipe.makes))
    {
        hotbar.restore(beforeBag, selected);
        extras.forEach((box, i) => box.splice(0, box.length, ...beforeExtras[i]));
        return { ok: false, message: 'Inventory full' };
    }

    return { ok: true, message: 'Crafted!' };
}
