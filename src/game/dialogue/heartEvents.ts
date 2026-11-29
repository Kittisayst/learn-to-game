// Villager Heart Milestone Events (at 2 Hearts = 4 pts and 4 Hearts = 8 pts) for all 8 villagers.
// Persisted via `social` flag `heart_event:<npc>:<hearts>` so each special story & gift triggers once. Pure: no Phaser.
import { getItem } from '../items/items.ts';
import { hotbar } from '../state/hotbar.ts';
import { social } from '../state/social.ts';
import { wallet } from '../state/wallet.ts';

export interface HeartEventDef
{
    npc: string;
    /** Hearts displayed (2 or 4), corresponding to `hearts * 2` friendship points. */
    hearts: 2 | 4;
    title: string;
    lines: readonly string[];
    reward: { item?: string; count?: number; gold?: number };
}

export const HEART_EVENTS: readonly HeartEventDef[] = [
    {
        npc: 'mali', hearts: 2, title: 'Morning Dew Secrets',
        lines: [
            "You've been working that soil every sunrise — the whole valley notices!",
            "Here, take some of my heirloom Pumpkin Seeds. Plant them in autumn or early spring and watch the gold roll in!",
        ],
        reward: { item: 'pumpkin_seeds', count: 4 },
    },
    {
        npc: 'mali', hearts: 4, title: 'Harvest Partners',
        lines: [
            "Our farms have brought life back to this valley. I baked my grandmother's Golden Cheese Tart just for you!",
            "Whenever you want a quiet harvest morning, my greenhouse door is always open.",
        ],
        reward: { item: 'golden_cheese_tart', count: 1, gold: 200 },
    },
    {
        npc: 'kham', hearts: 2, title: 'Pasture Wisdom',
        lines: [
            "Ha! Even the cows recognize your footsteps now, neighbour.",
            "Take this wheel of aged village cheese — nothing keeps your energy up in the mines like good dairy!",
        ],
        reward: { item: 'cheese', count: 2 },
    },
    {
        npc: 'kham', hearts: 4, title: 'Master Rancher’s Blessing',
        lines: [
            "You treat the animals with real kindness. That's rarer than gold, friend.",
            "Here's some fine woven cloth and a rancher's bonus — keep our barns proud!",
        ],
        reward: { item: 'cloth', count: 2, gold: 250 },
    },
    {
        npc: 'noy', hearts: 2, title: 'A Quiet Chapter',
        lines: [
            "I love seeing someone who appreciates both the soil and the stories behind our valley.",
            "I pressed a rare Moonflower inside my journal for you — Somsi can brew wonders with it.",
        ],
        reward: { item: 'moonflower', count: 2 },
    },
    {
        npc: 'noy', hearts: 4, title: 'Chronicle of the Valley',
        lines: [
            "I've added a new chapter to the Town Library — about the farmer who united our whole village.",
            "Please accept this Ocean Pearl I kept from my travels. May it bring you luck!",
        ],
        reward: { item: 'pearl', count: 1, gold: 200 },
    },
    {
        npc: 'somsi', hearts: 2, title: 'Herbalist’s Remedy',
        lines: [
            "You've got a good eye for wild herbs! I brewed an extra batch at the cauldron this morning.",
            "Keep these Health Potions close when you head down into the deep mines or fight off goblins.",
        ],
        reward: { item: 'health_potion', count: 2 },
    },
    {
        npc: 'somsi', hearts: 4, title: 'Elixir of Trust',
        lines: [
            "Few people brave the dark woods to bring me fresh ingredients. You've become my dearest friend in town.",
            "Take this Greater Elixir — my finest brew. One sip restores everything!",
        ],
        reward: { item: 'greater_elixir', count: 1, gold: 180 },
    },
    {
        npc: 'boun', hearts: 2, title: 'Fine Grain & Timber',
        lines: [
            "Good lumber makes a good home, and a good friend makes a whole town strong!",
            "Here's a bundle of seasoned planks and stone from my sawyard — build whatever you dream of.",
        ],
        reward: { item: 'wood', count: 25 },
    },
    {
        npc: 'boun', hearts: 4, title: 'Master Carpenter’s Gift',
        lines: [
            "Watching you build up the farm and fortify the village makes an old carpenter proud.",
            "I crafted an Arrow Watchtower for you — set it by the village gate before the next Goblin Raid!",
        ],
        reward: { item: 'watchtower', count: 1, gold: 200 },
    },
    {
        npc: 'kaeo', hearts: 2, title: 'Ranger’s Quiver',
        lines: [
            "You move quietly through the woods now. Not many farmers learn to read boar tracks!",
            "Take a fresh bundle of fletched arrows — keep your bow ready for Blood Nights.",
        ],
        reward: { item: 'arrow', count: 20 },
    },
    {
        npc: 'kaeo', hearts: 4, title: 'Blood Night Allies',
        lines: [
            "Side by side against the goblin hordes... I couldn't ask for a sharper ally.",
            "Take these Goblin Teeth I collected on patrol and a ranger's share of the bounty!",
        ],
        reward: { item: 'goblin_tooth', count: 4, gold: 250 },
    },
    {
        npc: 'thong', hearts: 2, title: 'Sparks on the Anvil',
        lines: [
            "Heh! You don't shy away from hot iron or hard work. I respect that.",
            "Here are three fresh Iron Bars straight off my anvil — forge yourself something fierce!",
        ],
        reward: { item: 'iron_bar', count: 3 },
    },
    {
        npc: 'thong', hearts: 4, title: 'Heart of the Forge',
        lines: [
            "Between your ore runs and our upgraded guards, this village is tougher than tempered steel.",
            "Take these Gold Bars — finest smelting I've done all year!",
        ],
        reward: { item: 'gold_bar', count: 3, gold: 200 },
    },
    {
        npc: 'dao', hearts: 2, title: 'Best Customer in Town',
        lines: [
            "Ever since you started supplying fresh crops and fish, the General Store has been booming!",
            "Here's a loyalty dividend from the register — thank you for keeping our market thriving!",
        ],
        reward: { gold: 300 },
    },
    {
        npc: 'dao', hearts: 4, title: 'Golden Ledger',
        lines: [
            "You're not just our best supplier — you're the heart of this whole town's economy.",
            "I commissioned a Royal Feast platter to celebrate our partnership. Enjoy it, friend!",
        ],
        reward: { item: 'royal_feast', count: 1, gold: 350 },
    },
];

export function heartFlag (npc: string, hearts: 2 | 4): string
{
    return `heart_event:${npc}:${hearts}`;
}

/** Return the next unviewed Heart Event unlocked for `npc`, or null if none is ready. */
export function pendingHeartEvent (npc: string): HeartEventDef | null
{
    const pts = social.friendship(npc);
    for (const ev of HEART_EVENTS)
    {
        if (ev.npc !== npc) { continue; }
        if (pts >= ev.hearts * 2 && !social.hasFlag(heartFlag(npc, ev.hearts)))
        {
            return ev;
        }
    }
    return null;
}

/** Mark `ev` viewed and deliver its gift reward (item + gold). Returns a short reward label. */
export function claimHeartEvent (ev: HeartEventDef): string
{
    social.setFlag(heartFlag(ev.npc, ev.hearts));
    const parts: string[] = [];
    if (ev.reward.item && ev.reward.count)
    {
        hotbar.add(ev.reward.item, ev.reward.count);
        parts.push(`+${ev.reward.count} ${getItem(ev.reward.item)?.name ?? ev.reward.item}`);
    }
    if (ev.reward.gold)
    {
        wallet.earn(ev.reward.gold);
        parts.push(`+${ev.reward.gold}g`);
    }
    return parts.join(', ');
}
