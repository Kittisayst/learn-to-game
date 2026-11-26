// The villagers present on the current map: walking between schedule stops and, once there, strolling
// around the spot. Each one is standing (idle), strolling, or travelling to a new stop.
import { GameObjects, Math as PMath, Physics, Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey } from '../config';
import { actorDepth, type Player } from '../entities/Player';
import { PLAYER_FRAME } from '../entities/playerSprite';
import { NPCS, stopsAt, type NpcDef, type Stop } from '../npcs/npcs';
import { pickStroll } from '../npcs/wander';
import { clock } from '../state/clock';
import type { Level } from '../world/Level';
import { findPath, type TilePoint } from './Pathfinder';
import { facingFromVector, type Facing } from './Targeting';

const SPEED = 40; // px / second, an easy stroll
const FRAME_MS = 160;
/** How long to wait for the player to step aside before walking around them. */
const PATIENCE_MS = 1200;
/** Pause between strolls. */
const IDLE_MS = { min: 2500, max: 7000 };
/** A villager this close (tiles) stays put and looks at the player, so they can be spoken to. */
const NOTICE_RANGE = 2;
/** How long a villager waits after being clicked on from afar. */
const HAIL_MS = 8000;

const idleTime = () => IDLE_MS.min + Math.random() * (IDLE_MS.max - IDLE_MS.min);

interface Actor
{
    def: NpcDef;
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    /** Solid while standing; walkers can be passed. */
    block: GameObjects.Zone;
    stop: Stop;
    path: PMath.Vector2[];
    goal: TilePoint;
    waited: number;
    /** Walking out through a door or road: remove on arrival. */
    leaving: boolean;
    facing: Facing;
    walked: number;
    /** Time left before the next stroll. */
    idle: number;
    strolling: boolean;
    /** Time left waiting for the player who hailed them. */
    held: number;
    /** Between two tile centres: can't stop until the next one. */
    midStep: boolean;
}

export class Villagers
{
    private readonly actors = new Map<string, Actor>();
    /** The stop each villager was last seen heading for, present or not. */
    private readonly seen = new Map<string, Stop>();

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player
    )
    {
        for (const def of Object.values(NPCS))
        {
            const { now } = stopsAt(def, clock.minutes);
            this.seen.set(def.id, now);
            if (now.map === level.name) { this.spawn(def, now, { x: now.x, y: now.y }); }
        }
    }

    update (delta: number)
    {
        for (const def of Object.values(NPCS))
        {
            const { now, previous } = stopsAt(def, clock.minutes);
            if (this.seen.get(def.id) !== now)
            {
                this.seen.set(def.id, now);
                this.redirect(def, now, previous);
            }
        }

        this.actors.forEach(actor =>
        {
            actor.held = Math.max(0, actor.held - delta);
            if (actor.path.length > 0) { this.walk(actor, delta); }
            else { this.loiter(actor, delta); }
        });
    }

    /**
     * The player is coming to talk: stop at the next tile and wait a while.
     * Returns the tile where the villager will be.
     */
    hail (id: string): TilePoint | undefined
    {
        const actor = this.actors.get(id);
        if (!actor || actor.leaving) { return this.level.npcTile(id); }

        actor.held = HAIL_MS;
        const stop = actor.midStep && actor.path[0] ? actor.path[0] : actor.sprite;
        const tile = this.level.worldToTile(stop.x, stop.y);
        this.level.setVillager(id, { ...tile, standing: actor.path.length === 0 });
        return tile;
    }

    /** Everyone present, with their world positions. */
    positions (): { id: string; x: number; y: number }[]
    {
        return [...this.actors].map(([id, { sprite }]) => ({ id, x: sprite.x, y: sprite.y }));
    }

    /** Turn a villager toward a world position (when spoken to). */
    face (id: string, x: number, y: number)
    {
        const actor = this.actors.get(id);
        if (!actor) { return; }

        actor.facing = facingFromVector(x - actor.sprite.x, y - actor.sprite.y, actor.facing);
        actor.sprite.setFrame(`${id}_${actor.facing}`);
    }

    private spawn (def: NpcDef, stop: Stop, tile: TilePoint): Actor
    {
        const { x, y } = this.level.tileCenter(tile.x, tile.y);
        const sprite = this.scene.add.image(x, y, TextureKey.Npcs, `${def.id}_${stop.facing}`)
            .setOrigin(0.5, 20 / PLAYER_FRAME.height) // same anchor as the player
            .setDepth(actorDepth(y));

        const shadow = this.scene.add.image(x, y + 3, TextureKey.ShadowActor).setDepth(SHADOW_DEPTH);
        const block = this.scene.add.zone(x, y, 10, 10);
        this.scene.physics.add.existing(block, true);
        this.scene.physics.add.collider(this.player, block);

        const actor: Actor = {
            def, sprite, shadow, block, stop, path: [], goal: tile, waited: 0,
            leaving: false, facing: stop.facing, walked: 0,
            idle: idleTime(), strolling: false, held: 0, midStep: false,
        };
        this.actors.set(def.id, actor);
        this.stand(actor, stop.facing);
        return actor;
    }

    private remove (actor: Actor)
    {
        this.level.setVillager(actor.def.id, null);
        actor.sprite.destroy();
        actor.shadow.destroy();
        actor.block.destroy();
        this.actors.delete(actor.def.id);
    }

    /** The schedule moved on: head for the new stop, or for the way to its map, or arrive from the old one. */
    private redirect (def: NpcDef, now: Stop, previous: Stop)
    {
        let actor = this.actors.get(def.id);

        if (!actor)
        {
            if (now.map !== this.level.name) { return; }

            // Walk in from the door or road that leads to where they were.
            const entry = this.level.warps.find(w => w.to === previous.map);
            actor = this.spawn(def, now, entry ?? now);
            if (!entry) { return; }
        }

        actor.stop = now;
        actor.leaving = now.map !== this.level.name;
        actor.strolling = false;
        actor.held = 0;

        const exit = actor.leaving ? this.level.warps.find(w => w.to === now.map) : undefined;
        const goal = actor.leaving ? exit : now;
        if (!goal) { this.remove(actor); return; }

        this.setOff(actor, { x: goal.x, y: goal.y });
    }

    /**
     * A route from where the villager is to `goal`. The tile they stand on never blocks it (they may be
     * stepping out of a doorway); `avoid` is a tile to walk around.
     */
    private route (actor: Actor, goal: TilePoint, avoid?: TilePoint): TilePoint[] | null
    {
        const from = this.level.worldToTile(actor.sprite.x, actor.sprite.y);
        const base = this.level.walkGrid(goal);
        const grid = {
            cols: base.cols,
            rows: base.rows,
            isBlocked: (x: number, y: number) =>
                !(x === from.x && y === from.y)
                && ((avoid?.x === x && avoid.y === y) || base.isBlocked(x, y)),
        };

        return findPath(grid, from, goal);
    }

    private setOff (actor: Actor, goal: TilePoint)
    {
        this.level.setVillager(actor.def.id, null); // don't block our own route
        const route = this.route(actor, goal);

        if (!route)
        {
            // Boxed in (the player built around them): just appear there.
            if (actor.leaving) { this.remove(actor); return; }
            const { x, y } = this.level.tileCenter(goal.x, goal.y);
            actor.sprite.setPosition(x, y);
            this.stand(actor, actor.stop.facing);
            return;
        }

        actor.goal = goal;
        actor.waited = 0;
        actor.path = this.level.waypoints(route);
        (actor.block.body as Physics.Arcade.StaticBody).enable = false;
        this.occupyNext(actor);
    }

    /** A walker counts as being on the tile they are stepping onto. */
    private occupyNext (actor: Actor)
    {
        const target = actor.path[0] ?? actor.sprite;
        const tile = this.level.worldToTile(target.x, target.y);
        this.level.setVillager(actor.def.id, { ...tile, standing: false });
    }

    private isPlayerNear (actor: Actor): boolean
    {
        const a = this.level.worldToTile(actor.sprite.x, actor.sprite.y);
        const p = this.level.worldToTile(this.player.x, this.player.y);
        return Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)) <= NOTICE_RANGE;
    }

    /** Standing around: watch a nearby player, otherwise now and then amble somewhere close. */
    private loiter (actor: Actor, delta: number)
    {
        if (this.isPlayerNear(actor))
        {
            this.face(actor.def.id, this.player.x, this.player.y);
            actor.idle = Math.max(actor.idle, IDLE_MS.min);
            return;
        }
        if (actor.held > 0) { return; }

        actor.idle -= delta;
        if (actor.idle > 0) { return; }
        actor.idle = idleTime();

        const player = this.level.worldToTile(this.player.x, this.player.y);
        const target = pickStroll({
            grid: this.level.walkGrid(),
            home: actor.stop,
            from: this.level.worldToTile(actor.sprite.x, actor.sprite.y),
            radius: actor.stop.roam,
            // Don't stop in a doorway or on the player.
            avoid: (x, y) => (x === player.x && y === player.y)
                || this.level.warps.some(w => Math.abs(w.x - x) + Math.abs(w.y - y) <= 1),
        });
        if (!target) { return; }

        this.setOff(actor, target);
        actor.strolling = true;
    }

    private walk (actor: Actor, delta: number)
    {
        const next = actor.path[0];
        if (!next) { return; }

        const { sprite, def } = actor;

        // A tile centre is a good place to stop: when hailed, or to greet someone met mid-stroll.
        if (!actor.midStep && (actor.held > 0 || (actor.strolling && this.isPlayerNear(actor))))
        {
            if (actor.held === 0) { this.stand(actor, actor.facing); }
            else { this.level.setVillager(def.id, { ...this.level.worldToTile(sprite.x, sprite.y), standing: false }); }
            this.face(def.id, this.player.x, this.player.y);
            return;
        }

        const nextTile = this.level.worldToTile(next.x, next.y);
        const playerTile = this.level.worldToTile(this.player.x, this.player.y);

        // Wait politely if the player is in the way, then go around.
        if (!actor.midStep && playerTile.x === nextTile.x && playerTile.y === nextTile.y)
        {
            sprite.setFrame(`${def.id}_${actor.facing}`);
            actor.waited += delta;
            if (actor.waited >= PATIENCE_MS)
            {
                actor.waited = 0;
                const detour = this.route(actor, actor.goal, playerTile);
                if (detour) { actor.path = this.level.waypoints(detour); }
            }
            return;
        }
        actor.waited = 0;

        const dx = next.x - sprite.x;
        const dy = next.y - sprite.y;
        const distance = Math.hypot(dx, dy);
        const stride = (SPEED * delta) / 1000;

        actor.facing = facingFromVector(dx, dy, actor.facing);
        if (distance <= stride)
        {
            sprite.setPosition(next.x, next.y);
            actor.path.shift();
            actor.midStep = false;
        }
        else
        {
            sprite.setPosition(sprite.x + (dx / distance) * stride, sprite.y + (dy / distance) * stride);
            actor.midStep = true;
        }
        sprite.setDepth(actorDepth(sprite.y));
        actor.shadow.setPosition(sprite.x, sprite.y + 3);

        actor.walked += delta;
        const pose = ['_a', '', '_b', ''][Math.floor(actor.walked / FRAME_MS) % 4];
        sprite.setFrame(`${def.id}_${actor.facing}${pose}`);

        if (actor.path.length === 0)
        {
            if (actor.leaving) { this.remove(actor); }
            else { this.stand(actor, actor.strolling ? actor.facing : actor.stop.facing); }
            return;
        }

        this.occupyNext(actor);
    }

    private stand (actor: Actor, facing: Facing)
    {
        actor.path = [];
        actor.strolling = false;
        actor.midStep = false;
        actor.idle = idleTime();
        actor.facing = facing;
        actor.sprite.setFrame(`${actor.def.id}_${facing}`).setDepth(actorDepth(actor.sprite.y));

        const body = actor.block.body as Physics.Arcade.StaticBody;
        actor.block.setPosition(actor.sprite.x, actor.sprite.y);
        actor.shadow.setPosition(actor.sprite.x, actor.sprite.y + 3);
        body.updateFromGameObject();
        body.enable = true;

        const tile = this.level.worldToTile(actor.sprite.x, actor.sprite.y);
        this.level.setVillager(actor.def.id, { ...tile, standing: true });
    }
}
