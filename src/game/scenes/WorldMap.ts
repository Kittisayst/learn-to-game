import { GAME_WIDTH, SceneKey, TILE_SIZE } from '../config';
import { clock } from '../state/clock';
import { seasonFor, seasonLabel } from '../state/seasons';
import { weather } from '../state/weather';
import { Overlay, OVERLAY_TEXT } from './Overlay';
import type { Game } from './Game';

const WIDTH = 740;
const HEIGHT = 430;

interface RegionNode
{
    id: string;
    label: string;
    sub: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fill: number;
    border: number;
}

const REGIONS: RegionNode[] = [
    { id: 'house',      label: 'Home',          sub: 'Bed & Storage',        x: 26,  y: 62,  w: 110, h: 46, fill: 0x5c4033, border: 0xc99668 },
    { id: 'farm',       label: 'Farm',          sub: 'Crops, Coop, Barn',    x: 26,  y: 124, w: 148, h: 70, fill: 0x3b6e3c, border: 0x8cd47e },
    { id: 'mine',       label: 'Mine L1',       sub: 'Ores & Furnace',       x: 26,  y: 212, w: 148, h: 52, fill: 0x383a4d, border: 0x9aa4b2 },
    { id: 'mine_deep',  label: 'Deep Mine L2',  sub: 'Slime King Boss',      x: 26,  y: 278, w: 148, h: 50, fill: 0x2c223d, border: 0xb565f5 },
    { id: 'mine_abyss', label: 'Abyss Mine L3', sub: 'Obsidian Golem Boss',  x: 26,  y: 342, w: 148, h: 50, fill: 0x1c142e, border: 0xc77dff },
    { id: 'village',    label: 'Village',       sub: 'Shops, Ranch, Smith',  x: 196, y: 62,  w: 174, h: 66, fill: 0x6b5a36, border: 0xf2c94c },
    { id: 'library',    label: 'Library',       sub: 'Lore Books (Noy)',     x: 196, y: 142, w: 84,  h: 46, fill: 0x3b4e73, border: 0x89b4fa },
    { id: 'apothecary', label: 'Herbalist',     sub: 'Potions (Somsi)',      x: 286, y: 142, w: 84,  h: 46, fill: 0x2f5e4e, border: 0x64d9a6 },
    { id: 'forest',     label: 'Forest',        sub: 'Herbs, Hunter, Pond',  x: 196, y: 204, w: 174, h: 62, fill: 0x24543c, border: 0x5cb88a },
    { id: 'beach',      label: 'Beach & Pier',  sub: 'Ocean Fish & Trader',  x: 196, y: 284, w: 174, h: 62, fill: 0x226880, border: 0x68d8e8 },
];

const LINKS: readonly [string, string][] = [
    ['house', 'farm'],
    ['farm', 'village'],
    ['farm', 'forest'],
    ['village', 'library'],
    ['village', 'apothecary'],
    ['village', 'forest'],
    ['village', 'beach'],
    ['village', 'mine'],
    ['forest', 'mine'],
    ['mine', 'mine_deep'],
    ['mine_deep', 'mine_abyss'],
];

/** World Map & live current-map radar overlay (M). */
export class WorldMap extends Overlay
{
    constructor ()
    {
        super(SceneKey.Map);
    }

    create ()
    {
        const season = seasonFor(clock.day);
        const { left, top } = this.panel('WORLD MAP', WIDTH, HEIGHT);

        // Season & weather badge in header
        const skyText = weather.isRaining
            ? (season.id === 'winter' ? 'Snowing' : 'Rainy')
            : 'Clear';
        this.add.text(left + WIDTH - 54, top + 20, `${seasonLabel(clock.day)}  •  ${skyText}`, {
            ...OVERLAY_TEXT, fontSize: 14, color: season.color,
        }).setOrigin(1, 0);

        const game = this.scene.get(SceneKey.Game) as Game;
        const currentMap = game.level.name;

        this.drawWorldGraph(left, top, currentMap);
        this.drawLocalRadar(left + 394, top + 64, game);

        this.add.text(GAME_WIDTH / 2, top + HEIGHT - 20, 'Press M or ESC to close', {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8',
        }).setOrigin(0.5);

        this.closeOnKey('m');
    }

    private drawWorldGraph (left: number, top: number, currentMap: string)
    {
        const g = this.add.graphics();
        const byId = new Map(REGIONS.map(r => [r.id, r]));

        // Roads connecting maps
        g.lineStyle(3, 0x8f7e63, 0.8);
        for (const [aId, bId] of LINKS)
        {
            const a = byId.get(aId)!;
            const b = byId.get(bId)!;
            g.lineBetween(left + a.x + a.w / 2, top + a.y + a.h / 2, left + b.x + b.w / 2, top + b.y + b.h / 2);
        }

        for (const region of REGIONS)
        {
            const rx = left + region.x;
            const ry = top + region.y;
            const active = currentMap === region.id || (currentMap.startsWith('house_') && region.id === 'village');

            g.fillStyle(region.fill, 0.95).fillRoundedRect(rx, ry, region.w, region.h, 8);
            g.lineStyle(active ? 3 : 1.5, active ? 0xffe066 : region.border, 1)
                .strokeRoundedRect(rx, ry, region.w, region.h, 8);

            const labelY = ry + Math.max(7, Math.floor((region.h - 30) / 2));
            this.add.text(rx + region.w / 2, labelY, region.label, {
                ...OVERLAY_TEXT, fontSize: 14, color: active ? '#ffe066' : '#ffffff',
            }).setOrigin(0.5, 0);

            this.add.text(rx + region.w / 2, labelY + 18, region.sub, {
                ...OVERLAY_TEXT, fontSize: 10, color: '#d0d6e8',
            }).setOrigin(0.5, 0);

            if (active)
            {
                const marker = this.add.circle(rx + region.w - 12, ry + 12, 5, 0xffe066).setStrokeStyle(1.5, 0x000000);
                this.tweens.add({
                    targets: marker,
                    scale: { from: 0.85, to: 1.3 },
                    duration: 600,
                    yoyo: true,
                    repeat: -1,
                });
            }
        }
    }

    private drawLocalRadar (x: number, y: number, game: Game)
    {
        const boxW = 318;
        const boxH = 266;
        const level = game.level;

        this.add.text(x, y - 4, `AREA RADAR: ${level.name.toUpperCase()}`, {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9ad1ff',
        }).setOrigin(0, 1);

        const g = this.add.graphics();
        g.fillStyle(0x10131c, 0.95).fillRoundedRect(x, y, boxW, boxH, 6);
        g.lineStyle(1.5, 0x3a425e, 1).strokeRoundedRect(x, y, boxW, boxH, 6);

        const pad = 12;
        const scale = Math.min((boxW - pad * 2) / level.cols, (boxH - pad * 2) / level.rows);
        const ox = x + (boxW - level.cols * scale) / 2;
        const oy = y + (boxH - level.rows * scale) / 2;

        // Draw terrain
        for (let ty = 0; ty < level.rows; ty++)
        {
            for (let tx = 0; tx < level.cols; tx++)
            {
                const info = level.tileInfo(tx, ty);
                const ground = info?.ground;
                const obj = info?.objects;
                let col = 0x3f7a42;
                if (ground === 'water') { col = 0x3b7dd8; }
                else if (ground === 'path' || ground === 'dirt' || ground === 'sand') { col = 0xc2a16e; }
                else if (ground === 'wood_floor' || ground === 'floor_check' || ground === 'floor_dark') { col = 0x8b6240; }
                else if (ground === 'cave_floor') { col = 0x4b4858; }

                if (obj === 'cave_wall' || obj === 'wall_top' || obj === 'wall_paper') { col = 0x22202c; }
                else if (obj === 'tree_trunk') { col = 0x244d2a; }
                else if (obj === 'quest_board') { col = 0xf2c94c; }
                else if (level.isStructure(tx, ty)) { col = 0x9e6a43; }

                g.fillStyle(col, 1).fillRect(ox + tx * scale, oy + ty * scale, Math.ceil(scale), Math.ceil(scale));
            }
        }

        // Warps (cyan)
        for (const w of level.warps)
        {
            g.fillStyle(0x5ce1e6, 0.95)
                .fillCircle(ox + (w.x + 0.5) * scale, oy + (w.y + 0.5) * scale, Math.max(3, scale * 0.55));
        }

        // Unpicked wild forageables (lime)
        const spots = game.forageSpots();
        for (const spot of spots)
        {
            g.fillStyle(0x7dff7d, 1)
                .fillCircle(ox + (spot.x + 0.5) * scale, oy + (spot.y + 0.5) * scale, Math.max(2.5, scale * 0.45));
        }

        // Player live dot (pulsing yellow)
        const px = ox + (game.player.x / TILE_SIZE) * scale;
        const py = oy + (game.player.y / TILE_SIZE) * scale;
        const dot = this.add.circle(px, py, 4.5, 0xffe066).setStrokeStyle(1.5, 0x000000);
        this.tweens.add({
            targets: dot,
            scale: { from: 0.9, to: 1.35 },
            duration: 500,
            yoyo: true,
            repeat: -1,
        });

        // Legend + forage count
        const ly = y + boxH + 14;
        const items: [number, string, number][] = [
            [0xffe066, 'You', 0],
            [0x5ce1e6, 'Exit/Warp', 56],
            [0x7dff7d, `Forage (${spots.length})`, 146],
            [0x9e6a43, 'Building', 240],
        ];
        for (const [col, text, dx] of items)
        {
            g.fillStyle(col, 1).fillCircle(x + dx + 5, ly + 7, 4);
            this.add.text(x + dx + 13, ly, text, { ...OVERLAY_TEXT, fontSize: 12, color: '#d0d6e8' });
        }
    }
}
