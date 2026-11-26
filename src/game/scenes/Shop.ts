import { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config';
import { CROPS } from '../items/crops';
import { ITEMS, type ItemDef } from '../items/items';
import { wallet } from '../state/wallet';
import type { Game } from './Game';

/** Everything with a price, in item order. */
const STOCK: ItemDef[] = (Object.values(ITEMS) as ItemDef[]).filter(item => item.buyPrice);

const PANEL = { width: 560, rowHeight: 56 };
const TEXT_STYLE = { fontFamily: 'Arial', color: '#ffffff' };

/** Seed shop, drawn over the paused Game scene. Click a button, or press a row number to buy one. */
export class Shop extends Scene
{
    private money: GameObjects.Text;
    private message: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Shop);
    }

    create ()
    {
        const height = 130 + STOCK.length * PANEL.rowHeight;
        const left = (GAME_WIDTH - PANEL.width) / 2;
        const top = (GAME_HEIGHT - height) / 2 - 30; // keep clear of the hotbar

        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.45).setOrigin(0);
        this.add.rectangle(left, top, PANEL.width, height, 0x14161f, 0.97).setOrigin(0).setStrokeStyle(2, 0xe8c547);

        this.add.text(left + 20, top + 16, 'SEED SHOP', { ...TEXT_STYLE, fontSize: 24, color: '#e8c547' });
        this.money = this.add.text(left + PANEL.width - 60, top + 20, '', { ...TEXT_STYLE, fontSize: 18 }).setOrigin(1, 0);
        this.button(left + PANEL.width - 28, top + 30, '×', () => this.close());

        STOCK.forEach((item, i) => this.createRow(item, i, left, top + 66 + i * PANEL.rowHeight));

        this.message = this.add.text(GAME_WIDTH / 2, top + height - 44, '', { ...TEXT_STYLE, fontSize: 15 })
            .setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, top + height - 18, `1-${STOCK.length}: buy one    ESC / E: close`, {
            ...TEXT_STYLE, fontSize: 13, color: '#9aa0b8'
        }).setOrigin(0.5);

        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }

            if (event.key === 'Escape' || event.key.toLowerCase() === 'e') { this.close(); return; }

            const item = STOCK[Number(event.key) - 1];
            if (item) { this.buy(item, 1); }
        });

        this.refresh();
    }

    private createRow (item: ItemDef, index: number, left: number, y: number)
    {
        this.add.rectangle(left + 40, y + 20, 34, 34, item.color);
        this.add.text(left + 40, y + 20, item.glyph, { ...TEXT_STYLE, fontSize: 20, stroke: '#000000', strokeThickness: 3 })
            .setOrigin(0.5);

        const crop = item.crop ? CROPS[item.crop] : undefined;
        const sells = crop ? (ITEMS as Record<string, ItemDef>)[crop.produce].sellPrice : undefined;
        const detail = crop ? `ripe in ${crop.growDays} days, sells for ${sells}g` : '';

        this.add.text(left + 68, y + 3, `${index + 1}. ${item.name}  —  ${item.buyPrice}g`, { ...TEXT_STYLE, fontSize: 17 });
        this.add.text(left + 68, y + 24, detail, { ...TEXT_STYLE, fontSize: 13, color: '#9aa0b8' });

        this.button(left + PANEL.width - 130, y + 20, 'Buy 1', () => this.buy(item, 1));
        this.button(left + PANEL.width - 54, y + 20, 'Buy 5', () => this.buy(item, 5));
    }

    private button (x: number, y: number, label: string, onClick: () => void)
    {
        const button = this.add.text(x, y, label, {
            ...TEXT_STYLE, fontSize: 15, backgroundColor: '#2c3147', padding: { x: 10, y: 6 }
        })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        button.on('pointerover', () => button.setColor('#4dd0ff'));
        button.on('pointerout', () => button.setColor('#ffffff'));
        button.on('pointerdown', onClick);
    }

    private buy (item: ItemDef, count: number)
    {
        const result = wallet.buy(item.id, count);
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        this.money.setText(`You have ${wallet.money}g`);
    }

    private close ()
    {
        this.scene.resume(SceneKey.Game);
        (this.scene.get(SceneKey.Game) as Game).save();
        this.scene.stop();
    }
}
