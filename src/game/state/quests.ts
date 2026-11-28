// Daily village notice-board quests. Pure (no Phaser) so Node can test them.
// Completion is stored as flags in state/social.ts (`quest:<day>:<id>`), so it saves and resets automatically.
import { getItem } from '../items/items.ts';
import { growth } from './growth.ts';
import { hotbar } from './hotbar.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export interface DailyQuest
{
    id: string;
    title: string;
    poster: string;
    item: string;
    count: number;
    gold: number;
    xp: number;
}

export const DAILY_QUEST_COUNT = 3;

export const QUEST_POOL: readonly DailyQuest[] = [
    { id: 'turnips',   title: 'Turnip Harvest',  poster: 'Mali',          item: 'turnip',     count: 3,  gold: 300, xp: 25 },
    { id: 'potatoes',  title: 'Fresh Potatoes',  poster: 'Mali',          item: 'potato',     count: 2,  gold: 380, xp: 30 },
    { id: 'tomatoes',  title: 'Ripe Tomatoes',   poster: 'General Store', item: 'tomato',     count: 2,  gold: 450, xp: 35 },
    { id: 'eggs',      title: 'Farm Eggs',       poster: 'Uncle Kham',    item: 'egg',        count: 3,  gold: 260, xp: 25 },
    { id: 'carp',      title: 'River Carp',      poster: 'Uncle Kham',    item: 'carp',       count: 2,  gold: 140, xp: 25 },
    { id: 'perch',     title: 'Fresh Perch',     poster: 'Mali',          item: 'perch',      count: 2,  gold: 240, xp: 35 },
    { id: 'wood',      title: 'Timber Delivery', poster: 'Blacksmith',    item: 'wood',       count: 10, gold: 180, xp: 25 },
    { id: 'stone',     title: 'Stone Quarry',    poster: 'Blacksmith',    item: 'stone',      count: 10, gold: 160, xp: 25 },
    { id: 'copper',    title: 'Copper Smelt',    poster: 'Blacksmith',    item: 'copper_bar', count: 2,  gold: 340, xp: 45 },
    { id: 'iron',      title: 'Iron Forging',    poster: 'Blacksmith',    item: 'iron_bar',   count: 2,  gold: 650, xp: 60 },
    { id: 'slimes',    title: 'Slime Bounty',    poster: 'Uncle Kham',    item: 'slime_gel',  count: 3,  gold: 220, xp: 45 },
    { id: 'bats',      title: 'Cave Bat Bounty', poster: 'General Store', item: 'bat_wing',   count: 2,  gold: 240, xp: 55 },
];

const flagFor = (day: number, id: string): string => `quest:${day}:${id}`;

/** Deterministically pick `DAILY_QUEST_COUNT` distinct quests for `day`. */
export function questsForDay (day: number): DailyQuest[]
{
    const pool = [...QUEST_POOL];
    const chosen: DailyQuest[] = [];
    let seed = (day * 2654435761) >>> 0;
    for (let i = 0; i < DAILY_QUEST_COUNT && pool.length > 0; i++)
    {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const idx = seed % pool.length;
        chosen.push(pool.splice(idx, 1)[0]);
    }
    return chosen;
}

export const quests = {
    today (day: number): DailyQuest[]
    {
        return questsForDay(day);
    },

    isDone (day: number, id: string): boolean
    {
        return social.hasFlag(flagFor(day, id));
    },

    canTurnIn (day: number, quest: DailyQuest): boolean
    {
        return !this.isDone(day, quest.id) && hotbar.count(quest.item) >= quest.count;
    },

    /** Turn in items for a daily quest; pays gold + XP and marks it complete for today. */
    turnIn (day: number, quest: DailyQuest): { ok: boolean; message: string }
    {
        if (this.isDone(day, quest.id)) { return { ok: false, message: 'Already completed today' }; }
        if (hotbar.count(quest.item) < quest.count)
        {
            const name = getItem(quest.item)?.name ?? quest.item;
            return { ok: false, message: `Need ${quest.count} ${name}` };
        }

        hotbar.remove(quest.item, quest.count);
        wallet.earn(quest.gold);
        growth.gain(quest.xp);
        social.setFlag(flagFor(day, quest.id));
        return { ok: true, message: `Completed! +${quest.gold}g, +${quest.xp} XP` };
    },
};
