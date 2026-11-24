import { HOTBAR_SIZE } from '../config';
import { getItem, type ItemDef } from '../items/items';

/**
 * The player's hotbar. Module-level store (like debugStore) so the selection survives
 * scene restarts (map warps) and the HUD can subscribe to it.
 */
type Listener = () => void;

const DEFAULT_SLOTS: (string | null)[] = ['hoe', 'watering_can', 'axe', 'pickaxe', 'scythe'];

let slots: (string | null)[] = Array.from({ length: HOTBAR_SIZE }, (_, i) => DEFAULT_SLOTS[i] ?? null);
let selected = 0;
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

export const hotbar = {
    get slots (): readonly (string | null)[] { return slots; },
    get selected (): number { return selected; },

    /** The item in the selected slot, if any. */
    selectedItem (): ItemDef | undefined
    {
        const id = slots[selected];
        return id ? getItem(id) : undefined;
    },

    itemAt (index: number): ItemDef | undefined
    {
        const id = slots[index];
        return id ? getItem(id) : undefined;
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

    setSlot (index: number, itemId: string | null)
    {
        if (index < 0 || index >= slots.length) { return; }
        slots = slots.map((id, i) => (i === index ? itemId : id));
        emit();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
