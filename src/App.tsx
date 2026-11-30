import { DebugPanel } from './DebugPanel';
import { LearningScreen } from './learning/LearningScreen';
import { PhaserGame } from './PhaserGame';

function App()
{
    return (
        <div id="app">
            <div id="game-wrap">
                <PhaserGame />
                <LearningScreen />
            </div>
            <DebugPanel />
        </div>
    )
}

export default App
