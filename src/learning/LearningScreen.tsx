// The lesson screens drawn over the paused game (docs/adr/0007): the shelf, the reading, the quiz and the results.
// They only show and pass on answers; the rules are in game/state/learning.ts.
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../game/audio/sfx';
import { GameEvent } from '../game/config';
import { EventBus } from '../game/EventBus';
import { catalog } from '../game/learning/catalog';
import type { Lesson, Question } from '../game/learning/lesson';
import { learning, type AnswerResult, type Status } from '../game/state/learning';

export interface LearningRequest
{
    /** `shelf` is the library's bookshelf, `quiz` is asking the librarian, `summary` is the results. */
    view: 'shelf' | 'quiz' | 'summary';
    day: number;
}

type Screen =
    | { kind: 'shelf' }
    | { kind: 'quizzes' }
    | { kind: 'summary' }
    | { kind: 'read'; id: string }
    | { kind: 'quiz'; id: string };

const HOME: Record<LearningRequest['view'], Screen> = {
    shelf: { kind: 'shelf' },
    quiz: { kind: 'quizzes' },
    summary: { kind: 'summary' },
};

const STATUS_TEXT: Record<Status, string> = {
    locked: 'Pass the lesson before it first',
    unread: 'Read it at the library first',
    reread: 'Too many wrong answers: read it again at the library',
    ready: 'Ready for a quiz',
    review: 'Passed: go over it for energy',
    later: 'All gone over today',
};

/** Keys the screen in front wants; Escape is handled here. */
type KeyHandler = (key: string) => void;

export function LearningScreen ()
{
    const [request, setRequest] = useState<LearningRequest | null>(null);
    const [screen, setScreen] = useState<Screen>({ kind: 'shelf' });
    const keys = useRef<KeyHandler>(() => {});

    useEffect(() =>
    {
        const open = (next: LearningRequest) => { setRequest(next); setScreen(HOME[next.view]); };
        const stop = () => setRequest(null);
        EventBus.on(GameEvent.OpenLearning, open);
        EventBus.on(GameEvent.CloseLearning, stop);
        return () =>
        {
            EventBus.off(GameEvent.OpenLearning, open);
            EventBus.off(GameEvent.CloseLearning, stop);
        };
    }, []);

    const close = (then?: 'almanac') =>
    {
        setRequest(null);
        EventBus.emit(GameEvent.LearningClosed, then);
    };
    const home = request ? HOME[request.view] : screen;
    const back = () => (screen.kind === home.kind ? close() : setScreen(home));

    // While a screen is up the keyboard is its own: the game must not hear these presses.
    useEffect(() =>
    {
        if (!request) { return; }

        const onKey = (event: KeyboardEvent) =>
        {
            if (event.key === 'F2' || (event.target as Element | null)?.closest?.('.debug-panel')) { return; }

            event.stopPropagation();
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); }
            if (event.repeat) { return; }

            if (event.key === 'Escape') { back(); }
            else if (request.view === 'summary' && event.key.toLowerCase() === 'l') { close(); }
            else { keys.current(event.key); }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    });

    if (!request) { return null; }

    keys.current = () => {};
    const day = request.day;
    const lesson = screen.kind === 'read' || screen.kind === 'quiz' ? catalog.get(screen.id) : undefined;

    // Clicks stay here too: the game also listens outside its canvas.
    const keep = (event: { stopPropagation: () => void }) => event.stopPropagation();

    return (
        <div className="lesson-screen" onMouseDown={keep} onMouseUp={keep} onTouchStart={keep} onTouchEnd={keep}>
            <div className="lesson-panel">
                {screen.kind === 'shelf' && (
                    <Panel title="Lesson Shelf" onClose={() => close()}>
                        <Lessons day={day} action={(entry, status) => (
                            <button disabled={status === 'locked'} onClick={() => setScreen({ kind: 'read', id: entry.id })}>Read</button>
                        )} />
                        <footer>
                            <button onClick={() => setScreen({ kind: 'summary' })}>My results</button>
                            <button onClick={() => close('almanac')}>Town Almanac</button>
                        </footer>
                    </Panel>
                )}
                {screen.kind === 'quizzes' && (
                    <Panel title="Which lesson shall I ask you about?" onClose={() => close()}>
                        <Lessons day={day} action={(entry, status) => (
                            <button disabled={status !== 'ready' && status !== 'review'} onClick={() => setScreen({ kind: 'quiz', id: entry.id })}>
                                {learning.of(entry.id).round ? 'Continue' : 'Start'}
                            </button>
                        )} />
                    </Panel>
                )}
                {screen.kind === 'summary' && (
                    <Panel title="My results" onClose={back}>
                        <Results />
                    </Panel>
                )}
                {screen.kind === 'read' && lesson && <Reading key={lesson.id} lesson={lesson} keys={keys} onDone={back} />}
                {screen.kind === 'quiz' && lesson && <Quiz key={lesson.id} lesson={lesson} day={day} keys={keys} onDone={back} />}
            </div>
        </div>
    );
}

function Panel ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode })
{
    return (
        <>
            <header>
                <h2>{title}</h2>
                <button aria-label="Close" onClick={onClose}>×</button>
            </header>
            {children}
        </>
    );
}

function Lessons ({ day, action }: { day: number; action: (lesson: Lesson, status: Status) => ReactNode })
{
    if (catalog.lessons.length === 0) { return <p>No lessons are available.</p>; }

    return (
        <ul className="lesson-list">
            {catalog.lessons.map(lesson =>
            {
                const status = learning.status(lesson.id, day);
                return (
                    <li key={lesson.id}>
                        <div>
                            <strong>{lesson.title}</strong>
                            <small>{lesson.subject} · {STATUS_TEXT[status]}</small>
                        </div>
                        {action(lesson, status)}
                    </li>
                );
            })}
        </ul>
    );
}

function Reading ({ lesson, keys, onDone }: { lesson: Lesson; keys: { current: KeyHandler }; onDone: () => void })
{
    const [page, setPage] = useState(0);
    const last = lesson.reading.length - 1;
    const { heading, text } = lesson.reading[page];

    // Seeing a page is reading it.
    useEffect(() => { learning.readPage(lesson.id, page); }, [lesson.id, page]);

    const turn = (step: number) =>
    {
        const next = Math.max(0, Math.min(last, page + step));
        if (next !== page) { sfx.play('select'); setPage(next); }
    };
    keys.current = key =>
    {
        if (key === 'ArrowRight') { turn(1); }
        else if (key === 'ArrowLeft') { turn(-1); }
    };

    return (
        <Panel title={lesson.title} onClose={onDone}>
            <article>
                <h3>{heading}</h3>
                <p>{text}</p>
            </article>
            <footer>
                <button disabled={page === 0} onClick={() => turn(-1)}>Back</button>
                <span>Page {page + 1} of {last + 1}</span>
                {page < last
                    ? <button onClick={() => turn(1)}>Next page</button>
                    : <button onClick={onDone}>Finish reading</button>}
            </footer>
        </Panel>
    );
}

/** The choices in a shuffled order, so the place of the right one can't be remembered instead of the answer. */
function shuffled (question: Question): { label: string; value: number | boolean }[]
{
    if (question.type === 'true_false') { return [{ label: 'True', value: true }, { label: 'False', value: false }]; }

    const options = question.choices.map((label, value) => ({ label, value }));
    for (let i = options.length - 1; i > 0; i--)
    {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
    }
    return options;
}

function nextQuestion (id: string, day: number)
{
    const asked = learning.ask(id, day);
    return asked ? { ...asked, options: shuffled(asked.question) } : null;
}

function Quiz ({ lesson, day, keys, onDone }: { lesson: Lesson; day: number; keys: { current: KeyHandler }; onDone: () => void })
{
    const [asked, setAsked] = useState(() => nextQuestion(lesson.id, day));
    const [picked, setPicked] = useState<{ value: number | boolean; result: AnswerResult } | null>(null);
    const [finished, setFinished] = useState<AnswerResult | null>(null);
    const [, redraw] = useReducer((n: number) => n + 1, 0);

    const answer = (value: number | boolean) =>
    {
        if (picked) { return; }
        const result = learning.answer(lesson.id, value, day);
        if (!result) { return; }

        sfx.play(result.passed ? 'levelup' : result.correct ? 'coin' : 'deny');
        setPicked({ value, result });
    };

    const proceed = () =>
    {
        if (!picked) { return; }
        if (picked.result.round) { setFinished(picked.result); }
        else { setAsked(nextQuestion(lesson.id, day)); }
        setPicked(null);
    };

    const again = () =>
    {
        setFinished(null);
        setAsked(nextQuestion(lesson.id, day));
        redraw();
    };

    keys.current = key =>
    {
        if (finished) { return; }
        if (picked) { if (key === 'Enter' || key === ' ') { proceed(); } return; }

        const option = asked?.options[Number(key) - 1];
        if (option) { answer(option.value); }
    };

    if (finished?.round)
    {
        const { asked: total, wrong, reread } = finished.round;
        const status = learning.status(lesson.id, day);
        return (
            <Panel title={lesson.title} onClose={onDone}>
                <h3>Round over: {total - wrong} of {total} right</h3>
                {finished.passed && <p className="good">Lesson passed! +2 skill points and +500g.</p>}
                {reread && <p className="bad">{wrong} wrong. Read the lesson again at the library before the next round.</p>}
                <footer>
                    {!reread && (status === 'ready' || status === 'review') && <button onClick={again}>Another round</button>}
                    <button onClick={onDone}>Done</button>
                </footer>
            </Panel>
        );
    }

    if (!asked)
    {
        return (
            <Panel title={lesson.title} onClose={onDone}>
                <p>{STATUS_TEXT[learning.status(lesson.id, day)]}</p>
                <footer><button onClick={onDone}>Done</button></footer>
            </Panel>
        );
    }

    const { question, number, options } = asked;
    return (
        <Panel title={lesson.title} onClose={onDone}>
            <small>Question {number} of {asked.of}</small>
            <h3>{question.text}</h3>
            <ol className="lesson-options">
                {options.map(option =>
                {
                    const mark = !picked ? ''
                        : option.value === question.answer ? 'good'
                            : option.value === picked.value ? 'bad' : '';
                    return (
                        <li key={String(option.value)}>
                            <button className={mark} disabled={!!picked} onClick={() => answer(option.value)}>{option.label}</button>
                        </li>
                    );
                })}
            </ol>
            {picked && (
                <>
                    <p className={picked.result.correct ? 'good' : 'bad'}>
                        {picked.result.correct ? 'Correct! ' : 'Not quite. '}{picked.result.explain}
                    </p>
                    {picked.result.earned && <p className="earned">{earnedText(picked.result)}</p>}
                    <footer><button onClick={proceed}>Continue (Enter)</button></footer>
                </>
            )}
        </Panel>
    );
}

function earnedText ({ earned }: AnswerResult): string
{
    if (!earned) { return ''; }

    const parts = [
        earned.energy > 0 ? `+${earned.energy} energy` : '',
        earned.money > 0 ? `+${earned.money}g` : '',
        earned.seeds > 0 ? `+${earned.seeds} turnip seed` : '',
        earned.xp > 0 ? `+${earned.xp} XP` : '',
    ].filter(Boolean);
    return (parts.join(' · ') || 'Your energy is already full') + (earned.bagFull ? ' (bag full: seed paid in gold)' : '');
}

function Results ()
{
    return (
        <>
            {catalog.lessons.map(lesson =>
            {
                const s = learning.summary(lesson.id)!;
                return (
                    <section key={lesson.id} className="lesson-result">
                        <h3>{lesson.title}{s.passed ? ' ✓ passed' : ''}</h3>
                        <p>
                            Right: {s.correct} of {s.questions} · Right first time: {s.firstTry} · Rounds: {s.rounds}
                            {' '}· Rounds sent back to reading: {s.failedRounds}
                        </p>
                        {s.missed.length > 0 && (
                            <ul>
                                {s.missed.map(m => <li key={m.text}>{m.text} <small>(wrong {m.wrong}×)</small></li>)}
                            </ul>
                        )}
                    </section>
                );
            })}
        </>
    );
}
