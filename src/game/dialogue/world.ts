// Connects a conversation to the game stores. Pure: no Phaser.
import { getItem } from '../items/items.ts';
import { getNpc } from '../npcs/npcs.ts';
import { clock } from '../state/clock.ts';
import { hotbar } from '../state/hotbar.ts';
import { social } from '../state/social.ts';
import { wallet } from '../state/wallet.ts';
import type { World } from './runner.ts';

export function worldFor (npc: string): World
{
    /** The held item, if it is something that can be given away today. */
    const gift = () =>
    {
        const item = hotbar.selectedItem();
        return item?.sellPrice !== undefined && social.canGift(npc, clock.day) ? item : null;
    };

    return {
        npc,
        day: clock.day,
        hasFlag: flag => social.hasFlag(flag),
        setFlag: flag => social.setFlag(flag),
        countItem: item => hotbar.count(item),
        takeItem: (item, count) => hotbar.remove(item, count),
        addMoney: amount => wallet.earn(amount),
        friendship: () => social.friendship(npc),
        addFriendship: points => social.addFriendship(npc, points),
        giftOffer: () => gift()?.name ?? null,
        giveGift: () =>
        {
            const item = gift();
            const loved = !!item && !!getNpc(npc)?.loves.includes(getItem(item.id)!.id);
            if (item)
            {
                hotbar.consumeSelected();
                social.gift(npc, clock.day, loved);
            }
            return loved ? 'loved' : 'liked';
        },
    };
}
