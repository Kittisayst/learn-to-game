import { HOTBAR_SIZE, INVENTORY_SIZE } from '../config.ts';
import { getItem, type ItemDef } from '../items/items.ts';
import { addTo, copyContainer, moveStack, slotFor, takeStack, type Container, type Slot } from './containers.ts';

export type { Slot };

/**
 * The player's inventory. The first HOTBAR_SIZE slots are the hotbar (one of them selected), the rest the
 * backpack. Module-level store (like debugStore) so it survives scene restarts (map warps) and the HUD can
 * subscribe to it. Pure: no Phaser.
 */
type Listener = () => void;

const START_ITEMS: Slot[] = [
    { id: 'hoe', count: 1 },
    { id: 'watering_can', count: 1 },
    { id: 'axe', count: 1 },
    { id: 'pickaxe', count: 1 },
    { id: 'scythe', count: 1 },
    { id: 'turnip_seeds', count: 10 },
    { id: 'tomato_seeds', count: 5 },
    { id: 'fishing_rod', count: 1 },
];

let slots: Container = copyContainer(START_ITEMS, INVENTORY_SIZE);
let selected = 0;
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

export const hotbar = {
    /** Every inventory slot, hotbar first. */
    get slots (): readonly (Readonly<Slot> | null)[] { return slots; },
    get selected (): number { return selected; },

    /** The item in the selected slot, if any. */
    selectedItem (): ItemDef | undefined
    {
        return this.itemAt(selected);
    },

    itemAt (index: number): ItemDef | undefined
    {
        const slot = slots[index];
        return slot ? getItem(slot.id) : undefined;
    },

    select (index: number)
    {
        if (index < 0 || index >= HOTBAR_SIZE || index === selected) { return; }
        selected = index;
        emit();
    },

    /** Scroll wheel: +1 = next slot, -1 = previous, wrapping around the hotbar. */
    cycle (step: number)
    {
        selected = (selected + step + HOTBAR_SIZE) % HOTBAR_SIZE;
        emit();
    },

    canAdd (itemId: string): boolean
    {
        return slotFor(slots, itemId) >= 0;
    },

    /** Put items in the inventory. Returns false if there is no room. */
    add (itemId: string, count = 1): boolean
    {
        const added = addTo(slots, itemId, count);
        if (added) { emit(); }
        return added;
    },

    /** Use up one of the selected item; the slot empties at zero. */
    consumeSelected ()
    {
        const slot = slots[selected];
        if (!slot) { return; }

        slots[selected] = slot.count > 1 ? { id: slot.id, count: slot.count - 1 } : null;
        emit();
    },

    /** Take the whole stack at `index` out of the inventory. */
    takeAt (index: number): Slot | null
    {
        const slot = takeStack(slots, index);
        if (slot) { emit(); }
        return slot;
    },

    /** Take the whole selected stack out of the inventory. */
    takeSelected (): Slot | null
    {
        return this.takeAt(selected);
    },

    /** How many of an item are carried, over all slots. */
    count (itemId: string): number
    {
        return slots.reduce((sum, slot) => sum + (slot?.id === itemId ? slot.count : 0), 0);
    },

    /** Take up to `count` of an item out of the inventory, wherever it is. */
    remove (itemId: string, count: number)
    {
        let left = count;
        slots = slots.map(slot =>
        {
            if (slot?.id !== itemId || left === 0) { return slot; }

            const taken = Math.min(left, slot.count);
            left -= taken;
            return slot.count > taken ? { id: itemId, count: slot.count - taken } : null;
        });
        emit();
    },

    /**
     * Move a stack: within the inventory, or with `chest` given, from or into that container
     * (`direction` says which end the chest is).
     */
    move (from: number, to: number, chest?: Container, direction?: 'fromChest' | 'toChest')
    {
        moveStack(
            direction === 'fromChest' ? chest! : slots, from,
            direction === 'toChest' ? chest! : slots, to
        );
        emit();
    },

    /** Replace the inventory (loading a save). */
    restore (saved: readonly (Slot | null)[], savedSelected: number)
    {
        slots = copyContainer(saved, INVENTORY_SIZE);
        selected = savedSelected;
        emit();
    },

    /** Back to the starting items. */
    reset ()
    {
        this.restore(START_ITEMS, 0);
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
