// The wild creatures. Pure data (no Phaser). A new kind is an entry here plus frames "<variant>_<pose>" in
// art/critters.px.js; it needs new code only if it moves in a way none of these do.

export type Habitat = 'tree' | 'flower' | 'water' | 'grass';

/** How it moves and is drawn. */
export type Move = 'bird' | 'butterfly' | 'firefly' | 'cricket' | 'bat';

export interface Species
{
    id: Move;
    name: string;
    move: Move;
    habitat: Habitat;
    /** Around from this time until that one (minutes since midnight). */
    from: number;
    to: number;
    /** Most of them on one map. */
    max: number;
    /** Someone this close (tiles) frightens it; it only settles again once they are `calm` away. */
    scare: number;
    calm: number;
    /** Pixels per second, pottering and fleeing. */
    speed: number;
    fleeSpeed: number;
    /** `leave`: flies off the map. `relocate`: moves to another spot. `hop`: a few leaps, then hides. */
    escape: 'leave' | 'relocate' | 'hop';
    /** Ms before another appears after it is gone. */
    respawn: [number, number];
    variants: string[];
    /** Stays away when it rains. */
    fairWeather?: boolean;
    /** What the net gives you. Kinds without it need something else (not built yet). */
    catch?: { item: string };
}

const HOUR = 60;

export const SPECIES: Species[] = [
    {
        id: 'bird', name: 'Bird', move: 'bird', habitat: 'tree', from: 6 * HOUR, to: 18 * HOUR, max: 4,
        scare: 3, calm: 4.5, speed: 36, fleeSpeed: 85, escape: 'leave', respawn: [20000, 60000],
        variants: ['sparrow', 'bluebird'], fairWeather: true,
    },
    {
        id: 'butterfly', name: 'Butterfly', move: 'butterfly', habitat: 'flower', from: 8 * HOUR, to: 17 * HOUR, max: 5,
        scare: 2, calm: 3.5, speed: 18, fleeSpeed: 52, escape: 'relocate', respawn: [5000, 15000],
        variants: ['orange', 'purple', 'sky'], catch: { item: 'butterfly' }, fairWeather: true,
    },
    {
        id: 'firefly', name: 'Firefly', move: 'firefly', habitat: 'water', from: 19 * HOUR, to: 26 * HOUR, max: 12,
        scare: 1.5, calm: 3, speed: 7, fleeSpeed: 30, escape: 'relocate', respawn: [3000, 10000],
        variants: ['firefly'], catch: { item: 'firefly' },
    },
    {
        id: 'cricket', name: 'Cricket', move: 'cricket', habitat: 'grass', from: 18 * HOUR, to: 26 * HOUR, max: 6,
        scare: 2, calm: 3.5, speed: 40, fleeSpeed: 70, escape: 'hop', respawn: [8000, 20000],
        variants: ['cricket'], catch: { item: 'cricket' },
    },
    {
        id: 'bat', name: 'Bat', move: 'bat', habitat: 'tree', from: 19 * HOUR, to: 26 * HOUR, max: 3,
        scare: 2.5, calm: 4, speed: 44, fleeSpeed: 80, escape: 'relocate', respawn: [10000, 25000],
        variants: ['bat'],
    },
];

export const isAbout = (species: Species, minutes: number, raining = false): boolean =>
    minutes >= species.from && minutes < species.to && !(raining && species.fairWeather);
