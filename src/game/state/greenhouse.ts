// Farm Greenhouse unlock state (repaired at Boun's Carpenter shop). Pure: no Phaser.
// Persisted in `social` flag `greenhouse_unlocked` so SaveData stays backward-compatible.
import { getItem } from '../items/items.ts';
import { hotbar } from './hotbar.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export const GREENHOUSE_COST = {
    money: 1200,
    needs: { wood: 30, stone: 20 } as Record<string, number>,
};

export const greenhouse = {
    get unlocked (): boolean
    {
        return social.hasFlag('greenhouse_unlocked');
    },

    /** Repair the Farm Greenhouse via Boun (Carpenter) to grow crops indoors year-round! */
    unlock (): { ok: boolean; message: string }
    {
        if (this.unlocked) { return { ok: false, message: 'Your Farm Greenhouse is already repaired and open!' }; }
        if (wallet.money < GREENHOUSE_COST.money)
        {
            return { ok: false, message: `Need ${GREENHOUSE_COST.money}g to repair the Greenhouse` };
        }
        for (const [id, count] of Object.entries(GREENHOUSE_COST.needs))
        {
            if (hotbar.count(id) < count)
            {
                return { ok: false, message: `Need ${count} ${getItem(id)?.name ?? id}` };
            }
        }
        wallet.earn(-GREENHOUSE_COST.money);
        for (const [id, count] of Object.entries(GREENHOUSE_COST.needs)) { hotbar.remove(id, count); }
        social.setFlag('greenhouse_unlocked');
        return { ok: true, message: 'Greenhouse repaired! Grow crops indoors all year round!' };
    },

    reset ()
    {
        const snap = social.snapshot();
        social.restore(snap.flags.filter(f => f !== 'greenhouse_unlocked'), snap.friends);
    },
};
