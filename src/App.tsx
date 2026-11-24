import { DebugPanel } from './DebugPanel';
import { PhaserGame } from './PhaserGame';

function App()
{
    return (
        <div id="app">
            <div id="game-wrap">
                <PhaserGame />
            </div>
            <DebugPanel />
        </div>
    )
}

export default App
