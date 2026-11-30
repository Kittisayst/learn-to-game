// What the student has read and answered, and handing out what that earns. The rules are in learning/rules.ts.
// Pure: no Phaser, no React.
import { catalog } from '../learning/catalog.ts';
import type { Question } from '../learning/lesson.ts';
import {
    emptyProgress,
    FULL_BAG_MONEY,
    hasRead,
    isRight,
    PASS_REWARD,
    pickRound,
    rewardFor,
    SEED_REWARD,
    type Answer,
    type LessonProgress,
    type Reward,
} from '../learning/rules.ts';
import { energy } from './energy.ts';
import { growth } from './growth.ts';
import { hotbar } from './hotbar.ts';
import { skills } from './skills.ts';
import { wallet } from './wallet.ts';

/**
 * Where a lesson stands: `locked` until the one before is passed; `unread` or `reread` until the whole reading has
 * been seen; `ready` for a round; `review` once passed; `later` when everything has been gone over today.
 */
export type Status = 'locked' | 'unread' | 'reread' | 'ready' | 'review' | 'later';

export interface Earned extends Reward
{
    /** The seeds did not fit and were paid for. */
    bagFull: boolean;
}

export interface AnswerResult
{
    correct: boolean;
    explain: string;
    /** Null for a wrong answer. */
    earned: Earned | null;
    /** Set on the last answer of a round. */
    round: { asked: number; wrong: number; reread: boolean } | null;
    /** This answer passed the lesson. */
    passed: boolean;
}

export interface Summary
{
    questions: number;
    correct: number;
    firstTry: number;
    rounds: number;
    failedRounds: number;
    passed: boolean;
    /** The questions ever answered wrong. */
    missed: { text: string; wrong: number }[];
}

let lessons: Record<string, LessonProgress> = {};

const of = (id: string): LessonProgress => lessons[id] ?? emptyProgress();

function keep (id: string): LessonProgress
{
    return lessons[id] ?? (lessons[id] = emptyProgress());
}

/** The question the round is at. A question since taken out of the lesson file is passed over. */
function currentQuestion (id: string): Question | undefined
{
    const lesson = catalog.get(id);
    const progress = lessons[id];
    if (!lesson || !progress) { return undefined; }

    while (progress.round)
    {
        const question = lesson.questions.find(q => q.id === progress.round!.ids[progress.round!.at]);
        if (question) { return question; }
        progress.round.at++;
        if (progress.round.at >= progress.round.ids.length) { progress.round = null; }
    }
    return undefined;
}

function give (reward: Reward): Earned
{
    growth.gain(reward.xp);
    const earned: Earned = { ...reward, energy: energy.restoreBy(reward.energy), bagFull: false };
    if (reward.seeds > 0 && !hotbar.add(SEED_REWARD, reward.seeds))
    {
        earned.seeds = 0;
        earned.money += FULL_BAG_MONEY;
        earned.bagFull = true;
    }
    wallet.earn(earned.money);
    return earned;
}

export const learning = {
    of (id: string): Readonly<LessonProgress> { return of(id); },

    /** Lessons are taken in the order of the index. */
    isUnlocked (id: string): boolean
    {
        const at = catalog.lessons.findIndex(lesson => lesson.id === id);
        return at === 0 || (at > 0 && of(catalog.lessons[at - 1].id).passed);
    },

    status (id: string, day: number): Status
    {
        const lesson = catalog.get(id);
        if (!lesson || !this.isUnlocked(id)) { return 'locked'; }

        const progress = of(id);
        if (progress.round && currentQuestion(id)) { return 'ready'; }
        if (!hasRead(lesson, progress)) { return progress.needsReview ? 'reread' : 'unread'; }
        if (pickRound(lesson, progress, day).length === 0) { return 'later'; }
        return progress.passed ? 'review' : 'ready';
    },

    /** The student has seen a page of the reading. */
    readPage (id: string, page: number)
    {
        const lesson = catalog.get(id);
        if (!lesson || !this.isUnlocked(id) || page < 0 || page >= lesson.reading.length) { return; }

        const progress = keep(id);
        if (!progress.pages.includes(page)) { progress.pages.push(page); }
        if (hasRead(lesson, progress)) { progress.needsReview = false; }
    },

    /** The question to answer now, starting a round if none is under way. Null when there is nothing to ask. */
    ask (id: string, day: number): { question: Question; number: number; of: number } | null
    {
        const lesson = catalog.get(id);
        const status = this.status(id, day);
        if (!lesson || (status !== 'ready' && status !== 'review')) { return null; }

        const progress = keep(id);
        if (!currentQuestion(id)) { progress.round = { ids: pickRound(lesson, progress, day), at: 0, wrong: 0 }; }

        const question = currentQuestion(id);
        return question ? { question, number: progress.round!.at + 1, of: progress.round!.ids.length } : null;
    },

    /** Answer the question the round is at. */
    answer (id: string, answer: Answer, day: number): AnswerResult | null
    {
        const lesson = catalog.get(id);
        const question = currentQuestion(id);
        if (!lesson || !question) { return null; }

        const progress = keep(id);
        const round = progress.round!;
        const before = progress.questions[question.id];
        const correct = isRight(question, answer);
        progress.questions[question.id] = {
            correct: correct || (before?.correct ?? false),
            wrong: (before?.wrong ?? 0) + (correct ? 0 : 1),
            reviewDay: before?.correct ? day : before?.reviewDay ?? 0,
        };
        const earned = correct ? give(rewardFor(before)) : null;

        round.at++;
        round.wrong += correct ? 0 : 1;
        let finished: AnswerResult['round'] = null;
        if (round.at >= round.ids.length)
        {
            const reread = round.wrong >= lesson.round.reviewAtWrong;
            finished = { asked: round.ids.length, wrong: round.wrong, reread };
            progress.rounds++;
            progress.round = null;
            if (reread)
            {
                progress.failedRounds++;
                progress.needsReview = true;
                progress.pages = [];
            }
        }

        const passed = !progress.passed && lesson.questions.every(q => progress.questions[q.id]?.correct);
        if (passed)
        {
            progress.passed = true;
            for (let point = 1; point <= PASS_REWARD.skillPoints; point++) { skills.awardMilestone(`lesson:${id}:${point}`); }
            wallet.earn(PASS_REWARD.money);
        }

        return { correct, explain: question.explain, earned, round: finished, passed };
    },

    summary (id: string): Summary | null
    {
        const lesson = catalog.get(id);
        if (!lesson) { return null; }

        const progress = of(id);
        const records = lesson.questions.map(q => ({ question: q, record: progress.questions[q.id] }));
        return {
            questions: lesson.questions.length,
            correct: records.filter(r => r.record?.correct).length,
            firstTry: records.filter(r => r.record?.correct && r.record.wrong === 0).length,
            rounds: progress.rounds,
            failedRounds: progress.failedRounds,
            passed: progress.passed,
            missed: records.filter(r => (r.record?.wrong ?? 0) > 0)
                .map(r => ({ text: r.question.text, wrong: r.record!.wrong })),
        };
    },

    snapshot (): Record<string, LessonProgress>
    {
        return structuredClone(lessons);
    },

    restore (saved: Record<string, LessonProgress>)
    {
        lessons = structuredClone(saved);
    },

    reset ()
    {
        lessons = {};
    },
};
