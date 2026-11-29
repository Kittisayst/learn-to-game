// Equipped player gear (Boots & Ring). Pure: no Phaser.
// Persisted in `social` flags (`equip:boots:<id>`, `equip:ring:<id>`) so SaveData stays backward-compatible.
import { social } from './social.ts';

export type EquipSlot = 'boots' | 'ring';

export interface GearDef
{
    id: string;
    slot: EquipSlot;
    /** Flat defense added on top of stats.defense & buffs. */
    defense?: number;
    /** Multiplicative walk-speed bonus (e.g. 0.18 = +18%). */
    speed?: number;
    /** Additive luck chance bonus (e.g. 0.12 = +12%). */
    luck?: number;
    /** Multiplicative attack damage bonus (e.g. 0.2 = +20%). */
    attack?: number;
    /** Constant light radius around the player in dark caves & at night (px). */
    glow?: number;
    /** Concise stat readout shown in Inventory & Shop. */
    summary: string;
}

export const GEAR: Record<string, GearDef> = {
    leather_boots: {
        id: 'leather_boots', slot: 'boots', defense: 3, speed: 0.08,
        summary: '+3 DEF, +8% Speed',
    },
    iron_greaves: {
        id: 'iron_greaves', slot: 'boots', defense: 7, speed: 0.05,
        summary: '+7 DEF, +5% Speed',
    },
    ocean_striders: {
        id: 'ocean_striders', slot: 'boots', defense: 5, speed: 0.18,
        summary: '+5 DEF, +18% Speed',
    },
    glow_ring: {
        id: 'glow_ring', slot: 'ring', defense: 2, glow: 88,
        summary: '+2 DEF, Constant Glow',
    },
    lucky_pearl_ring: {
        id: 'lucky_pearl_ring', slot: 'ring', luck: 0.12,
        summary: '+12% Luck (double drops)',
    },
    iridium_band: {
        id: 'iridium_band', slot: 'ring', attack: 0.2, luck: 0.1, glow: 96,
        summary: '+20% ATK, +10% Luck, Glow',
    },
};

export function getGear (id: string | undefined): GearDef | undefined
{
    return id && Object.prototype.hasOwnProperty.call(GEAR, id) ? GEAR[id] : undefined;
}

type Listener = () => void;
const listeners = new Set<Listener>();
function emit () { listeners.forEach(l => l()); }

function readSlot (slot: EquipSlot): string | null
{
    const prefix = `equip:${slot}:`;
    for (const flag of social.snapshot().flags)
    {
        if (flag.startsWith(prefix))
        {
            const id = flag.slice(prefix.length);
            return getGear(id)?.slot === slot ? id : null;
        }
    }
    return null;
}

function writeSlot (slot: EquipSlot, itemId: string | null)
{
    const prefix = `equip:${slot}:`;
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !f.startsWith(prefix));
    if (itemId) { next.push(`${prefix}${itemId}`); }
    social.restore(next, snap.friends);
    emit();
}

function wornDefs (): GearDef[]
{
    const out: GearDef[] = [];
    for (const slot of ['boots', 'ring'] as const)
    {
        const def = getGear(readSlot(slot) ?? undefined);
        if (def) { out.push(def); }
    }
    return out;
}

export const equipment = {
    get (slot: EquipSlot): string | null { return readSlot(slot); },
    get boots (): string | null { return readSlot('boots'); },
    get ring (): string | null { return readSlot('ring'); },

    /** Equip `itemId` into its matching slot. Returns the previously worn item id (or null). */
    equip (itemId: string): { ok: boolean; previous: string | null; slot?: EquipSlot }
    {
        const def = getGear(itemId);
        if (!def) { return { ok: false, previous: null }; }
        const previous = readSlot(def.slot);
        writeSlot(def.slot, itemId);
        return { ok: true, previous, slot: def.slot };
    },

    /** Unequip `slot`. Returns the removed item id (or null if already empty). */
    unequip (slot: EquipSlot): string | null
    {
        const previous = readSlot(slot);
        if (!previous) { return null; }
        writeSlot(slot, null);
        return previous;
    },

    get defenseBonus (): number
    {
        return wornDefs().reduce((sum, g) => sum + (g.defense ?? 0), 0);
    },

    get speedFactor (): number
    {
        return 1 + wornDefs().reduce((sum, g) => sum + (g.speed ?? 0), 0);
    },

    get luckBonus (): number
    {
        return wornDefs().reduce((sum, g) => sum + (g.luck ?? 0), 0);
    },

    get attackFactor (): number
    {
        return 1 + wornDefs().reduce((sum, g) => sum + (g.attack ?? 0), 0);
    },

    get glowRadius (): number
    {
        return wornDefs().reduce((max, g) => Math.max(max, g.glow ?? 0), 0);
    },

    reset ()
    {
        const snap = social.snapshot();
        social.restore(snap.flags.filter(f => !f.startsWith('equip:')), snap.friends);
        emit();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
