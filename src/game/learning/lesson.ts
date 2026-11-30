// A lesson as written in public/lessons/<id>.json (docs/adr/0006). The file is untrusted: someone outside the project
// may write it, so every value is checked here before the game uses it. Pure: no Phaser, no React.

export interface ReadingPage
{
    heading: string;
    text: string;
}

interface QuestionBase
{
    id: string;
    text: string;
    /** Shown after answering, right or wrong. */
    explain: string;
}

export type Question =
    | (QuestionBase & { type: 'choice'; choices: string[]; answer: number })
    | (QuestionBase & { type: 'true_false'; answer: boolean });

export interface RoundRules
{
    /** Questions asked in one go. */
    size: number;
    /** This many wrong answers in a round send the student back to the reading. */
    reviewAtWrong: number;
}

export interface Lesson
{
    id: string;
    subject: string;
    title: string;
    round: RoundRules;
    reading: ReadingPage[];
    questions: Question[];
}

export const DEFAULT_ROUND: RoundRules = { size: 5, reviewAtWrong: 3 };

export type Parsed = { ok: true; lesson: Lesson } | { ok: false; error: string };

/** Lesson ids name files and save entries. */
export const LESSON_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const QUESTION_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;

const MAX_TITLE = 100;
const MAX_TEXT = 4000;
const MAX_PAGES = 40;
const MAX_QUESTIONS = 200;
const MAX_ROUND = 20;

class Bad extends Error {}

function fail (what: string): never
{
    throw new Bad(what);
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function object (value: unknown, where: string): Record<string, unknown>
{
    return isObject(value) ? value : fail(`${where} must be an object`);
}

function list (value: unknown, where: string, min: number, max: number): unknown[]
{
    return Array.isArray(value) && value.length >= min && value.length <= max
        ? value
        : fail(`${where} must be a list of ${min} to ${max}`);
}

function text (value: unknown, where: string, max = MAX_TEXT): string
{
    return typeof value === 'string' && value.trim() !== '' && value.length <= max
        ? value
        : fail(`${where} must be text of 1 to ${max} characters`);
}

function whole (value: unknown, where: string, min: number, max: number): number
{
    return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
        ? value as number
        : fail(`${where} must be a whole number from ${min} to ${max}`);
}

function parseRound (value: unknown): RoundRules
{
    if (value === undefined) { return { ...DEFAULT_ROUND }; }

    const round = object(value, 'round');
    const size = whole(round.size, 'round.size', 1, MAX_ROUND);
    return { size, reviewAtWrong: whole(round.reviewAtWrong, 'round.reviewAtWrong', 1, MAX_ROUND) };
}

function parsePage (value: unknown, where: string): ReadingPage
{
    const page = object(value, where);
    return { heading: text(page.heading, `${where}.heading`, MAX_TITLE), text: text(page.text, `${where}.text`) };
}

function parseQuestion (value: unknown, where: string): Question
{
    const q = object(value, where);
    const id = typeof q.id === 'string' && QUESTION_ID.test(q.id) ? q.id : fail(`${where}.id must be letters, digits, - or _`);
    const base = { id, text: text(q.text, `${where}.text`), explain: text(q.explain, `${where}.explain`) };

    if (q.type === 'true_false')
    {
        const answer = typeof q.answer === 'boolean' ? q.answer : fail(`${where}.answer must be true or false`);
        return { ...base, type: 'true_false', answer };
    }
    if (q.type === 'choice')
    {
        const choices = list(q.choices, `${where}.choices`, 2, 4).map((c, i) => text(c, `${where}.choices[${i}]`, 300));
        return { ...base, type: 'choice', choices, answer: whole(q.answer, `${where}.answer`, 0, choices.length - 1) };
    }
    return fail(`${where}.type must be "choice" or "true_false"`);
}

export function parseLesson (value: unknown): Parsed
{
    try
    {
        const json = object(value, 'lesson');
        const id = typeof json.id === 'string' && LESSON_ID.test(json.id)
            ? json.id
            : fail('id must be lower-case letters, digits or -');
        const questions = list(json.questions, 'questions', 1, MAX_QUESTIONS)
            .map((q, i) => parseQuestion(q, `questions[${i}]`));
        if (new Set(questions.map(q => q.id)).size !== questions.length) { fail('question ids must differ'); }

        return {
            ok: true,
            lesson: {
                id,
                subject: text(json.subject, 'subject', MAX_TITLE),
                title: text(json.title, 'title', MAX_TITLE),
                round: parseRound(json.round),
                reading: list(json.reading, 'reading', 1, MAX_PAGES).map((p, i) => parsePage(p, `reading[${i}]`)),
                questions,
            },
        };
    }
    catch (error)
    {
        if (error instanceof Bad) { return { ok: false, error: error.message }; }
        throw error;
    }
}

/** public/lessons/index.json: which lessons there are, in the order they are taken. */
export function parseIndex (value: unknown): string[]
{
    if (!isObject(value) || !Array.isArray(value.lessons)) { return []; }

    const ids = value.lessons.filter((id): id is string => typeof id === 'string' && LESSON_ID.test(id));
    return [...new Set(ids)];
}
