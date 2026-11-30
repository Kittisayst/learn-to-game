// The rules of studying a lesson (documented in docs/game/learning.md, which a test keeps in step): which questions a
// round asks, what a right answer is worth and what is kept about the student. Pure: no Phaser, no stores.
import { LESSON_ID, QUESTION_ID, type Lesson, type Question } from './lesson.ts';

export interface Reward
{
    energy: number;
    money: number;
    seeds: number;
    xp: number;
}

export const REWARDS = {
    /** Right the first time it is answered. */
    first: { energy: 10, money: 40, seeds: 1, xp: 10 },
    /** Right after having been wrong. */
    retry: { energy: 5, money: 20, seeds: 0, xp: 5 },
    /** Right again, going over a question already answered (once a day each). */
    review: { energy: 5, money: 0, seeds: 0, xp: 0 },
} as const satisfies Record<string, Reward>;

export const SEED_REWARD = 'turnip_seeds';
/** Paid instead of seeds the bag has no room for. */
export const FULL_BAG_MONEY = 20;
export const PASS_REWARD = { skillPoints: 2, money: 500 } as const;

export interface QuestionRecord
{
    /** Ever answered right. */
    correct: boolean;
    /** Times answered wrong. */
    wrong: number;
    /** The last day it was gone over after having been answered right. */
    reviewDay: number;
}

export interface Round
{
    ids: string[];
    /** How many of them have been answered. */
    at: number;
    wrong: number;
}

export interface LessonProgress
{
    /** Pages of the reading seen since it last had to be read. */
    pages: number[];
    /** Sent back to the reading by a bad round, and not through it yet. */
    needsReview: boolean;
    questions: Record<string, QuestionRecord>;
    /** The round under way. It stays when the screen is closed, so closing can't wipe the wrong answers. */
    round: Round | null;
    rounds: number;
    failedRounds: number;
    passed: boolean;
}

export type Answer = number | boolean;

export const emptyProgress = (): LessonProgress =>
    ({ pages: [], needsReview: false, questions: {}, round: null, rounds: 0, failedRounds: 0, passed: false });

export const hasRead = (lesson: Lesson, progress: LessonProgress): boolean =>
    lesson.reading.every((_, page) => progress.pages.includes(page));

/**
 * The questions of the next round: those never answered right (the ones never seen first), and once there are none,
 * those not yet gone over today.
 */
export function pickRound (lesson: Lesson, progress: LessonProgress, day: number): string[]
{
    const record = (q: Question): QuestionRecord | undefined => progress.questions[q.id];
    const open = lesson.questions.filter(q => !record(q)?.correct);
    const pool = open.length > 0
        ? [...open.filter(q => !record(q)), ...open.filter(q => record(q))]
        : lesson.questions.filter(q => record(q)!.reviewDay !== day);

    return pool.slice(0, lesson.round.size).map(q => q.id);
}

export const isRight = (question: Question, answer: Answer): boolean => question.answer === answer;

/** What a right answer is worth, judged on what was known before it. */
export function rewardFor (before: QuestionRecord | undefined): Reward
{
    if (before?.correct) { return REWARDS.review; }
    return before && before.wrong > 0 ? REWARDS.retry : REWARDS.first;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const count = (value: unknown): number => (Number.isInteger(value) && (value as number) >= 0 ? value as number : 0);

function parseRound (value: unknown): Round | null
{
    if (!isObject(value) || !Array.isArray(value.ids)) { return null; }

    const ids = value.ids.filter((id): id is string => typeof id === 'string' && QUESTION_ID.test(id));
    const at = count(value.at);
    return at < ids.length ? { ids, at, wrong: Math.min(count(value.wrong), at) } : null;
}

/** What a save holds about the lessons, as untrusted data. Lessons not loaded now are kept. */
export function parseLearning (value: unknown): Record<string, LessonProgress>
{
    if (!isObject(value)) { return {}; }

    const lessons = Object.entries(value).filter(([id, entry]) => LESSON_ID.test(id) && isObject(entry));
    return Object.fromEntries(lessons.map(([id, entry]) =>
    {
        const saved = entry as Record<string, unknown>;
        const questions = Object.entries(isObject(saved.questions) ? saved.questions : {})
            .filter(([qid, q]) => QUESTION_ID.test(qid) && isObject(q))
            .map(([qid, q]) =>
            {
                const record = q as Record<string, unknown>;
                return [qid, { correct: record.correct === true, wrong: count(record.wrong), reviewDay: count(record.reviewDay) }];
            });

        return [id, {
            pages: Array.isArray(saved.pages) ? [...new Set(saved.pages.filter(p => Number.isInteger(p) && p >= 0))] as number[] : [],
            needsReview: saved.needsReview === true,
            questions: Object.fromEntries(questions),
            round: parseRound(saved.round),
            rounds: count(saved.rounds),
            failedRounds: count(saved.failedRounds),
            passed: saved.passed === true,
        }];
    }));
}
