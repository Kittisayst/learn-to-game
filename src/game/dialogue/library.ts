// Loads every dialogue graph and the English strings (bundled by Vite; not usable from Node).
import type { Graph } from './runner';
import strings from './strings.en.json';

const modules = import.meta.glob(['./*.json', '!./strings.*.json'], { eager: true, import: 'default' });

const GRAPHS: Record<string, Graph> = Object.fromEntries(
    Object.entries(modules).map(([path, graph]) => [path.replace(/^.*\/|\.json$/g, ''), graph as Graph])
);

export function dialogueFor (npc: string): Graph | undefined
{
    return GRAPHS[npc];
}

/** The text for a string id, with {name} placeholders filled in. */
export function line (id: string, values: Record<string, string> = {}): string
{
    const text = (strings as Record<string, string>)[id] ?? id;
    return text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}
