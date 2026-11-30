// The villagers present on the current map: walking between schedule stops and, once there, strolling
// around the spot. Each one is standing (idle), strolling, or travelling to a new stop.
import { GameObjects, Math as PMath, Physics, Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { actorDepth, type Player } from '../entities/Player';
import { PLAYER_FRAME } from '../entities/playerSprite';
import { getItem } from '../items/items';
import { NPCS, stopsAt, type NpcActivity, type NpcDef, type Stop } from '../npcs/npcs';
import { applyMaliChore, pickMaliChore, type FarmChore } from '../npcs/npcFarm';
import { pickNpcForageTarget, type NpcForageTarget } from '../npcs/npcForage';
import { huntTrophyFor, pickHuntPrey } from '../npcs/npcHunt';
import { pickStroll } from '../npcs/wander';
import { pickWorkSpot, type WorkSpot } from '../npcs/workTarget';
import { berries } from '../state/berries';
import { clock } from '../state/clock';
import { economy } from '../state/economy';
import type { Level } from '../world/Level';
import type { Beasts } from './Beasts';
import { burst, butcherWork, drawBow, forgeAnvil, IMPACT_AT, popItem, pourWater, sawWood, swingTool, tossSeeds } from './Effects';
import type { Forage } from './Forage';
import { findPath, type TilePoint } from './Pathfinder';
import { FACING_VECTORS, facingFromVector, type Facing } from './Targeting';

const SPEED = 40; // px / second, an easy stroll
const FRAME_MS = 160;
/** How long to wait for the player to step aside before walking around them. */
const PATIENCE_MS = 1200;
/** Pause between strolls or moving to the next work spot. */
const IDLE_MS = { min: 2500, max: 6000 };
/** Interval between animated job actions while standing on duty. */
const WORK_ACTION_MS = 2200;
/** A villager this close (tiles) stays put and looks at the player, so they can be spoken to. */
const NOTICE_RANGE = 2;
/** How long a villager waits after being clicked on from afar. */
const HAIL_MS = 8000;
/** Pacing for Herbalist foraging competition: wait between real harvests & cap per shift so players can still compete. */
const FORAGE_COOLDOWN_MS = { min: 9000, max: 12000 };
const MAX_NPC_FORAGE_PER_SHIFT = 4;
/** Kaeo's active bow hunting range and arrow damage in the forest. */
const HUNT_SCAN_PX = 9 * TILE_SIZE;
const HUNT_SHOOT_PX = 6.5 * TILE_SIZE;
const HUNT_ARROW_DAMAGE = 18;
/** Max distance (tiles) to show a subtle toast when an NPC gathers a wild item or downs a beast. */
const EVENT_TOAST_RANGE = 11;

export interface VillagersHooks
{
    forage?: () => Forage | undefined;
    beasts?: () => Beasts | undefined;
    onToast?: (message: string) => void;
}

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
    /** Time left before next visual work animation while performing a job activity. */
    workTimer: number;
    /** Active work spot & facing (e.g. facing a tree, cauldron, garden bed, or bookshelf). */
    workSpot: WorkSpot | null;
    /** Active real soil chore when Mali is tending her Village Farm. */
    farmChore: FarmChore | null;
    /** Active real wild forageable or ripe berry bush Somsi is walking to pick. */
    forageTarget: NpcForageTarget | null;
    /** Cooldown (ms) before Somsi picks another real wild forage spot. */
    forageCooldown: number;
    /** How many real wild spots Somsi has harvested during this shift. */
    foragePicked: number;
    /** Counter alternating job sub-actions (e.g. hoe vs water, or popping gathered items). */
    workCycle: number;
}

export class Villagers
{
    private readonly actors = new Map<string, Actor>();
    /** The stop each villager was last seen heading for, present or not. */
    private readonly seen = new Map<string, Stop>();
    /** One shared static group + one collider for all standing villagers (prevents collider leaks on map transitions). */
    private readonly blocks: Physics.Arcade.StaticGroup;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly hooks: VillagersHooks = {}
    )
    {
        this.blocks = scene.physics.add.staticGroup();
        scene.physics.add.collider(player, this.blocks);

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
        this.blocks.add(block);

        const eagerStart = stop.activity === 'saw' || stop.activity === 'butcher' || stop.activity === 'forge' || stop.activity === 'farm' || stop.activity === 'forage';
        const actor: Actor = {
            def, sprite, shadow, block, stop, path: [], goal: tile, waited: 0,
            leaving: false, facing: stop.facing, walked: 0,
            idle: eagerStart ? 500 : idleTime(), strolling: false, held: 0, midStep: false,
            workTimer: 900 + Math.random() * 1400,
            workSpot: null,
            farmChore: null,
            forageTarget: null,
            forageCooldown: 1200,
            foragePicked: 0,
            workCycle: 0,
        };
        this.actors.set(def.id, actor);
        this.stand(actor, stop.facing);
        if (eagerStart) { actor.idle = 500; }
        return actor;
    }

    private remove (actor: Actor)
    {
        this.level.setVillager(actor.def.id, null);
        actor.sprite.destroy();
        actor.shadow.destroy();
        this.blocks.remove(actor.block, true, true);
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
        actor.workSpot = null;
        actor.farmChore = null;
        actor.forageTarget = null;
        actor.forageCooldown = 1500;
        actor.foragePicked = 0;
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

    /** Standing around: watch a nearby player, otherwise perform job animations & move between work spots. */
    private loiter (actor: Actor, delta: number)
    {
        if (this.isPlayerNear(actor))
        {
            this.face(actor.def.id, this.player.x, this.player.y);
            actor.idle = Math.max(actor.idle, IDLE_MS.min);
            return;
        }
        if (actor.held > 0) { return; }

        const activity = actor.stop.activity ?? 'idle';
        if (actor.forageCooldown > 0) { actor.forageCooldown = Math.max(0, actor.forageCooldown - delta); }

        if (activity !== 'idle')
        {
            actor.workTimer -= delta;
            if (actor.workTimer <= 0)
            {
                actor.workTimer = WORK_ACTION_MS + Math.random() * 1100;
                this.performWorkAction(actor, activity);
            }
        }

        actor.idle -= delta;
        if (actor.idle > 0) { return; }
        actor.idle = idleTime();

        const player = this.level.worldToTile(this.player.x, this.player.y);
        const from = this.level.worldToTile(actor.sprite.x, actor.sprite.y);
        const avoidWarp = (x: number, y: number) =>
            (x === player.x && y === player.y)
            || this.level.warps.some(w => Math.abs(w.x - x) + Math.abs(w.y - y) <= 1);

        // Stay stationed at Sawhorse (Boun), Butcher/Tanning Rack (Kaeo), or Anvil (Thong) once positioned in front of it!
        if ((activity === 'saw' || activity === 'butcher' || activity === 'forge') && actor.workSpot?.prop)
        {
            return;
        }

        // Real wild foraging competition: Somsi scans unpicked herbs/mushrooms/eggs and ripe berry bushes in village & forest!
        if (activity === 'forage' && (this.level.name === 'village' || this.level.name === 'forest')
            && actor.forageCooldown <= 0 && actor.foragePicked < MAX_NPC_FORAGE_PER_SHIFT)
        {
            const forageSys = this.hooks.forage?.();
            const groundSpots = forageSys?.positions() ?? [];
            const ripeBushes = this.level.berryBushPositions()
                .filter(b => berries.isRipe(this.level.name, b.x, b.y, clock.day));
            const picked = pickNpcForageTarget(from, groundSpots, ripeBushes, 18);
            if (picked)
            {
                const grid = this.level.walkGrid();
                const standDirs: { dx: number; dy: number; face: Facing }[] = [
                    { dx: 0, dy: 1, face: 'up' },
                    { dx: 0, dy: -1, face: 'down' },
                    { dx: -1, dy: 0, face: 'right' },
                    { dx: 1, dy: 0, face: 'left' },
                ];
                const stand = picked.kind === 'ground' && !grid.isBlocked(picked.x, picked.y) && !avoidWarp(picked.x, picked.y)
                    ? { x: picked.x, y: picked.y, facing: actor.facing }
                    : standDirs
                        .map(d => ({ x: picked.x + d.dx, y: picked.y + d.dy, facing: d.face }))
                        .find(s => !grid.isBlocked(s.x, s.y) && !avoidWarp(s.x, s.y));
                if (stand)
                {
                    actor.forageTarget = picked;
                    actor.workSpot = { x: stand.x, y: stand.y, facing: stand.facing, prop: { x: picked.x, y: picked.y } };
                    if (stand.x === from.x && stand.y === from.y)
                    {
                        actor.facing = stand.facing;
                        actor.sprite.setFrame(`${actor.def.id}_${actor.facing}`);
                        actor.workTimer = 280;
                    }
                    else
                    {
                        this.setOff(actor, { x: stand.x, y: stand.y });
                        actor.strolling = true;
                    }
                    return;
                }
            }
        }

        // Active forest wildlife hunting: Kaeo tracks real living beasts and closes within bow range!
        if (activity === 'hunt' && this.level.name === 'forest')
        {
            const prey = this.nearestHuntPrey(actor);
            if (prey)
            {
                const dist = PMath.Distance.Between(actor.sprite.x, actor.sprite.y, prey.mind.x, prey.mind.y);
                if (dist > HUNT_SHOOT_PX)
                {
                    const preyTile = this.level.worldToTile(prey.mind.x, prey.mind.y);
                    const grid = this.level.walkGrid();
                    // Pick an open vantage tile ~3 tiles away from the beast
                    const offsets = [
                        { dx: -3, dy: 0 }, { dx: 3, dy: 0 }, { dx: 0, dy: 3 }, { dx: 0, dy: -3 },
                        { dx: -2, dy: 2 }, { dx: 2, dy: 2 }, { dx: -2, dy: -2 }, { dx: 2, dy: -2 },
                    ];
                    const vantage = offsets
                        .map(o => ({ x: preyTile.x + o.dx, y: preyTile.y + o.dy }))
                        .find(t => !grid.isBlocked(t.x, t.y) && !avoidWarp(t.x, t.y));
                    if (vantage)
                    {
                        actor.workSpot = null;
                        this.setOff(actor, vantage);
                        actor.strolling = true;
                        return;
                    }
                }
                else
                {
                    actor.workTimer = Math.min(actor.workTimer, 450);
                    return;
                }
            }
        }

        // Autonomous living Village Farm: Mali walks directly to the highest-priority soil chore (Harvest -> Plant -> Water -> Till).
        if (activity === 'farm' && this.level.name === 'village')
        {
            const chore = pickMaliChore(from);
            if (chore)
            {
                const grid = this.level.walkGrid();
                const standDirs: { dx: number; dy: number; face: Facing }[] = [
                    { dx: 0, dy: 1, face: 'up' },
                    { dx: 0, dy: -1, face: 'down' },
                    { dx: -1, dy: 0, face: 'right' },
                    { dx: 1, dy: 0, face: 'left' },
                ];
                const adjacent = standDirs
                    .map(d => ({ x: chore.x + d.dx, y: chore.y + d.dy, facing: d.face }))
                    .find(s => !grid.isBlocked(s.x, s.y) && !avoidWarp(s.x, s.y));
                if (adjacent)
                {
                    actor.farmChore = chore;
                    actor.workSpot = { x: adjacent.x, y: adjacent.y, facing: adjacent.facing, prop: { x: chore.x, y: chore.y } };
                    if (adjacent.x === from.x && adjacent.y === from.y)
                    {
                        actor.facing = adjacent.facing;
                        actor.sprite.setFrame(`${actor.def.id}_${actor.facing}`);
                        actor.workTimer = 300;
                    }
                    else
                    {
                        this.setOff(actor, { x: adjacent.x, y: adjacent.y });
                        actor.strolling = true;
                    }
                    return;
                }
            }
        }

        // First try to walk to a real job prop (tree for lumberjack, flower bed for farmer, cauldron/herbs for herbalist, bookshelf for librarian).
        if (activity !== 'idle')
        {
            const grid = this.level.walkGrid();
            const spot = pickWorkSpot(activity, actor.stop, from, {
                cols: this.level.cols,
                rows: this.level.rows,
                isBlocked: (x, y) => grid.isBlocked(x, y),
                groundAt: (x, y) => this.level.tileInfo(x, y)?.ground ?? null,
                objectAt: (x, y) => this.level.tileInfo(x, y)?.objects ?? null,
                bookshelfAt: (x, y) => this.level.bookshelfAt(x, y),
                isWarpNear: avoidWarp,
            });
            if (spot)
            {
                actor.workSpot = spot;
                this.setOff(actor, { x: spot.x, y: spot.y });
                actor.strolling = true;
                return;
            }
        }

        actor.workSpot = null;
        const target = pickStroll({
            grid: this.level.walkGrid(),
            home: actor.stop,
            from,
            radius: actor.stop.roam,
            avoid: avoidWarp,
        });
        if (!target) { return; }

        this.setOff(actor, target);
        actor.strolling = true;
    }

    /** Play a genuine profession animation using tools, watering cans, bows, seeds, and floating item pop-ups. */
    private performWorkAction (actor: Actor, activity: Exclude<NpcActivity, 'idle'>)
    {
        const { sprite } = actor;
        if (actor.workSpot)
        {
            actor.facing = actor.workSpot.facing;
            sprite.setFrame(`${actor.def.id}_${actor.facing}`);
        }
        const facing = actor.facing;
        const vec = FACING_VECTORS[facing];
        const front = actor.workSpot?.prop
            ? this.level.tileCenter(actor.workSpot.prop.x, actor.workSpot.prop.y)
            : { x: sprite.x + vec.x * 14, y: sprite.y + vec.y * 14 };
        actor.workCycle++;

        switch (activity)
        {
            case 'chop':
            {
                // Lumberjack swings a real Axe at nearby trees/timber with flying woodchips!
                const duration = 380;
                swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'axe', duration });
                this.scene.time.delayedCall(duration * IMPACT_AT, () =>
                {
                    if (!sprite.active) { return; }
                    burst(this.scene, front.x, front.y - 4, [0xc5935f, 0x8d5f3a, 0xeadbbc], 7);
                    if (actor.workCycle % 3 === 0)
                    {
                        popItem(this.scene, front.x, front.y - 8, 'wood');
                        economy.supply('carpenter', 'wood', 1);
                    }
                });
                break;
            }

            case 'saw':
            {
                // Lumberjack saws timber back-and-forth on his Carpenter Sawhorse with sawdust showers & plank pops!
                sawWood(this.scene, sprite, front, facing);
                this.scene.tweens.add({ targets: sprite, y: sprite.y - 1.5, duration: 140, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
                if (actor.workCycle % 2 === 0)
                {
                    this.scene.time.delayedCall(520, () =>
                    {
                        if (!sprite.active) { return; }
                        popItem(this.scene, front.x, front.y - 10, 'wood');
                        economy.supply('carpenter', 'wood', 1);
                    });
                }
                break;
            }

            case 'forage':
            {
                // Herbalist stirs cauldron in Apothecary, or ACTUALLY harvests real wild herbs/berries in Village & Forest!
                const inApothecary = this.level.name === 'apothecary';
                this.scene.tweens.add({ targets: sprite, scaleY: 0.88, duration: 180, yoyo: true, ease: 'Sine.easeInOut' });
                if (inApothecary)
                {
                    burst(this.scene, front.x, front.y - 10, [0x4ad66d, 0x74f2ce, 0xd8c6ff], 6);
                    if (actor.workCycle % 2 === 0)
                    {
                        popItem(this.scene, front.x, front.y - 14, actor.workCycle % 4 === 0 ? 'health_potion' : 'antidote');
                    }
                    break;
                }

                // Real foraging competition: harvest the targeted wild item or ripe berry bush before the player!
                const target = actor.forageTarget;
                if (target)
                {
                    actor.forageTarget = null;
                    actor.workSpot = null;
                    const targetPx = this.level.tileCenter(target.x, target.y);
                    if (target.kind === 'ground')
                    {
                        swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'scythe', duration: 300 });
                        this.scene.time.delayedCall(160, () =>
                        {
                            if (!sprite.active) { return; }
                            const pickedId = this.hooks.forage?.()?.collect(target.x, target.y);
                            if (pickedId)
                            {
                                actor.foragePicked++;
                                actor.forageCooldown = FORAGE_COOLDOWN_MS.min
                                    + Math.random() * (FORAGE_COOLDOWN_MS.max - FORAGE_COOLDOWN_MS.min);
                                economy.supply('apothecary', pickedId, 1);
                                burst(this.scene, targetPx.x, targetPx.y, [0x5cb85c, 0x74f2ce, 0xf2e8c6], 7);
                                popItem(this.scene, targetPx.x, targetPx.y - 8, pickedId);
                                const itemName = getItem(pickedId)?.name ?? pickedId;
                                this.notifyNearby(actor, `${actor.def.name} gathered the ${itemName}!`);
                            }
                        });
                    }
                    else if (berries.isRipe(this.level.name, target.x, target.y, clock.day))
                    {
                        this.scene.time.delayedCall(140, () =>
                        {
                            if (!sprite.active) { return; }
                            if (!berries.isRipe(this.level.name, target.x, target.y, clock.day)) { return; }
                            berries.pick(this.level.name, target.x, target.y, clock.day);
                            this.level.shakeBerryBush(target.x, target.y);
                            actor.foragePicked++;
                            actor.forageCooldown = FORAGE_COOLDOWN_MS.min
                                + Math.random() * (FORAGE_COOLDOWN_MS.max - FORAGE_COOLDOWN_MS.min);
                            economy.supply('apothecary', 'wild_berry', 1);
                            burst(this.scene, targetPx.x, targetPx.y - 6, [0x7b42b8, 0xb06ce0, 0x5ca84d], 7);
                            popItem(this.scene, targetPx.x, targetPx.y - 10, 'wild_berry');
                            this.notifyNearby(actor, `${actor.def.name} picked the Wild Berries!`);
                        });
                    }
                    actor.idle = 1400;
                    break;
                }

                swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'scythe', duration: 300 });
                this.scene.time.delayedCall(180, () =>
                {
                    if (!sprite.active) { return; }
                    burst(this.scene, front.x, front.y, [0x5cb85c, 0x74f2ce, 0xf2e8c6], 6);
                });
                break;
            }

            case 'farm':
            {
                // Real autonomous Village Farm: Mali harvests ripe crops, plants seeds, waters soil (darkens live!), and tills dirt!
                const chore = actor.farmChore ?? (this.level.name === 'village' ? pickMaliChore(this.level.worldToTile(sprite.x, sprite.y)) : null);
                if (chore && this.level.name === 'village')
                {
                    const targetPx = this.level.tileCenter(chore.x, chore.y);
                    actor.farmChore = null;
                    actor.idle = 950; // move swiftly to the next farm bed after finishing this tile
                    if (chore.kind === 'harvest')
                    {
                        this.scene.tweens.add({ targets: sprite, scaleY: 0.88, duration: 160, yoyo: true, ease: 'Sine.easeInOut' });
                        const harvested = applyMaliChore(chore, actor.workCycle);
                        burst(this.scene, targetPx.x, targetPx.y - 4, [0x74b355, 0xffe066, 0xf2a33a], 7);
                        if (harvested) { popItem(this.scene, targetPx.x, targetPx.y - 8, harvested); }
                    }
                    else if (chore.kind === 'plant')
                    {
                        tossSeeds(this.scene, { x: sprite.x, y: sprite.y }, targetPx, 0xd4b26a);
                        this.scene.time.delayedCall(220, () =>
                        {
                            if (!sprite.active) { return; }
                            applyMaliChore(chore, actor.workCycle);
                        });
                    }
                    else if (chore.kind === 'water')
                    {
                        pourWater(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'watering_can', duration: 400 }, targetPx, true);
                        this.scene.time.delayedCall(240, () =>
                        {
                            if (!sprite.active) { return; }
                            applyMaliChore(chore, actor.workCycle);
                        });
                    }
                    else
                    {
                        const duration = 340;
                        swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'hoe', duration });
                        this.scene.time.delayedCall(duration * IMPACT_AT, () =>
                        {
                            if (!sprite.active) { return; }
                            applyMaliChore(chore, actor.workCycle);
                            burst(this.scene, targetPx.x, targetPx.y, [0x9a704a, 0x66452c, 0x74b355], 5);
                        });
                    }
                    break;
                }

                // Fallback garden animation when all plot tiles are already watered & growing
                if (actor.workCycle % 2 === 0)
                {
                    pourWater(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'watering_can', duration: 420 }, front, true);
                }
                else
                {
                    const duration = 340;
                    swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'hoe', duration });
                    this.scene.time.delayedCall(duration * IMPACT_AT, () =>
                    {
                        if (!sprite.active) { return; }
                        burst(this.scene, front.x, front.y, [0x9a704a, 0x66452c, 0x74b355], 5);
                    });
                }
                break;
            }

            case 'ranch':
            {
                // Rancher tends the village barn herd: tosses golden hay/feed and gathers fresh milk, wool & eggs!
                tossSeeds(this.scene, { x: sprite.x, y: sprite.y }, front, 0xf2c94c);
                this.scene.time.delayedCall(220, () =>
                {
                    if (!sprite.active) { return; }
                    burst(this.scene, front.x, front.y - 4, [0xff9eb5, 0xf2c94c, 0xffffff], 6);
                    if (actor.workCycle % 2 === 0)
                    {
                        const goods = ['milk', 'wool', 'egg'];
                        const item = goods[Math.floor(actor.workCycle / 2) % goods.length];
                        popItem(this.scene, sprite.x, sprite.y - 14, item);
                        economy.supply('ranch', item, 1);
                    }
                });
                break;
            }

            case 'hunt':
            {
                // Forest Hunter actively tracks & shoots real wild forest beasts (boar, snake, dhole) for meat & hides!
                const beastsSys = this.hooks.beasts?.();
                const prey = this.nearestHuntPrey(actor);
                if (prey && beastsSys && PMath.Distance.Between(sprite.x, sprite.y, prey.mind.x, prey.mind.y) <= HUNT_SHOOT_PX + TILE_SIZE)
                {
                    const dx = prey.mind.x - sprite.x;
                    const dy = prey.mind.y - sprite.y;
                    actor.facing = facingFromVector(dx, dy, actor.facing);
                    sprite.setFrame(`${actor.def.id}_${actor.facing}`);
                    const angle = Math.atan2(dy, dx);
                    const targetX = prey.mind.x;
                    const targetY = prey.mind.y - 4;
                    const flightMs = Math.max(120, Math.min(300, Math.round(Math.hypot(dx, dy) * 2.2)));

                    drawBow(this.scene, { x: sprite.x, y: sprite.y, angle, duration: 420 }, () =>
                    {
                        if (!sprite.active) { return; }
                        const sx = sprite.x + Math.cos(angle) * 10;
                        const sy = sprite.y - 6 + Math.sin(angle) * 10;
                        const arrow = this.scene.add.image(sx, sy, TextureKey.Items, 'arrow')
                            .setScale(0.75)
                            .setRotation(angle + Math.PI / 4)
                            .setDepth(11);
                        this.scene.tweens.add({
                            targets: arrow,
                            x: targetX,
                            y: targetY,
                            duration: flightMs,
                            onComplete: () =>
                            {
                                arrow.destroy();
                                if (!sprite.active || !beastsSys.alive(prey)) { return; }
                                const killed = beastsSys.strike(prey, HUNT_ARROW_DAMAGE, { x: sprite.x, y: sprite.y });
                                if (killed)
                                {
                                    const trophy = huntTrophyFor(prey.def.id);
                                    economy.supply('hunter', trophy, 1);
                                    if (prey.def.id === 'boar') { economy.supply('hunter', 'hide', 1); }
                                    popItem(this.scene, targetX, targetY - 10, trophy);
                                    this.notifyNearby(actor, `${actor.def.name} hunted a ${prey.def.name}!`);
                                }
                            },
                        });
                    });
                    break;
                }

                // Fallback archery practice shot when no wild prey is within bow range
                const angle = Math.atan2(vec.y, vec.x);
                drawBow(this.scene, { x: sprite.x, y: sprite.y, angle, duration: 420 }, () =>
                {
                    if (!sprite.active) { return; }
                    const sx = sprite.x + vec.x * 10;
                    const sy = sprite.y - 6 + vec.y * 10;
                    const arrow = this.scene.add.image(sx, sy, TextureKey.Items, 'arrow')
                        .setScale(0.75)
                        .setRotation(angle + Math.PI / 4)
                        .setDepth(11);
                    this.scene.tweens.add({
                        targets: arrow,
                        x: sx + vec.x * 42,
                        y: sy + vec.y * 42,
                        alpha: 0,
                        duration: 240,
                        onComplete: () => arrow.destroy(),
                    });
                });
                break;
            }

            case 'butcher':
            {
                // Forest Hunter slices hunted meat & scrapes hides at his Cabin Butcher Block / Tanning Rack!
                butcherWork(this.scene, sprite, front, facing);
                this.scene.tweens.add({ targets: sprite, scaleY: 0.92, duration: 150, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
                if (actor.workCycle % 2 === 0)
                {
                    const cuts = ['boar_meat', 'hide', 'snake_skin'];
                    const cut = cuts[Math.floor(actor.workCycle / 2) % cuts.length];
                    this.scene.time.delayedCall(460, () =>
                    {
                        if (!sprite.active) { return; }
                        popItem(this.scene, front.x, front.y - 10, cut);
                        economy.supply('hunter', cut, 1);
                    });
                }
                break;
            }

            case 'forge':
            {
                // Blacksmith hammers red-hot metal on his Anvil with molten spark showers & freshly forged ingot pops!
                forgeAnvil(this.scene, sprite, front, facing);
                this.scene.tweens.add({ targets: sprite, scaleY: 0.92, duration: 130, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
                if (actor.workCycle % 2 === 0)
                {
                    const bars = ['copper_bar', 'iron_bar', 'gold_bar'];
                    const bar = bars[Math.floor(actor.workCycle / 2) % bars.length];
                    this.scene.time.delayedCall(520, () =>
                    {
                        if (!sprite.active) { return; }
                        popItem(this.scene, front.x, front.y - 12, bar);
                        if (bar === 'copper_bar') { economy.supply('general', 'copper_bar', 1); }
                    });
                }
                break;
            }

            case 'mine':
            {
                // Miner swings a Pickaxe directly into Mine L1 ore nodes with rock/copper sparks & ore pops!
                const duration = 380;
                swingTool(this.scene, { x: sprite.x, y: sprite.y, facing, itemId: 'pickaxe', duration });
                this.scene.time.delayedCall(duration * IMPACT_AT, () =>
                {
                    if (!sprite.active) { return; }
                    burst(this.scene, front.x, front.y - 4, [0xd08850, 0x9aa4b2, 0xffe066, 0xffffff], 8);
                    if (actor.workCycle % 3 === 0)
                    {
                        popItem(this.scene, front.x, front.y - 8, actor.workCycle % 6 === 0 ? 'coal' : 'copper_ore');
                    }
                });
                break;
            }

            case 'read':
            {
                // Librarian gently nods while reading/curating bookshelves with warm golden page motes!
                this.scene.tweens.add({ targets: sprite, y: sprite.y - 1.5, duration: 220, yoyo: true, ease: 'Sine.easeInOut' });
                burst(this.scene, front.x, front.y - 8, [0xf8e5c2, 0xffe066, 0x9ad1ff], 5);
                break;
            }

            case 'sell':
            {
                // Village Merchant welcomes shoppers at the General Store with golden coin sparkles & featured goods!
                this.scene.tweens.add({ targets: sprite, scaleY: 1.06, duration: 150, yoyo: true, ease: 'Sine.easeInOut' });
                burst(this.scene, sprite.x, sprite.y - 10, [0xffe066, 0xf2c94c, 0xffffff], 5);
                if (actor.workCycle % 3 === 0)
                {
                    const stock = ['turnip_seeds', 'honey', 'arrow', 'health_potion'];
                    popItem(this.scene, sprite.x, sprite.y - 14, stock[(actor.workCycle / 3) % stock.length | 0]);
                }
                break;
            }

            case 'trade':
            {
                // Visiting villager sells their profession's goods to Dao and buys supplies in return!
                const trades = actor.def.trades;
                const selling = actor.workCycle % 2 === 1;
                this.scene.tweens.add({ targets: sprite, y: sprite.y - 2, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
                if (trades)
                {
                    popItem(this.scene, sprite.x, sprite.y - 14, selling ? trades.sells : trades.buys);
                    if (selling) { economy.supply('general', trades.sells, 1); }
                }
                // Golden coin shimmer exchanging hands between shopper & merchant!
                burst(this.scene, (sprite.x + front.x) / 2, front.y - 6, selling ? [0xffe066, 0xf2a33a, 0xffffff] : [0x74d6ff, 0xffe066], 6);
                break;
            }
        }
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
            else
            {
                const face = actor.workSpot ? actor.workSpot.facing : actor.strolling ? actor.facing : actor.stop.facing;
                this.stand(actor, face);
                if (actor.workSpot) { actor.workTimer = 350; }
            }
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

    private nearestHuntPrey (actor: Actor)
    {
        const beastsSys = this.hooks.beasts?.();
        if (!beastsSys) { return null; }
        const candidates = beastsSys.living().map(p => ({
            prey: p,
            id: p.id,
            species: p.def.id,
            x: p.mind.x,
            y: p.mind.y,
            damage: p.def.damage,
            boss: p.def.boss,
        }));
        return pickHuntPrey(actor.sprite, candidates, HUNT_SCAN_PX)?.prey ?? null;
    }

    private notifyNearby (actor: Actor, message: string)
    {
        if (!this.hooks.onToast) { return; }
        const a = this.level.worldToTile(actor.sprite.x, actor.sprite.y);
        const p = this.level.worldToTile(this.player.x, this.player.y);
        if (Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)) <= EVENT_TOAST_RANGE)
        {
            this.hooks.onToast(message);
        }
    }
}
