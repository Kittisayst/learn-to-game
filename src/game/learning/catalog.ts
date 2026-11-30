// The lessons of this session, in the order they are taken. Filled once the files are loaded. Pure.
import type { Lesson } from './lesson.ts';

let lessons: Lesson[] = [];

export const catalog = {
    get lessons (): readonly Lesson[] { return lessons; },

    set (list: readonly Lesson[])
    {
        lessons = [...list];
    },

    get (id: string): Lesson | undefined
    {
        return lessons.find(lesson => lesson.id === id);
    },
};
