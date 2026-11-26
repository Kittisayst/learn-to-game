import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { CROPS } from '../items/crops';
import { ITEMS, type ItemDef } from '../items/items';
import { hotbar } from '../state/hotbar';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const ALL_ITEMS = Object.values(ITEMS) as ItemDef[];
/** Everything the shop sells, in item order. */
const STOCK = ALL_ITEMS.filter(item => item.buyPrice);

const WIDTH = 600;
const ROW = 50;

type Tab = 'buy' | 'sell';

/**
 * The farm shop, with a Buy tab and a Sell tab (Tab key or click). Click a button, or press a row's number
 * to trade one. Selling here pays at once; the shipping bin still pays overnight.
 */
export class Shop extends Overlay
{
    private tab: Tab = 'buy';
    /** Rows of the current tab. Rebuilt on switching tabs, only relabelled after a trade. */
    private rows: GameObjects.Container;
    private items: ItemDef[] = [];
    private owned: { item: ItemDef; text: GameObjects.Text }[] = [];
    private tabs: Record<Tab, GameObjects.Text>;
    private money: GameObjects.Text;
    private message: GameObjects.Text;
    private help: GameObjects.Text;
    private left = 0;
    private top = 0;

    constructor ()
    {
        super(SceneKey.Shop);
    }

    create ()
    {
        // Tall enough for whichever tab has more rows.
        const rows = Math.max(STOCK.length, ALL_ITEMS.filter(item => item.sellPrice).length);
        const height = 170 + rows * ROW;
        const { left, top } = this.panel('FARM SHOP', WIDTH, height);
        this.left = left;
        this.top = top;

        this.money = this.add.text(left + WIDTH - 60, top + 18, '', { ...OVERLAY_TEXT, fontSize: 18 }).setOrigin(1, 0);
        this.tabs = {
            buy: this.button(left + 56, top + 66, 'Buy', () => this.show('buy')),
            sell: this.button(left + 124, top + 66, 'Sell', () => this.show('sell')),
        };

        this.rows = this.add.container();
        this.message = this.add.text(GAME_WIDTH / 2, top + height - 40, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.help = this.add.text(GAME_WIDTH / 2, top + height - 16, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' })
            .setOrigin(0.5);

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }

            if (event.key === 'Tab')
            {
                event.preventDefault(); // keep the browser from moving focus to the debug panel
                this.show(this.tab === 'buy' ? 'sell' : 'buy');
                return;
            }

            const item = this.items[Number(event.key) - 1];
            if (item) { this.trade(item, 1); }
        });

        this.show('buy');
    }

    private show (tab: Tab)
    {
        this.tab = tab;
        this.rows.removeAll(true);
        this.owned = [];
        this.message.setText('');

        // The sell list is what is carried now; rows stay (at 0) so their numbers don't shift mid-sale.
        this.items = tab === 'buy'
            ? STOCK
            : ALL_ITEMS.filter(item => item.sellPrice && hotbar.count(item.id) > 0);

        (['buy', 'sell'] as const).forEach(t => this.tabs[t].setBackgroundColor(t === tab ? '#8a6d1f' : '#2c3147'));
        this.items.forEach((item, i) => this.createRow(item, i, this.top + 92 + i * ROW));

        if (this.items.length === 0)
        {
            this.rows.add(this.add.text(GAME_WIDTH / 2, this.top + 130, 'You have nothing to sell yet.', {
                ...OVERLAY_TEXT, fontSize: 16, color: '#9aa0b8'
            }).setOrigin(0.5));
        }

        const numbers = this.items.length > 1 ? `1-${this.items.length}` : '1';
        this.help.setText(`${this.items.length ? `${numbers}: ${tab} one    ` : ''}Tab: buy / sell    ESC / E: close`);
        this.refresh();
    }

    private createRow (item: ItemDef, index: number, y: number)
    {
        const { left } = this;
        const price = this.tab === 'buy' ? item.buyPrice : item.sellPrice;

        const icon = this.add.image(left + 40, y + 20, TextureKey.Items, item.id).setScale(2);
        const name = this.add.text(left + 68, y + 3, `${index + 1}. ${item.name}  —  ${price}g`, { ...OVERLAY_TEXT, fontSize: 17 });
        const detail = this.add.text(left + 68, y + 25, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' });
        this.owned.push({ item, text: detail });

        const buttons = this.tab === 'buy'
            ? [
                this.button(left + WIDTH - 130, y + 20, 'Buy 1', () => this.trade(item, 1)),
                this.button(left + WIDTH - 54, y + 20, 'Buy 5', () => this.trade(item, 5)),
            ]
            : [
                this.button(left + WIDTH - 140, y + 20, 'Sell 1', () => this.trade(item, 1)),
                this.button(left + WIDTH - 58, y + 20, 'Sell all', () => this.trade(item, hotbar.count(item.id))),
            ];

        this.rows.add([icon, name, detail, ...buttons]);
    }

    private trade (item: ItemDef, count: number)
    {
        const result = this.tab === 'buy' ? wallet.buy(item.id, count) : wallet.sell(item.id, count);
        sfx.play(result.ok ? 'coin' : 'deny');
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        this.money.setText(`You have ${wallet.money}g`);

        for (const { item, text } of this.owned)
        {
            const have = `you have ${hotbar.count(item.id)}`;
            if (this.tab === 'sell') { text.setText(have); continue; }

            const crop = item.crop ? CROPS[item.crop] : undefined;
            const sells = crop ? (ITEMS as Record<string, ItemDef>)[crop.produce].sellPrice : undefined;
            text.setText(crop ? `ripe in ${crop.growDays} days, sells for ${sells}g  ·  ${have}` : have);
        }
    }
}
