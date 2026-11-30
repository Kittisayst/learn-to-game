// The scenery around an outdoor map (`"border": true`): a cliff with woods on top to the north, thick
// trees and hedges on the other sides. It lies outside the map, so it never changes tile coordinates,
// and it is never walked on or gathered. A warp on the map's edge gets a way through.
// Static cliffs, hedges, path edges, and tree shadows are batched into Phaser Blitters.
import type { GameObjects, Scene } from 'phaser';
import { actorDepth } from '../entities/Player';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import type { ParsedMap } from './MapData';
import { TILE_INDEX } from './tiles';

/** How far the scenery reaches past each side of the map, in tiles. */
export const BORDER = { top: 6, side: 5, bottom: 6 };

/** The cliff face is three tiles tall. */
const CLIFF = 3 * TILE_SIZE;
const HEDGE_HALF_W = 10;
const HEDGE_H = 20;
const DEPTH = { ground: 0, cliff: 1, clutter: 0.4 };

type Side = 'top' | 'bottom' | 'left' | 'right';

const hash = (x: number, y: number): number => ((Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263)) >>> 5);

/** Draws the scenery and returns its trees, so they can fade when they hide the player. */
export function createBorder (scene: Scene, data: ParsedMap): GameObjects.Image[]
{
    const width = data.cols * TILE_SIZE;
    const height = data.rows * TILE_SIZE;
    const outer = { x: BORDER.side * TILE_SIZE, top: BORDER.top * TILE_SIZE, bottom: BORDER.bottom * TILE_SIZE };
    const trees: GameObjects.Image[] = [];

    /** Tile columns (top/bottom) or rows (left/right) where an outdoor road warp leads out through that side. */
    const gaps: Record<Side, number[]> = {
        top: data.warps.filter(w => w.y === 0 && w.to !== 'mine').map(w => w.x),
        bottom: data.warps.filter(w => w.y === data.rows - 1).map(w => w.x),
        left: data.warps.filter(w => w.x === 0).map(w => w.y),
        right: data.warps.filter(w => w.x === data.cols - 1).map(w => w.y),
    };
    /** True if something at this position (along that side) would stand in a way out. */
    const inGap = (side: Side, along: number, reach: number) =>
        gaps[side].some(t => Math.abs(along - (t + 0.5) * TILE_SIZE) < reach);

    createGround(scene, data, gaps);

    // ---------- the cliff (batched into 1 Blitter) ----------
    const cliffBlitter = scene.add.blitter(0, 0, TextureKey.Border).setDepth(DEPTH.cliff);
    for (let tx = -BORDER.side; tx < data.cols + BORDER.side; tx++)
    {
        let frame = ['cliff_a', 'cliff_b', 'cliff_c'][hash(tx, 0) % 3];
        if (gaps.top.includes(tx)) { frame = 'steps'; }
        else if (gaps.top.includes(tx + 1)) { frame = 'cliff_end_w'; }
        else if (gaps.top.includes(tx - 1)) { frame = 'cliff_end_e'; }

        cliffBlitter.create(tx * TILE_SIZE, -CLIFF, frame);
    }

    // ---------- trees and hedges ----------
    const shadowFrame = scene.textures.get(TextureKey.ShadowTree).get();
    const shadowHalfW = Math.floor(shadowFrame.width / 2);
    const shadowHalfH = Math.floor(shadowFrame.height / 2);
    const shadowBlitter = scene.add.blitter(0, 0, TextureKey.ShadowTree).setDepth(SHADOW_DEPTH);
    const topSideHedgeBlitter = scene.add.blitter(0, 0, TextureKey.Border).setDepth(actorDepth(0));
    const bottomHedgeBlitter = scene.add.blitter(0, 0, TextureKey.Border).setDepth(actorDepth(height + 8));

    /** `blossom` is the chance in 100 that this tree is in flower. */
    const tree = (x: number, foot: number, blossom: number, shadow = false) =>
    {
        const seed = hash(x, foot);
        const kind = seed % 100 < blossom ? 'blossom' : (seed >>> 7) % 5 < 3 ? 'pine' : 'oak';
        const px = x + (seed % 9) - 4;
        const py = foot + ((seed >>> 4) % 7) - 3;

        trees.push(scene.add.image(px, py, TextureKey.Trees, kind).setOrigin(0.5, 1).setDepth(actorDepth(py - 8)));
        if (shadow) { shadowBlitter.create(px - shadowHalfW, py - 3 - shadowHalfH); }
    };
    const hedge = (blitter: GameObjects.Blitter, x: number, foot: number) =>
    {
        const seed = hash(x, foot);
        const px = x + (seed % 3) - 1;
        const py = foot + ((seed >>> 3) % 3) - 1;
        blitter.create(px - HEDGE_HALF_W, py - HEDGE_H, seed & 4 ? 'hedge_a' : 'hedge_b');
    };

    // On top of the cliff: three staggered rows, the front one at the lip.
    [-CLIFF - 40, -CLIFF - 22, -CLIFF - 2].forEach((foot, row) =>
    {
        for (let x = -outer.x + (row % 2) * 17; x < width + outer.x; x += 34)
        {
            if (!inGap('top', x, 30)) { tree(x, foot, 12); }
        }
    });
    for (let x = -outer.x; x < width + outer.x; x += 23)
    {
        if (hash(x, 3) % 3 === 0 && !inGap('top', x, 18)) { hedge(topSideHedgeBlitter, x, -CLIFF + 3); }
    }

    // East and west: a hedge along the map, three staggered columns of trees behind it.
    for (const [side, edge, outward] of [['left', 0, -1], ['right', width, 1]] as const)
    {
        for (let y = 10; y < height; y += 14)
        {
            if (!inGap(side, y - 8, 18)) { hedge(topSideHedgeBlitter, edge + outward * 9, y); }
        }
        [20, 44, 68].forEach((out, column) =>
        {
            for (let y = 14 + (column % 2) * 15; y < height + 20; y += 30)
            {
                if (!inGap(side, y - 8, 28)) { tree(edge + outward * out, y, 5, column === 0); }
            }
        });
    }

    // South: a hedge, then trees far enough back that their crowns barely reach the map.
    for (let x = -outer.x + 8; x < width + outer.x; x += 14)
    {
        if (!inGap('bottom', x, 17)) { hedge(bottomHedgeBlitter, x, height + 16); }
    }
    [height + 52, height + 72, height + 94].forEach((foot, row) =>
    {
        for (let x = -outer.x + (row % 2) * 17; x < width + outer.x; x += 34)
        {
            if (!inGap('bottom', x, 30)) { tree(x, foot, 28, row === 0); }
        }
    });

    return trees;
}

/** Lawn under everything, with the path carrying on through each way out. */
function createGround (scene: Scene, data: ParsedMap, gaps: Record<Side, number[]>)
{
    const cols = data.cols + 2 * BORDER.side;
    const rows = data.rows + BORDER.top + BORDER.bottom;
    const ids = Array.from({ length: rows }, () => new Array<number>(cols).fill(TILE_INDEX.grass));
    const paths: { x: number; y: number; vertical: boolean }[] = [];

    const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
    gaps.top.forEach(x => range(-BORDER.top, BORDER.top).forEach(y => paths.push({ x, y, vertical: true })));
    gaps.bottom.forEach(x => range(data.rows, BORDER.bottom).forEach(y => paths.push({ x, y, vertical: true })));
    gaps.left.forEach(y => range(-BORDER.side, BORDER.side).forEach(x => paths.push({ x, y, vertical: false })));
    gaps.right.forEach(y => range(data.cols, BORDER.side).forEach(x => paths.push({ x, y, vertical: false })));
    paths.forEach(({ x, y }) => { ids[y + BORDER.top][x + BORDER.side] = TILE_INDEX.path; });

    const map = scene.make.tilemap({ data: ids, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const tileset = map.addTilesetImage(TextureKey.Tiles, TextureKey.Tiles, TILE_SIZE, TILE_SIZE, 0, 0);
    if (!tileset) { throw new Error('Failed to create tileset'); }
    // Under the map's own ground, which covers the middle.
    map.createLayer(0, tileset, -BORDER.side * TILE_SIZE, -BORDER.top * TILE_SIZE)?.setDepth(DEPTH.ground - 0.1);

    // Ragged grass along both sides of those paths, batched into 1 Blitter.
    const edgeBlitter = scene.add.blitter(0, 0, TextureKey.Edges).setDepth(0.35);
    paths.forEach(({ x, y, vertical }) =>
    {
        for (const frame of vertical ? ['edge_w', 'edge_e'] : ['edge_n', 'edge_s'])
        {
            edgeBlitter.create(x * TILE_SIZE, y * TILE_SIZE, frame);
        }
    });
}
