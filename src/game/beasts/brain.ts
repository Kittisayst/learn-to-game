// What a dangerous animal decides and where that takes it. Pure (no Phaser), so Node can test it.
// systems/Beasts.ts draws them and turns a landed attack into the player getting hurt.
import { TILE_SIZE } from '../config.ts';
import type { BeastDef } from './species.ts';

export interface Point
{
    x: number;
    y: number;
}

/** `idle` potters about home; `chase` closes to bite; `windup` telegraphs a bite; `aim` then `charge` is a boar;
 *  `rest` follows an attack; `stagger` follows being struck. */
export type Mode = 'idle' | 'chase' | 'windup' | 'aim' | 'charge' | 'rest' | 'stagger';

export interface Beast
{
    x: number;
    y: number;
    home: Point;
    health: number;
    mode: Mode;
    /** Ms left in a timed mode. */
    timer: number;
    /** Where it is heading while idle, and the line of a charge or a knock. */
    goal: Point;
    heading: Point;
    /** -1 facing left, 1 right. */
    facing: -1 | 1;
}

export interface Ground
{
    player: Point;
    /** Can a beast not stand here? */
    blocked: (x: number, y: number) => boolean;
}

export const AIM_MS = 700;
export const CHARGE_MS = 850;
export const WINDUP_MS = 280;
const REST_MS = 1100;
const STAGGER_MS = 160;
/** Pixels between centres at which teeth or tusks reach. */
export const TOUCH = 11;
/** Pixels at which a biter stops to coil/crouch, and how far its bite still reaches when it lands. */
export const BITE_START = 14;
export const BITE_REACH = 16;
/** How far from home it potters. */
const ROAM = 2.5 * TILE_SIZE;

export function createBeast (def: BeastDef, at: Point): Beast
{
    return {
        x: at.x, y: at.y, home: { ...at }, health: def.health, mode: 'idle', timer: 0,
        goal: { ...at }, heading: { x: 0, y: 0 }, facing: -1,
    };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function toward (from: Point, to: Point): Point
{
    const d = distance(from, to) || 1;
    return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
}

/** Move along a direction, sliding along whatever is in the way. False if it could not move at all. */
function move (beast: Beast, direction: Point, speed: number, ms: number, ground: Ground): boolean
{
    const step = speed * ms / 1000;
    const x = beast.x + direction.x * step;
    const y = beast.y + direction.y * step;
    const before = { x: beast.x, y: beast.y };

    if (!ground.blocked(x, beast.y)) { beast.x = x; }
    if (!ground.blocked(beast.x, y)) { beast.y = y; }
    if (Math.abs(direction.x) > 0.2) { beast.facing = direction.x < 0 ? -1 : 1; }
    return distance(beast, before) > step * 0.2;
}

/** Set it after the player (a pack mate calling). */
export function rouse (beast: Beast, def: BeastDef)
{
    if (beast.mode !== 'idle') { return; }
    beast.mode = def.attack === 'charge' ? 'aim' : 'chase';
    beast.timer = AIM_MS;
}

/** Advance by `ms`. Returns true when its attack lands on the player this step. */
export function stepBeast (beast: Beast, def: BeastDef, ground: Ground, ms: number, random: () => number = Math.random): boolean
{
    const { player } = ground;
    const away = distance(beast, player);
    beast.timer -= ms;

    switch (beast.mode)
    {
        case 'idle':
        {
            if (away <= def.notice * TILE_SIZE) { rouse(beast, def); return false; }

            if (distance(beast, beast.goal) < 2 || !move(beast, toward(beast, beast.goal), def.roamSpeed, ms, ground))
            {
                if (beast.timer <= 0)
                {
                    beast.goal = { x: beast.home.x + (random() - 0.5) * 2 * ROAM, y: beast.home.y + (random() - 0.5) * 2 * ROAM };
                    beast.timer = 800 + random() * 2500;
                }
            }
            return false;
        }

        case 'chase':
        {
            if (away > def.giveUp * TILE_SIZE) { settle(beast); return false; }
            if (away <= BITE_START)
            {
                beast.facing = player.x < beast.x ? -1 : 1;
                beast.mode = 'windup';
                beast.timer = WINDUP_MS;
                return false;
            }

            move(beast, toward(beast, player), def.rushSpeed, ms, ground);
            return false;
        }

        case 'windup':
        {
            beast.facing = player.x < beast.x ? -1 : 1;
            if (beast.timer <= 0)
            {
                rest(beast);
                return away <= BITE_REACH;
            }
            return false;
        }

        case 'aim':
        {
            if (away > def.giveUp * TILE_SIZE) { settle(beast); return false; }
            beast.facing = player.x < beast.x ? -1 : 1;
            if (beast.timer <= 0)
            {
                // The line is fixed now: step aside and it goes past.
                beast.heading = toward(beast, player);
                beast.mode = 'charge';
                beast.timer = CHARGE_MS;
            }
            return false;
        }

        case 'charge':
        {
            if (away <= TOUCH) { return rest(beast); }
            if (!move(beast, beast.heading, def.rushSpeed, ms, ground) || beast.timer <= 0) { rest(beast); }
            return false;
        }

        case 'rest':
        {
            if (beast.timer <= 0)
            {
                if (away > def.giveUp * TILE_SIZE) { settle(beast); }
                else { beast.mode = 'idle'; rouse(beast, def); }
            }
            return false;
        }

        case 'stagger':
        {
            move(beast, beast.heading, 90, ms, ground);
            if (beast.timer <= 0)
            {
                beast.mode = 'idle';
                rouse(beast, def);
            }
            return false;
        }
    }
}

/** Struck from `from`: lose health and, unless it is a heavy one or mid-lunge, reel. True if that killed it. */
export function strike (beast: Beast, def: BeastDef, damage: number, from: Point): boolean
{
    beast.health -= damage;
    // A boar shrugs it off and carries on; a biter mid-windup commits to its snap so fast jabs can't stunlock it.
    if (def.attack === 'charge' || beast.mode === 'windup')
    {
        rouse(beast, def);
        return beast.health <= 0;
    }
    beast.heading = toward(from, beast);
    beast.mode = 'stagger';
    beast.timer = STAGGER_MS;
    return beast.health <= 0;
}

function rest (beast: Beast): true
{
    beast.mode = 'rest';
    beast.timer = REST_MS;
    return true;
}

/** Lose interest and make its home where it is. */
function settle (beast: Beast)
{
    beast.mode = 'idle';
    beast.timer = 0;
    beast.home = { x: beast.x, y: beast.y };
    beast.goal = { ...beast.home };
}
