// Ranged projectile physics and hit detection. Pure (no Phaser) so Node can test it.

export const ARROW = {
    /** Flight speed in world px/sec. */
    speed: 260,
    /** Max flight distance in world px (10.5 tiles). */
    range: 168,
    /** Hit radius around a target's center (px). */
    hitRadius: 11,
} as const;

export interface Projectile
{
    x: number;
    y: number;
    vx: number;
    vy: number;
    traveled: number;
    maxRange: number;
    damage: number;
    crit: boolean;
}

export interface ProjectileTarget
{
    id: string;
    x: number;
    y: number;
}

export type StepOutcome<T extends ProjectileTarget> =
    | { kind: 'flying' }
    | { kind: 'wall' }
    | { kind: 'expired' }
    | { kind: 'hit'; target: T };

/** Spawn a projectile flying along `dir` (normalized automatically). */
export function createProjectile (
    from: { x: number; y: number },
    dir: { x: number; y: number },
    damage: number,
    crit = false,
    speed: number = ARROW.speed,
    maxRange: number = ARROW.range
): Projectile
{
    const len = Math.hypot(dir.x, dir.y) || 1;
    return {
        x: from.x,
        y: from.y,
        vx: (dir.x / len) * speed,
        vy: (dir.y / len) * speed,
        traveled: 0,
        maxRange,
        damage,
        crit,
    };
}

/** Advance a projectile by `ms` using small substeps so fast arrows never tunnel through targets or walls. */
export function stepProjectile<T extends ProjectileTarget> (
    p: Projectile,
    ms: number,
    blocked: (x: number, y: number) => boolean,
    targets: readonly T[]
): StepOutcome<T>
{
    const total = Math.hypot(p.vx, p.vy) * (ms / 1000);
    const steps = Math.max(1, Math.ceil(total / 6));
    const dt = (ms / 1000) / steps;

    for (let i = 0; i < steps; i++)
    {
        const dx = p.vx * dt;
        const dy = p.vy * dt;
        p.x += dx;
        p.y += dy;
        p.traveled += Math.hypot(dx, dy);

        for (const t of targets)
        {
            if (Math.hypot(t.x - p.x, t.y - p.y) <= ARROW.hitRadius)
            {
                return { kind: 'hit', target: t };
            }
        }
        if (blocked(p.x, p.y)) { return { kind: 'wall' }; }
        if (p.traveled >= p.maxRange) { return { kind: 'expired' }; }
    }

    return { kind: 'flying' };
}
