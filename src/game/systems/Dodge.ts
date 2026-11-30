// The dodge roll's rules: when one may start, when the player cannot be hurt, and how far it carries.
// Times are game milliseconds (the scene clock, which stops while a menu is open). Pure: no Phaser.
//
// Shape (see docs/game/combat.md): a short wind-up that is still open to blows, a safe stretch in the middle,
// then recovery, then a short wait. Rolling costs no energy: even worn out you can get out of the way.

export const DODGE = {
    /** The whole roll. */
    duration: 360,
    /** The safe stretch, as shares of the roll: open to blows before `safeFrom` and from `safeTo`. */
    safeFrom: 0.1,
    safeTo: 0.65,
    /** How far it carries, in pixels (3 tiles). */
    distance: 48,
    /** Wait after a roll ends before the next may begin. */
    cooldown: 200,
    /** A press this long before a roll is allowed still counts. */
    buffer: 150,
} as const;

export interface Point
{
    x: number;
    y: number;
}

export interface Dodge
{
    /** When the latest roll began. -Infinity: none yet. */
    startedAt: number;
    /** Unit vector of the latest roll. */
    direction: Point;
    /** When the key was last pressed and not yet used. -Infinity: not waiting. */
    pressedAt: number;
}

export type DodgePhase = 'ready' | 'windup' | 'safe' | 'recovery' | 'cooldown';

export function createDodge (): Dodge
{
    return { startedAt: -Infinity, direction: { x: 0, y: 1 }, pressedAt: -Infinity };
}

/** How far through the roll it is: 0 at the start, 1 at the end; outside a roll, below 0 or above 1. */
const progress = (dodge: Dodge, now: number): number => (now - dodge.startedAt) / DODGE.duration;

export function isRolling (dodge: Dodge, now: number): boolean
{
    const t = progress(dodge, now);
    return t >= 0 && t < 1;
}

/** Cannot be hurt right now. */
export function isSafe (dodge: Dodge, now: number): boolean
{
    const t = progress(dodge, now);
    return t >= DODGE.safeFrom && t < DODGE.safeTo;
}

export function phase (dodge: Dodge, now: number, cooldownFactor = 1): DodgePhase
{
    const t = progress(dodge, now);
    if (t < 0 || now - dodge.startedAt >= DODGE.duration + DODGE.cooldown * cooldownFactor) { return 'ready'; }
    if (t >= 1) { return 'cooldown'; }
    if (t < DODGE.safeFrom) { return 'windup'; }
    return t < DODGE.safeTo ? 'safe' : 'recovery';
}

/** Is a new roll allowed (the last one is over and its wait has passed)? */
export function canStart (dodge: Dodge, now: number, cooldownFactor = 1): boolean
{
    return phase(dodge, now, cooldownFactor) === 'ready';
}

/** The key went down. It is remembered briefly, so a press just before a roll is allowed still fires. */
export function press (dodge: Dodge, now: number)
{
    dodge.pressedAt = now;
}

/** Use up a remembered press if it is recent enough. A press is used once; an old one is forgotten. */
export function takeBuffered (dodge: Dodge, now: number): boolean
{
    const fresh = now - dodge.pressedAt <= DODGE.buffer;
    dodge.pressedAt = -Infinity;
    return fresh;
}

/** Begin a roll toward `way` (any length but zero). False, changing nothing, if it is not allowed or has no way. */
export function start (dodge: Dodge, now: number, way: Point): boolean
{
    const length = Math.hypot(way.x, way.y);
    if (length === 0 || !canStart(dodge, now)) { return false; }

    dodge.startedAt = now;
    dodge.direction = { x: way.x / length, y: way.y / length };
    dodge.pressedAt = -Infinity;
    return true;
}

/** End a roll early (knocked, or the scene changed). The wait before the next still runs from now. */
export function cancel (dodge: Dodge, now: number)
{
    if (isRolling(dodge, now)) { dodge.startedAt = now - DODGE.duration; }
    dodge.pressedAt = -Infinity;
}

/**
 * Velocity in pixels per second, or null when not rolling. It starts fast and slows to a stop, so the roll
 * covers exactly `DODGE.distance`: speed = 2 * distance / duration * (1 - progress).
 */
export function velocity (dodge: Dodge, now: number): Point | null
{
    if (!isRolling(dodge, now)) { return null; }

    const speed = (2 * DODGE.distance / (DODGE.duration / 1000)) * (1 - progress(dodge, now));
    return { x: dodge.direction.x * speed, y: dodge.direction.y * speed };
}
