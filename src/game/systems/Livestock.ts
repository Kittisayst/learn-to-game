// Barn livestock (Cows & Sheep) grazing outside the Farm Barn (player-owned)
// and in Uncle Kham's Village Barn Pasture (village ambient herd).
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';
import { clock } from '../state/clock';
import { livestock, type BarnAnimal, type LivestockKind } from '../state/livestock';
import type { Level } from '../world/Level';
import type { TilePoint } from './Pathfinder';

const SPEED = 11; // gentle grazing stroll (px/s)
const BEDTIME = 19 * 60 + 30;

interface Actor
{
    /** Positive id = player-owned BarnAnimal; negative id = village herd (decorative, pettable). */
    id: number;
    kind: LivestockKind;
    ready: boolean;
    owned: boolean;
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    sparkle?: GameObjects.Arc;
    goal: PMath.Vector2 | null;
    pause: number;
    held: number;
    age: number;
    bounds: { x1: number; y1: number; x2: number; y2: number };
}

export class Livestock
{
    private readonly actors = new Map<number, Actor>();

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        if (level.name === 'village')
        {
            this.spawnVillageHerd();
            return;
        }
        if (!level.findBuilding('barn')) { return; }

        const unsubscribe = livestock.subscribe(() => this.syncFarm());
        scene.events.once('shutdown', unsubscribe);
        this.syncFarm();
    }

    update (delta: number)
    {
        const out = clock.minutes < BEDTIME;

        for (const actor of this.actors.values())
        {
            actor.sprite.setVisible(out);
            actor.shadow.setVisible(out);
            actor.sparkle?.setVisible(out && actor.ready);
            if (!out) { continue; }

            actor.age += delta;
            this.move(actor, delta);
            actor.sprite.setDepth(actorDepth(actor.sprite.y));
            actor.shadow.setPosition(actor.sprite.x, actor.sprite.y);
            if (actor.sparkle)
            {
                const bob = Math.sin(actor.age / 240) * 1.5;
                actor.sparkle.setPosition(actor.sprite.x, actor.sprite.y - 21 + bob);
            }
        }
    }

    /** Livestock standing on (tx, ty), if any. */
    at (tx: number, ty: number): { id: number; kind: LivestockKind; ready: boolean; owned: boolean } | undefined
    {
        for (const actor of this.actors.values())
        {
            if (!actor.sprite.visible) { continue; }
            const tile = this.tileOf(actor);
            if (tile.x === tx && tile.y === ty)
            {
                return { id: actor.id, kind: actor.kind, ready: actor.ready, owned: actor.owned };
            }
        }
        return undefined;
    }

    /** Pause an animal while the player walks over to pet, milk, or shear it. */
    hail (id: number): TilePoint | undefined
    {
        const actor = this.actors.get(id);
        if (!actor) { return undefined; }

        actor.held = 4000;
        actor.goal = null;
        return this.tileOf(actor);
    }

    /** Floating heart above a happy cow or sheep. */
    love (id: number)
    {
        const actor = this.actors.get(id);
        if (!actor) { return; }

        const heart = this.scene.add.graphics().setDepth(31);
        heart.fillStyle(0x2a1c26).fillRect(-4, -3, 9, 5).fillRect(-3, 2, 7, 1).fillRect(-2, 3, 5, 1).fillRect(-1, 4, 3, 1);
        heart.fillStyle(0xe8506a).fillRect(-3, -2, 3, 3).fillRect(1, -2, 3, 3).fillRect(-2, 0, 5, 2).fillRect(-1, 2, 3, 1);
        heart.setPosition(actor.sprite.x, actor.sprite.y - 22);

        this.scene.tweens.add({
            targets: heart, y: heart.y - 9, alpha: 0, delay: 300, duration: 700, onComplete: () => heart.destroy(),
        });
    }

    positions (): { id: string; x: number; y: number }[]
    {
        return [...this.actors.values()]
            .filter(a => a.sprite.visible)
            .map(a => ({ id: `${a.kind}${a.id}`, x: a.sprite.x, y: a.sprite.y - 2 }));
    }

    private spawnVillageHerd ()
    {
        // Uncle Kham's village herd grazing inside his fenced Barn Pasture (x=51..53, y=13..15)!
        const pasture = { x1: 51, y1: 13, x2: 53, y2: 15 };
        const herd: { id: number; kind: LivestockKind; x: number; y: number }[] = [
            { id: -1, kind: 'cow',   x: 51, y: 13 },
            { id: -2, kind: 'sheep', x: 53, y: 13 },
            { id: -3, kind: 'cow',   x: 52, y: 15 },
            { id: -4, kind: 'sheep', x: 51, y: 15 },
        ];
        for (const h of herd)
        {
            this.createActor({ id: h.id, kind: h.kind, ready: false, owned: false }, { x: h.x, y: h.y }, pasture);
        }
    }

    private syncFarm ()
    {
        const barn = this.level.findBuilding('barn');
        if (!barn) { return; }

        const bounds = {
            x1: barn.x - 1,
            y1: barn.y + barn.h,
            x2: barn.x + barn.w,
            y2: Math.min(this.level.rows - 2, barn.y + barn.h + 3),
        };

        const list = livestock.animals;
        const aliveIds = new Set(list.map(a => a.id));
        for (const [id, actor] of this.actors)
        {
            if (!aliveIds.has(id))
            {
                actor.sprite.destroy();
                actor.shadow.destroy();
                actor.sparkle?.destroy();
                this.actors.delete(id);
            }
        }

        for (const animal of list)
        {
            const existing = this.actors.get(animal.id);
            if (existing)
            {
                existing.ready = animal.ready;
                this.applyFrame(existing, 'stand');
                continue;
            }

            const spots: TilePoint[] = [];
            for (let y = bounds.y1; y <= bounds.y2; y++)
            {
                for (let x = bounds.x1; x <= bounds.x2; x++)
                {
                    if (this.canStand(x, y, bounds)) { spots.push({ x, y }); }
                }
            }
            const spot = spots.length > 0 ? spots[PMath.Between(0, spots.length - 1)] : { x: barn.x + 3, y: barn.y + barn.h };
            this.createActor(
                { id: animal.id, kind: animal.kind, ready: animal.ready, owned: true },
                spot,
                bounds
            );
        }
    }

    private createActor (
        meta: Pick<BarnAnimal, 'id' | 'kind' | 'ready'> & { owned: boolean },
        tile: TilePoint,
        bounds: Actor['bounds']
    )
    {
        const foot = this.footAt(tile);
        const startFrame = meta.kind === 'cow' ? 'cow_stand' : (meta.ready || !meta.owned ? 'sheep_fluffy' : 'sheep_sheared');
        const sprite = this.scene.add.image(foot.x, foot.y, TextureKey.Livestock, startFrame)
            .setOrigin(0.5, 1)
            .setFlipX(Math.random() < 0.5)
            .setDepth(actorDepth(foot.y));
        const shadow = this.scene.add.image(foot.x, foot.y, TextureKey.ShadowActor)
            .setScale(1.15, 0.9)
            .setDepth(SHADOW_DEPTH);
        const sparkle = meta.owned
            ? this.scene.add.circle(foot.x, foot.y - 21, 2.6, 0xffe066, 0.92).setDepth(30).setVisible(meta.ready)
            : undefined;

        this.actors.set(meta.id, {
            id: meta.id,
            kind: meta.kind,
            ready: meta.ready,
            owned: meta.owned,
            sprite,
            shadow,
            sparkle,
            goal: null,
            pause: PMath.Between(700, 2600),
            held: 0,
            age: Math.random() * 2000,
            bounds,
        });
    }

    private applyFrame (actor: Actor, pose: 'stand' | 'step' | 'eat')
    {
        if (actor.kind === 'cow')
        {
            actor.sprite.setFrame(`cow_${pose}`);
            return;
        }
        // Owned sheared sheep show their trimmed coat until wool regrows!
        if (actor.owned && !actor.ready)
        {
            actor.sprite.setFrame('sheep_sheared');
            return;
        }
        actor.sprite.setFrame(pose === 'step' ? 'sheep_step' : 'sheep_fluffy');
    }

    private move (actor: Actor, delta: number)
    {
        const { sprite } = actor;
        if (actor.held > 0)
        {
            actor.held -= delta;
            this.applyFrame(actor, 'stand');
            return;
        }

        if (actor.goal)
        {
            const left = PMath.Distance.Between(sprite.x, sprite.y, actor.goal.x, actor.goal.y);
            const step = (SPEED * delta) / 1000;
            if (left <= step)
            {
                sprite.setPosition(actor.goal.x, actor.goal.y);
                actor.goal = null;
                actor.pause = PMath.Between(900, 3200);
                return;
            }
            sprite.x += ((actor.goal.x - sprite.x) / left) * step;
            sprite.y += ((actor.goal.y - sprite.y) / left) * step;
            this.applyFrame(actor, Math.floor(actor.age / 220) % 2 ? 'step' : 'stand');
            return;
        }

        actor.pause -= delta;
        const grazing = Math.floor((actor.age + Math.abs(actor.id) * 900) / 500) % 5 === 0;
        this.applyFrame(actor, grazing ? 'eat' : 'stand');
        if (actor.pause > 0) { return; }

        const from = this.tileOf(actor);
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
            .filter(t => this.canStand(t.x, t.y, actor.bounds));
        if (options.length === 0) { actor.pause = 1200; return; }

        const next = options[PMath.Between(0, options.length - 1)];
        actor.goal = this.footAt(next);
        if (actor.goal.x !== sprite.x) { sprite.setFlipX(actor.goal.x > sprite.x); }
    }

    private canStand (tx: number, ty: number, b: Actor['bounds']): boolean
    {
        if (tx < b.x1 || tx > b.x2 || ty < b.y1 || ty > b.y2) { return false; }
        if (this.level.isBlocked(tx, ty) || this.level.warpAt(tx, ty)) { return false; }
        return true;
    }

    private tileOf (actor: Actor): TilePoint
    {
        return this.level.worldToTile(actor.sprite.x, actor.sprite.y - 4);
    }

    private footAt (tile: TilePoint): PMath.Vector2
    {
        const center = this.level.tileCenter(tile.x, tile.y);
        return new PMath.Vector2(center.x, (tile.y + 1) * TILE_SIZE - 2);
    }
}
