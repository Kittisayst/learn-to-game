import { GAME_WIDTH, SceneKey } from '../config';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 640;
const HEIGHT = 420;

const GROUPS: { title: string; rows: [string, string][] }[] = [
    {
        title: 'MOVEMENT & WORLD',
        rows: [
            ['WASD / Arrows', 'Walk (8 directions)'],
            ['Left Click', 'Walk to tile / interact'],
            ['Shift', 'Sneak (catch critters)'],
            ['Space', 'Dodge roll'],
            ['F', 'Eat food / Drink potion'],
        ],
    },
    {
        title: 'TOOLS & COMBAT',
        rows: [
            ['Right Click / E', 'Use tool, talk, forage'],
            ['1–9, 0, -, =', 'Select hotbar slot'],
            ['Mouse Wheel', 'Cycle hotbar'],
            ['Q / Tab', 'Lock onto / cycle enemy'],
            ['V / B', 'Combat skill / Power buff aura'],
            ['R', 'Pet active skill & call pet'],
        ],
    },
    {
        title: 'MENUS & SHORTCUTS',
        rows: [
            ['I', 'Backpack / Inventory'],
            ['K', 'Combat Skill Tree'],
            ['C', 'Crafting'],
            ['M', 'World Map & Radar'],
            ['N', 'Town & Villagers'],
            ['P', 'Character Stats'],
            ['J', 'Collection Book'],
            ['L', 'Lesson results'],
            ['H / ESC', 'Controls / Pause'],
        ],
    },
];

/** Clean Controls reference screen (H or ? button on HUD), tabbed alongside the main player menus. */
export class Controls extends Overlay
{
    constructor ()
    {
        super(SceneKey.Controls);
    }

    create ()
    {
        const { left, top } = this.panel('CONTROLS & KEYS', WIDTH, HEIGHT, { tabs: true });

        const colW = (WIDTH - 56) / 2;
        const positions = [
            { x: left + 24, y: top + 60 },
            { x: left + 24, y: top + 218 },
            { x: left + 36 + colW, y: top + 60 },
        ];

        GROUPS.forEach((group, idx) =>
        {
            const { x, y } = positions[idx];
            this.add.text(x, y, group.title, { ...OVERLAY_TEXT, fontSize: 13, color: '#f3c669' });
            const g = this.add.graphics();
            g.lineStyle(1, 0x8f5d32, 0.7).lineBetween(x, y + 18, x + colW - 8, y + 18);

            group.rows.forEach(([key, desc], r) =>
            {
                const ry = y + 26 + r * 24;
                this.add.text(x, ry, key, {
                    ...OVERLAY_TEXT, fontSize: 12, color: '#ffe599',
                    backgroundColor: '#3a2416', padding: { x: 6, y: 2 },
                });
                this.add.text(x + 114, ry + 2, desc, { ...OVERLAY_TEXT, fontSize: 12, color: '#efe3d0' });
            });
        });

        this.add.text(GAME_WIDTH / 2, top + HEIGHT - 20, 'Click the wooden tabs above to switch screens  •  H or ESC to close', {
            ...OVERLAY_TEXT, fontSize: 12, color: '#c8b094',
        }).setOrigin(0.5);

        this.closeOnKey('h');
    }
}
