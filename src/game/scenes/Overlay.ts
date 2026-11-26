import { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';
import type { Game } from './Game';

export const OVERLAY_TEXT = { fontFamily: 'Arial', color: '#ffffff' };

/**
 * Base for menu screens drawn over the paused Game scene: dimmed background, titled panel, close button.
 * ESC and the screen's own key close it. Closing saves.
 */
export abstract class Overlay extends Scene
{
    /** Draw the panel centred a little above the middle (clear of the hotbar) and return its top-left. */
    protected panel (title: string, width: number, height: number): { left: number; top: number }
    {
        const left = (GAME_WIDTH - width) / 2;
        const top = Math.max(12, (GAME_HEIGHT - height) / 2 - 20);

        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setOrigin(0);
        this.add.rectangle(left, top, width, height, 0x14161f, 0.97).setOrigin(0).setStrokeStyle(2, 0xe8c547);
        this.add.text(left + 20, top + 14, title, { ...OVERLAY_TEXT, fontSize: 22, color: '#e8c547' });
        this.button(left + width - 28, top + 28, '×', () => this.close());

        return { left, top };
    }

    protected button (x: number, y: number, label: string, onClick: () => void): GameObjects.Text
    {
        const button = this.add.text(x, y, label, {
            ...OVERLAY_TEXT, fontSize: 15, backgroundColor: '#2c3147', padding: { x: 10, y: 6 }
        })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        button.on('pointerover', () => button.setColor('#4dd0ff'));
        button.on('pointerout', () => button.setColor('#ffffff'));
        button.on('pointerdown', onClick);
        return button;
    }

    /** Close on ESC or `key` (lower case). */
    protected closeOnKey (key: string)
    {
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (!event.repeat && (event.key === 'Escape' || event.key.toLowerCase() === key)) { this.close(); }
        });
    }

    protected close ()
    {
        this.scene.resume(SceneKey.Game);
        (this.scene.get(SceneKey.Game) as Game).save();
        this.scene.stop();
    }
}
