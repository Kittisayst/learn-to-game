// Money, the shipping bin, and buying and selling at the shop. Pure: no Phaser.
import { START_MONEY } from '../config.ts';
import { getItem } from '../items/items.ts';
import { animals } from './animals.ts';
import { hotbar } from './hotbar.ts';
import { livestock } from './livestock.ts';

export interface Sales
{
    /** Items paid for. */
    count: number;
    total: number;
}

let money = START_MONEY;
let bin: Record<string, number> = {};

function valueOf (goods: Record<string, number>): number
{
    return Object.entries(goods).reduce((sum, [id, count]) => sum + (getItem(id)?.sellPrice ?? 0) * count, 0);
}

export const wallet = {
    get money (): number { return money; },

    /** What the bin will pay tonight. */
    get binValue (): number { return valueOf(bin); },

    earn (amount: number)
    {
        money += amount;
    },

    /** Put items in the shipping bin; paid for by `settle`. */
    ship (itemId: string, count: number)
    {
        bin[itemId] = (bin[itemId] ?? 0) + count;
    },

    /** Overnight: pay for everything in the bin and empty it. */
    settle (): Sales
    {
        const sales = { count: Object.values(bin).reduce((sum, n) => sum + n, 0), total: valueOf(bin) };
        money += sales.total;
        bin = {};
        return sales;
    },

    /** Buy from the shop (optional `unitPrice` overrides base price for seasonal sales). Nothing changes if it fails. */
    buy (itemId: string, count: number, unitPrice?: number): { ok: boolean; message: string }
    {
        const item = getItem(itemId);
        const price = unitPrice ?? item?.buyPrice;
        if (!item || !price) { return { ok: false, message: 'Not for sale' }; }

        const cost = price * count;
        if (cost > money) { return { ok: false, message: 'Not enough money' }; }

        if (item.kind === 'animal')
        {
            if (itemId === 'cow' || itemId === 'sheep')
            {
                if (count !== 1 || !livestock.add(itemId)) { return { ok: false, message: 'The barn is full' }; }
                money -= cost;
                return { ok: true, message: `A ${item.name.toLowerCase()} is waiting at your barn` };
            }
            if (count !== 1 || !animals.addHen()) { return { ok: false, message: 'The coop is full' }; }
            money -= cost;
            return { ok: true, message: `A ${item.name.toLowerCase()} is waiting at your coop` };
        }

        if (!hotbar.add(itemId, count)) { return { ok: false, message: 'Inventory full' }; }

        money -= cost;
        return { ok: true, message: `Bought ${count} ${item.name} for ${cost}g` };
    },

    /** Sell up to `count` of a carried item to the shop, paid at once (optional `unitPrice` for seasonal demand). */
    sell (itemId: string, count: number, unitPrice?: number): { ok: boolean; message: string }
    {
        const item = getItem(itemId);
        const price = unitPrice ?? item?.sellPrice;
        if (!item || !price) { return { ok: false, message: "The shop doesn't buy that" }; }

        const sold = Math.min(count, hotbar.count(itemId));
        if (sold <= 0) { return { ok: false, message: `You have no ${item.name}` }; }

        const paid = sold * price;
        hotbar.remove(itemId, sold);
        money += paid;
        return { ok: true, message: `Sold ${sold} ${item.name} for ${paid}g` };
    },

    snapshotBin (): Record<string, number>
    {
        return { ...bin };
    },

    restore (savedMoney: number, savedBin: Record<string, number>)
    {
        money = savedMoney;
        bin = { ...savedBin };
    },

    reset ()
    {
        this.restore(START_MONEY, {});
    },
};
