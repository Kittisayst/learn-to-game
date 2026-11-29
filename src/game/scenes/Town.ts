import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { NPCS, stopsAt, type NpcActivity } from '../npcs/npcs';
import { clock } from '../state/clock';
import { MAX_FRIENDSHIP, social } from '../state/social';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 740;
const HEIGHT = 432;

const ACTIVITY_LABEL: Record<NpcActivity, string> = {
    idle:    'Relaxing',
    farm:    'Farming',
    ranch:   'Tending Ranch',
    forage:  'Foraging / Brewing',
    chop:    'Chopping Timber',
    saw:     'Sawing Timber',
    hunt:    'Hunting Wildlife',
    butcher: 'Preparing Meat & Hides',
    forge:   'Forging Tools',
    mine:    'Mining Ore',
    read:    'Reading / Curating',
    sell:    'Running Shop',
    trade:   'Trading at Shop',
};

const MAP_LABEL: Record<string, string> = {
    village:    'Village',
    farm:       'Farm',
    forest:     'Forest',
    mine:       'Mine L1',
    library:    'Library',
    apothecary: 'Apothecary',
    house_mali: "Mali's House",
    house_kham: "Kham's House",
};

/** Town & Villagers directory overlay (tabbed in the main player menu): shows roles, hearts, loved gifts & live schedules. */
export class Town extends Overlay
{
    constructor ()
    {
        super(SceneKey.Town);
    }

    create ()
    {
        const { left, top } = this.panel('VILLAGERS & ROLES', WIDTH, HEIGHT, { tabs: true });
        const list = Object.values(NPCS);
        const colW = (WIDTH - 48) / 2;
        const rowH = 82;

        list.forEach((npc, idx) =>
        {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = left + 20 + col * (colW + 8);
            const y = top + 54 + row * (rowH + 6);

            const g = this.add.graphics();
            g.fillStyle(0xb97b42, 1).fillRoundedRect(x, y, colW, rowH, 6);
            g.fillStyle(0xf6d49b, 1).fillRoundedRect(x + 2, y + 2, colW - 4, rowH - 4, 4);

            // Portrait tile
            g.fillStyle(0x5a2f12, 1).fillRoundedRect(x + 8, y + 10, 48, 62, 5);
            g.fillStyle(0x7ac5f4, 1).fillRect(x + 10, y + 12, 44, 34);
            g.fillStyle(0x5ca84d, 1).fillRect(x + 10, y + 46, 44, 24);
            this.add.image(x + 32, y + 42, TextureKey.Npcs, `${npc.id}_down`).setScale(2.1);

            const tx = x + 64;
            this.add.text(tx, y + 8, npc.name, {
                fontFamily: 'Arial', fontSize: 15, fontStyle: 'bold', color: '#4a220c',
            });
            this.add.text(tx, y + 26, npc.title, {
                fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: '#8f4719',
            });

            // Hearts
            const pts = Math.round(social.friendship(npc.id) / 2);
            const maxH = MAX_FRIENDSHIP / 2;
            this.add.text(x + colW - 10, y + 9, '♥'.repeat(pts) + '♡'.repeat(maxH - pts), {
                fontFamily: 'Arial', fontSize: 13, color: '#c4314b',
            }).setOrigin(1, 0);

            // Live location & current job activity
            const { now } = stopsAt(npc, clock.minutes);
            const where = MAP_LABEL[now.map] ?? now.map;
            const doing = ACTIVITY_LABEL[now.activity ?? 'idle'];
            this.add.text(tx, y + 44, `Now: ${where} • ${doing}`, {
                fontFamily: 'Arial', fontSize: 11, color: '#2b4f2b',
            });

            // Loves
            const loves = npc.loves.slice(0, 2).map(id => id.replace(/_/g, ' ')).join(', ');
            this.add.text(tx, y + 60, `Loves: ${loves}`, {
                fontFamily: 'Arial', fontSize: 11, color: '#5c3317',
            });
        });

        this.add.text(GAME_WIDTH / 2, top + HEIGHT - 18, 'Talk to villagers or gift their loved items to grow friendship  •  N or ESC to close', {
            ...OVERLAY_TEXT, fontSize: 12, color: '#e6c59c',
        }).setOrigin(0.5);

        this.closeOnKey('n');
    }
}
