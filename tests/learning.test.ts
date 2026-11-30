// Studying: rounds, going back to the reading, what answers earn, passing a lesson, and the save.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { catalog } from '../src/game/learning/catalog.ts';
import type { Lesson } from '../src/game/learning/lesson.ts';
import { parseLearning } from '../src/game/learning/rules.ts';
import { energy } from '../src/game/state/energy.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { learning } from '../src/game/state/learning.ts';
import { progress } from '../src/game/state/progress.ts';
import { skills } from '../src/game/state/skills.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { newGame } from './helpers.ts';

const lesson = (id: string, questions = 10): Lesson => ({
    id,
    subject: 'Test',
    title: id,
    round: { size: 5, reviewAtWrong: 3 },
    reading: [{ heading: 'One', text: 'a' }, { heading: 'Two', text: 'b' }],
    questions: Array.from({ length: questions }, (_, i) =>
        ({ id: `q${i}`, type: 'true_false' as const, text: `Question ${i}`, answer: true, explain: 'e' })),
});

const read = (id: string) => { learning.readPage(id, 0); learning.readPage(id, 1); };

/** Answer a whole round, wrong for the first `wrong` of it. */
function round (id: string, wrong = 0, day = 1)
{
    const first = learning.ask(id, day);
    assert.ok(first, 'there is a round');
    let last;
    for (let i = 0; i < first.of; i++)
    {
        learning.ask(id, day);
        last = learning.answer(id, i >= wrong, day);
    }
    return last!;
}

describe('studying a lesson', () =>
{
    beforeEach(() =>
    {
        newGame();
        catalog.set([lesson('one'), lesson('two')]);
    });

    test('the whole reading comes before the first round, and lessons are taken in order', () =>
    {
        assert.equal(learning.status('one', 1), 'unread');
        learning.readPage('one', 0);
        assert.equal(learning.ask('one', 1), null);
        learning.readPage('one', 1);
        assert.equal(learning.status('one', 1), 'ready');

        assert.equal(learning.status('two', 1), 'locked');
        learning.readPage('two', 0);
        assert.deepEqual(learning.of('two').pages, []);
    });

    test('a right answer earns energy, money, a seed and experience', () =>
    {
        read('one');
        energy.restore(50);
        const money = wallet.money;
        const seeds = hotbar.count('turnip_seeds');

        learning.ask('one', 1);
        const result = learning.answer('one', true, 1)!;

        assert.equal(result.correct, true);
        assert.equal(energy.value, 60);
        assert.equal(wallet.money, money + 40);
        assert.equal(hotbar.count('turnip_seeds'), seeds + 1);
        assert.equal(progress.xp, 10);
    });

    test('right after wrong earns half, and no seed', () =>
    {
        catalog.set([lesson('one', 2)]);
        read('one');
        round('one', 1);
        const money = wallet.money;
        const seeds = hotbar.count('turnip_seeds');

        const result = round('one');

        assert.deepEqual({ ...result.earned, bagFull: undefined }, { energy: 0, money: 20, seeds: 0, xp: 5, bagFull: undefined });
        assert.equal(wallet.money, money + 20 + 500); // and the lesson is passed
        assert.equal(hotbar.count('turnip_seeds'), seeds);
    });

    test('a full bag turns the seed into money', () =>
    {
        read('one');
        while (hotbar.add('hoe')) { /* fill every slot */ }
        hotbar.remove('turnip_seeds', 999);
        while (hotbar.add('hoe')) { /* and the one that freed */ }
        const money = wallet.money;

        learning.ask('one', 1);
        const result = learning.answer('one', true, 1)!;

        assert.equal(result.earned!.bagFull, true);
        assert.equal(wallet.money, money + 60);
    });

    test('three wrong in a round send the student back to the reading', () =>
    {
        read('one');
        const result = round('one', 3);

        assert.deepEqual(result.round, { asked: 5, wrong: 3, reread: true });
        assert.equal(learning.status('one', 1), 'reread');
        assert.equal(learning.ask('one', 1), null);
        read('one');
        assert.equal(learning.status('one', 1), 'ready');
    });

    test('two wrong is not enough to go back', () =>
    {
        read('one');
        assert.equal(round('one', 2).round!.reread, false);
        assert.equal(learning.status('one', 1), 'ready');
    });

    test('closing in the middle keeps the round and its wrong answers', () =>
    {
        read('one');
        learning.ask('one', 1);
        learning.answer('one', false, 1);
        learning.ask('one', 1);
        learning.answer('one', false, 1);

        const again = learning.ask('one', 1)!;
        assert.equal(again.number, 3);
        assert.equal(learning.of('one').round!.wrong, 2);
    });

    test('a round asks the unseen first, then those missed', () =>
    {
        read('one');
        round('one', 2);
        assert.equal(learning.ask('one', 1)!.question.id, 'q5');
        for (let i = 0; i < 5; i++) { learning.ask('one', 1); learning.answer('one', true, 1); }
        assert.deepEqual(learning.ask('one', 1)!.question.id, 'q0');
    });

    test('passing gives two skill points and money once, and opens the next', () =>
    {
        read('one');
        const points = skills.totalPoints;
        const level = progress.level;
        round('one');
        const result = round('one');

        assert.equal(result.passed, true);
        assert.equal(skills.totalPoints, points + 2 + (progress.level - level));
        assert.equal(skills.bonusPoints, 2);
        assert.equal(learning.status('two', 1), 'unread');
        assert.equal(round('one').passed, false);
        assert.equal(skills.bonusPoints, 2);
    });

    test('going over a passed lesson gives energy only, each question once a day', () =>
    {
        catalog.set([lesson('one', 2)]);
        read('one');
        round('one');
        energy.restore(10);
        const money = wallet.money;

        round('one', 0, 1);
        assert.equal(energy.value, 20);
        assert.equal(wallet.money, money);
        assert.equal(learning.status('one', 1), 'later');
        assert.equal(learning.status('one', 2), 'review');
    });

    test('the summary counts what the teacher asks about', () =>
    {
        read('one');
        round('one', 2);

        const summary = learning.summary('one')!;
        assert.equal(summary.correct, 3);
        assert.equal(summary.firstTry, 3);
        assert.equal(summary.rounds, 1);
        assert.deepEqual(summary.missed, [{ text: 'Question 0', wrong: 1 }, { text: 'Question 1', wrong: 1 }]);
    });

    test('progress survives a round trip, and junk is dropped', () =>
    {
        read('one');
        learning.ask('one', 1);
        learning.answer('one', false, 1);
        const saved = learning.snapshot();

        assert.deepEqual(parseLearning(JSON.parse(JSON.stringify(saved))), saved);
        assert.deepEqual(parseLearning('x'), {});
        assert.deepEqual(parseLearning({ '../x': {}, one: { pages: [1, 'a', -2, 1], round: { ids: ['q1'], at: 9 }, rounds: -4 } }).one,
            { pages: [1], needsReview: false, questions: {}, round: null, rounds: 0, failedRounds: 0, passed: false });
    });
});
