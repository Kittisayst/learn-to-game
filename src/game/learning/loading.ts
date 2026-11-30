// Fetching the lesson files when the game starts. A file that is missing or malformed is skipped, with the reason in
// the console: one bad lesson must not stop the game.
import type { Scene } from 'phaser';
import { catalog } from './catalog';
import { parseIndex, parseLesson, type Lesson } from './lesson';

const INDEX = 'lesson-index';
const keyFor = (id: string): string => `lesson:${id}`;

export function queueLessons (scene: Scene)
{
    scene.load.json(INDEX, 'lessons/index.json');
    // The index says which other files to fetch; the loader takes them in the same run.
    scene.load.once(`filecomplete-json-${INDEX}`, () =>
    {
        for (const id of parseIndex(scene.cache.json.get(INDEX))) { scene.load.json(keyFor(id), `lessons/${id}.json`); }
    });
}

export function loadLessons (scene: Scene)
{
    const lessons: Lesson[] = [];
    for (const id of parseIndex(scene.cache.json.get(INDEX)))
    {
        const parsed = parseLesson(scene.cache.json.get(keyFor(id)));
        if (!parsed.ok) { console.warn(`Lesson "${id}" skipped: ${parsed.error}`); }
        else if (parsed.lesson.id !== id) { console.warn(`Lesson "${id}" skipped: its id is "${parsed.lesson.id}"`); }
        else { lessons.push(parsed.lesson); }
    }
    catalog.set(lessons);
}
