import { PLAYER_SPEED } from '../config';

/**
 * Shared debug settings. The React panel writes them, Phaser scenes read them.
 * Plain module-level store (compatible with React's useSyncExternalStore).
 */
export interface DebugSettings
{
    clickToMove: boolean;
    showCursor: boolean;     // hovered tile + destination marker
    showPath: boolean;       // remaining waypoints
    showGrid: boolean;
    showCollision: boolean;  // solid tiles
    showPhysics: boolean;    // Arcade physics bodies
    playerSpeed: number;
    zoom: number;
}

export const DEFAULT_DEBUG_SETTINGS: DebugSettings = {
    clickToMove: true,
    showCursor: true,
    showPath: true,
    showGrid: false,
    showCollision: false,
    showPhysics: false,
    playerSpeed: PLAYER_SPEED,
    zoom: 1,
};

/** Live numbers the Game scene publishes ~10x/second for the panel. */
export interface DebugStats
{
    fps: number;
    x: number;
    y: number;
    tx: number;
    ty: number;
    hover: { tx: number; ty: number; blocked: boolean } | null;
    pathLength: number;
}

/** EventBus event names shared between the panel and the Game scene. */
export const DebugEvent = {
    Stats: 'debug-stats',          // Game -> panel: DebugStats
    Teleport: 'debug-teleport',    // panel -> Game: (tx, ty)
    StopPlayer: 'debug-stop',      // panel -> Game
    ResetPlayer: 'debug-reset',    // panel -> Game
} as const;

type Listener = () => void;

let state: DebugSettings = { ...DEFAULT_DEBUG_SETTINGS };
const listeners = new Set<Listener>();

export const debugStore = {
    getState: (): DebugSettings => state,

    setState (patch: Partial<DebugSettings>)
    {
        state = { ...state, ...patch };
        listeners.forEach(listener => listener());
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
