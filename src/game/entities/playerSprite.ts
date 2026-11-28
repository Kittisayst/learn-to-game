import type { Scene } from 'phaser';
import { TextureKey } from '../config';
import type { Facing8 } from '../systems/Targeting';

// Layout of public/assets/player.png (drawn from art/player.px.js):
// one row per direction (4 cardinal + 4 diagonal), columns = stand, step A, step B.
export const PLAYER_FRAME = { width: 16, height: 24 };
const COLUMNS = 3;
const ROW: Record<Facing8, number> = {
    down: 0,
    left: 1,
    right: 2,
    up: 3,
    down_left: 4,
    down_right: 5,
    up_left: 6,
    up_right: 7,
};
const WALK_FPS = 8;

export function standFrame (facing: Facing8): number
{
    return ROW[facing] * COLUMNS;
}

export function walkKey (facing: Facing8): string
{
    return `player-walk-${facing}`;
}

export function loadPlayerSprite (scene: Scene)
{
    scene.load.spritesheet(TextureKey.Player, 'assets/player.png', {
        frameWidth: PLAYER_FRAME.width,
        frameHeight: PLAYER_FRAME.height,
    });
}

/** Animations are global to the game; call once after loading. */
export function createPlayerAnims (scene: Scene)
{
    for (const facing of Object.keys(ROW) as Facing8[])
    {
        const stand = standFrame(facing);
        scene.anims.create({
            key: walkKey(facing),
            // step A, passing, step B, passing
            frames: scene.anims.generateFrameNumbers(TextureKey.Player, { frames: [stand + 1, stand, stand + 2, stand] }),
            frameRate: WALK_FPS,
            repeat: -1,
        });
    }
}
