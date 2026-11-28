import { Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';
import { settings } from '../state/settings';
import type { Game } from './Game';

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

        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 32, 'ESC: resume   Q: save and go to main menu', {
            fontFamily: 'Arial', fontSize: 20, color: '#e8c547'
        }).setOrigin(0.5);

        const sound = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 68, '', {
            fontFamily: 'Arial', fontSize: 18, color: '#ffffff'
        }).setOrigin(0.5);
        const showSound = () => sound.setText(
            `Sound: ${sfx.muted ? 'off' : `${Math.round(sfx.volume * 100)}%`}    Left / Right: volume    M: mute`);
        showSound();

        const change = (apply: () => void) => () =>
        {
            apply();
            showSound();
            sfx.play('coin'); // hear the new level
        };
        this.input.keyboard?.on('keydown-LEFT', change(() => sfx.setVolume(sfx.volume - 0.1)));
        this.input.keyboard?.on('keydown-RIGHT', change(() => sfx.setVolume(sfx.volume + 0.1)));
        this.input.keyboard?.on('keydown-M', change(() => sfx.toggleMute()));

        const motion = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 100, '', {
            fontFamily: 'Arial', fontSize: 18, color: '#ffffff'
        }).setOrigin(0.5);
        const showMotion = () => motion.setText(
            `Screen shake & hit-stop: ${settings.reduceMotion ? 'reduced' : 'normal'}    R: toggle`);
        showMotion();
        this.input.keyboard?.on('keydown-R', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            settings.toggleReduceMotion();
            showMotion();
            sfx.play('select');
        });

        this.input.keyboard?.on('keydown-ESC', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            this.scene.resume(SceneKey.Game);
            this.scene.stop();
        });

        this.input.keyboard?.once('keydown-Q', () =>
        {
            (this.scene.get(SceneKey.Game) as Game).save();
            this.scene.stop(SceneKey.Game);
            this.scene.start(SceneKey.MainMenu);
        });
    }
}
