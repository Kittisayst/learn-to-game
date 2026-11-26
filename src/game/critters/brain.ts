// What one creature does: rest, potter about, flee whoever comes close, vanish and turn up again.
// Pure (no Phaser) so it can be tested under Node. x,y is the spot on the ground below it (world px);
// z is how high above that it is.
import type { Species } from './species.ts';

const TILE = 16;
/** How long a creature that leaves takes to get out of sight. */
const LEAVE_MS = 2200;
const HOPS = 3;

export interface Spot { x: number; y: number; z: number }
export interface Point { x: number; y: number }
/** Someone creatures fear. `scale` shrinks how near they must be to matter (0.5 = sneaking). */
export interface Threat extends Point { scale?: number }

/** `stay` on a goal means it becomes the creature's home. */
interface Goal extends Spot { stay?: boolean }

export interface Critter
{
    mode: 'rest' | 'move' | 'flee' | 'gone';
    x: number;
    y: number;
    z: number;
    /** The habitat spot it belongs to just now. */
    home: Spot;
    goal: Goal | null;
    /** Rest left, flight left or time until it returns, in ms. */
    timer: number;
    /** Hops left when hopping away. */
    hops: number;
    /** Where it started the current move, for hop arcs. */
    from: Spot;
    /** Heading of a creature that is leaving. */
    away: Point;
}

export interface Surroundings
{
    /** The habitat spots of its kind that exist now. */
    spots: Spot[];
    /** Whoever frightens creatures: the player and villagers. */
    threats: Threat[];
    /** It is this kind's time of day. */
    active: boolean;
    /** Spots off screen, preferred when turning up. */
    unseen?: (spot: Spot) => boolean;
    random?: () => number;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Distance to the nearest threat as the creature feels it: a quiet one seems farther off. */
export const nearestThreat = (at: Point, threats: Threat[]): number =>
    threats.reduce((best, threat) => Math.min(best, distance(at, threat) / (threat.scale ?? 1)), Infinity);

/** It hasn't noticed anything: a net can still get it. */
export const isCalm = (critter: Critter): boolean => critter.mode === 'rest' || critter.mode === 'move';

const between = (low: number, high: number, random: () => number) => low + random() * (high - low);
const pick = <T>(list: T[], random: () => number): T => list[Math.floor(random() * list.length)];

function restTime (species: Species, random: () => number): number
{
    if (species.move === 'bat') { return between(1500, 6000, random); }
    if (species.move === 'firefly') { return between(100, 900, random); }
    if (species.move === 'butterfly') { return between(2000, 6000, random); }
    return between(800, 3500, random);
}

/** Somewhere for a new one to appear: nobody close, out of view if possible. Null if there is nowhere. */
export function turnUp (species: Species, around: Surroundings): Critter | null
{
    const random = around.random ?? Math.random;
    const safe = around.spots.filter(spot => nearestThreat(spot, around.threats) >= species.calm * TILE);
    const unseen = around.unseen ? safe.filter(around.unseen) : [];
    const choices = unseen.length > 0 ? unseen : safe;
    if (choices.length === 0) { return null; }

    const home = pick(choices, random);
    return {
        mode: 'rest', x: home.x, y: home.y, z: home.z, home, goal: null,
        timer: restTime(species, random), hops: 0, from: home, away: { x: 0, y: 0 },
    };
}

/** Advance one creature by `ms`. */
export function stepCritter (critter: Critter, species: Species, around: Surroundings, ms: number)
{
    const random = around.random ?? Math.random;

    if (critter.mode === 'gone')
    {
        critter.timer -= ms;
        if (critter.timer > 0 || !around.active) { return; }

        const fresh = turnUp(species, around);
        if (fresh) { Object.assign(critter, fresh); }
        else { critter.timer = 2000; }
        return;
    }

    // Its hours are over: off it goes, however it normally escapes.
    if (!around.active && !(critter.mode === 'flee' && critter.goal === null))
    {
        leave(critter, around, random);
    }

    const threatened = nearestThreat(critter, around.threats) < species.scare * TILE;
    const homeless = !around.spots.some(spot => distance(spot, critter.home) < 4);
    if (critter.mode !== 'flee' && (threatened || homeless)) { flee(critter, species, around, random); }

    switch (critter.mode as Critter['mode'])
    {
        case 'rest':
            critter.timer -= ms;
            if (critter.timer <= 0) { wander(critter, species, around, random); }
            break;

        case 'move':
            if (travel(critter, species.speed, species.move === 'cricket', ms)) { settle(critter, species, random); }
            break;

        case 'flee':
            if (!critter.goal) // leaving the map
            {
                critter.x += critter.away.x * species.fleeSpeed * ms / 1000;
                critter.y += critter.away.y * species.fleeSpeed * ms / 1000;
                critter.z += 38 * ms / 1000;
                critter.timer -= ms;
                if (critter.timer <= 0) { vanish(critter, species, random); }
            }
            else if (travel(critter, species.fleeSpeed, species.escape === 'hop', ms))
            {
                if (species.escape === 'hop')
                {
                    critter.hops--;
                    if (critter.hops <= 0) { vanish(critter, species, random); }
                    else { hopAway(critter, around, random); }
                }
                else if (nearestThreat(critter, around.threats) < species.calm * TILE && around.spots.length > 1)
                {
                    flee(critter, species, around, random); // still too close
                }
                else { settle(critter, species, random); }
            }
            break;
    }
}

/** Gone from the world for a while: flown off, hidden or caught. */
export function vanish (critter: Critter, species: Species, random: () => number = Math.random)
{
    critter.mode = 'gone';
    critter.goal = null;
    critter.timer = between(...species.respawn, random);
}

function leave (critter: Critter, around: Surroundings, random: () => number)
{
    const threat = [...around.threats].sort((a, b) => distance(a, critter) - distance(b, critter))[0];
    const angle = threat ? Math.atan2(critter.y - threat.y, critter.x - threat.x) : random() * Math.PI * 2;

    critter.mode = 'flee';
    critter.goal = null;
    critter.away = { x: Math.cos(angle), y: Math.sin(angle) * 0.5 };
    critter.timer = LEAVE_MS;
}

function flee (critter: Critter, species: Species, around: Surroundings, random: () => number)
{
    if (species.escape === 'leave') { leave(critter, around, random); return; }

    critter.mode = 'flee';
    if (species.escape === 'hop')
    {
        critter.hops = HOPS;
        hopAway(critter, around, random);
        return;
    }

    // The spots farthest from everyone, with a little chance in which.
    const best = around.spots
        .filter(spot => distance(spot, critter.home) >= 4)
        .sort((a, b) => nearestThreat(b, around.threats) - nearestThreat(a, around.threats))
        .slice(0, 3);
    if (best.length === 0) { leave(critter, around, random); return; }

    head(critter, { ...pick(best, random), stay: true });
}

/** One leap to somewhere farther from whoever it is. */
function hopAway (critter: Critter, around: Surroundings, random: () => number)
{
    const now = nearestThreat(critter, around.threats);
    const farther = around.spots.filter(spot =>
    {
        const leap = distance(spot, critter);
        return leap > 6 && leap <= 3 * TILE && nearestThreat(spot, around.threats) > now;
    });

    if (farther.length > 0) { head(critter, { ...pick(farther, random), stay: true }); return; }

    const threat = around.threats[0] ?? { x: critter.x - 1, y: critter.y };
    const length = distance(critter, threat) || 1;
    head(critter, {
        x: critter.x + (critter.x - threat.x) / length * TILE,
        y: critter.y + (critter.y - threat.y) / length * TILE,
        z: 0,
    });
}

/** Pottering about when nothing is wrong. */
function wander (critter: Critter, species: Species, around: Surroundings, random: () => number)
{
    const { home } = critter;
    const others = around.spots.filter(spot =>
    {
        const gap = distance(spot, home);
        const reach = species.move === 'cricket' ? 2 : species.move === 'firefly' ? 3 : 14;
        return gap >= 4 && gap <= reach * TILE && nearestThreat(spot, around.threats) >= species.scare * TILE;
    });
    const elsewhere: Goal | null = others.length > 0 ? { ...pick(others, random), stay: true } : null;
    const nearHome = (dx: number, dy: number, z: number): Goal =>
        ({ x: home.x + between(-dx, dx, random), y: home.y + between(-dy, dy, random), z });

    let goal: Goal | null;
    switch (species.move)
    {
        case 'bird':
            // down to peck under the tree, back up, or now and then another tree
            if (elsewhere && random() < 0.25) { goal = elsewhere; }
            else if (critter.z > 1) { goal = { x: home.x + between(-18, 18, random), y: home.y + between(2, 12, random), z: 0 }; }
            else { goal = { ...home, stay: true }; }
            break;

        case 'bat':
            goal = elsewhere && random() < 0.25 ? elsewhere
                : critter.z === home.z && critter.x === home.x ? nearHome(48, 20, home.z - between(-8, 14, random))
                    : { ...home, stay: true };
            break;

        case 'butterfly':
            goal = elsewhere ?? nearHome(14, 10, home.z + 4);
            break;

        case 'firefly':
            goal = elsewhere && random() < 0.1 ? elsewhere : nearHome(16, 12, home.z + between(-5, 6, random));
            break;

        case 'cricket':
            goal = random() < 0.35 ? elsewhere : null;
            break;
    }

    if (goal) { critter.mode = 'move'; head(critter, goal); }
    else { critter.timer = restTime(species, random); }
}

function head (critter: Critter, goal: Goal)
{
    critter.from = { x: critter.x, y: critter.y, z: critter.z };
    critter.goal = goal;
}

/** Move towards the goal; true on arrival. Hoppers arc through the air. */
function travel (critter: Critter, speed: number, arc: boolean, ms: number): boolean
{
    const goal = critter.goal;
    if (!goal) { return true; }

    const left = Math.hypot(goal.x - critter.x, goal.y - critter.y, arc ? 0 : goal.z - critter.z);
    const step = speed * ms / 1000;
    if (left <= step)
    {
        critter.x = goal.x;
        critter.y = goal.y;
        critter.z = goal.z;
        return true;
    }

    critter.x += (goal.x - critter.x) / left * step;
    critter.y += (goal.y - critter.y) / left * step;
    if (arc)
    {
        const whole = distance(critter.from, goal) || 1;
        critter.z = Math.sin(Math.PI * Math.min(1, distance(critter.from, critter) / whole)) * 9;
    }
    else { critter.z += (goal.z - critter.z) / left * step; }
    return false;
}

function settle (critter: Critter, species: Species, random: () => number)
{
    if (critter.goal?.stay) { critter.home = { x: critter.goal.x, y: critter.goal.y, z: critter.goal.z }; }
    critter.goal = null;
    critter.mode = 'rest';
    critter.timer = restTime(species, random);
}
