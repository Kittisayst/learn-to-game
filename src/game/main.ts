import { AUTO, Game, Scale } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { Book } from './scenes/Book';
import { Character } from './scenes/Character';
import { Controls } from './scenes/Controls';
import { Crafting } from './scenes/Crafting';
import { Dialogue } from './scenes/Dialogue';
import { Game as MainGame } from './scenes/Game';
import { Inventory } from './scenes/Inventory';
import { LibraryBook } from './scenes/LibraryBook';
import { MainMenu } from './scenes/MainMenu';
import { Pause } from './scenes/Pause';
import { Pets } from './scenes/Pets';
import { Preloader } from './scenes/Preloader';
import { Quests } from './scenes/Quests';
import { Shop } from './scenes/Shop';
import { Skills } from './scenes/Skills';
import { Smith } from './scenes/Smith';
import { Town } from './scenes/Town';
import { UI } from './scenes/UI';
import { WorldMap } from './scenes/WorldMap';

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    parent: 'game-container',
    backgroundColor: '#000000',
    pixelArt: true,
    roundPixels: true,
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { x: 0, y: 0 }, // top-down: no gravity
            debug: false
        }
    },
    scene: [
        Preloader,
        MainMenu,
        MainGame,
        UI,
        Pause,
        Shop,
        Smith,
        Quests,
        WorldMap,
        Town,
        LibraryBook,
        Controls,
        Book,
        Dialogue,
        Inventory,
        Crafting,
        Character,
        Skills,
        Pets
    ]
};

const StartGame = (parent: string) => {

    const game = new Game({ ...config, parent });

    // Dev-only handle for poking at the game from the browser console.
    if (import.meta.env.DEV)
    {
        (window as unknown as { __game: Game }).__game = game;
    }

    return game;

}

export default StartGame;
