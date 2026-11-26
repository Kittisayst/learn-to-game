// What each tool does to a farm tile. Pure rules (no Phaser, no state changes) so they're easy to test.
import type { SoilChange, SoilState } from '../state/soil';

export interface FarmTile
{
    ground: string | null;
    objects: string | null;
    /** The ground tile can be hoed (see `tillable` in world/tiles.ts). */
    tillable: boolean;
    soil: SoilState | null;
}

export interface ToolOutcome
{
    /** Soil change to apply, or null if the swing does nothing. */
    change: SoilChange | null;
    /** Short HUD message. */
    message: string;
}

const nothing = (message: string): ToolOutcome => ({ change: null, message });

export function resolveTool (tool: { id: string; name: string }, tile: FarmTile): ToolOutcome
{
    switch (tool.id)
    {
        case 'hoe':
            if (tile.soil) { return nothing('Already tilled'); }
            if (tile.objects) { return nothing(`Can't till: ${label(tile.objects)} is in the way`); }
            if (!tile.tillable) { return nothing(`Can't till ${label(tile.ground ?? 'this')}`); }
            return { change: 'till', message: 'Tilled the soil' };

        case 'watering_can':
            if (!tile.soil) { return nothing('Nothing to water here'); }
            if (tile.soil === 'watered') { return nothing('Already watered'); }
            return { change: 'water', message: 'Watered' };

        case 'pickaxe':
            if (tile.soil) { return { change: 'clear', message: 'Removed tilled soil' }; }
            return nothing('Nothing to break here');

        default:
            return nothing(`${tool.name}: nothing to do here`);
    }
}

/** "tree_trunk" -> "tree trunk" */
function label (tileName: string): string
{
    return tileName.replace(/_/g, ' ');
}
