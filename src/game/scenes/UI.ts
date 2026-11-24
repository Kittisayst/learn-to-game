import { GameObjects, Scene } from 'phaser';
import { SceneKey, TILE_SIZE } from '../config';
import type { Game } from './Game';

/** HUD overlay. Runs in parallel with the Game scene and has its own camera. */
export class UI extends Scene
{
    private info: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.UI);
    }

    create ()
    {
        this.add.text(12, 10, 'Click: walk to tile   WASD / Arrows: move   ESC: pause   F2: debug panel', {
            fontFamily: 'Arial', fontSize: 16, color: '#ffffff',
            stroke: '#000000', strokeThickness: 3
        });

        this.info = this.add.text(12, 32, '', {
            fontFamily: 'monospace', fontSize: 14, color: '#9ad1ff',
            stroke: '#000000', strokeThickness: 3
        });
    }

    update ()
    {
        const game = this.scene.get(SceneKey.Game) as Game;
        const { x, y } = game.player;

        this.info.setText(
            `FPS ${Math.round(this.game.loop.actualFps)}  ` +
            `pos ${Math.round(x)},${Math.round(y)}  ` +
            `tile ${Math.floor(x / TILE_SIZE)},${Math.floor(y / TILE_SIZE)}`
        );
    }
}
