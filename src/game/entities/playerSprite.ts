import type { Scene } from 'phaser';
import { TextureKey } from '../config';
import type { Facing, Facing8 } from '../systems/Targeting';

// Layout of public/assets/player.png + player.json (built by scripts/build-player-atlas.py):
// 24x28 Steampunk Adventurer hero atlas with 8-direction idle & walk plus cardinal action animations.
export const PLAYER_FRAME = { width: 24, height: 28 };
/** Legacy 16x24 NPC sprite frame size (kept separate from the 24x28 hero atlas). */
export const VILLAGER_FRAME = { width: 16, height: 24 };

const ALL_DIRS: readonly Facing8[] = ['down', 'left', 'right', 'up', 'down_left', 'down_right', 'up_left', 'up_right'];
const CARDINALS: readonly Facing[] = ['down', 'left', 'right', 'up'];

export type PlayerActionAnim = 'swing' | 'bow' | 'roll' | 'cast' | 'hurt' | 'fish';

export function standFrame (facing: Facing8): string
{
    return `idle_${facing}_0`;
}

export function idleKey (facing: Facing8): string
{
    return `player-idle-${facing}`;
}

export function walkKey (facing: Facing8): string
{
    return `player-walk-${facing}`;
}

export function swingKey (facing: Facing): string
{
    return `player-swing-${facing}`;
}

export function bowKey (facing: Facing): string
{
    return `player-bow-${facing}`;
}

export function rollKey (facing: Facing): string
{
    return `player-roll-${facing}`;
}

export function castKey (facing: Facing): string
{
    return facing === 'up' ? 'player-cast-up' : 'player-cast-down';
}

export function hurtKey (): string
{
    return 'player-hurt';
}

export function fishKey (facing: Facing): string
{
    return `player-fish-${facing}`;
}

export function loadPlayerSprite (scene: Scene)
{
    scene.load.atlas(TextureKey.Player, 'assets/player.png', 'assets/player.json');
}

/** Animations are global to the game; call once after loading. */
export function createPlayerAnims (scene: Scene)
{
    const mk = (names: string[]) => names.map(frame => ({ key: TextureKey.Player, frame }));

    for (const dir of ALL_DIRS)
    {
        // Breathing + occasional blink / goggle glint idle loop
        scene.anims.create({
            key: idleKey(dir),
            frames: mk([
                `idle_${dir}_0`,
                `idle_${dir}_0`,
                `idle_${dir}_1`,
                `idle_${dir}_2`,
                `idle_${dir}_3`,
                `idle_${dir}_0`,
            ]),
            frameRate: 4,
            repeat: -1,
        });

        // 4-frame stride cycle (step A, pass, step B, pass)
        scene.anims.create({
            key: walkKey(dir),
            frames: mk([
                `walk_${dir}_0`,
                `walk_${dir}_1`,
                `walk_${dir}_2`,
                `walk_${dir}_3`,
            ]),
            frameRate: 9,
            repeat: -1,
        });
    }

    for (const dir of CARDINALS)
    {
        scene.anims.create({
            key: swingKey(dir),
            frames: mk([`swing_${dir}_0`, `swing_${dir}_1`, `swing_${dir}_2`]),
            frameRate: 12,
            repeat: 0,
        });
        scene.anims.create({
            key: bowKey(dir),
            frames: mk([`bow_${dir}_0`, `bow_${dir}_1`]),
            frameRate: 8,
            repeat: 0,
        });
        scene.anims.create({
            key: rollKey(dir),
            frames: mk([`roll_${dir}_0`, `roll_${dir}_1`, `roll_${dir}_2`, `roll_${dir}_3`]),
            frameRate: 12,
            repeat: 0,
        });
        scene.anims.create({
            key: fishKey(dir),
            frames: mk([`fish_${dir}_0`, `fish_${dir}_1`]),
            frameRate: 3,
            repeat: -1,
        });
    }

    scene.anims.create({
        key: 'player-cast-down',
        frames: mk(['cast_down_0', 'cast_down_1', 'cast_down_2']),
        frameRate: 10,
        repeat: 0,
    });
    scene.anims.create({
        key: 'player-cast-up',
        frames: mk(['cast_up_0', 'cast_up_1', 'cast_up_2']),
        frameRate: 10,
        repeat: 0,
    });
    scene.anims.create({
        key: hurtKey(),
        frames: mk(['hurt_0', 'hurt_1']),
        frameRate: 10,
        repeat: 0,
    });
}
