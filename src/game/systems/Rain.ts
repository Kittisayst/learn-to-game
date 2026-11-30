// Rain on screen and in the ears: drops across the view, splashes, pooled water rings and the hiss of it.
// Whether it rains is state/weather.ts; the darker sky is drawn by Lighting.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { TILE_SIZE } from '../config';
import { clock } from '../state/clock';
import { seasonFor } from '../state/seasons';
import { weather } from '../state/weather';
import type { Level } from '../world/Level';

/** Under the night (35), so rain dims with everything else. */
const DEPTH = 34;
const RING_DEPTH = 0.45;
const DROPS = 130;
const FALL = 260; // px per second
const SLANT = 0.25;
const RING_LIFE_MS = 600;
/** Heard through the walls. */
const INDOORS = 0.3;

export class Rain
{
    private readonly drops = Array.from({ length: DROPS }, () => ({ x: Math.random(), y: Math.random(), pace: 0.8 + Math.random() * 0.4 }));
    private readonly splashes: { x: number; y: number; age: number }[] = [];
    private readonly rings: { x: number; y: number; age: number }[] = [];
    private readonly falling: GameObjects.Graphics;
    private readonly ringGfx: GameObjects.Graphics;
    private ringIn = 0;

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        this.falling = scene.add.graphics().setDepth(DEPTH);
        this.ringGfx = scene.add.graphics().setDepth(RING_DEPTH);
        scene.events.once('shutdown', () => sfx.rain(0));
    }

    update (delta: number)
    {
        const g = this.falling;
        g.clear();
        const raining = weather.isRaining;
        const winter = seasonFor(clock.day).id === 'winter';
        sfx.rain(raining && !winter ? (this.level.outdoors ? 1 : INDOORS) : 0);
        if (!raining || !this.level.outdoors)
        {
            if (this.rings.length > 0)
            {
                this.rings.length = 0;
                this.ringGfx.clear();
            }
            return;
        }

        const view = this.scene.cameras.main.worldView;
        // Empty until the camera has drawn once; dividing by it would lose every drop for good.
        if (!view.width || !view.height) { return; }
        const seconds = Math.min(delta, 50) / 1000;

        if (winter)
        {
            if (this.rings.length > 0)
            {
                this.rings.length = 0;
                this.ringGfx.clear();
            }
            g.fillStyle(0xffffff, 0.85);
            for (let i = 0; i < this.drops.length; i++)
            {
                const drop = this.drops[i];
                drop.y += (FALL * 0.25) * drop.pace * seconds / view.height;
                drop.x -= (FALL * 0.08) * drop.pace * seconds / view.width;
                if (drop.y > 1) { drop.y -= 1; drop.x = Math.random(); }
                if (drop.x < 0) { drop.x += 1; }
                g.fillCircle(view.x + drop.x * view.width, view.y + drop.y * view.height, 1.4);
            }
            return;
        }

        g.lineStyle(0.6, 0xd4e6ff, 0.65);
        for (let i = 0; i < this.drops.length; i++)
        {
            const drop = this.drops[i];
            drop.y += FALL * drop.pace * seconds / view.height;
            drop.x -= FALL * SLANT * drop.pace * seconds / view.width;
            if (drop.y > 1) { drop.y -= 1; drop.x = Math.random(); }
            if (drop.x < 0) { drop.x += 1; }

            const x = view.x + drop.x * view.width;
            const y = view.y + drop.y * view.height;
            g.lineBetween(x, y, x - 6 * SLANT, y + 6);
        }

        // Splashes where drops land.
        for (let i = 0; i < 3; i++)
        {
            this.splashes.push({ x: view.x + Math.random() * view.width, y: view.y + Math.random() * view.height, age: 0 });
        }
        for (let i = this.splashes.length - 1; i >= 0; i--)
        {
            const splash = this.splashes[i];
            splash.age += delta;
            if (splash.age > 160) { this.splashes.splice(i, 1); continue; }

            const spread = 1 + splash.age / 80;
            g.fillStyle(0xc4dcff, 0.55 * (1 - splash.age / 160));
            g.fillRect(splash.x - spread, splash.y, 1, 1).fillRect(splash.x + spread, splash.y, 1, 1);
        }

        // Widening water rings drawn into ONE shared Graphics object (zero per-ring Graphics/Tween allocations!)
        this.ringIn -= delta;
        if (this.ringIn <= 0)
        {
            this.ringIn = 60;
            this.spawnRing(view.x + Math.random() * view.width, view.y + Math.random() * view.height);
        }

        const rg = this.ringGfx;
        rg.clear();
        for (let i = this.rings.length - 1; i >= 0; i--)
        {
            const ring = this.rings[i];
            ring.age += delta;
            if (ring.age >= RING_LIFE_MS)
            {
                this.rings.splice(i, 1);
                continue;
            }
            const t = ring.age / RING_LIFE_MS;
            const scale = 1 + t * 1.2;
            rg.lineStyle(0.7, 0xdff0ff, 0.8 * (1 - t));
            rg.strokeEllipse(ring.x, ring.y, 6 * scale, 3 * scale);
        }
    }

    /** Record a widening ring if this spot is water. */
    private spawnRing (x: number, y: number)
    {
        const { x: tx, y: ty } = this.level.worldToTile(x, y);
        if (this.level.tileInfo(tx, ty)?.ground !== 'water') { return; }

        this.rings.push({
            x,
            y: PMath.Clamp(y, ty * TILE_SIZE + 4, (ty + 1) * TILE_SIZE - 4),
            age: 0,
        });
    }
}
