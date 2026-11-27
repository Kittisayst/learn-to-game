// The villagers. Pure data (no Phaser). Each one needs:
//   - a daily schedule below (checked by `npm run map:check`)
//   - dialogue/<id>.json (conversation graph) and its lines in dialogue/strings.en.json
//   - frames "<id>_<facing>", "<id>_<facing>_a" and "_b" in art/npcs.px.js

/** From this time of day, be here. */
export interface Stop
{
    /** Minutes since midnight. */
    from: number;
    map: string;
    x: number;
    y: number;
    facing: 'up' | 'down' | 'left' | 'right';
    /** While idle, stroll up to this many tiles from the spot (0 = stand still). */
    roam: number;
}

export interface NpcDef
{
    id: string;
    name: string;
    /** Item ids that make a favourite gift. */
    loves: string[];
    /**
     * In time order, the first at the start of the day. Two stops in a row on different maps
     * need a warp between those maps, which is how the villager walks across.
     */
    schedule: Stop[];
}

const at = (hour: number, map: string, x: number, y: number, roam: number, facing: Stop['facing'] = 'down'): Stop =>
    ({ from: hour * 60, map, x, y, facing, roam });

export const NPCS: Record<string, NpcDef> = {
    mali: {
        id: 'mali', name: 'Mali', loves: ['turnip'],
        schedule: [
            at(6, 'village', 9, 9, 3),                // in her garden
            at(12, 'village', 13, 10, 1, 'right'),   // lunch in the square
            at(15, 'village', 9, 9, 3),
            at(19, 'house_mali', 5, 5, 2),
        ],
    },
    kham: {
        id: 'kham', name: 'Uncle Kham', loves: ['tomato'],
        schedule: [
            at(6, 'village', 22, 12, 3),              // by his fence
            at(11, 'house_kham', 4, 5, 2),
            at(13, 'village', 22, 12, 3),
            at(18, 'house_kham', 4, 5, 2),
        ],
    },
    noy: {
        id: 'noy', name: 'Noy', loves: ['fiber'],
        schedule: [
            at(6, 'village', 12, 15, 4, 'left'),      // at the pond
            at(14, 'farm', 21, 14, 3, 'up'),          // visits your farm
            at(17, 'village', 17, 10, 3),
            at(19, 'house_kham', 4, 8, 1),
        ],
    },
};

export function getNpc (id: string): NpcDef | undefined
{
    return Object.prototype.hasOwnProperty.call(NPCS, id) ? NPCS[id] : undefined;
}

/** Where a villager should be now, and where they were before that (the night before wraps around). */
export function stopsAt (npc: NpcDef, minutes: number): { now: Stop; previous: Stop }
{
    const { schedule } = npc;
    let index = schedule.length - 1;
    schedule.forEach((stop, i) => { if (stop.from <= minutes) { index = i; } });

    return { now: schedule[index], previous: schedule[(index + schedule.length - 1) % schedule.length] };
}
