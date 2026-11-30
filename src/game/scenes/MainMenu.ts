import { GameObjects, Input, Scene, Types } from 'phaser';
import { EventBus } from '../EventBus';
import { GAME_HEIGHT, GAME_WIDTH, ISSUES_URL, SceneKey, START_MAP } from '../config';
import { saveGame } from '../state/save';
import type { GameSceneData } from './Game';

const CONFIRM_MS = 3000;

export class MainMenu extends Scene
{
    constructor ()
    {
        super(SceneKey.MainMenu);
    }

    create ()
    {
        this.cameras.main.setBackgroundColor('#1a1c2c');

        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, 'LEARN TO GAME', {
            fontFamily: 'Arial Black', fontSize: 52, color: '#ffffff',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5);

        const save = saveGame.read();

        if (!save)
        {
            const prompt = this.option(40, 'Press ENTER or click to start');
            this.tweens.add({ targets: prompt, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

            this.input.keyboard?.once('keydown-ENTER', () => this.newGame());
            this.input.once('pointerdown', () => this.newGame());
        }
        else
        {
            const resume = () =>
            {
                saveGame.load(save);
                const { map, x, y } = save.player;
                this.scene.start(SceneKey.Game, { map, at: { x, y } } satisfies GameSceneData);
            };

            this.option(40, `Continue — Day ${save.day}  (ENTER)`)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', resume);
            this.input.keyboard?.once('keydown-ENTER', resume);

            // Starting over erases the save, so it takes two presses.
            const label = 'New game  (N)';
            const fresh = this.option(84, label).setColor('#9aa0b8').setInteractive({ useHandCursor: true });
            let armed = false;

            const askNewGame = () =>
            {
                if (armed) { this.newGame(); return; }

                armed = true;
                fresh.setText('Erase the save? Press again').setColor('#ff6b6b');
                this.time.delayedCall(CONFIRM_MS, () =>
                {
                    armed = false;
                    fresh.setText(label).setColor('#9aa0b8');
                });
            };

            fresh.on('pointerdown', askNewGame);
            this.input.keyboard?.on('keydown-N', (event: KeyboardEvent) =>
            {
                if (!event.repeat) { askNewGame(); }
            });
        }

        this.forTesters();

        EventBus.emit('current-scene-ready', this);
    }

    /** For people trying the published game: what it needs, which build this is and where to report a problem. */
    private forTesters ()
    {
        const small = { fontFamily: 'Arial', fontSize: 14, color: '#9aa0b8' };
        const bottom = GAME_HEIGHT - 24;

        this.add.text(GAME_WIDTH / 2, bottom - 28, 'Play on a computer with a keyboard and mouse', small).setOrigin(0.5);
        this.add.text(GAME_WIDTH - 16, bottom, __BUILD__, small).setOrigin(1, 0.5);

        this.add.text(GAME_WIDTH / 2, bottom, 'Report a bug (GitHub)', { ...small, color: '#74c8ff' })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) =>
            {
                // a click anywhere else starts the game
                event.stopPropagation();
                const body = `Version: ${__BUILD__}\nBrowser: \n\nWhat happened:\n\nHow to make it happen again:\n`;
                window.open(`${ISSUES_URL}?body=${encodeURIComponent(body)}`, '_blank', 'noopener');
            });
    }

    private option (offsetY: number, text: string): GameObjects.Text
    {
        return this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + offsetY, text, {
            fontFamily: 'Arial', fontSize: 22, color: '#e8c547'
        }).setOrigin(0.5);
    }

    private newGame ()
    {
        saveGame.startNew();
        this.scene.start(SceneKey.Game, { map: START_MAP, spawn: 'default' } satisfies GameSceneData);
    }
}
