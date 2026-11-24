import { Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { TILES } from '../world/tiles';

const TILESET_COLUMNS = 8;

/**
 * Draws simple stand-in graphics at runtime so the project runs with zero
 * asset files. Replace with `this.load.image(...)` / spritesheets when real
 * art is ready, keeping the same texture keys and tile order (world/tiles.ts).
 */
export function createPlaceholderTextures (scene: Scene)
{
    createTileset(scene);
    createPlayer(scene);
}

function createTileset (scene: Scene)
{
    const rows = Math.ceil(TILES.length / TILESET_COLUMNS);
    const tex = scene.textures.createCanvas(TextureKey.Tiles, TILESET_COLUMNS * TILE_SIZE, rows * TILE_SIZE);
    if (!tex) { return; }

    const ctx = tex.getContext();

    TILES.forEach((def, i) =>
    {
        const ox = (i % TILESET_COLUMNS) * TILE_SIZE;
        const oy = Math.floor(i / TILESET_COLUMNS) * TILE_SIZE;

        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, TILE_SIZE, TILE_SIZE); // keep art inside its cell
        ctx.clip();

        for (const op of def.draw)
        {
            if (op[0] === 'rect')
            {
                ctx.fillStyle = op[5];
                ctx.fillRect(ox + op[1], oy + op[2], op[3], op[4]);
            }
            else
            {
                ctx.fillStyle = op[4];
                ctx.beginPath();
                ctx.arc(ox + op[1], oy + op[2], op[3], 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    });

    tex.refresh();
}

function createPlayer (scene: Scene)
{
    const size = 12;
    const tex = scene.textures.createCanvas(TextureKey.Player, size, size);
    if (!tex) { return; }

    const ctx = tex.getContext();

    // Body
    ctx.fillStyle = '#e8c547';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Arrow pointing right (= facing direction at rotation 0)
    ctx.fillStyle = '#7a4b00';
    ctx.beginPath();
    ctx.moveTo(size - 1.5, size / 2);
    ctx.lineTo(size / 2, size / 2 - 3);
    ctx.lineTo(size / 2, size / 2 + 3);
    ctx.closePath();
    ctx.fill();

    tex.refresh();
}
