// Stacks of items in rows of slots (the player's inventory and chests share these). Pure: no Phaser.
import { getItem } from '../items/items.ts';

export interface Slot
{
    id: string;
    count: number;
}

export type Container = (Slot | null)[];

export const stackable = (itemId: string): boolean => getItem(itemId)?.kind !== 'tool';

/** A container of `size` slots holding copies of whatever `source` has. */
export function copyContainer (source: readonly (Slot | null | undefined)[], size: number): Container
{
    return Array.from({ length: size }, (_, i) => (source[i] ? { ...source[i]! } : null));
}

/** Where an item would go: an existing stack (tools don't stack), else the first empty slot, else -1. */
export function slotFor (container: readonly (Slot | null)[], itemId: string): number
{
    if (stackable(itemId))
    {
        const stack = container.findIndex(slot => slot?.id === itemId);
        if (stack >= 0) { return stack; }
    }

    return container.indexOf(null);
}

/** Add items in place. Returns false (changing nothing) if there is no room. */
export function addTo (container: Container, itemId: string, count: number): boolean
{
    const index = slotFor(container, itemId);
    if (index < 0) { return false; }

    container[index] = { id: itemId, count: (container[index]?.count ?? 0) + count };
    return true;
}

/** Move a slot onto another (same or different container): stacks merge, anything else swaps. In place. */
export function moveStack (source: Container, from: number, target: Container, to: number)
{
    if (source === target && from === to) { return; }

    const moving = source[from];
    const there = target[to];

    if (moving && there && moving.id === there.id && stackable(moving.id))
    {
        target[to] = { id: there.id, count: there.count + moving.count };
        source[from] = null;
        return;
    }

    target[to] = moving ?? null;
    source[from] = there ?? null;
}
