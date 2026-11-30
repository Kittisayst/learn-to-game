// Lesson files come from outside the code: what is accepted, what is refused, and that the shipped ones are good.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { DEFAULT_ROUND, parseIndex, parseLesson } from '../src/game/learning/lesson.ts';

const good = (): Record<string, any> => ({
    id: 'demo',
    subject: 'Demo',
    title: 'A demo',
    reading: [{ heading: 'One', text: 'Read me.' }],
    questions: [
        { id: 'q1', type: 'choice', text: 'Pick', choices: ['a', 'b'], answer: 1, explain: 'Because.' },
        { id: 'q2', type: 'true_false', text: 'Is it?', answer: false, explain: 'No.' },
    ],
});

describe('lesson files', () =>
{
    test('a good lesson is read, with the usual round when it names none', () =>
    {
        const parsed = parseLesson(good());
        assert.ok(parsed.ok);
        assert.deepEqual(parsed.lesson.round, DEFAULT_ROUND);
        assert.equal(parsed.lesson.questions.length, 2);
    });

    test('anything malformed is refused, saying where', () =>
    {
        const broken: [string, (l: Record<string, any>) => void, RegExp][] = [
            ['id', l => { l.id = '../x'; }, /id/],
            ['title', l => { l.title = ''; }, /title/],
            ['reading', l => { l.reading = []; }, /reading/],
            ['questions', l => { l.questions = 'none'; }, /questions/],
            ['answer', l => { l.questions[0].answer = 2; }, /questions\[0\]\.answer/],
            ['choices', l => { l.questions[0].choices = ['only']; }, /choices/],
            ['true_false', l => { l.questions[1].answer = 'no'; }, /true or false/],
            ['type', l => { l.questions[1].type = 'essay'; }, /type/],
            ['explain', l => { delete l.questions[0].explain; }, /explain/],
            ['same ids', l => { l.questions[1].id = 'q1'; }, /differ/],
            ['round', l => { l.round = { size: 0, reviewAtWrong: 3 }; }, /round\.size/],
        ];
        for (const [name, damage, message] of broken)
        {
            const lesson = good();
            damage(lesson);
            const parsed = parseLesson(lesson);
            assert.ok(!parsed.ok, name);
            assert.match(parsed.error, message, name);
        }
        assert.ok(!parseLesson(null).ok);
    });

    test('the index keeps good ids once, in order', () =>
    {
        assert.deepEqual(parseIndex({ lessons: ['b', 'a', 'b', '../x', 7] }), ['b', 'a']);
        assert.deepEqual(parseIndex('nonsense'), []);
    });

    test('every shipped lesson is good and named after its file', () =>
    {
        const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/lessons/${name}.json`, import.meta.url), 'utf8'));
        const ids = parseIndex(read('index'));
        assert.ok(ids.length > 0);
        for (const id of ids)
        {
            const parsed = parseLesson(read(id));
            assert.ok(parsed.ok, `${id}: ${parsed.ok ? '' : parsed.error}`);
            assert.equal(parsed.lesson.id, id);
        }
    });
});
