// Central place for tunable numbers and scene keys.

export const TILE_SIZE = 32;

// Logical resolution. The canvas is scaled to fit the window (see main.ts).
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export const PLAYER_SPEED = 170; // px / second

export const SceneKey = {
    Preloader: 'Preloader',
    MainMenu: 'MainMenu',
    Game: 'Game',
    UI: 'UI',
    Pause: 'Pause',
} as const;

// Texture keys. Swap the placeholder generator for real sprites later
// and keep these keys, and the rest of the code won't need to change.
export const TextureKey = {
    Tiles: 'tiles',
    Player: 'player',
} as const;

// Tile indices inside the 'tiles' texture.
export const Tile = {
    Floor: 0,
    Wall: 1,
} as const;
