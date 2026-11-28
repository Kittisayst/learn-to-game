import { DEFAULT_ZOOM, PLAYER_SPEED } from '../config.ts';
import type { SoilState } from '../state/soil.ts';
import type { TileInfo } from '../world/MapData.ts';

/**
 * Shared debug settings. The React panel writes them, Phaser scenes read them.
 * Plain module-level store (compatible with React's useSyncExternalStore).
 */
export interface DebugSettings
{
    godMode: boolean;        // immortal (no HP loss) & infinite energy
    clickToMove: boolean;
    showCursor: boolean;     // hovered tile + destination marker
    showPath: boolean;       // remaining waypoints
    showMarkers: boolean;    // warps and spawns
    showGrid: boolean;
    showCollision: boolean;  // solid tiles
    showPhysics: boolean;    // Arcade physics bodies
    playerSpeed: number;
    zoom: number;
    timeScale: number;       // in-game clock speed (0 = frozen)
}

export const DEFAULT_DEBUG_SETTINGS: DebugSettings = {
    godMode: false,
    clickToMove: true,
    showCursor: true,
    showPath: true,
    showMarkers: true,
    showGrid: false,
    showCollision: false,
    showPhysics: false,
    playerSpeed: PLAYER_SPEED,
    zoom: DEFAULT_ZOOM,
    timeScale: 1,
};

/** Live numbers the Game scene publishes ~10x/second for the panel. */
export interface DebugStats
{
    fps: number;
    map: string;
    x: number;
    y: number;
    tx: number;
    ty: number;
    hover: {
        tx: number;
        ty: number;
        blocked: boolean;
        info: TileInfo | null;
        soil: SoilState | null;
        crop: string | null;
    } | null;
    day: number;
    time: string;
    savedAt: string | null;
    money: number;
    /** What the shipping bin will pay tonight. */
    binValue: number;
    pathLength: number;
    facing: string;
    tool: string | null;
    target: { tx: number; ty: number; source: 'mouse' | 'facing' } | null;
}

/** EventBus event names shared between the panel and the Game scene. */
export const DebugEvent = {
    Stats: 'debug-stats',          // Game -> panel: DebugStats
    Teleport: 'debug-teleport',    // panel -> Game: (tx, ty)
    StopPlayer: 'debug-stop',      // panel -> Game
    ResetPlayer: 'debug-reset',    // panel -> Game
    LoadMap: 'debug-load-map',     // panel -> Game: (mapName)
    SaveNow: 'debug-save',         // panel -> Game
    NewGame: 'debug-new-game',     // panel -> Game: erase save and restart
    Hurt: 'debug-hurt',            // panel -> Game: (damage)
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
