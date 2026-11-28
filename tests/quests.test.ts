// Daily village notice-board quests: deterministic daily selection, turn-in, and save persistence.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { getItem } from '../src/game/items/items.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { progress } from '../src/game/state/progress.ts';
import { DAILY_QUEST_COUNT, QUEST_POOL, quests, questsForDay } from '../src/game/state/quests.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { newGame } from './helpers.ts';

describe('daily quests', () =>
{
    beforeEach(newGame);

    test('every quest asks for a real item and each day picks distinct quests deterministically', () =>
    {
        for (const q of QUEST_POOL) { assert.ok(getItem(q.item), q.item); }

        const day1a = questsForDay(1);
        const day1b = questsForDay(1);
        assert.equal(day1a.length, DAILY_QUEST_COUNT);
        assert.deepEqual(day1a.map(q => q.id), day1b.map(q => q.id));
        assert.equal(new Set(day1a.map(q => q.id)).size, DAILY_QUEST_COUNT);
    });

    test('turning in a quest takes items, awards gold and XP, and blocks repeat turn-in the same day', () =>
    {
        const [quest] = quests.today(1);
        assert.equal(quests.turnIn(1, quest).ok, false);

        const startMoney = wallet.money;
        const startXp = progress.xp;
        hotbar.add(quest.item, quest.count);

        const res = quests.turnIn(1, quest);
        assert.equal(res.ok, true);
        assert.equal(hotbar.count(quest.item), 0);
        assert.equal(wallet.money, startMoney + quest.gold);
        assert.equal(progress.xp, startXp + quest.xp);
        assert.equal(quests.isDone(1, quest.id), true);

        // Cannot turn in twice on the same day even with more items.
        hotbar.add(quest.item, quest.count);
        assert.equal(quests.turnIn(1, quest).ok, false);
        assert.equal(quests.isDone(2, quest.id), false);
    });
});
