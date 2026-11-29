// Player Farmhouse expansion state (Lv 1 Starter Cottage -> Lv 2 Farmhouse with Indoor Kitchen). Pure: no Phaser.
// Persisted in `social` flag `house_lv2` so SaveData stays backward-compatible.
import { getItem } from '../items/items.ts';
import { hotbar } from './hotbar.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export const HOUSE_UPGRADE_COST = {
    money: 1500,
    needs: { wood: 40, stone: 15 } as Record<string, number>,
};

export const house = {
    get level (): 1 | 2
    {
        return social.hasFlag('house_lv2') ? 2 : 1;
    },

    get upgraded (): boolean
    {
        return this.level >= 2;
    },

    /** Which home map the farm door & faint/sleep wake-up route to. */
    get mapName (): 'house' | 'house_lv2'
    {
        return this.upgraded ? 'house_lv2' : 'house';
    },

    /** Upgrade from Lv 1 to Lv 2 at Boun's Carpenter shop / dialogue. */
    upgrade (): { ok: boolean; message: string }
    {
        if (this.upgraded) { return { ok: false, message: 'Your farmhouse is already upgraded to Lv 2!' }; }
        if (wallet.money < HOUSE_UPGRADE_COST.money)
        {
            return { ok: false, message: `Need ${HOUSE_UPGRADE_COST.money}g to expand your farmhouse` };
        }
        for (const [id, count] of Object.entries(HOUSE_UPGRADE_COST.needs))
        {
            if (hotbar.count(id) < count)
            {
                return { ok: false, message: `Need ${count} ${getItem(id)?.name ?? id}` };
            }
        }
        wallet.earn(-HOUSE_UPGRADE_COST.money);
        for (const [id, count] of Object.entries(HOUSE_UPGRADE_COST.needs)) { hotbar.remove(id, count); }
        social.setFlag('house_lv2');
        return { ok: true, message: 'House upgraded to Lv 2! Your Indoor Kitchen is now open!' };
    },

    reset ()
    {
        const snap = social.snapshot();
        social.restore(snap.flags.filter(f => f !== 'house_lv2'), snap.friends);
    },
};
