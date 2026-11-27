// The character screen (P): level, experience, energy and the stats, with a button to put a point into each.
// What a stat is worth is in state/stats.ts.
import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey } from '../config';
import { energy } from '../state/energy';
import { growth } from '../state/growth';
import { health } from '../state/health';
import { progress, STAT_CAP, STATS, type Stat } from '../state/progress';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 580;
const ROW = 50;
const PIP = 17;

const ABOUT: Record<Stat, { name: string; effect: string }> = {
    vitality: { name: 'Vitality', effect: '+10 max health' },
    endurance: { name: 'Endurance', effect: '+6 max energy' },
    strength: { name: 'Strength', effect: '+8% weapon damage; 5 points: trees and rocks take a swing less' },
    defense: { name: 'Defense', effect: 'bites, charges and stings hurt less' },
    agility: { name: 'Agility', effect: '+2% walking speed' },
    luck: { name: 'Luck', effect: '3% chance of one more when gathering' },
};

export class Character extends Overlay
{
    private header: GameObjects.Text;
    private points: GameObjects.Text;
    private pips: GameObjects.Graphics;
    private buttons: GameObjects.Text[] = [];
    private left = 0;
    private top = 0;

    constructor ()
    {
        super(SceneKey.Character);
    }

    create ()
    {
        const height = 150 + STATS.length * ROW;
        const { left, top } = this.panel('CHARACTER', WIDTH, height);
        this.left = left;
        this.top = top;

        this.header = this.add.text(left + 20, top + 48, '', { ...OVERLAY_TEXT, fontSize: 15, lineSpacing: 6 });
        this.points = this.add.text(left + WIDTH - 20, top + 60, '', { ...OVERLAY_TEXT, fontSize: 18, color: '#7dff7d' })
            .setOrigin(1, 0);

        this.buttons = STATS.map((stat, i) =>
        {
            const y = top + 100 + i * ROW;
            this.add.text(left + 20, y + 4, `${i + 1}. ${ABOUT[stat].name}`, { ...OVERLAY_TEXT, fontSize: 16 });
            this.add.text(left + 20, y + 26, ABOUT[stat].effect, { ...OVERLAY_TEXT, fontSize: 12, color: '#9aa0b8' });
            return this.button(left + WIDTH - 36, y + 22, '+', () => this.spend(stat));
        });
        this.pips = this.add.graphics();

        this.add.text(GAME_WIDTH / 2, top + height - 20, `1-${STATS.length}: spend a point    One point for each level    ESC / P: close`, {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8',
        }).setOrigin(0.5);

        this.closeOnKey('p');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            const stat = STATS[Number(event.key) - 1];
            if (!event.repeat && stat) { this.spend(stat); }
        });

        this.refresh();
    }

    private spend (stat: Stat)
    {
        sfx.play(growth.spend(stat) ? 'select' : 'deny');
        this.refresh();
    }

    private refresh ()
    {
        const next = progress.next;
        this.header.setText([
            `Level ${progress.level}        XP ${next === null ? 'max' : `${progress.into} / ${next}`}`,
            `Health ${health.value} / ${health.max}        Energy ${energy.value} / ${energy.max}`,
        ]);
        this.points.setText(`Points: ${progress.points}`).setColor(progress.points > 0 ? '#7dff7d' : '#9aa0b8');

        const g = this.pips.clear();
        STATS.forEach((stat, i) =>
        {
            const y = this.top + 100 + i * ROW;
            for (let n = 0; n < STAT_CAP; n++)
            {
                g.fillStyle(n < progress.stat(stat) ? 0xe8c547 : 0x3e445c).fillRect(this.left + 320 + n * (PIP + 3), y + 14, PIP, PIP);
            }
            this.buttons[i].setAlpha(progress.points > 0 && progress.stat(stat) < STAT_CAP ? 1 : 0.4);
        });
    }
}
