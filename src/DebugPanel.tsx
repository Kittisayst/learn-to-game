import { useEffect, useState, useSyncExternalStore } from 'react';
import { EventBus } from './game/EventBus';
import { clock } from './game/state/clock';
import { energy } from './game/state/energy';
import { growth } from './game/state/growth';
import { health } from './game/state/health';
import { hotbar } from './game/state/hotbar';
import { nature } from './game/state/nature';
import { soil } from './game/state/soil';
import { wallet } from './game/state/wallet';
import { weather } from './game/state/weather';
import { MAP_NAMES } from './game/world/maps';
import {
    DEFAULT_DEBUG_SETTINGS,
    DebugEvent,
    debugStore,
    type DebugSettings,
    type DebugStats,
} from './game/debug/debugStore';
import { ItemSpawner } from './ItemSpawner';

type BooleanKey = {
    [K in keyof DebugSettings]: DebugSettings[K] extends boolean ? K : never
}[keyof DebugSettings];

const TOGGLES: { key: BooleanKey; label: string }[] = [
    { key: 'godMode', label: 'God mode (immortal & infinite energy)' },
    { key: 'clickToMove', label: 'Click to move' },
    { key: 'showCursor', label: 'Tile cursor + destination' },
    { key: 'showPath', label: 'Show path' },
    { key: 'showMarkers', label: 'Show warps (purple) & spawns' },
    { key: 'showGrid', label: 'Show grid' },
    { key: 'showCollision', label: 'Show solid tiles' },
    { key: 'showPhysics', label: 'Show physics bodies' },
];

function useDebugStats (): DebugStats | null
{
    const [stats, setStats] = useState<DebugStats | null>(null);

    useEffect(() =>
    {
        EventBus.on(DebugEvent.Stats, setStats);
        return () => { EventBus.off(DebugEvent.Stats, setStats); };
    }, []);

    return stats;
}

export function DebugPanel ()
{
    const settings = useSyncExternalStore(debugStore.subscribe, debugStore.getState);
    const stats = useDebugStats();
    const [open, setOpen] = useState(true);
    const [teleportTile, setTeleportTile] = useState({ x: 2, y: 2 });
    const [confirmNewGame, setConfirmNewGame] = useState(false);

    // "New game" erases the save, so the first click only arms the button.
    useEffect(() =>
    {
        if (!confirmNewGame) { return; }
        const timer = setTimeout(() => setConfirmNewGame(false), 3000);
        return () => clearTimeout(timer);
    }, [confirmNewGame]);

    // F2 toggles the panel.
    useEffect(() =>
    {
        const onKey = (e: KeyboardEvent) =>
        {
            if (e.key === 'F2') { e.preventDefault(); setOpen(o => !o); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    if (!open)
    {
        return <button className="debug-open" onClick={() => setOpen(true)}>Debug (F2)</button>;
    }

    return (
        <aside className="debug-panel">
            <header>
                <h2>Debug tools</h2>
                <button onClick={() => setOpen(false)} aria-label="Close debug panel">×</button>
            </header>

            <section>
                <h3>Overlays</h3>
                {TOGGLES.map(({ key, label }) => (
                    <label key={key} className="row">
                        <input
                            type="checkbox"
                            checked={settings[key]}
                            onChange={e =>
                            {
                                const checked = e.target.checked;
                                debugStore.setState({ [key]: checked });
                                if (key === 'godMode' && checked)
                                {
                                    health.reset();
                                    energy.reset();
                                }
                            }}
                        />
                        {label}
                    </label>
                ))}
            </section>

            <section>
                <h3>Tuning</h3>
                <label className="slider">
                    <span>Player speed <b>{settings.playerSpeed}</b></span>
                    <input
                        type="range" min={20} max={240} step={5}
                        value={settings.playerSpeed}
                        onChange={e => debugStore.setState({ playerSpeed: Number(e.target.value) })}
                    />
                </label>
                <label className="slider">
                    <span>Camera zoom <b>{settings.zoom}×</b></span>
                    <input
                        type="range" min={1} max={6} step={1}
                        value={settings.zoom}
                        onChange={e => debugStore.setState({ zoom: Number(e.target.value) })}
                    />
                </label>
                <label className="slider">
                    <span>Time speed <b>{settings.timeScale}×</b></span>
                    <input
                        type="range" min={0} max={20} step={1}
                        value={settings.timeScale}
                        onChange={e => debugStore.setState({ timeScale: Number(e.target.value) })}
                    />
                </label>
                <button onClick={() => debugStore.setState({
                    playerSpeed: DEFAULT_DEBUG_SETTINGS.playerSpeed,
                    zoom: DEFAULT_DEBUG_SETTINGS.zoom,
                    timeScale: DEFAULT_DEBUG_SETTINGS.timeScale,
                })}>
                    Reset tuning
                </button>
            </section>

            <section>
                <h3>Map</h3>
                <select
                    className="map-select"
                    value={stats?.map ?? ''}
                    disabled={!stats}
                    onChange={e => EventBus.emit(DebugEvent.LoadMap, e.target.value)}
                >
                    {!stats && <option value="">(game not started)</option>}
                    {MAP_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
            </section>

            <section>
                <h3>Farm</h3>
                <div className="buttons">
                    <button onClick={() => clock.nextDay()}>Next day</button>
                    <button onClick={() => clock.skip(60)}>+1 hour</button>
                    <button onClick={() => soil.waterAll()}>Water all</button>
                </div>
                <div className="buttons">
                    <button onClick={() => { hotbar.add('turnip_seeds', 10); hotbar.add('tomato_seeds', 10); }}>
                        +10 seeds
                    </button>
                    <button onClick={() => soil.clearAll()}>Clear tilled</button>
                    <button onClick={() => wallet.earn(500)}>+500g</button>
                    <button onClick={() => energy.reset()}>Full energy</button>
                    <button onClick={() => growth.gain(100)}>+100 XP</button>
                    <button onClick={() => health.reset()}>Full HP</button>
                    <button onClick={() => EventBus.emit(DebugEvent.Hurt, 20)}>-20 HP</button>
                    <button onClick={() => weather.set(weather.isRaining ? 'sunny' : 'rain')}>Rain on/off</button>
                    <button onClick={() => nature.regrowAll()}>Regrow all</button>
                </div>
            </section>

            <ItemSpawner disabled={!stats} />

            <section>
                <h3>Save</h3>
                <div className="buttons">
                    <button disabled={!stats} onClick={() => EventBus.emit(DebugEvent.SaveNow)}>Save now</button>
                    <button
                        disabled={!stats}
                        onClick={() =>
                        {
                            if (confirmNewGame) { EventBus.emit(DebugEvent.NewGame); }
                            setConfirmNewGame(!confirmNewGame);
                        }}
                    >
                        {confirmNewGame ? 'Erase save? Click again' : 'New game'}
                    </button>
                </div>
            </section>

            <section>
                <h3>Player</h3>
                <div className="teleport">
                    <label>tile x
                        <input
                            type="number" min={0} value={teleportTile.x}
                            onChange={e => setTeleportTile(t => ({ ...t, x: Number(e.target.value) }))}
                        />
                    </label>
                    <label>tile y
                        <input
                            type="number" min={0} value={teleportTile.y}
                            onChange={e => setTeleportTile(t => ({ ...t, y: Number(e.target.value) }))}
                        />
                    </label>
                    <button onClick={() => EventBus.emit(DebugEvent.Teleport, teleportTile.x, teleportTile.y)}>
                        Teleport
                    </button>
                </div>
                <div className="buttons">
                    <button onClick={() => EventBus.emit(DebugEvent.StopPlayer)}>Stop path</button>
                    <button onClick={() => EventBus.emit(DebugEvent.ResetPlayer)}>Back to spawn</button>
                </div>
            </section>

            <section>
                <h3>Live</h3>
                {stats ? (
                    <pre>
{`fps      ${Math.round(stats.fps)}
map      ${stats.map}
day      ${stats.day}  ${stats.time}
saved    ${stats.savedAt ?? '-'}
money    ${stats.money}g  (bin ${stats.binValue}g)
pos     ${Math.round(stats.x)}, ${Math.round(stats.y)}
tile     ${stats.tx}, ${stats.ty}
path     ${stats.pathLength} waypoints
facing   ${stats.facing}
tool     ${stats.tool ?? '-'}
target   ${stats.target ? `${stats.target.tx}, ${stats.target.ty} (${stats.target.source})` : '-'}
cursor   ${stats.hover ? `${stats.hover.tx}, ${stats.hover.ty}${stats.hover.blocked ? '  (solid)' : ''}` : '-'}
 ground  ${stats.hover?.info?.ground ?? '-'}
 objects ${stats.hover?.info?.objects ?? '-'}
 above   ${stats.hover?.info?.above ?? '-'}
 soil    ${stats.hover?.soil ?? '-'}
 crop    ${stats.hover?.crop ?? '-'}
 warp    ${stats.hover?.info?.warp ?? '-'}`}
                    </pre>
                ) : (
                    <p className="muted">Start the game to see live values.</p>
                )}
            </section>
        </aside>
    );
}
