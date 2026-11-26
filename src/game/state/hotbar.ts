import { HOTBAR_SIZE } from '../config.ts';
import { getItem, type ItemDef } from '../items/items.ts';

/**
 * The player's inventory, shown as the hotbar. Module-level store (like debugStore) so it survives
 * scene restarts (map warps) and the HUD can subscribe to it. Pure: no Phaser.
 */
type Listener = () => void;

export interface Slot
{
    id: string;
    count: number;
}

const START_ITEMS: Slot[] = [
    { id: 'hoe', count: 1 },
    { id: 'watering_can', count: 1 },
    { id: 'axe', count: 1 },
    { id: 'pickaxe', count: 1 },
    { id: 'scythe', count: 1 },
    { id: 'turnip_seeds', count: 10 },
    { id: 'tomato_seeds', count: 5 },
];

const startSlots = (): (Slot | null)[] =>
    Array.from({ length: HOTBAR_SIZE }, (_, i) => (START_ITEMS[i] ? { ...START_ITEMS[i] } : null));

let slots = startSlots();
let selected = 0;
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

/** Slot an item would go into: an existing stack (tools don't stack), else the first empty one, else -1. */
function slotFor (itemId: string): number
{
    if (getItem(itemId)?.kind !== 'tool')
    {
        const stack = slots.findIndex(slot => slot?.id === itemId);
        if (stack >= 0) { return stack; }
    }

    return slots.indexOf(null);
}

export const hotbar = {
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
        if (index < 0 || index >= slots.length || index === selected) { return; }
        selected = index;
        emit();
    },

    /** Scroll wheel: +1 = next slot, -1 = previous, wrapping around. */
    cycle (step: number)
    {
        selected = (selected + step + slots.length) % slots.length;
        emit();
    },

    canAdd (itemId: string): boolean
    {
        return slotFor(itemId) >= 0;
    },

    /** Put items in the inventory. Returns false if there is no room. */
    add (itemId: string, count = 1): boolean
    {
        const index = slotFor(itemId);
        if (index < 0) { return false; }

        const slot = slots[index];
        slots[index] = { id: itemId, count: (slot?.count ?? 0) + count };
        emit();
        return true;
    },

    /** Use up one of the selected item; the slot empties at zero. */
    consumeSelected ()
    {
        const slot = slots[selected];
        if (!slot) { return; }

        slots[selected] = slot.count > 1 ? { id: slot.id, count: slot.count - 1 } : null;
        emit();
    },

    /** Replace the inventory (loading a save). */
    restore (saved: readonly (Slot | null)[], savedSelected: number)
    {
        slots = Array.from({ length: HOTBAR_SIZE }, (_, i) => (saved[i] ? { ...saved[i] } : null));
        selected = savedSelected;
        emit();
    },

    /** Back to the starting items. */
    reset ()
    {
        slots = startSlots();
        selected = 0;
        emit();
    },

    /** Take the whole selected stack out of the inventory. */
    takeSelected (): Slot | null
    {
        const slot = slots[selected];
        if (!slot) { return null; }

        slots[selected] = null;
        emit();
        return slot;
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
