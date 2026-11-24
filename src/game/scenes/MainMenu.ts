import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';

export class MainMenu extends Scene
{
    constructor ()
    {
        super(SceneKey.MainMenu);
    }

    create ()
    {
        this.cameras.main.setBackgroundColor('#1a1c2c');

        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, 'TOP-DOWN GAME', {
            fontFamily: 'Arial Black', fontSize: 52, color: '#ffffff',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5);

        const prompt = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, 'Press ENTER or click to start', {
            fontFamily: 'Arial', fontSize: 22, color: '#e8c547'
        }).setOrigin(0.5);

        this.tweens.add({ targets: prompt, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

        const start = () => this.scene.start(SceneKey.Game);
        this.input.keyboard?.once('keydown-ENTER', start);
        this.input.once('pointerdown', start);

        EventBus.emit('current-scene-ready', this);
    }
}
