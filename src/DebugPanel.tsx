import { useEffect, useState, useSyncExternalStore } from 'react';
import { EventBus } from './game/EventBus';
import {
    DEFAULT_DEBUG_SETTINGS,
    DebugEvent,
    debugStore,
    type DebugSettings,
    type DebugStats,
} from './game/debug/debugStore';

type BooleanKey = {
    [K in keyof DebugSettings]: DebugSettings[K] extends boolean ? K : never
}[keyof DebugSettings];

const TOGGLES: { key: BooleanKey; label: string }[] = [
    { key: 'clickToMove', label: 'Click to move' },
    { key: 'showCursor', label: 'Tile cursor + destination' },
    { key: 'showPath', label: 'Show path' },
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
                            onChange={e => debugStore.setState({ [key]: e.target.checked })}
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
                        type="range" min={40} max={400} step={10}
                        value={settings.playerSpeed}
                        onChange={e => debugStore.setState({ playerSpeed: Number(e.target.value) })}
                    />
                </label>
                <label className="slider">
                    <span>Camera zoom <b>{settings.zoom}×</b></span>
                    <input
                        type="range" min={0.5} max={3} step={0.25}
                        value={settings.zoom}
                        onChange={e => debugStore.setState({ zoom: Number(e.target.value) })}
                    />
                </label>
                <button onClick={() => debugStore.setState({
                    playerSpeed: DEFAULT_DEBUG_SETTINGS.playerSpeed,
                    zoom: DEFAULT_DEBUG_SETTINGS.zoom,
                })}>
                    Reset tuning
                </button>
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
pos      ${Math.round(stats.x)}, ${Math.round(stats.y)}
tile     ${stats.tx}, ${stats.ty}
path     ${stats.pathLength} waypoints
cursor   ${stats.hover ? `${stats.hover.tx}, ${stats.hover.ty}${stats.hover.blocked ? '  (solid)' : ''}` : '-'}`}
                    </pre>
                ) : (
                    <p className="muted">Start the game to see live values.</p>
                )}
            </section>
        </aside>
    );
}
