// Pure Companion Pet follower, leash-teleport, and player-triggered assist-combat FSM. No Phaser.
import { TILE_SIZE } from '../config.ts';
import type { Point } from '../beasts/brain.ts';
import type { Facing } from '../systems/Targeting.ts';

export type PetMode = 'follow' | 'assist_chase' | 'assist_attack';

export const PET_FOLLOW_CLOSE_PX = 22;
export const PET_WAKE_DIST_PX = 36;
export const PET_SPRINT_DIST_PX = 68;
export const PET_LEASH_TELEPORT_PX = 10 * TILE_SIZE;
export const PET_ASSIST_LEASH_PX = 9 * TILE_SIZE;
export const PET_ATTACK_REACH_PX = 19;
export const PET_ATTACK_COOLDOWN_MS = 650;
export const PET_STUCK_TELEPORT_MS = 2000;

export interface PetBody
{
    x: number;
    y: number;
    facing: -1 | 1;
    mode: PetMode;
    targetId: string | null;
    cooldownMs: number;
    stuckMs: number;
    moving: boolean;
    /** Hysteresis latch: stays idle until the player walks ahead past PET_WAKE_DIST_PX, then trails until PET_FOLLOW_CLOSE_PX. */
    following: boolean;
    /** True after the player presses [R] to call the pet directly back to their side. */
    recalled: boolean;
}

export interface PetTarget
{
    id: string;
    x: number;
    y: number;
}

export interface PetStepContext
{
    player: Point;
    playerFacing: Facing;
    speed: number;
    flies: boolean;
    targets: readonly PetTarget[];
    blocked: (x: number, y: number) => boolean;
}

export interface PetStepResult
{
    /** Non-null on the exact tick the companion strikes its assist target. */
    struckId: string | null;
    /** True when the companion gracefully leash-teleported back to the player. */
    teleported: boolean;
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Dynamic offset anchor behind/beside the player so the pet never stacks on top of the player. */
export function followAnchor (player: Point, facing: Facing): Point
{
    switch (facing)
    {
        case 'left':  return { x: player.x + 18, y: player.y + 4 };
        case 'right': return { x: player.x - 18, y: player.y + 4 };
        case 'up':    return { x: player.x + 14, y: player.y + 14 };
        case 'down':  return { x: player.x - 14, y: player.y - 10 };
    }
}

export function createPetBody (at: Point): PetBody
{
    return {
        x: at.x,
        y: at.y,
        facing: -1,
        mode: 'follow',
        targetId: null,
        cooldownMs: 0,
        stuckMs: 0,
        moving: false,
        following: false,
        recalled: false,
    };
}

/** Command the companion to assist-attack the enemy the player just struck. */
export function setAssistTarget (body: PetBody, enemyId: string)
{
    body.targetId = enemyId;
    body.mode = 'assist_chase';
    body.recalled = false;
}

/** Whistle/call the companion straight back to the player's side (breaking off combat or sitting). */
export function recallPet (body: PetBody)
{
    body.targetId = null;
    body.mode = 'follow';
    body.following = true;
    body.recalled = true;
    body.stuckMs = 0;
}

function moveToward (body: PetBody, goal: Point, speed: number, ms: number, flies: boolean, blocked: (x: number, y: number) => boolean): boolean
{
    const dx = goal.x - body.x;
    const dy = goal.y - body.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) { return false; }

    const step = Math.min(d, (speed * ms) / 1000);
    const vx = dx / d;
    const vy = dy / d;
    const nx = body.x + vx * step;
    const ny = body.y + vy * step;
    const ox = body.x;
    const oy = body.y;

    if (flies || !blocked(nx, body.y)) { body.x = nx; }
    if (flies || !blocked(body.x, ny)) { body.y = ny; }
    if (Math.abs(vx) > 0.15) { body.facing = vx < 0 ? -1 : 1; }
    return Math.hypot(body.x - ox, body.y - oy) > step * 0.2;
}

/** Advance companion pet movement, leash teleport, and assist combat by `ms`. */
export function stepPet (body: PetBody, ctx: PetStepContext, ms: number): PetStepResult
{
    body.cooldownMs = Math.max(0, body.cooldownMs - ms);
    body.moving = false;

    const anchor = followAnchor(ctx.player, ctx.playerFacing);
    const distToPlayer = dist(body.x, body.y, ctx.player.x, ctx.player.y);

    // 1. Graceful Leash Teleport if player ran far ahead
    if (distToPlayer > PET_LEASH_TELEPORT_PX)
    {
        const dest = (!ctx.flies && ctx.blocked(anchor.x, anchor.y)) ? ctx.player : anchor;
        body.x = dest.x;
        body.y = dest.y;
        body.mode = 'follow';
        body.targetId = null;
        body.stuckMs = 0;
        body.following = false;
        body.recalled = false;
        return { struckId: null, teleported: true };
    }

    // 1b. Active Recall ([R]): sprint directly back to the player's side regardless of wake radius
    if (body.recalled)
    {
        body.mode = 'follow';
        const distToAnchor = dist(body.x, body.y, anchor.x, anchor.y);
        if (distToAnchor <= 10 || distToPlayer <= 16)
        {
            body.recalled = false;
            body.following = false;
            body.stuckMs = 0;
            return { struckId: null, teleported: false };
        }
        body.moving = moveToward(body, anchor, ctx.speed * 1.5, ms, ctx.flies, ctx.blocked);
        if (!body.moving)
        {
            body.stuckMs += ms;
            if (body.stuckMs >= PET_STUCK_TELEPORT_MS * 0.5)
            {
                const dest = (!ctx.flies && ctx.blocked(anchor.x, anchor.y)) ? ctx.player : anchor;
                body.x = dest.x;
                body.y = dest.y;
                body.stuckMs = 0;
                body.recalled = false;
                body.following = false;
                return { struckId: null, teleported: true };
            }
        }
        else
        {
            body.stuckMs = 0;
        }
        return { struckId: null, teleported: false };
    }

    // 2. Assist Combat branch (only engages enemy the player attacked, breaks off if player leaves)
    if (body.targetId)
    {
        const target = ctx.targets.find(t => t.id === body.targetId);
        if (!target || dist(target.x, target.y, ctx.player.x, ctx.player.y) > PET_ASSIST_LEASH_PX)
        {
            body.targetId = null;
            body.mode = 'follow';
        }
        else
        {
            const d = dist(body.x, body.y, target.x, target.y);
            if (d <= PET_ATTACK_REACH_PX)
            {
                body.mode = 'assist_attack';
                body.facing = target.x < body.x ? -1 : 1;
                body.stuckMs = 0;
                if (body.cooldownMs <= 0)
                {
                    body.cooldownMs = PET_ATTACK_COOLDOWN_MS;
                    return { struckId: target.id, teleported: false };
                }
                return { struckId: null, teleported: false };
            }

            body.mode = 'assist_chase';
            body.moving = moveToward(body, target, ctx.speed * 1.2, ms, ctx.flies, ctx.blocked);
            return { struckId: null, teleported: false };
        }
    }

    // 3. Trailing Follow branch: let the player walk ahead first (> PET_WAKE_DIST_PX),
    // then trot smoothly behind the player until back within PET_FOLLOW_CLOSE_PX.
    body.mode = 'follow';
    if (!body.following)
    {
        if (distToPlayer < PET_WAKE_DIST_PX)
        {
            body.stuckMs = 0;
            return { struckId: null, teleported: false };
        }
        body.following = true;
    }

    if (distToPlayer <= PET_FOLLOW_CLOSE_PX)
    {
        body.following = false;
        body.stuckMs = 0;
        return { struckId: null, teleported: false };
    }

    // Aim at a trailing point behind the player along the pet -> player vector so the pet never overtakes or orbits.
    const dx = body.x - ctx.player.x;
    const dy = body.y - ctx.player.y;
    const d = Math.max(0.001, distToPlayer);
    const trailGoal: Point = {
        x: ctx.player.x + (dx / d) * (PET_FOLLOW_CLOSE_PX * 0.85),
        y: ctx.player.y + (dy / d) * (PET_FOLLOW_CLOSE_PX * 0.85),
    };

    const runSpeed = distToPlayer > PET_SPRINT_DIST_PX ? ctx.speed * 1.45 : ctx.speed * 0.92;
    body.moving = moveToward(body, trailGoal, runSpeed, ms, ctx.flies, ctx.blocked);

    if (!body.moving && distToPlayer > PET_WAKE_DIST_PX)
    {
        body.stuckMs += ms;
        if (body.stuckMs >= PET_STUCK_TELEPORT_MS)
        {
            const dest = (!ctx.flies && ctx.blocked(anchor.x, anchor.y)) ? ctx.player : anchor;
            body.x = dest.x;
            body.y = dest.y;
            body.stuckMs = 0;
            body.following = false;
            return { struckId: null, teleported: true };
        }
    }
    else
    {
        body.stuckMs = 0;
    }

    return { struckId: null, teleported: false };
}
