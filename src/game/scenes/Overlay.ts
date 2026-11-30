import { GameObjects, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';
import type { Game } from './Game';

export const OVERLAY_TEXT = { fontFamily: 'Arial', color: '#fff6e8' };

const MENU_TABS: { key: string; label: string }[] = [
    { key: SceneKey.Inventory, label: 'Bag' },
    { key: SceneKey.Character, label: 'Stats' },
    { key: SceneKey.Skills,    label: 'Skills' },
    { key: SceneKey.Crafting,  label: 'Craft' },
    { key: SceneKey.Pets,      label: 'Pets' },
    { key: SceneKey.Map,       label: 'Map' },
    { key: SceneKey.Town,      label: 'Town' },
    { key: SceneKey.Book,      label: 'Book' },
    { key: SceneKey.Controls,  label: 'Keys' },
];

export interface PanelOptions
{
    /** Show the Stardew-style wooden tab strip along the top edge to switch between player menus. */
    tabs?: boolean;
}

/**
 * Base for menu screens drawn over the paused Game scene: dimmed background, Stardew-inspired wooden frame,
 * optional top navigation tabs, and close button. ESC and the screen's own key close it. Closing saves.
 */
export abstract class Overlay extends Scene
{
    /** Draw the panel centred a little above the middle (clear of the hotbar) and return its top-left. */
    protected panel (title: string, width: number, height: number, options?: PanelOptions): { left: number; top: number }
    {
        const left = (GAME_WIDTH - width) / 2;
        const showTabs = options?.tabs ?? MENU_TABS.some(t => t.key === this.scene.key);
        const top = Math.max(showTabs ? 42 : 12, (GAME_HEIGHT - height) / 2 - 14);

        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a0705, 0.52).setOrigin(0);

        if (showTabs)
        {
            this.drawTabs(left + 16, top);
        }

        // Warm Stardew-style wooden double-bevel frame with high-contrast dark-oak interior
        const g = this.add.graphics();
        g.fillStyle(0x522a11, 1).fillRoundedRect(left - 5, top - 5, width + 10, height + 10, 10);
        g.fillStyle(0xc9823c, 1).fillRoundedRect(left - 3, top - 3, width + 6, height + 6, 8);
        g.fillStyle(0x7c451c, 1).fillRoundedRect(left - 1, top - 1, width + 2, height + 2, 7);
        g.fillStyle(0x211916, 0.97).fillRoundedRect(left, top, width, height, 6);
        // Subtle warm inner highlight border
        g.lineStyle(1, 0x9e6434, 0.55).strokeRoundedRect(left + 2, top + 2, width - 4, height - 4, 5);

        this.add.text(left + 20, top + 14, title, { ...OVERLAY_TEXT, fontSize: 21, color: '#f6cb67' });
        this.button(left + width - 28, top + 26, '×', () => this.close());

        return { left, top };
    }

    private drawTabs (startX: number, panelTop: number)
    {
        const tabW = 58;
        const tabH = 28;
        const gap = 3;

        MENU_TABS.forEach((tab, i) =>
        {
            const tx = startX + i * (tabW + gap);
            const active = this.scene.key === tab.key;
            const ty = panelTop - tabH + (active ? 2 : -1);

            const g = this.add.graphics();
            g.fillStyle(0x522a11, 1).fillRoundedRect(tx - 2, ty - 2, tabW + 4, tabH + 4, { tl: 7, tr: 7, bl: 0, br: 0 });
            g.fillStyle(active ? 0xe5a454 : 0xa6652c, 1).fillRoundedRect(tx, ty, tabW, tabH + 2, { tl: 6, tr: 6, bl: 0, br: 0 });
            g.fillStyle(active ? 0xf6d49b : 0xd49c62, 1).fillRoundedRect(tx + 2, ty + 2, tabW - 4, tabH - 2, { tl: 4, tr: 4, bl: 0, br: 0 });

            const label = this.add.text(tx + tabW / 2, ty + tabH / 2 - 1, tab.label, {
                fontFamily: 'Arial', fontSize: 13, fontStyle: 'bold',
                color: active ? '#4a220c' : '#5e3214',
            }).setOrigin(0.5);

            if (!active)
            {
                const hit = this.add.zone(tx + tabW / 2, ty + tabH / 2, tabW, tabH).setInteractive({ useHandCursor: true });
                hit.on('pointerover', () => label.setColor('#240f04'));
                hit.on('pointerout', () => label.setColor('#5e3214'));
                hit.on('pointerdown', () =>
                {
                    sfx.play('select');
                    const current = this.scene.key;
                    this.scene.launch(tab.key);
                    this.scene.stop(current);
                });
            }
        });
    }

    protected button (x: number, y: number, label: string, onClick: () => void): GameObjects.Text
    {
        const button = this.add.text(x, y, label, {
            ...OVERLAY_TEXT, fontSize: 15, backgroundColor: '#5c3317', padding: { x: 10, y: 5 }
        })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        button.on('pointerover', () => button.setColor('#ffe066'));
        button.on('pointerout', () => button.setColor('#fff6e8'));
        button.on('pointerdown', onClick);
        return button;
    }

    /** Close on ESC or `key` (lower case). */
    protected closeOnKey (key: string)
    {
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (!event.repeat && (event.key === 'Escape' || event.key.toLowerCase() === key)) { this.close(); }
        });
    }

    protected close ()
    {
        this.scene.resume(SceneKey.Game);
        (this.scene.get(SceneKey.Game) as Game).save();
        this.scene.stop();
    }
}
