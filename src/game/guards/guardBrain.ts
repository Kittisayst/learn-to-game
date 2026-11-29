// Village Guard soldier AI: Hierarchical FSM (Patrol -> Chase -> Attack -> Recover),
// day/night shift scheduling (2 daytime patrols, 5 nighttime torch-bearing defenders),
// hysteresis to prevent state flicker, and neighbor separation steering. Pure: no Phaser.
import { TILE_SIZE } from '../config.ts';
import type { Point } from '../beasts/brain.ts';
import { findPath, type Grid, type TilePoint } from '../systems/Pathfinder.ts';

export type GuardMode = 'patrol' | 'chase' | 'attack' | 'recover';
export type GuardShift = 'all_day' | 'night';
export type GuardFacing = 'down' | 'up' | 'left' | 'right';

export interface GuardDef
{
    id: string;
    name: string;
    shift: GuardShift;
    /** Patrol route in tile coordinates on the 96x54 village map. */
    route: readonly TilePoint[];
}

export const NIGHT_SHIFT_MINUTES = 19 * 60;
export const GUARD_MAX_HP = 120;
export const GUARD_DAMAGE = 18;
export const GUARD_PATROL_SPEED = 42;
export const GUARD_CHASE_SPEED = 78;
export const GUARD_DETECT_TILES = 10;
export const GUARD_LEASH_TILES = 15;
export const GUARD_ATTACK_REACH = 22;
export const GUARD_ATTACK_COOLDOWN_MS = 750;
export const GUARD_RECOVER_MS = 15_000;
export const GUARD_MIN_STATE_MS = 400;
export const GUARD_REPATH_MS = 250;
export const GUARD_SEPARATION_PX = 14;
export const GUARD_TORCH_RADIUS = 72;

export const VILLAGE_GUARDS: readonly GuardDef[] = [
    {
        id: 'guard_north',
        name: 'Guard Som',
        shift: 'all_day',
        route: [
            { x: 15, y: 9 }, { x: 32, y: 9 }, { x: 56, y: 9 },
            { x: 56, y: 18 }, { x: 32, y: 18 }, { x: 15, y: 18 },
        ],
    },
    {
        id: 'guard_south',
        name: 'Guard Vong',
        shift: 'all_day',
        route: [
            { x: 32, y: 19 }, { x: 32, y: 28 }, { x: 32, y: 38 },
            { x: 32, y: 45 }, { x: 15, y: 45 }, { x: 15, y: 28 },
        ],
    },
    {
        id: 'guard_east',
        name: 'Guard Phet',
        shift: 'night',
        route: [
            { x: 88, y: 10 }, { x: 92, y: 10 }, { x: 88, y: 18 },
            { x: 77, y: 18 }, { x: 77, y: 27 }, { x: 88, y: 27 },
        ],
    },
    {
        id: 'guard_mine',
        name: 'Guard Keo',
        shift: 'night',
        route: [
            { x: 56, y: 4 }, { x: 56, y: 9 }, { x: 63, y: 9 },
            { x: 63, y: 18 }, { x: 56, y: 18 }, { x: 56, y: 9 },
        ],
    },
    {
        id: 'guard_beach',
        name: 'Guard Seng',
        shift: 'night',
        route: [
            { x: 32, y: 49 }, { x: 32, y: 45 }, { x: 45, y: 45 },
            { x: 66, y: 45 }, { x: 66, y: 28 }, { x: 32, y: 28 },
        ],
    },
];

/** Guards on duty at `minutes` since midnight: 2 during daytime, 5 at night (>= 19:00). */
export function guardsOnDuty (minutes: number): readonly GuardDef[]
{
    return minutes >= NIGHT_SHIFT_MINUTES
        ? VILLAGE_GUARDS
        : VILLAGE_GUARDS.filter(g => g.shift === 'all_day');
}

export interface GuardState
{
    id: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    mode: GuardMode;
    facing: GuardFacing;
    routeIndex: number;
    targetId: string | null;
    stateAgeMs: number;
    cooldownMs: number;
    recoverMs: number;
    repathMs: number;
    path: Point[];
    moving: boolean;
}

export interface ThreatInfo
{
    id: string;
    x: number;
    y: number;
}

export interface GuardStepContext
{
    grid: Grid;
    threats: readonly ThreatInfo[];
    allies: readonly { id: string; x: number; y: number }[];
    blocked: (x: number, y: number) => boolean;
}

export interface GuardStepResult
{
    /** Non-null on the exact tick the guard lands a melee strike on a goblin. */
    struckId: string | null;
    /** True when the guard just spotted a threat (for shout/SFX). */
    alerted: boolean;
    /** True when the guard just recovered from kneeling back to full HP. */
    revived: boolean;
}

const tileCenter = (t: TilePoint): Point => ({ x: (t.x + 0.5) * TILE_SIZE, y: (t.y + 0.5) * TILE_SIZE });
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function createGuard (def: GuardDef, index = 0): GuardState
{
    const start = tileCenter(def.route[0]);
    return {
        id: def.id,
        x: start.x,
        y: start.y,
        hp: GUARD_MAX_HP,
        maxHp: GUARD_MAX_HP,
        mode: 'patrol',
        facing: 'down',
        routeIndex: def.route.length > 1 ? 1 : 0,
        targetId: null,
        stateAgeMs: GUARD_MIN_STATE_MS,
        cooldownMs: 0,
        recoverMs: 0,
        // Stagger initial repath per guard so all 5 never pathfind on the same frame
        repathMs: (index * 55) % GUARD_REPATH_MS,
        path: [],
        moving: false,
    };
}

/** Damage a guard. Enters 15s kneeling recovery if HP hits 0 (never dies permanently). */
export function hurtGuard (guard: GuardState, damage: number): boolean
{
    if (guard.mode === 'recover') { return false; }
    guard.hp = Math.max(0, guard.hp - damage);
    if (guard.hp <= 0)
    {
        guard.mode = 'recover';
        guard.recoverMs = GUARD_RECOVER_MS;
        guard.targetId = null;
        guard.path = [];
        guard.moving = false;
        guard.stateAgeMs = 0;
        return true;
    }
    return false;
}

function facingFrom (dx: number, dy: number, fallback: GuardFacing): GuardFacing
{
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) { return fallback; }
    return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}

function separationVector (guard: GuardState, allies: readonly { id: string; x: number; y: number }[]): Point
{
    let sx = 0;
    let sy = 0;
    for (const other of allies)
    {
        if (other.id === guard.id) { continue; }
        const dx = guard.x - other.x;
        const dy = guard.y - other.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < GUARD_SEPARATION_PX)
        {
            const push = (GUARD_SEPARATION_PX - d) / GUARD_SEPARATION_PX;
            sx += (dx / d) * push;
            sy += (dy / d) * push;
        }
    }
    return { x: sx, y: sy };
}

function moveWithSteering (
    guard: GuardState,
    goal: Point,
    speed: number,
    ms: number,
    ctx: GuardStepContext,
    applySeparation: boolean
): boolean
{
    const dx = goal.x - guard.x;
    const dy = goal.y - guard.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) { return false; }

    let vx = dx / d;
    let vy = dy / d;
    if (applySeparation)
    {
        const sep = separationVector(guard, ctx.allies);
        vx += sep.x * 0.65;
        vy += sep.y * 0.65;
        const mag = Math.hypot(vx, vy) || 1;
        vx /= mag;
        vy /= mag;
    }

    const step = Math.min(d, (speed * ms) / 1000);
    const nx = guard.x + vx * step;
    const ny = guard.y + vy * step;
    const ox = guard.x;
    const oy = guard.y;

    if (!ctx.blocked(nx, guard.y)) { guard.x = nx; }
    if (!ctx.blocked(guard.x, ny)) { guard.y = ny; }
    guard.facing = facingFrom(vx, vy, guard.facing);
    return Math.hypot(guard.x - ox, guard.y - oy) > step * 0.15;
}

function planPath (guard: GuardState, dest: Point, grid: Grid): Point[]
{
    const from: TilePoint = { x: Math.floor(guard.x / TILE_SIZE), y: Math.floor(guard.y / TILE_SIZE) };
    const to: TilePoint = { x: Math.floor(dest.x / TILE_SIZE), y: Math.floor(dest.y / TILE_SIZE) };
    const tiles = findPath(grid, from, to);
    if (!tiles || tiles.length <= 1) { return [dest]; }
    const pts = tiles.slice(1).map(tileCenter);
    pts[pts.length - 1] = dest;
    return pts;
}

function pickNearestThreat (guard: GuardState, threats: readonly ThreatInfo[], rangePx: number): ThreatInfo | null
{
    let best: ThreatInfo | null = null;
    let bestD = rangePx;
    for (const t of threats)
    {
        const d = dist(guard.x, guard.y, t.x, t.y);
        if (d <= bestD) { best = t; bestD = d; }
    }
    return best;
}

/** Advance one guard by `ms`. Pure HFSM tick with hysteresis & staggered pathfinding. */
export function stepGuard (guard: GuardState, def: GuardDef, ctx: GuardStepContext, ms: number): GuardStepResult
{
    guard.stateAgeMs += ms;
    guard.cooldownMs = Math.max(0, guard.cooldownMs - ms);
    guard.repathMs -= ms;
    guard.moving = false;

    // 1. Recovery state (global override when HP reached 0)
    if (guard.mode === 'recover')
    {
        guard.recoverMs -= ms;
        if (guard.recoverMs <= 0)
        {
            guard.hp = guard.maxHp;
            guard.recoverMs = 0;
            guard.mode = 'patrol';
            guard.stateAgeMs = 0;
            guard.path = [];
            return { struckId: null, alerted: false, revived: true };
        }
        return { struckId: null, alerted: false, revived: false };
    }

    // 2. Perception: track current target or detect nearest threat within detectRange
    const detectPx = GUARD_DETECT_TILES * TILE_SIZE;
    const leashPx = GUARD_LEASH_TILES * TILE_SIZE;
    let target = guard.targetId ? ctx.threats.find(t => t.id === guard.targetId) ?? null : null;

    if (target && dist(guard.x, guard.y, target.x, target.y) > leashPx)
    {
        target = null;
        guard.targetId = null;
    }

    if (!target)
    {
        const spotted = pickNearestThreat(guard, ctx.threats, detectPx);
        if (spotted)
        {
            const wasPatrol = guard.mode === 'patrol';
            target = spotted;
            guard.targetId = spotted.id;
            guard.mode = 'chase';
            guard.stateAgeMs = 0;
            guard.repathMs = 0;
            return { struckId: null, alerted: wasPatrol, revived: false };
        }
    }

    // 3. Combat branch (Chase / Attack)
    if (target)
    {
        const d = dist(guard.x, guard.y, target.x, target.y);
        if (d <= GUARD_ATTACK_REACH)
        {
            guard.mode = 'attack';
            guard.facing = facingFrom(target.x - guard.x, target.y - guard.y, guard.facing);
            if (guard.cooldownMs <= 0)
            {
                guard.cooldownMs = GUARD_ATTACK_COOLDOWN_MS;
                return { struckId: target.id, alerted: false, revived: false };
            }
            return { struckId: null, alerted: false, revived: false };
        }

        if (guard.mode !== 'chase' && guard.stateAgeMs >= GUARD_MIN_STATE_MS)
        {
            guard.mode = 'chase';
            guard.stateAgeMs = 0;
        }

        if (guard.repathMs <= 0 || guard.path.length === 0)
        {
            guard.path = planPath(guard, { x: target.x, y: target.y }, ctx.grid);
            guard.repathMs = GUARD_REPATH_MS;
        }

        const next = guard.path[0];
        if (next)
        {
            guard.moving = moveWithSteering(guard, next, GUARD_CHASE_SPEED, ms, ctx, true);
            const arriveRadius = Math.max(4, (GUARD_CHASE_SPEED * ms) / 1000);
            if (dist(guard.x, guard.y, next.x, next.y) <= arriveRadius) { guard.path.shift(); }
        }
        return { struckId: null, alerted: false, revived: false };
    }

    // 4. Peace branch (Patrol)
    if (guard.mode !== 'patrol' && guard.stateAgeMs >= GUARD_MIN_STATE_MS)
    {
        guard.mode = 'patrol';
        guard.stateAgeMs = 0;
        guard.path = [];
    }

    const waypoint = tileCenter(def.route[guard.routeIndex]);
    if (guard.repathMs <= 0 || guard.path.length === 0)
    {
        guard.path = planPath(guard, waypoint, ctx.grid);
        guard.repathMs = GUARD_REPATH_MS * 2;
    }

    const stepTarget = guard.path[0] ?? waypoint;
    guard.moving = moveWithSteering(guard, stepTarget, GUARD_PATROL_SPEED, ms, ctx, true);
    const arriveRadius = Math.max(4, (GUARD_PATROL_SPEED * ms) / 1000);
    if (dist(guard.x, guard.y, stepTarget.x, stepTarget.y) <= arriveRadius)
    {
        guard.path.shift();
        if (guard.path.length === 0 || dist(guard.x, guard.y, waypoint.x, waypoint.y) <= 8)
        {
            guard.routeIndex = (guard.routeIndex + 1) % def.route.length;
            guard.path = [];
        }
    }
    else if (!guard.moving)
    {
        // Stuck guard recovery: skip to next waypoint if blocked
        guard.routeIndex = (guard.routeIndex + 1) % def.route.length;
        guard.path = [];
    }

    return { struckId: null, alerted: false, revived: false };
}
