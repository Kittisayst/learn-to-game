import { Scene } from 'phaser';
import { SceneKey } from '../config';
import { createPlaceholderTextures } from '../systems/PlaceholderTextures';

export class Preloader extends Scene
{
    constructor ()
    {
        super(SceneKey.Preloader);
    }

    preload ()
    {
        // Real assets go here later, e.g.:
        // this.load.setPath('assets');
        // this.load.spritesheet('player', 'player.png', { frameWidth: 32, frameHeight: 32 });
    }

    create ()
    {
        createPlaceholderTextures(this);
        this.scene.start(SceneKey.MainMenu);
    }
}
