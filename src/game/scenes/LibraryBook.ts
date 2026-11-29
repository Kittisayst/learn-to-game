import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey } from '../config';
import { getLoreVolumes, type LoreVolume } from '../items/lore';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 700;
const HEIGHT = 420;

/** Interactive Town Library Almanac reader — opened by pressing E / clicking a bookshelf. */
export class LibraryBook extends Overlay
{
    private volumes: LoreVolume[] = [];
    private page = 0;
    private content: GameObjects.Container;
    private pageLabel: GameObjects.Text;
    private left = 0;
    private top = 0;

    constructor ()
    {
        super(SceneKey.LibraryBook);
    }

    create ()
    {
        this.volumes = getLoreVolumes();
        this.page = 0;

        const { left, top } = this.panel('TOWN LIBRARY ALMANAC', WIDTH, HEIGHT, { tabs: false });
        this.left = left;
        this.top = top;

        // Warm parchment book spread inside the wooden panel
        const g = this.add.graphics();
        g.fillStyle(0xb97b42, 1).fillRoundedRect(left + 18, top + 54, WIDTH - 36, HEIGHT - 102, 6);
        g.fillStyle(0xf8dfb4, 1).fillRoundedRect(left + 21, top + 57, WIDTH - 42, HEIGHT - 108, 4);
        // Subtle vertical spine line
        g.lineStyle(2, 0xd4a46a, 0.7).lineBetween(left + 188, top + 60, left + 188, top + HEIGHT - 54);

        this.content = this.add.container();
        this.pageLabel = this.add.text(GAME_WIDTH / 2, top + HEIGHT - 24, '', {
            ...OVERLAY_TEXT, fontSize: 13, color: '#e6c59c',
        }).setOrigin(0.5);

        this.button(left + WIDTH - 118, top + 26, '<', () => this.show(this.page - 1));
        this.button(left + WIDTH - 78, top + 26, '>', () => this.show(this.page + 1));

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            if (event.key === 'ArrowLeft') { this.show(this.page - 1); }
            else if (event.key === 'ArrowRight') { this.show(this.page + 1); }
            else
            {
                const idx = Number(event.key) - 1;
                if (idx >= 0 && idx < this.volumes.length) { this.show(idx); }
            }
        });

        this.show(0);
    }

    private show (index: number)
    {
        const total = this.volumes.length;
        this.page = ((index % total) + total) % total;
        this.content.removeAll(true);

        // Left index of all 6 volumes
        this.volumes.forEach((vol, i) =>
        {
            const y = this.top + 74 + i * 48;
            const active = i === this.page;
            const label = this.add.text(this.left + 30, y, vol.title, {
                fontFamily: 'Arial',
                fontSize: 12,
                fontStyle: active ? 'bold' : 'normal',
                color: active ? '#7a1f16' : '#5c3317',
                backgroundColor: active ? '#edd09c' : undefined,
                padding: { x: 6, y: 5 },
                wordWrap: { width: 146 },
            }).setInteractive({ useHandCursor: true });

            label.on('pointerdown', () =>
            {
                sfx.play('select');
                this.show(i);
            });
            this.content.add(label);
        });

        // Right page: selected volume text
        const vol = this.volumes[this.page];
        const rx = this.left + 206;
        const maxW = WIDTH - 238;

        this.content.add(this.add.text(rx, this.top + 70, vol.title, {
            fontFamily: 'Arial', fontSize: 19, fontStyle: 'bold', color: '#4a220c',
        }));
        this.content.add(this.add.text(rx, this.top + 96, vol.subtitle, {
            fontFamily: 'Arial', fontSize: 12, fontStyle: 'italic', color: '#7c451c',
        }));

        let ly = this.top + 124;
        for (const text of vol.lines)
        {
            const row = this.add.text(rx, ly, text, {
                fontFamily: 'Arial', fontSize: 13, color: '#3b1d0b',
                wordWrap: { width: maxW }, lineSpacing: 3,
            });
            this.content.add(row);
            ly += row.height + 9;
        }

        this.pageLabel.setText(`Volume ${this.page + 1}/${total}   •   1–6 or Arrows to flip   •   ESC / E to close`);
    }
}
