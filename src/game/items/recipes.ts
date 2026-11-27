// Crafting recipes. Pure data plus the one rule for making them (no Phaser).
import { hotbar } from '../state/hotbar.ts';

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
    { item: 'spear', makes: 1, needs: { wood: 5, stone: 2 }, about: 'Keeps wild animals at a distance.' },
    { item: 'campfire', makes: 1, needs: { wood: 6, stone: 4 }, about: 'A fire to cook on. Feed it wood.' },
    { item: 'torch', makes: 2, needs: { wood: 1, fiber: 2 }, about: 'A light to carry or stick in the ground.' },
    { item: 'lamp', makes: 1, needs: { wood: 4, stone: 2 }, about: 'Lights the night.' },
    { item: 'chest', makes: 1, needs: { wood: 10 }, about: 'Stores 36 stacks.' },
    { item: 'sprinkler', makes: 1, needs: { stone: 4, wood: 2, fiber: 4 }, about: 'Waters the 4 tiles around it every morning.' },
    { item: 'fence', makes: 2, needs: { wood: 2 }, about: 'Keeps things tidy.' },
    { item: 'stone_fence', makes: 2, needs: { stone: 3 }, about: 'A low dry-stone wall.' },
    { item: 'hard_fence', makes: 2, needs: { wood: 6 }, about: 'Thick golden timber.' },
    { item: 'iron_fence', makes: 2, needs: { stone: 6, wood: 2 }, about: 'Black railings with points.' },
    { item: 'gate', makes: 1, needs: { wood: 6 }, about: 'Opens and shuts in any fence.' },
    { item: 'stone_path', makes: 4, needs: { stone: 2 }, about: 'A path to walk on.' },
];

export const canAfford = (recipe: Recipe): boolean =>
    Object.entries(recipe.needs).every(([item, count]) => hotbar.count(item) >= count);

/** Make one batch. Nothing changes if it fails. */
export function craft (recipe: Recipe): { ok: boolean; message: string }
{
    if (!canAfford(recipe)) { return { ok: false, message: 'Not enough materials' }; }

    const before = hotbar.slots.map(slot => (slot ? { ...slot } : null));
    const selected = hotbar.selected;
    Object.entries(recipe.needs).forEach(([item, count]) => hotbar.remove(item, count));

    // Paying first may free the slot the result needs; undo if there is still no room.
    if (!hotbar.add(recipe.item, recipe.makes))
    {
        hotbar.restore(before, selected);
        return { ok: false, message: 'Inventory full' };
    }

    return { ok: true, message: 'Crafted!' };
}
