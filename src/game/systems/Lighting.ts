// Day and night on screen. A canvas the size of the view is filled with the sky's colour each frame and has
// holes of light cut out of it around lamps, torches, campfires, lit windows and the player; windows also glow.
// Colours and hours are in world/daylight.ts.
import { GameObjects, Scene, Textures } from 'phaser';
import { EventBus } from '../EventBus';
import { GameEvent, TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import { clock } from '../state/clock';
import { equipment } from '../state/equipment';
import { hotbar } from '../state/hotbar';
import { weather } from '../state/weather';
import type { Level } from '../world/Level';
import { glowAt, isLit, overcast, skyAt, type LightKind } from '../world/daylight';

/** Over the world (roofs are at 30), under the reeling bar and debug drawings. */
const DEPTH = 35;
const TEXTURE = 'daylight';
/** Extra canvas around the view, so a moving camera never shows an uncovered edge. */
const MARGIN = 12;
/** Indoors it only gets this much as dark. */
const INDOORS = 0.35;
/** How far the player sees by: empty-handed it is barely their own feet, so a torch matters. */
const OWN_GLOW = 20;
const CAVE_OWN_GLOW = 34;
const CARRIED_TORCH = 78;
const CARRIED_LANTERN = 115;
/** Permanent underground cavern darkness (mines). */
const CAVE_DARK = { r: 10, g: 8, b: 14, a: 0.82 };

export interface Light
{
    x: number;
    y: number;
    radius: number;
    kind: LightKind;
    /** Lamps and fires waver a little. */
    flicker?: boolean;
    /** Offsets the wavering; by default taken from `x`, which would stutter for a light that moves. */
    phase?: number;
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
    private lastMinutes = clock.minutes;
    private extraLights: (() => Light[]) | null = null;

    constructor (private readonly scene: Scene, private readonly level: Level, private readonly player: Player)
    {
        this.overlay = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(DEPTH).setVisible(false);
        this.windows = level.createWindowGlows();

        scene.events.once('shutdown', () => this.dispose());
    }

    /** Register dynamic moving light sources (such as nighttime Village Guard torches). */
    setExtraLights (provider: () => Light[])
    {
        this.extraLights = provider;
    }

    update (time: number)
    {
        const minutes = clock.exactMinutes;
        const glow = this.level.dark ? 1 : glowAt(minutes);

        for (const window of this.windows)
        {
            window.glow.setAlpha(isLit(window.kind, minutes) ? glow : 0);
        }

        this.level.beams.forEach(beam => beam.setAlpha((1 - glow) * (weather.isRaining ? 0.3 : 1)));
        this.paint(time, minutes, glow);

        if (this.lastMinutes < 24 * 60 && clock.minutes >= 24 * 60)
        {
            EventBus.emit(GameEvent.Toast, "It's past midnight. Get to bed!");
        }
        this.lastMinutes = clock.minutes;
    }

    private paint (time: number, minutes: number, glow: number)
    {
        let sky = this.level.dark ? CAVE_DARK : skyAt(minutes);
        if (!this.level.dark && weather.isRaining && this.level.outdoors) { sky = overcast(sky); }
        const alpha = this.level.dark ? sky.a : sky.a * (this.level.outdoors ? 1 : INDOORS);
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
                ...(this.extraLights ? this.extraLights() : []),
                this.ownLight(),
            ].filter(l => l.x + l.radius > left && l.x - l.radius < left + width
                && l.y + l.radius > top && l.y - l.radius < top + height);

            const pool = (light: Light, inner: string, outer: string) =>
            {
                const radius = light.radius * (light.flicker ? 1 + 0.04 * Math.sin(time / 130 + (light.phase ?? light.x)) : 1);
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

    /** What the player carries with them: a lantern, torch, or equipped glow ring. */
    private ownLight (): Light
    {
        const id = hotbar.selectedItem()?.id;
        const lantern = id === 'lantern';
        const torch = id === 'torch';
        const base = lantern ? CARRIED_LANTERN : torch ? CARRIED_TORCH : this.level.dark ? CAVE_OWN_GLOW : OWN_GLOW;
        const ringGlow = equipment.glowRadius;
        return {
            x: this.player.x, y: this.player.y - 8, kind: 'always',
            radius: Math.max(base, ringGlow),
            flicker: lantern || torch || ringGlow > 0,
            phase: 0,
        };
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

/** The light of a torch stuck in a tile: smaller than a lamp's. */
export const torchLight = (tx: number, ty: number): Light =>
    ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.3) * TILE_SIZE, radius: 48, kind: 'always', flicker: true });

/** A burning campfire lights more than anything else put down. */
export const campfireLight = (tx: number, ty: number): Light =>
    ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.4) * TILE_SIZE, radius: 76, kind: 'always', flicker: true });

/** A placed brass lantern casts a wide warm glow in mines and at night. */
export const lanternLight = (tx: number, ty: number): Light =>
    ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.3) * TILE_SIZE, radius: 78, kind: 'always', flicker: true });
