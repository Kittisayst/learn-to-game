// The hens pottering about below the coop (rules and saved state are in state/animals.ts). Only their
// whereabouts live here: they start somewhere new on each visit and go indoors in the evening.
// They never block the way. Also shows the eggs waiting in the coop's nests.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';
import { animals } from '../state/animals';
import { clock } from '../state/clock';
import type { Level } from '../world/Level';
import type { TilePoint } from './Pathfinder';

const SPEED = 14; // px / second
const BEDTIME = 19 * 60;
/** The yard: below the coop, this deep and this much wider on each side. */
const YARD = { depth: 4, side: 1 };

interface Actor
{
    id: number;
    colour: 'white' | 'brown';
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    goal: PMath.Vector2 | null;
    /** Ms left standing about, and ms left waiting for the player. */
    pause: number;
    held: number;
    age: number;
}

export class Hens
{
    private readonly actors = new Map<number, Actor>();
    private readonly nests: GameObjects.Image[] = [];

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        if (!level.findBuilding('coop')) { return; }

        const unsubscribe = animals.subscribe(() => this.sync());
        scene.events.once('shutdown', unsubscribe);
        this.sync();
    }

    update (delta: number)
    {
        const out = clock.minutes < BEDTIME;

        for (const actor of this.actors.values())
        {
            actor.sprite.setVisible(out);
            actor.shadow.setVisible(out);
            if (!out) { continue; }

            actor.age += delta;
            this.move(actor, delta);
            actor.sprite.setDepth(actorDepth(actor.sprite.y));
            actor.shadow.setPosition(actor.sprite.x, actor.sprite.y);
        }
    }

    /** The hen standing on a tile, if any. */
    at (tx: number, ty: number): { id: number } | undefined
    {
        for (const actor of this.actors.values())
        {
            if (!actor.sprite.visible) { continue; }

            const tile = this.tileOf(actor);
            if (tile.x === tx && tile.y === ty) { return { id: actor.id }; }
        }
        return undefined;
    }

    /** Ask a hen to wait while the player comes over; returns where it is. */
    hail (id: number): TilePoint | undefined
    {
        const actor = this.actors.get(id);
        if (!actor) { return undefined; }

        actor.held = 4000;
        actor.goal = null;
        return this.tileOf(actor);
    }

    /** A little heart over a hen that was just petted. */
    love (id: number)
    {
        const actor = this.actors.get(id);
        if (!actor) { return; }

        const heart = this.scene.add.graphics().setDepth(31);
        heart.fillStyle(0x2a1c26).fillRect(-4, -3, 9, 5).fillRect(-3, 2, 7, 1).fillRect(-2, 3, 5, 1).fillRect(-1, 4, 3, 1);
        heart.fillStyle(0xe8506a).fillRect(-3, -2, 3, 3).fillRect(1, -2, 3, 3).fillRect(-2, 0, 5, 2).fillRect(-1, 2, 3, 1);
        heart.setPosition(actor.sprite.x, actor.sprite.y - 18);

        this.scene.tweens.add({
            targets: heart, y: heart.y - 8, alpha: 0, delay: 300, duration: 700, onComplete: () => heart.destroy(),
        });
    }

    positions (): { id: string; x: number; y: number }[]
    {
        return [...this.actors.values()]
            .filter(actor => actor.sprite.visible)
            .map(actor => ({ id: `hen${actor.id}`, x: actor.sprite.x, y: actor.sprite.y - 2 }));
    }

    private move (actor: Actor, delta: number)
    {
        const { sprite, colour } = actor;
        const frame = (pose: 'stand' | 'step' | 'peck') => sprite.setFrame(`${colour}_${pose}`);

        if (actor.held > 0)
        {
            actor.held -= delta;
            frame('stand');
            return;
        }

        if (actor.goal)
        {
            const left = PMath.Distance.Between(sprite.x, sprite.y, actor.goal.x, actor.goal.y);
            const step = SPEED * delta / 1000;
            if (left <= step)
            {
                sprite.setPosition(actor.goal.x, actor.goal.y);
                actor.goal = null;
                actor.pause = PMath.Between(500, 2600);
                return;
            }
            sprite.x += (actor.goal.x - sprite.x) / left * step;
            sprite.y += (actor.goal.y - sprite.y) / left * step;
            frame(Math.floor(actor.age / 160) % 2 ? 'step' : 'stand');
            return;
        }

        actor.pause -= delta;
        // Standing about, now and then bobbing for a seed (more often for some hens than others).
        frame(Math.floor((actor.age + actor.id * 700) / 350) % (4 + actor.id % 3) === 0 ? 'peck' : 'stand');
        if (actor.pause > 0) { return; }

        const from = this.tileOf(actor);
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
            .filter(tile => this.canStand(tile.x, tile.y));
        if (options.length === 0) { actor.pause = 1000; return; }

        const next = options[PMath.Between(0, options.length - 1)];
        actor.goal = this.footAt(next);
        if (actor.goal.x !== sprite.x) { sprite.setFlipX(actor.goal.x > sprite.x); }
    }

    /** One actor per hen in the coop, and an egg in each used nest. */
    private sync ()
    {
        const coop = this.level.findBuilding('coop')!;

        for (const hen of animals.hens)
        {
            if (this.actors.has(hen.id)) { continue; }

            const spots: TilePoint[] = [];
            for (let y = coop.y + coop.h; y < coop.y + coop.h + YARD.depth; y++)
            {
                for (let x = coop.x - YARD.side; x < coop.x + coop.w + YARD.side; x++)
                {
                    if (this.canStand(x, y)) { spots.push({ x, y }); }
                }
            }
            if (spots.length === 0) { continue; }

            const foot = this.footAt(spots[PMath.Between(0, spots.length - 1)]);
            const colour = hen.id % 2 ? 'white' : 'brown';
            this.actors.set(hen.id, {
                id: hen.id,
                colour,
                sprite: this.scene.add.image(foot.x, foot.y, TextureKey.Chicken, `${colour}_stand`)
                    .setOrigin(0.5, 1)
                    .setFlipX(Math.random() < 0.5),
                shadow: this.scene.add.image(foot.x, foot.y, TextureKey.ShadowActor).setScale(0.8).setDepth(SHADOW_DEPTH),
                goal: null,
                pause: PMath.Between(300, 2000),
                held: 0,
                age: 0,
            });
        }

        // Hens that are gone (a new game).
        for (const [id, actor] of this.actors)
        {
            if (animals.hens.some(hen => hen.id === id)) { continue; }
            actor.sprite.destroy();
            actor.shadow.destroy();
            this.actors.delete(id);
        }

        this.nests.splice(0).forEach(egg => egg.destroy());
        const foot = (coop.y + coop.h) * TILE_SIZE;
        const waiting = [
            ...new Array<string>(animals.eggs.large_egg).fill('large_egg'),
            ...new Array<string>(animals.eggs.egg).fill('egg'),
        ];
        // The three nest boxes drawn on the right of the coop (art/buildings.px.js).
        waiting.slice(0, 3).forEach((kind, i) =>
        {
            this.nests.push(this.scene.add.image(coop.x * TILE_SIZE + 63.5 + i * 8.5, foot - 15, TextureKey.Items, kind)
                .setScale(0.5)
                .setDepth(actorDepth(foot - TILE_SIZE) + 0.000001));
        });
    }

    private canStand (tx: number, ty: number): boolean
    {
        const coop = this.level.findBuilding('coop')!;
        return tx >= coop.x - YARD.side && tx < coop.x + coop.w + YARD.side
            && ty >= coop.y + coop.h && ty < coop.y + coop.h + YARD.depth
            && !this.level.isBlocked(tx, ty) && !this.level.warpAt(tx, ty);
    }

    /** Where a hen's feet go on a tile. */
    private footAt (tile: TilePoint): PMath.Vector2
    {
        return new PMath.Vector2((tile.x + 0.5) * TILE_SIZE, (tile.y + 1) * TILE_SIZE - 3);
    }

    private tileOf (actor: Actor): TilePoint
    {
        return this.level.worldToTile(actor.sprite.x, actor.sprite.y - 4);
    }
}
