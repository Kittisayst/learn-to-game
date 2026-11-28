// Enemy target lock-on rules: acquiring, cycling, and elastic break range. Pure (no Phaser) so Node can test it.
// Numbers are mirrored in docs/game/combat.md (checked by tests/docs.test.ts).

export const LOCK_ON = {
    /** Max px from the player to acquire a new target (9 tiles). */
    acquireRange: 144,
    /** Max px before an active lock drops automatically (12 tiles, elastic hysteresis). */
    breakRange: 192,
    /** Movement speed multiplier while strafing around a locked target. */
    strafeSpeed: 0.9,
} as const;

export interface LockCandidate
{
    id: string;
    x: number;
    y: number;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * Score a candidate: lower is better. Distance dominates, with a small bonus for targets
 * roughly in front of `preferDir` (the player's facing or movement vector).
 */
function scoreCandidate (
    origin: { x: number; y: number },
    candidate: LockCandidate,
    preferDir?: { x: number; y: number }
): number
{
    const d = dist(origin, candidate);
    if (!preferDir || (preferDir.x === 0 && preferDir.y === 0) || d === 0) { return d; }

    const len = Math.hypot(preferDir.x, preferDir.y);
    const dot = ((candidate.x - origin.x) * preferDir.x + (candidate.y - origin.y) * preferDir.y) / (d * len);
    // Up to 20% distance discount for an enemy straight ahead, up to 20% penalty behind.
    return d * (1 - 0.2 * dot);
}

/** Pick the best target within `acquireRange`, optionally skipping `excludeId`. */
export function pickLockTarget<T extends LockCandidate> (
    origin: { x: number; y: number },
    candidates: readonly T[],
    preferDir?: { x: number; y: number },
    excludeId?: string
): T | null
{
    let best: T | null = null;
    let bestScore = Infinity;

    for (const c of candidates)
    {
        if (c.id === excludeId) { continue; }
        if (dist(origin, c) > LOCK_ON.acquireRange) { continue; }

        const score = scoreCandidate(origin, c, preferDir);
        if (score < bestScore)
        {
            best = c;
            bestScore = score;
        }
    }
    return best;
}

/**
 * Cycle to the next target within `acquireRange` in clockwise angular order around `origin`,
 * avoiding awkward back-and-forth bouncing when 3+ enemies are nearby.
 */
export function cycleLockTarget<T extends LockCandidate> (
    origin: { x: number; y: number },
    candidates: readonly T[],
    currentId: string | null,
    preferDir?: { x: number; y: number }
): T | null
{
    const inRange = candidates.filter(c => dist(origin, c) <= LOCK_ON.acquireRange);
    if (inRange.length === 0) { return null; }
    if (!currentId || inRange.length === 1) { return pickLockTarget(origin, inRange, preferDir); }

    const ordered = [...inRange].sort((a, b) =>
        Math.atan2(a.y - origin.y, a.x - origin.x) - Math.atan2(b.y - origin.y, b.x - origin.x));
    const idx = ordered.findIndex(c => c.id === currentId);
    if (idx < 0) { return pickLockTarget(origin, inRange, preferDir); }
    return ordered[(idx + 1) % ordered.length];
}

/** True while an active locked target is still within the elastic `breakRange`. */
export function shouldKeepLock (origin: { x: number; y: number }, target: LockCandidate | null): boolean
{
    return target !== null && dist(origin, target) <= LOCK_ON.breakRange;
}
