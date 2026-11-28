import { GameObjects, Math as PMath, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { SHADOW_DEPTH, TextureKey } from '../config';
import { actorDepth, type Player } from '../entities/Player';
import type { Slot } from '../state/containers';
import { hotbar } from '../state/hotbar';
import type { Facing } from './Targeting';
import type { Level } from '../world/Level';

const TOSS_MS = 280;
const PICKUP_DELAY_MS = 1200;
const MAGNET_RADIUS = 26;
const PICKUP_RADIUS = 10;
const MAGNET_SPEED = 110; // px / second
const TOSS_DISTANCE = 18;
const ARC_HEIGHT = 10;

const FACING_VEC: Record<Facing, [number, number]> = {
    down: [0, 1],
    up: [0, -1],
    left: [-1, 0],
    right: [1, 0],
};

interface GroundDrop
{
    slot: Slot;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    x: number;
    y: number;
    age: number;
    phase: number;
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
}

/**
 * Items dropped onto the ground of the current map. They toss out onto a nearby walkable spot,
 * bob gently, and fly back into the player's bag when walked over. Cleared on map change or sleep.
 */
export class Drops
{
    private readonly items: GroundDrop[] = [];

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
    )
    {}

    /** Toss a stack from the player onto a nearby open spot. */
    spawn (slot: Slot)
    {
        const fromX = this.player.x;
        const fromY = this.player.y;
        const { x: toX, y: toY } = this.landingSpot(fromX, fromY, this.player.facing);

        const shadow = this.scene.add.image(fromX, fromY + 3, TextureKey.ShadowActor)
            .setScale(0.55)
            .setAlpha(0.75)
            .setDepth(SHADOW_DEPTH);

        const sprite = this.scene.add.image(fromX, fromY - 6, TextureKey.Items, slot.id)
            .setScale(0.75)
            .setDepth(actorDepth(fromY));

        this.items.push({
            slot: { ...slot },
            fromX,
            fromY,
            toX,
            toY,
            x: fromX,
            y: fromY,
            age: 0,
            phase: Math.random() * Math.PI * 2,
            sprite,
            shadow,
        });
    }

    update (delta: number, time: number)
    {
        const dt = delta / 1000;

        for (let i = this.items.length - 1; i >= 0; i--)
        {
            const drop = this.items[i];
            drop.age += delta;

            let lift = 0;
            if (drop.age < TOSS_MS)
            {
                const t = drop.age / TOSS_MS;
                drop.x = PMath.Linear(drop.fromX, drop.toX, t);
                drop.y = PMath.Linear(drop.fromY, drop.toY, t);
                lift = Math.sin(t * Math.PI) * ARC_HEIGHT;
            }
            else
            {
                if (drop.age - delta < TOSS_MS)
                {
                    drop.x = drop.toX;
                    drop.y = drop.toY;
                }

                lift = 2 + Math.sin(time / 280 + drop.phase) * 1.4;

                if (drop.age >= PICKUP_DELAY_MS && hotbar.canAdd(drop.slot.id))
                {
                    const dx = this.player.x - drop.x;
                    const dy = this.player.y - drop.y;
                    const dist = Math.hypot(dx, dy);

                    if (dist <= PICKUP_RADIUS)
                    {
                        hotbar.add(drop.slot.id, drop.slot.count);
                        sfx.play('blip');
                        drop.sprite.destroy();
                        drop.shadow.destroy();
                        this.items.splice(i, 1);
                        continue;
                    }

                    if (dist <= MAGNET_RADIUS)
                    {
                        const step = Math.min(dist, MAGNET_SPEED * dt);
                        drop.x += (dx / dist) * step;
                        drop.y += (dy / dist) * step;
                    }
                }
            }

            drop.shadow.setPosition(Math.round(drop.x), Math.round(drop.y) + 3);
            drop.sprite.setPosition(Math.round(drop.x), Math.round(drop.y - 4 - lift));
            drop.sprite.setDepth(actorDepth(drop.y));
        }
    }

    /** Pick an open nearby spot: ahead first, then behind/sides (useful when facing a chest), else at feet. */
    private landingSpot (x: number, y: number, facing: Facing): { x: number; y: number }
    {
        const [fx, fy] = FACING_VEC[facing];
        const candidates: [number, number][] = [
            [fx, fy],
            [-fx, -fy],
            [-fy, fx],
            [fy, -fx],
        ];

        for (const [dx, dy] of candidates)
        {
            const tx = x + dx * TOSS_DISTANCE + PMath.Between(-4, 4);
            const ty = y + dy * TOSS_DISTANCE + PMath.Between(-4, 4);
            const tile = this.level.worldToTile(tx, ty);
            if (!this.level.isBlocked(tile.x, tile.y))
            {
                return { x: tx, y: ty };
            }
        }

        return { x: x + PMath.Between(-4, 4), y: y + PMath.Between(-4, 4) };
    }
}
