// Curated 16-bit orthographic village props, market stalls, farm decor, forest logs & interactive signposts.
import type { Scene } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';
import type { ParsedMap } from './MapData';

interface PropPlacement
{
    frame: string;
    /** Tile coordinates (foot-center anchor at (tx * TILE_SIZE, ty * TILE_SIZE)). */
    x: number;
    y: number;
    /** Optional elliptical ground shadow [widthPx, heightPx]. */
    shadow?: [number, number];
    /** Optional directional sign message when clicked or inspected with E. */
    sign?: string;
}

const MAP_PROPS: Record<string, readonly PropPlacement[]> = {
    farm: [
        // Cozy farmhouse porch planters & shrubs (flanking the door at x=18)
        { frame: 'flower_box', x: 16.2, y: 9.25, shadow: [24, 5] },
        { frame: 'flower_box', x: 20.8, y: 9.25, shadow: [24, 5] },
        { frame: 'potted_shrub', x: 14.5, y: 9.2, shadow: [14, 5] },
        { frame: 'potted_shrub', x: 22.5, y: 9.2, shadow: [14, 5] },
        // Working farm equipment & cargo near crop plot, stall & barn
        { frame: 'wheelbarrow', x: 2.3, y: 18.2, shadow: [22, 6] },
        { frame: 'farm_cart', x: 36.2, y: 23.4, shadow: [40, 8] },
        { frame: 'barrel_stack', x: 25.5, y: 12.6, shadow: [28, 7] },
        { frame: 'wood_crate', x: 20.2, y: 11.4, shadow: [16, 5] },
        { frame: 'grain_barrel', x: 27.2, y: 23.2, shadow: [14, 5] },
        // Helpful farm crossroads signposts
        {
            frame: 'signpost_cross',
            x: 16.5,
            y: 26.8,
            shadow: [14, 5],
            sign: '↑ Farmhouse & Crop Fields  |  → Barn & Pond  |  ↓ Village Square',
        },
        {
            frame: 'signpost_right',
            x: 36.5,
            y: 12.8,
            shadow: [12, 4],
            sign: '→ Misty Forest & Wild Trails (Bring a weapon!)',
        },
    ],
    village: [
        // ---------- FESTIVAL PLAZA MARKET (North Promenade & Square Seating) ----------
        { frame: 'stall_flower', x: 26.5, y: 33.8, shadow: [44, 8] },
        { frame: 'stall_bakery', x: 30.8, y: 33.8, shadow: [44, 8] },
        { frame: 'stall_produce', x: 37.8, y: 33.8, shadow: [44, 8] },
        { frame: 'flower_box', x: 24.4, y: 33.4, shadow: [24, 5] },
        { frame: 'flower_box', x: 40.8, y: 33.4, shadow: [24, 5] },
        { frame: 'round_table', x: 30.6, y: 37.6, shadow: [20, 6] },
        { frame: 'bench_wood', x: 30.6, y: 39.6, shadow: [28, 6] },
        { frame: 'round_table', x: 34.4, y: 40.4, shadow: [20, 6] },
        { frame: 'barrel_stack', x: 24.8, y: 42.4, shadow: [28, 7] },
        { frame: 'grain_barrel', x: 41.2, y: 42.2, shadow: [14, 5] },

        // ---------- TOWN CROSSROADS SIGNPOSTS ----------
        {
            frame: 'signpost_cross',
            x: 17.5,
            y: 12.6,
            shadow: [14, 5],
            sign: '↑ Farm  |  → General Store & Smithy  |  ↓ Library & Festival Market',
        },
        {
            frame: 'signpost_cross',
            x: 53.5,
            y: 11.6,
            shadow: [14, 5],
            sign: '↑ Crystal Mine  |  ← Town Square  |  → Misty Forest',
        },
        {
            frame: 'signpost_cross',
            x: 30.5,
            y: 47.6,
            shadow: [14, 5],
            sign: '↑ Festival Market & Crystal Lake  |  ↓ Coastal Beach & Twin Piers',
        },

        // ---------- SHOPS, CARPENTER YARD, SALOON & LAKE BENCHES ----------
        { frame: 'chop_block', x: 28.4, y: 17.6, shadow: [18, 6] },
        { frame: 'wood_crate', x: 37.3, y: 17.6, shadow: [16, 5] },
        { frame: 'barrel_stack', x: 29.0, y: 7.0, shadow: [28, 7] },
        { frame: 'grain_barrel', x: 37.5, y: 7.0, shadow: [14, 5] },
        { frame: 'barrel_stack', x: 47.0, y: 23.6, shadow: [28, 7] },
        { frame: 'round_table', x: 56.2, y: 23.6, shadow: [20, 6] },
        { frame: 'potted_shrub', x: 13.6, y: 18.0, shadow: [14, 5] },
        { frame: 'potted_shrub', x: 20.4, y: 18.0, shadow: [14, 5] },
        { frame: 'flower_box', x: 23.5, y: 18.2, shadow: [24, 5] },
        { frame: 'flower_box', x: 26.8, y: 18.2, shadow: [24, 5] },
        // Scenic Crystal Lake benches & carts
        { frame: 'bench_wood', x: 51.5, y: 44.2, shadow: [28, 6] },
        { frame: 'bench_wood', x: 61.5, y: 44.2, shadow: [28, 6] },
        { frame: 'bench_wood', x: 61.5, y: 31.6, shadow: [28, 6] },
        { frame: 'farm_cart', x: 10.6, y: 38.6, shadow: [40, 8] },
        { frame: 'wheelbarrow', x: 18.2, y: 26.5, shadow: [22, 6] },
    ],
    forest: [
        // Woodland fallen mossy logs & mushroom clusters
        { frame: 'mossy_log', x: 7.5, y: 14.5, shadow: [32, 7] },
        { frame: 'mushroom_cluster', x: 5.5, y: 15.2, shadow: [14, 4] },
        { frame: 'mossy_log', x: 26.5, y: 9.6, shadow: [32, 7] },
        { frame: 'mushroom_cluster', x: 28.4, y: 10.2, shadow: [14, 4] },
        { frame: 'mossy_log', x: 18.2, y: 25.5, shadow: [32, 7] },
        { frame: 'mushroom_cluster', x: 10.4, y: 22.8, shadow: [14, 4] },
        { frame: 'mushroom_cluster', x: 33.4, y: 16.5, shadow: [14, 4] },
        // Hunter's Cabin chopping stump & supply crate
        { frame: 'chop_block', x: 14.0, y: 9.8, shadow: [18, 6] },
        { frame: 'wood_crate', x: 20.6, y: 9.8, shadow: [16, 5] },
        // Forest trail signpost
        {
            frame: 'signpost_cross',
            x: 13.5,
            y: 14.6,
            shadow: [14, 5],
            sign: '← Farm  |  ↑ Village & Mine Entrance  |  ↓ Waterfall Pond',
        },
    ],
    beach: [
        // Coastal fish market barrels & crates flanking the Beach Pier Stall (18..20, 5)
        { frame: 'barrel_stack', x: 16.2, y: 6.4, shadow: [28, 7] },
        { frame: 'wood_crate', x: 22.4, y: 6.4, shadow: [16, 5] },
        { frame: 'grain_barrel', x: 23.6, y: 6.5, shadow: [14, 5] },
        // Oceanfront resting benches
        { frame: 'bench_wood', x: 11.4, y: 10.6, shadow: [28, 6] },
        { frame: 'bench_wood', x: 28.4, y: 10.6, shadow: [28, 6] },
        {
            frame: 'signpost_left',
            x: 17.5,
            y: 3.4,
            shadow: [12, 4],
            sign: '↑ Village  |  ↓ Coastal Fish Market & Twin Ocean Piers',
        },
    ],
};

export class WorldProps
{
    private readonly signs = new Map<string, string>();

    constructor (scene: Scene, data: ParsedMap)
    {
        const list = MAP_PROPS[data.name];
        if (!list) { return; }

        for (const prop of list)
        {
            const wx = Math.round(prop.x * TILE_SIZE);
            const wy = Math.round(prop.y * TILE_SIZE);

            if (prop.shadow)
            {
                scene.add.ellipse(wx, wy - 2, prop.shadow[0], prop.shadow[1], 0x000000, 0.24)
                    .setDepth(SHADOW_DEPTH);
            }

            scene.add.image(wx, wy, TextureKey.WorldProps, prop.frame)
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(wy - 4));

            if (prop.sign)
            {
                const tx = Math.floor(prop.x);
                const ty = Math.floor(prop.y - 0.1);
                this.signs.set(`${tx},${ty}`, prop.sign);
                // Also register tile immediately above foot so clicking the wooden sign board works!
                this.signs.set(`${tx},${ty - 1}`, prop.sign);
            }
        }
    }

    /** Directional message if a signpost stands on tile (tx, ty), else null. */
    signAt (tx: number, ty: number): string | null
    {
        return this.signs.get(`${tx},${ty}`) ?? null;
    }
}
