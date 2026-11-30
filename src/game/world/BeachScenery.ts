// 4-Layer Seamless Stardew-style Coastal Beach & Pier Scenery:
// 1. Smooth coastal turquoise-to-sapphire depth gradient (zero tile seams)
// 2. Dual counter-drifting seamless 64x64 TileSprite ocean swells & sunlit ripples
// 3. Organic rolling in-and-out shoreline surf foam & wet-sand tide wash (passes beneath piers)
// 4. Weathered cedar piers with pilings, bollards, bobbing fishing boat, tide rocks, palms & umbrellas.
import type { GameObjects, Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';
import type { ParsedMap } from './MapData';
import { TILES } from './tiles';

const hash = (x: number, y: number): number => ((x * 73856093) ^ (y * 19349663)) >>> 3;

function lerpRgb (a: [number, number, number], b: [number, number, number], t: number): number
{
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return (r << 16) | (g << 8) | bl;
}

export class BeachScenery
{
    private readonly active: boolean;
    private readonly mapW: number;
    private readonly shoreY: number;
    private caustics?: GameObjects.TileSprite;
    private ripples?: GameObjects.TileSprite;
    private shoreGfx?: GameObjects.Graphics;
    private lastShoreDraw = -100;

    constructor (scene: Scene, data: ParsedMap)
    {
        this.active = data.name === 'beach';
        this.mapW = data.cols * TILE_SIZE;
        this.shoreY = 13 * TILE_SIZE;
        if (!this.active) { return; }

        const tileName = (x: number, y: number): string | null =>
        {
            if (x < 0 || y < 0 || x >= data.cols || y >= data.rows) { return null; }
            const id = data.ground[y][x];
            return id >= 0 ? TILES[id]?.name ?? null : null;
        };
        const isWater = (x: number, y: number) => tileName(x, y) === 'water';
        const isPier = (x: number, y: number) => tileName(x, y) === 'wood_floor';

        // ---------- LAYER 1: Smooth Ocean Depth Gradient (zero vertical/horizontal tile seams) ----------
        const oceanH = data.rows * TILE_SIZE - this.shoreY;
        const grad = scene.add.graphics().setDepth(0.10);
        const C_SHORE: [number, number, number] = [74, 206, 214];
        const C_SHALLOW: [number, number, number] = [44, 174, 198];
        const C_MID: [number, number, number] = [28, 126, 170];
        const C_DEEP: [number, number, number] = [13, 58, 102];

        for (let dy = 0; dy < oceanH; dy += 2)
        {
            const t = dy / Math.max(1, oceanH - 1);
            let col: number;
            if (t < 0.16)
            {
                col = lerpRgb(C_SHORE, C_SHALLOW, t / 0.16);
            }
            else if (t < 0.48)
            {
                col = lerpRgb(C_SHALLOW, C_MID, (t - 0.16) / 0.32);
            }
            else
            {
                col = lerpRgb(C_MID, C_DEEP, (t - 0.48) / 0.52);
            }
            grad.fillStyle(col, 1).fillRect(0, this.shoreY + dy, this.mapW, 2);
        }

        // ---------- LAYER 2: Dual Counter-Drifting Seamless 64x64 TileSprite Ocean Swells & Ripples ----------
        this.caustics = scene.add.tileSprite(0, this.shoreY, this.mapW, oceanH, TextureKey.OceanCaustics)
            .setOrigin(0, 0)
            .setDepth(0.12);

        this.ripples = scene.add.tileSprite(0, this.shoreY + 6, this.mapW, Math.max(16, oceanH - 6), TextureKey.OceanRipples)
            .setOrigin(0, 0)
            .setDepth(0.14);

        // ---------- LAYER 3: Dynamic Rolling Shoreline Surf & Wet-Sand Tide Wash (under piers!) ----------
        this.shoreGfx = scene.add.graphics().setDepth(0.16);
        this.drawShorelineWaves(0);

        // ---------- SAND, WOODEN PIERS & PILINGS (batched into 2 Blitters) ----------
        const sandBlitter = scene.add.blitter(0, 0, TextureKey.Beach).setDepth(0.08);
        const pierBlitter = scene.add.blitter(0, 0, TextureKey.Beach).setDepth(0.18);
        const pierTrimBlitter = scene.add.blitter(0, 0, TextureKey.Beach).setDepth(0.24);
        const pilingBlitter = scene.add.blitter(0, 0, TextureKey.Beach).setDepth(0.32);

        for (let y = 0; y < data.rows; y++)
        {
            for (let x = 0; x < data.cols; x++)
            {
                const name = tileName(x, y);
                const left = x * TILE_SIZE;
                const top = y * TILE_SIZE;

                if (name === 'sand')
                {
                    const wet = isWater(x, y + 1);
                    const h = hash(x, y);
                    const frame = wet
                        ? 'sand_wet'
                        : h % 11 === 0
                        ? 'sand_shells'
                        : h % 2 === 0
                        ? 'sand_a'
                        : 'sand_b';
                    sandBlitter.create(left, top, frame);
                }
                else if (name === 'wood_floor')
                {
                    const frame = (x + y) % 2 === 0 ? 'pier_a' : 'pier_b';
                    pierBlitter.create(left, top, frame);

                    if (!isPier(x - 1, y)) { pierTrimBlitter.create(left, top, 'pier_edge_l'); }
                    if (!isPier(x + 1, y)) { pierTrimBlitter.create(left, top, 'pier_edge_r'); }
                    if (!isPier(x, y + 1)) { pierTrimBlitter.create(left, top, 'pier_edge_b'); }
                }
                else if (name === 'water' && isPier(x, y - 1) && (x === 7 || x === 10 || x === 25 || x === 28))
                {
                    pilingBlitter.create(left, top - 2, 'pier_piling');
                }
            }
        }

        // ---------- PIER BOLLARDS, CRATES & SEAGULL ----------
        const bollards = [
            { x: 7, y: 12 }, { x: 10, y: 12 }, { x: 7, y: 18 }, { x: 10, y: 18 },
            { x: 25, y: 12 }, { x: 28, y: 12 }, { x: 25, y: 18 }, { x: 28, y: 18 },
        ];
        for (const b of bollards)
        {
            const cx = (b.x + 0.5) * TILE_SIZE;
            const cy = (b.y + 0.5) * TILE_SIZE;
            scene.add.image(cx, cy, TextureKey.Beach, 'pier_bollard')
                .setDepth(actorDepth(cy) - 0.01);
        }
        for (const c of [{ x: 10, y: 14 }, { x: 25, y: 15 }])
        {
            const cx = (c.x + 0.5) * TILE_SIZE;
            const cy = (c.y + 0.5) * TILE_SIZE;
            scene.add.image(cx, cy, TextureKey.Beach, 'pier_crate')
                .setDepth(actorDepth(cy) - 0.01);
        }
        const gull = scene.add.image(28.5 * TILE_SIZE, 18.05 * TILE_SIZE, TextureKey.Beach, 'seagull')
            .setDepth(actorDepth(18.5 * TILE_SIZE) + 0.05);
        scene.tweens.add({
            targets: gull,
            y: gull.y - 1,
            duration: 1400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });

        // ---------- MOORED FISHING ROWBOAT ----------
        const boatX = 12.6 * TILE_SIZE;
        const boatY = 16.4 * TILE_SIZE;
        const rope = scene.add.graphics().setDepth(0.35);
        rope.lineStyle(1, 0xd8be8c, 0.9);
        rope.lineBetween(10.6 * TILE_SIZE, 15.6 * TILE_SIZE, boatX - 12, boatY - 2);
        const boat = scene.add.image(boatX, boatY, TextureKey.Beach, 'rowboat')
            .setDepth(actorDepth(boatY));
        scene.tweens.add({
            targets: boat,
            y: boatY + 1.8,
            angle: { from: -1.8, to: 1.8 },
            duration: 2100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });

        // ---------- COASTAL TIDE ROCKS ----------
        for (const r of [{ x: 3.5, y: 15.5 }, { x: 18.5, y: 16.5 }, { x: 33.5, y: 15.8 }])
        {
            const rx = r.x * TILE_SIZE;
            const ry = r.y * TILE_SIZE;
            scene.add.image(rx, ry, TextureKey.Beach, 'tide_rock')
                .setDepth(actorDepth(ry));
        }

        // ---------- TROPICAL COCONUT PALMS ----------
        for (const p of [
            { x: 4.5, y: 6.8 }, { x: 11.5, y: 5.8 }, { x: 28.5, y: 5.8 },
            { x: 34.5, y: 6.8 }, { x: 35.5, y: 10.6 },
        ])
        {
            const px = p.x * TILE_SIZE;
            const py = p.y * TILE_SIZE;
            scene.add.ellipse(px + 2, py - 1, 22, 7, 0x000000, 0.22).setDepth(SHADOW_DEPTH);
            const palm = scene.add.image(px, py, TextureKey.Beach, 'palm_tree')
                .setOrigin(0.5, 0.95)
                .setDepth(actorDepth(py));
            scene.tweens.add({
                targets: palm,
                angle: { from: -1.6, to: 1.6 },
                duration: 2400 + Math.round(p.x * 70),
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }

        // ---------- BEACH UMBRELLAS & DRIFTWOOD ----------
        for (const u of [{ x: 14.5, y: 8.8 }, { x: 23.5, y: 9.4 }])
        {
            const ux = u.x * TILE_SIZE;
            const uy = u.y * TILE_SIZE;
            scene.add.ellipse(ux + 1, uy - 2, 22, 6, 0x000000, 0.18).setDepth(SHADOW_DEPTH);
            scene.add.image(ux, uy, TextureKey.Beach, 'beach_umbrella')
                .setOrigin(0.5, 0.88)
                .setDepth(actorDepth(uy));
        }
        for (const d of [{ x: 4.5, y: 11.4 }, { x: 31.5, y: 11.3 }])
        {
            scene.add.image(d.x * TILE_SIZE, d.y * TILE_SIZE, TextureKey.Beach, 'driftwood')
                .setDepth(0.35);
        }
    }

    update (time: number)
    {
        if (!this.active) { return; }

        // Smooth pixel-snapped dual scrolling of seamless 64x64 ocean layers (zero shimmer!)
        if (this.caustics)
        {
            this.caustics.tilePositionX = Math.floor(time * 0.005);
            this.caustics.tilePositionY = Math.floor(Math.sin(time * 0.00055) * 5 + time * 0.002);
        }
        if (this.ripples)
        {
            this.ripples.tilePositionX = -Math.floor(time * 0.0085);
            this.ripples.tilePositionY = Math.floor(time * 0.0032);
        }

        // Redraw organic shoreline surf waves at ~18 FPS (authentic crisp pixel-art motion)
        if (time - this.lastShoreDraw >= 55)
        {
            this.lastShoreDraw = time;
            this.drawShorelineWaves(time);
        }
    }

    /**
     * Multi-stage in-and-out shoreline tide wash:
     * - Organic meandering coastline edge with wet-sand moisture wash
     * - Two staggered breaking white-foam waves (advance -> peak foam -> recede & dissolve into lacy bubbles)
     */
    private drawShorelineWaves (time: number)
    {
        const g = this.shoreGfx;
        if (!g) { return; }
        g.clear();

        const baseY = this.shoreY;
        const stepX = 2;

        // 1. Soft organic wet-sand shoreline contour hugging where dry sand meets shallow water
        for (let x = 0; x < this.mapW; x += stepX)
        {
            const coast = baseY + Math.round(Math.sin(x * 0.042) * 2.2 + Math.cos(x * 0.095) * 1.1);
            // Dark moist sand band & shallow translucent water lap
            g.fillStyle(0x9c7240, 0.55).fillRect(x, coast - 4, stepX, 4);
            g.fillStyle(0x64d2dc, 0.55).fillRect(x, coast, stepX, 4);
        }

        // 2. Two staggered rolling surf waves (primary + trailing half-cycle wave)
        for (const offset of [0, 0.5])
        {
            for (let x = 0; x < this.mapW; x += stepX)
            {
                const coast = baseY + Math.round(Math.sin(x * 0.042) * 2.2 + Math.cos(x * 0.095) * 1.1);
                // Slight diagonal travel along the beach so waves roll organically rather than flat like a bar
                const raw = (time * 0.00028 + offset + Math.sin(x * 0.018) * 0.09 + x * 0.00055) % 1;
                const phase = raw < 0 ? raw + 1 : raw;

                let waveY: number;
                let foamAlpha: number;
                let foamH: number;
                let broken = false;

                if (phase < 0.45)
                {
                    // Advancing shoreward (easeOutQuad): rolls from coast+12 up to coast-3
                    const u = phase / 0.45;
                    const ease = 1 - (1 - u) * (1 - u);
                    waveY = Math.round(coast + 12 - ease * 15);
                    foamAlpha = 0.25 + ease * 0.72;
                    foamH = u > 0.25 ? 2 : 1;
                }
                else if (phase < 0.62)
                {
                    // Peak break on wet sand: lush frothy white crest
                    const u = (phase - 0.45) / 0.17;
                    waveY = Math.round(coast - 3 + u * 1.5);
                    foamAlpha = 0.95;
                    foamH = 2;
                }
                else
                {
                    // Receding & dissolving into lacy seafoam bubbles
                    const u = (phase - 0.62) / 0.38;
                    waveY = Math.round(coast - 1.5 + u * 8.5);
                    foamAlpha = Math.max(0, (1 - u) * 0.78);
                    foamH = 1;
                    broken = u > 0.35;
                }

                if (foamAlpha <= 0.06) { continue; }

                // Translucent turquoise wash sheet trailing behind advancing wave
                if (phase < 0.65 && waveY < coast + 4)
                {
                    g.fillStyle(0x7ae4ec, foamAlpha * 0.38)
                        .fillRect(x, waveY + foamH, stepX, Math.max(1, coast + 4 - (waveY + foamH)));
                }

                // Lacy broken-foam dissolve pattern on recede
                if (broken && ((x >> 1) + Math.floor(phase * 14)) % 3 === 0) { continue; }

                // Soft aqua foam under-glow + crisp creamy white wave crest
                g.fillStyle(0xc8f4fa, foamAlpha * 0.65).fillRect(x, waveY + foamH, stepX, 1);
                g.fillStyle(0xf6fdff, foamAlpha).fillRect(x, waveY, stepX, foamH);
            }
        }
    }
}
