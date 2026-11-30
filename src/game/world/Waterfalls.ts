// Animated mossy-cliff waterfalls, boiling plunge-pool splash foam, stone arch bridges & stone steps
// for Crystal Lake (village) and the Woodland Pond (forest).
import type { GameObjects, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';
import type { ParsedMap } from './MapData';

interface FallConfig
{
    /** Center X in tiles, bottom Y (splash line in water) in tiles. */
    x: number;
    y: number;
    /** Optional stone arch bridge spanning directly over the top crest of the waterfall. */
    bridge?: boolean;
    /** Optional flanking mossy cliff wall centers (tile coords). */
    cliffs?: readonly [number, number][];
    /** Optional decorative carved stone stairs beside the cliff (tile coords). */
    stairs?: readonly [number, number][];
}

const WATERFALLS: Record<string, readonly FallConfig[]> = {
    village: [
        {
            // Crystal Lake northwest cascade — stone arch bridge spanning the waterfall crest!
            x: 51.0,
            y: 34.0,
            bridge: true,
            cliffs: [[49.0, 33.4], [53.0, 33.4]],
            stairs: [[46.8, 33.6]],
        },
    ],
    forest: [
        {
            // Woodland Pond north cliff cascade — stone arch bridge & mossy cliffs!
            x: 30.4,
            y: 20.1,
            bridge: true,
            cliffs: [[28.4, 19.5], [32.4, 19.5]],
            stairs: [[34.6, 19.4]],
        },
    ],
};

/** Decorative carved stone bridge corner pillars flanking wooden bridge approaches in Village. */
const BRIDGE_PILLARS: Record<string, readonly [number, number][]> = {
    village: [
        [65.6, 32.6], [68.4, 32.6], [65.6, 42.6], [68.4, 42.6],
        [76.6, 20.8], [79.4, 20.8], [76.6, 25.8], [79.4, 25.8],
    ],
};

const FALL_FRAMES = ['waterfall_0', 'waterfall_1', 'waterfall_2', 'waterfall_3'] as const;
const SPLASH_FRAMES = ['splash_0', 'splash_1', 'splash_2', 'splash_3'] as const;
const FRAME_MS = 135;

export class Waterfalls
{
    private readonly falls: { cascade: GameObjects.Image; splash: GameObjects.Image; mist: GameObjects.Rectangle[]; bx: number; by: number }[] = [];
    private frame = -1;

    constructor (scene: Scene, data: ParsedMap)
    {
        const list = WATERFALLS[data.name];
        if (list)
        {
            for (const cfg of list)
            {
                const cx = Math.round(cfg.x * TILE_SIZE);
                const bottomY = Math.round(cfg.y * TILE_SIZE);

                // Flanking mossy cliff walls
                for (const [tx, ty] of cfg.cliffs ?? [])
                {
                    const wx = Math.round(tx * TILE_SIZE);
                    const wy = Math.round(ty * TILE_SIZE);
                    scene.add.image(wx, wy, TextureKey.Waterfall, 'cliff_wall')
                        .setOrigin(0.5, 1)
                        .setDepth(actorDepth(wy - 6));
                }

                // Flanking carved stone stairs
                for (const [tx, ty] of cfg.stairs ?? [])
                {
                    const wx = Math.round(tx * TILE_SIZE);
                    const wy = Math.round(ty * TILE_SIZE);
                    scene.add.image(wx, wy, TextureKey.Waterfall, 'stone_stairs')
                        .setOrigin(0.5, 1)
                        .setDepth(0.42);
                }

                // 4-frame animated vertical waterfall column
                const cascade = scene.add.image(cx, bottomY, TextureKey.Waterfall, FALL_FRAMES[0])
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(bottomY - 6));

                // 4-frame boiling splash foam pool at plunge base
                const splash = scene.add.image(cx, bottomY + 3, TextureKey.Waterfall, SPLASH_FRAMES[0])
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(bottomY - 2));

                // Optional arched stone bridge straddling the waterfall lip (Image 1!)
                if (cfg.bridge)
                {
                    scene.add.image(cx, bottomY - 24, TextureKey.Waterfall, 'stone_bridge_h')
                        .setOrigin(0.5, 1)
                        .setDepth(actorDepth(bottomY - 5) + 0.02);
                }

                // Subtle rising spray/mist pixel flecks
                const mist = [0, 1, 2, 3, 4].map(() =>
                    scene.add.rectangle(cx, bottomY - 2, 2, 2, 0xe8fbff, 0.72)
                        .setDepth(actorDepth(bottomY) + 0.03)
                );

                this.falls.push({ cascade, splash, mist, bx: cx, by: bottomY });
            }
        }

        const pillars = BRIDGE_PILLARS[data.name];
        if (pillars)
        {
            for (const [tx, ty] of pillars)
            {
                const wx = Math.round(tx * TILE_SIZE);
                const wy = Math.round(ty * TILE_SIZE);
                scene.add.image(wx, wy, TextureKey.Waterfall, 'stone_bridge_rail')
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(wy - 4));
            }
        }
    }

    update (time: number)
    {
        if (this.falls.length === 0) { return; }

        const next = Math.floor(time / FRAME_MS) % FALL_FRAMES.length;
        if (next !== this.frame)
        {
            this.frame = next;
            for (const f of this.falls)
            {
                f.cascade.setFrame(FALL_FRAMES[next]);
                f.splash.setFrame(SPLASH_FRAMES[next]);
            }
        }

        // Smooth rising spray droplets drifting above plunge pool
        for (const f of this.falls)
        {
            f.mist.forEach((m, i) =>
            {
                const cycle = ((time * 0.0011 + i * 0.21) % 1);
                const spread = (i - 2) * 5.5 + Math.sin(time * 0.004 + i) * 2;
                m.setPosition(Math.round(f.bx + spread), Math.round(f.by - 2 - cycle * 11));
                m.setAlpha(Math.sin(cycle * Math.PI) * 0.78);
            });
        }
    }
}
