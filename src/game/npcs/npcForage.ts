// Pure target picker for autonomous NPC foraging competition (no Phaser).
// Finds the nearest unpicked wild ground forageable or ripe berry bush on the current map
// so the village Herbalist (Somsi) genuinely gathers items before the player if left unpicked.

export type ForageTargetKind = 'ground' | 'berry';

export interface NpcForageTarget
{
    kind: ForageTargetKind;
    x: number;
    y: number;
    item: string;
}

/**
 * Pick the nearest unpicked forageable (ground item or ripe berry bush) within `maxRange`
 * tiles (Manhattan distance) of `from`. Returns null if nothing ripe/unpicked is in range.
 */
export function pickNpcForageTarget (
    from: { x: number; y: number },
    groundSpots: readonly { x: number; y: number; item: string }[],
    ripeBushes: readonly { x: number; y: number }[],
    maxRange = 18
): NpcForageTarget | null
{
    let best: NpcForageTarget | null = null;
    let bestDist = Infinity;

    const consider = (target: NpcForageTarget) =>
    {
        const d = Math.abs(target.x - from.x) + Math.abs(target.y - from.y);
        if (d > maxRange) { return; }
        if (d < bestDist)
        {
            bestDist = d;
            best = target;
        }
    };

    for (const s of groundSpots)
    {
        consider({ kind: 'ground', x: s.x, y: s.y, item: s.item });
    }
    for (const b of ripeBushes)
    {
        consider({ kind: 'berry', x: b.x, y: b.y, item: 'wild_berry' });
    }

    return best;
}
