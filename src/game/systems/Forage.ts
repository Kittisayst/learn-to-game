// Renders and collects daily wild forageables (herbs, mushrooms, berries, bird eggs, moonflowers) on the current map.
import { GameObjects, Scene } from 'phaser';
import { actorDepth } from '../entities/Player';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { getItem } from '../items/items';
import { clock } from '../state/clock';
import { forage } from '../state/forage';
import { placed } from '../state/placed';
import { seasonFor } from '../state/seasons';
import { soil } from '../state/soil';
import { weather } from '../state/weather';
import type { Level } from '../world/Level';

interface RenderedSpot
{
    item: string;
    sprite: GameObjects.Image;
    shadow: GameObjects.Ellipse;
    glow?: GameObjects.Arc;
}

/** Daily wild forageables lying on the ground of the current map. */
export class Forage
{
    private readonly spots = new Map<string, RenderedSpot>();

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        this.spawn();
    }

    /** Item id lying on tile (tx, ty), or null if none. */
    at (tx: number, ty: number): { id: string; name: string } | null
    {
        const entry = this.spots.get(`${tx},${ty}`);
        if (!entry) { return null; }
        const def = getItem(entry.item);
        return def ? { id: def.id, name: def.name } : null;
    }

    /** Pick up the forageable at (tx, ty) and mark it collected for today. Returns the item id, or null. */
    collect (tx: number, ty: number): string | null
    {
        const key = `${tx},${ty}`;
        const entry = this.spots.get(key);
        if (!entry) { return null; }

        this.spots.delete(key);
        forage.pick(this.level.name, clock.day, tx, ty);
        entry.sprite.destroy();
        entry.shadow.destroy();
        entry.glow?.destroy();
        return entry.item;
    }

    private spawn ()
    {
        const candidates: { x: number; y: number }[] = [];
        for (let y = 2; y < this.level.rows - 2; y++)
        {
            for (let x = 2; x < this.level.cols - 2; x++)
            {
                if (this.level.isBlocked(x, y)) { continue; }
                if (this.level.warpAt(x, y)) { continue; }
                const info = this.level.tileInfo(x, y);
                if (info?.objects) { continue; }
                if (placed.at(this.level.name, x, y)) { continue; }
                if (soil.at(this.level.name, x, y)) { continue; }
                const ground = info?.ground ?? null;
                // Outdoor maps spawn on grass; beach spawns on sand; underground mines spawn on cave_floor.
                const okGround = this.level.dark
                    ? ground === 'cave_floor'
                    : this.level.name === 'beach'
                    ? ground === 'sand'
                    : ground === 'grass';
                if (!okGround) { continue; }
                candidates.push({ x, y });
            }
        }

        const chosen = forage.spotsFor(this.level.name, clock.day, weather.isRaining, candidates, seasonFor(clock.day).id);
        for (const spot of chosen)
        {
            const center = this.level.tileCenter(spot.x, spot.y);
            const shadow = this.scene.add.ellipse(center.x, center.y + 5, 11, 4, 0x000000, 0.25)
                .setDepth(SHADOW_DEPTH);
            const sprite = this.scene.add.image(center.x, center.y + 1, TextureKey.Items, spot.item)
                .setDepth(actorDepth(center.y));

            let glow: GameObjects.Arc | undefined;
            if (spot.item === 'glow_mushroom' || spot.item === 'moonflower')
            {
                const col = spot.item === 'glow_mushroom' ? 0x4ce6d8 : 0xd8c6ff;
                glow = this.scene.add.circle(center.x, center.y, 11, col, 0.22)
                    .setDepth(SHADOW_DEPTH + 0.05);
                this.scene.tweens.add({
                    targets: glow,
                    alpha: { from: 0.14, to: 0.34 },
                    scale: { from: 0.9, to: 1.15 },
                    duration: 1400,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.easeInOut',
                });
            }

            // Gentle breathing bob so wild forageables catch the eye without cluttering the scene.
            this.scene.tweens.add({
                targets: sprite,
                y: center.y - 0.5,
                duration: 1200 + ((spot.x * 131 + spot.y * 57) % 600),
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });

            this.spots.set(`${spot.x},${spot.y}`, { item: spot.item, sprite, shadow, glow });
        }
    }

    /** World light sources contributed by glowing cave mushrooms and moonflowers. */
    lights (): { x: number; y: number; radius: number; kind: 'always' }[]
    {
        const out: { x: number; y: number; radius: number; kind: 'always' }[] = [];
        for (const [key, entry] of this.spots)
        {
            if (entry.item !== 'glow_mushroom' && entry.item !== 'moonflower') { continue; }
            const [x, y] = key.split(',').map(Number);
            out.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE, radius: 28, kind: 'always' });
        }
        return out;
    }

    /** Remaining unpicked forage spots on this map (for the World Map radar). */
    positions (): { x: number; y: number; item: string }[]
    {
        const out: { x: number; y: number; item: string }[] = [];
        for (const [key, entry] of this.spots)
        {
            const [x, y] = key.split(',').map(Number);
            out.push({ x, y, item: entry.item });
        }
        return out;
    }
}
