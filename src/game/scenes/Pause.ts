import { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';

export class Pause extends Scene
{
    constructor ()
    {
        super(SceneKey.Pause);
    }

    create ()
    {
        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6).setOrigin(0);

        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 16, 'PAUSED', {
            fontFamily: 'Arial Black', fontSize: 48, color: '#ffffff',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5);

        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 32, 'ESC: resume   Q: main menu', {
            fontFamily: 'Arial', fontSize: 20, color: '#e8c547'
        }).setOrigin(0.5);

        this.input.keyboard?.on('keydown-ESC', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            this.scene.resume(SceneKey.Game);
            this.scene.stop();
        });

        this.input.keyboard?.once('keydown-Q', () =>
        {
            this.scene.stop(SceneKey.Game);
            this.scene.start(SceneKey.MainMenu);
        });
    }
}
