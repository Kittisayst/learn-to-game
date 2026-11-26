import { Scene } from 'phaser';
import { SceneKey, TextureKey } from '../config';
import { createPlayerAnims, loadPlayerSprite } from '../entities/playerSprite';

export class Preloader extends Scene
{
    constructor ()
    {
        super(SceneKey.Preloader);
    }

    preload ()
    {
        this.load.image(TextureKey.Tiles, 'assets/tiles.png');
        loadPlayerSprite(this);
    }

    create ()
    {
        createPlayerAnims(this);
        this.scene.start(SceneKey.MainMenu);
    }
}
