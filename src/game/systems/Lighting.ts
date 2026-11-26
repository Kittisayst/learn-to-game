// Day and night on screen. A canvas the size of the view is filled with the sky's colour each frame and has
// holes of light cut out of it around lamps, lit windows and the player; windows also glow, and fireflies come
// out on summer-like nights. Colours and hours are in world/daylight.ts. Also the ambient birds and crickets.
import { GameObjects, Math as PMath, Scene, Textures } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import { clock } from '../state/clock';
import type { Level } from '../world/Level';
import { glowAt, isLit, isNight, skyAt, type LightKind } from '../world/daylight';

/** Over the world (roofs are at 30), under the reeling bar and debug drawings. */
const DEPTH = 35;
const TEXTURE = 'daylight';
/** Extra canvas around the view, so a moving camera never shows an uncovered edge. */
const MARGIN = 12;
/** Indoors it only gets this much as dark. */
const INDOORS = 0.35;
const FIREFLIES = 16;

export interface Light
{
    x: number;
    y: number;
    radius: number;
    kind: LightKind;
    /** Lamps and fires waver a little. */
    flicker?: boolean;
}

interface Window
{
    glow: GameObjects.Graphics;
    kind: LightKind;
}

export class Lighting
{
    private canvas: Textures.CanvasTexture | null = null;
    private readonly overlay: GameObjects.Image;
    private readonly windows: Window[];
    private readonly flies: { dot: GameObjects.Rectangle; x: number; y: number; phase: number }[] = [];
    private ambientIn = 3000;
    private lastMinutes = clock.minutes;

    constructor (private readonly scene: Scene, private readonly level: Level, private readonly player: Player)
    {
        this.overlay = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(DEPTH).setVisible(false);
        this.windows = level.createWindowGlows();

        if (level.outdoors)
        {
            for (let i = 0; i < FIREFLIES; i++)
            {
                const dot = scene.add.rectangle(0, 0, 1.5, 1.5, 0xe8ff8a).setDepth(DEPTH + 1).setVisible(false);
                this.flies.push({ dot, x: Math.random(), y: Math.random(), phase: Math.random() * 7 });
            }
        }

        scene.events.once('shutdown', () => this.dispose());
    }

    update (time: number, delta: number)
    {
        const minutes = clock.exactMinutes;
        const glow = glowAt(minutes);

        for (const window of this.windows)
        {
            window.glow.setAlpha(isLit(window.kind, minutes) ? glow : 0);
        }

        this.paint(time, minutes, glow);
        this.moveFireflies(time, minutes);
        this.ambience(delta, minutes);

        if (this.lastMinutes < 24 * 60 && clock.minutes >= 24 * 60)
        {
            EventBus.emit(GameEvent.Toast, "It's past midnight. Get to bed!");
        }
        this.lastMinutes = clock.minutes;
    }

    private paint (time: number, minutes: number, glow: number)
    {
        const sky = skyAt(minutes);
        const alpha = sky.a * (this.level.outdoors ? 1 : INDOORS);
        if (alpha < 0.005) { this.overlay.setVisible(false); return; }

        const view = this.scene.cameras.main.worldView;
        const width = Math.ceil(view.width) + 2 * MARGIN;
        const height = Math.ceil(view.height) + 2 * MARGIN;
        const canvas = this.canvasOf(width, height);
        const left = Math.floor(view.x) - MARGIN;
        const top = Math.floor(view.y) - MARGIN;

        const ctx = canvas.context;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = `rgba(${Math.round(sky.r)}, ${Math.round(sky.g)}, ${Math.round(sky.b)}, ${alpha})`;
        ctx.fillRect(0, 0, width, height);

        if (glow > 0)
        {
            const lights = [
                ...this.level.lights().filter(light => isLit(light.kind, minutes)),
                { x: this.player.x, y: this.player.y - 8, radius: 38, kind: 'always' } as Light,
            ].filter(l => l.x + l.radius > left && l.x - l.radius < left + width
                && l.y + l.radius > top && l.y - l.radius < top + height);

            const pool = (light: Light, inner: string, outer: string) =>
            {
                const radius = light.radius * (light.flicker ? 1 + 0.04 * Math.sin(time / 130 + light.x) : 1);
                const x = light.x - left;
                const y = light.y - top;
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
                gradient.addColorStop(0, inner);
                gradient.addColorStop(0.45, inner);
                gradient.addColorStop(1, outer);
                ctx.fillStyle = gradient;
                ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
            };

            // cut the dark away, then warm what is left of the pool
            ctx.globalCompositeOperation = 'destination-out';
            lights.forEach(light => pool(light, `rgba(0,0,0,${0.78 * glow})`, 'rgba(0,0,0,0)'));
            ctx.globalCompositeOperation = 'source-over';
            lights.forEach(light => pool(light, `rgba(255,176,80,${0.1 * glow})`, 'rgba(255,176,80,0)'));
        }

        canvas.refresh();
        this.overlay.setPosition(left, top).setVisible(true);
    }

    /** The canvas, made again when the view changes size (debug zoom). */
    private canvasOf (width: number, height: number): Textures.CanvasTexture
    {
        if (this.canvas && this.canvas.width === width && this.canvas.height === height) { return this.canvas; }

        this.overlay.setTexture('__DEFAULT');
        if (this.scene.textures.exists(TEXTURE)) { this.scene.textures.remove(TEXTURE); }
        this.canvas = this.scene.textures.createCanvas(TEXTURE, width, height)!;
        this.overlay.setTexture(TEXTURE);
        return this.canvas;
    }

    private moveFireflies (time: number, minutes: number)
    {
        const out = isNight(minutes) && minutes < 25 * 60;
        const view = this.scene.cameras.main.worldView;

        for (const fly of this.flies)
        {
            // Fixed places in the world, repeating every 320x200, so walking passes them by.
            const homeX = fly.x * 320;
            const homeY = fly.y * 200;
            const x = homeX + Math.ceil((view.x - homeX) / 320) * 320 + Math.sin(time / 1300 + fly.phase) * 14;
            const y = homeY + Math.ceil((view.y - homeY) / 200) * 200 + Math.cos(time / 900 + fly.phase * 2) * 9;
            const blink = PMath.Clamp(Math.sin(time / 600 + fly.phase * 3) * 1.4, 0, 1);

            fly.dot.setPosition(x, y).setAlpha(blink * glowAt(minutes)).setVisible(out);
        }
    }

    /** Birds by day and crickets by night, now and then. */
    private ambience (delta: number, minutes: number)
    {
        this.ambientIn -= delta;
        if (this.ambientIn > 0 || !this.level.outdoors) { return; }

        if (isNight(minutes))
        {
            sfx.play('cricket');
            this.ambientIn = PMath.Between(1500, 4000);
        }
        else
        {
            if (minutes < 17 * 60) { sfx.play('chirp'); }
            this.ambientIn = PMath.Between(4000, 11000);
        }
    }

    private dispose ()
    {
        if (this.scene.textures.exists(TEXTURE)) { this.scene.textures.remove(TEXTURE); }
        this.canvas = null;
    }
}

/** Warm panes over a window's glass, leaving its bars. Origin: the glass's top-left, in world px. */
export function drawPane (g: GameObjects.Graphics, x: number, y: number, w: number, h: number)
{
    const midX = x + Math.floor(w / 2) - 1;
    const midY = y + Math.floor(h / 2) - 1;

    g.fillStyle(0xffd36b, 0.92);
    g.fillRect(x + 1, y + 1, midX - x - 1, midY - y - 1);
    g.fillRect(midX + 2, y + 1, x + w - 1 - (midX + 2), midY - y - 1);
    g.fillRect(x + 1, midY + 1, midX - x - 1, y + h - 1 - (midY + 1));
    g.fillRect(midX + 2, midY + 1, x + w - 1 - (midX + 2), y + h - 1 - (midY + 1));
}

/** The light of a lamp standing on a tile. */
export const lampLight = (tx: number, ty: number): Light =>
    ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.25) * TILE_SIZE, radius: 52, kind: 'always', flicker: true });
