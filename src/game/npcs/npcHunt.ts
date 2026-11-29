// Pure target picker for autonomous NPC hunting (no Phaser).
// Lets the Forest Hunter (Kaeo) locate real wild forest beasts (boar, snake, dhole)
// within patrol range while ignoring straw training dummies and boss monsters.

export interface HuntCandidate
{
    id: string;
    species: string;
    x: number;
    y: number;
    /** Non-hostile props (like straw training dummies) have damage === 0. */
    damage: number;
    boss?: boolean;
}

/**
 * Pick the nearest huntable wild beast within `maxRangePx` pixels of `from`.
 * Skips dummies (id containing ':dummy:' or damage <= 0) and boss monsters.
 */
export function pickHuntPrey<T extends HuntCandidate> (
    from: { x: number; y: number },
    candidates: readonly T[],
    maxRangePx: number
): T | null
{
    let best: T | null = null;
    let bestSq = maxRangePx * maxRangePx;

    for (const c of candidates)
    {
        if (c.boss || c.damage <= 0 || c.id.includes(':dummy:')) { continue; }
        const dx = c.x - from.x;
        const dy = c.y - from.y;
        const sq = dx * dx + dy * dy;
        if (sq <= bestSq)
        {
            bestSq = sq;
            best = c;
        }
    }

    return best;
}

/** Primary trophy/meat icon popped when Kaeo downs a wild beast of `species`. */
export function huntTrophyFor (species: string): string
{
    if (species === 'boar') { return 'boar_meat'; }
    if (species === 'snake') { return 'snake_skin'; }
    if (species === 'dhole') { return 'hide'; }
    return 'fang';
}
