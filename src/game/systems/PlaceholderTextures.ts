import { Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';

/**
 * Draws simple stand-in graphics at runtime so the project runs with zero
 * asset files. Replace with `this.load.image(...)` / spritesheets when real
 * art is ready, keeping the same texture keys.
 */
export function createPlaceholderTextures (scene: Scene)
{
    createTiles(scene);
    createPlayer(scene);
}

function createTiles (scene: Scene)
{
    const tex = scene.textures.createCanvas(TextureKey.Tiles, TILE_SIZE * 2, TILE_SIZE);
    if (!tex) { return; }

    const ctx = tex.getContext();

    // Tile 0: floor (subtle checker)
    ctx.fillStyle = '#2b3a42';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#2f4049';
    ctx.fillRect(0, 0, TILE_SIZE / 2, TILE_SIZE / 2);
    ctx.fillRect(TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE / 2);

    // Tile 1: wall (block with a lighter top edge)
    ctx.fillStyle = '#6b5b4b';
    ctx.fillRect(TILE_SIZE, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#8a7763';
    ctx.fillRect(TILE_SIZE, 0, TILE_SIZE, 4);
    ctx.fillStyle = '#4a3f33';
    ctx.fillRect(TILE_SIZE, TILE_SIZE - 4, TILE_SIZE, 4);

    tex.refresh();
}

function createPlayer (scene: Scene)
{
    const size = 24;
    const tex = scene.textures.createCanvas(TextureKey.Player, size, size);
    if (!tex) { return; }

    const ctx = tex.getContext();

    // Body
    ctx.fillStyle = '#e8c547';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fill();

    // Arrow pointing right (= facing direction at rotation 0)
    ctx.fillStyle = '#7a4b00';
    ctx.beginPath();
    ctx.moveTo(size - 3, size / 2);
    ctx.lineTo(size / 2 + 1, size / 2 - 5);
    ctx.lineTo(size / 2 + 1, size / 2 + 5);
    ctx.closePath();
    ctx.fill();

    tex.refresh();
}
