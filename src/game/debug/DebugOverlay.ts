import { GameObjects, Scene } from 'phaser';
import { TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import type { Level } from '../world/Level';
import { debugStore, type DebugSettings } from './debugStore';

export interface HoverTile
{
    tx: number;
    ty: number;
    blocked: boolean;
}

/** Draws debug visuals (grid, solid tiles, markers, path, tile cursor) on top of the world. */
export class DebugOverlay
{
    private readonly grid: GameObjects.Graphics;
    private readonly collision: GameObjects.Graphics;
    private readonly markers: GameObjects.Graphics;
    private readonly dynamic: GameObjects.Graphics;
    private gridZoom = 0;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player
    )
    {
        this.grid = scene.add.graphics().setDepth(5);
        this.collision = scene.add.graphics().setDepth(5);
        this.markers = scene.add.graphics().setDepth(6);
        this.dynamic = scene.add.graphics().setDepth(40); // above the "above" layer

        this.drawCollision();
        this.drawMarkers();
    }

    /** Re-apply settings that don't need per-frame drawing. */
    apply (settings: DebugSettings)
    {
        this.grid.setVisible(settings.showGrid);
        this.collision.setVisible(settings.showCollision);
        this.markers.setVisible(settings.showMarkers);

        // Keep grid lines ~1 screen pixel thick whatever the zoom.
        if (settings.zoom !== this.gridZoom) { this.drawGrid(settings.zoom); }

        const world = this.scene.physics.world;
        if (settings.showPhysics)
        {
            if (!world.debugGraphic) { world.createDebugGraphic(); }
            world.drawDebug = true;
            world.debugGraphic.setVisible(true);
        }
        else if (world.debugGraphic)
        {
            world.drawDebug = false;
            world.debugGraphic.clear();
            world.debugGraphic.setVisible(false);
        }
    }

    /** Per-frame drawing: path and cursor. */
    update (hover: HoverTile | null)
    {
        const settings = debugStore.getState();
        const g = this.dynamic;
        g.clear();

        const px = 1 / this.scene.cameras.main.zoom; // one screen pixel in world units
        const path = this.player.path;

        if (settings.showPath && path.length > 0)
        {
            g.lineStyle(2 * px, 0x4dd0ff, 0.9);
            g.beginPath();
            g.moveTo(this.player.x, this.player.y);
            path.forEach(p => g.lineTo(p.x, p.y));
            g.strokePath();

            g.fillStyle(0x4dd0ff, 1);
            path.forEach(p => g.fillCircle(p.x, p.y, 1.5));
        }

        if (settings.showCursor)
        {
            if (hover)
            {
                const color = hover.blocked ? 0xff4d6d : 0x7dff7d;
                g.lineStyle(2 * px, color, 0.9);
                g.strokeRect(hover.tx * TILE_SIZE + px, hover.ty * TILE_SIZE + px, TILE_SIZE - 2 * px, TILE_SIZE - 2 * px);
            }

            if (path.length > 0)
            {
                // Pulsing ring on the destination.
                const dest = path[path.length - 1];
                const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 120);
                g.lineStyle(2 * px, 0xffe066, 1);
                g.strokeCircle(dest.x, dest.y, 4 + pulse * 2);
            }
        }
    }

    private drawGrid (zoom: number)
    {
        const { cols, rows, widthPx, heightPx } = this.level;
        const g = this.grid;

        this.gridZoom = zoom;
        g.clear();
        g.lineStyle(1 / zoom, 0xffffff, 0.25);
        for (let x = 0; x <= cols; x++) { g.lineBetween(x * TILE_SIZE, 0, x * TILE_SIZE, heightPx); }
        for (let y = 0; y <= rows; y++) { g.lineBetween(0, y * TILE_SIZE, widthPx, y * TILE_SIZE); }
    }

    /** Call after solid tiles change (a tree felled or grown back). */
    redrawCollision ()
    {
        this.collision.clear();
        this.drawCollision();
    }

    private drawCollision ()
    {
        const g = this.collision;

        g.fillStyle(0xff3355, 0.35);
        for (let y = 0; y < this.level.rows; y++)
        {
            for (let x = 0; x < this.level.cols; x++)
            {
                if (this.level.isBlocked(x, y)) { g.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE); }
            }
        }
    }

    /** Warps = purple tiles, spawns = cyan rings. */
    private drawMarkers ()
    {
        const g = this.markers;

        for (const w of this.level.warps)
        {
            g.fillStyle(0xb26bff, 0.5);
            g.fillRect(w.x * TILE_SIZE, w.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }

        // Spawns that share a tile (e.g. "default" and "door") get one ring.
        const seen = new Set<string>();
        for (const name of this.level.spawnNames)
        {
            const p = this.level.spawnPoint(name);
            const key = `${p.x},${p.y}`;
            if (seen.has(key)) { continue; }
            seen.add(key);

            g.lineStyle(1, 0x4dd0ff, 1);
            g.strokeCircle(p.x, p.y, 5);
        }
    }
}
