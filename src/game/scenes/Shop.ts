import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { CROPS } from '../items/crops';
import { animals, MAX_HENS } from '../state/animals';
import { ITEMS, type ItemDef } from '../items/items';
import { SHOPS, type ShopId } from '../items/shops';
import { hotbar } from '../state/hotbar';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const ALL_ITEMS = Object.values(ITEMS) as ItemDef[];
const WIDTH = 600;
const ROW = 50;
/** Rows shown at once; the sell list may need more than one page. */
const PAGE = 6;

type Tab = 'buy' | 'sell';

/**
 * A shop (items/shops.ts), with a Buy tab and a Sell tab (Tab key or click). Click a button, or press a row's number
 * to trade one. Selling here pays at once; the shipping bin still pays overnight.
 */
export class Shop extends Overlay
{
    private tab: Tab = 'buy';
    private page = 0;
    private shop: ShopId = 'farm';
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

    init (data: { shop?: ShopId })
    {
        this.shop = data.shop ?? 'farm';
    }

    create ()
    {
        const height = 170 + PAGE * ROW;
        const { left, top } = this.panel(SHOPS[this.shop].title, WIDTH, height);
        this.left = left;
        this.top = top;

        this.money = this.add.text(left + WIDTH - 60, top + 18, '', { ...OVERLAY_TEXT, fontSize: 18 }).setOrigin(1, 0);
        this.tabs = {
            buy: this.button(left + 56, top + 66, 'Buy', () => this.show('buy')),
            sell: this.button(left + 124, top + 66, 'Sell', () => this.show('sell')),
        };

        this.button(left + WIDTH - 150, top + 66, '<', () => this.turn(-1));
        this.button(left + WIDTH - 112, top + 66, '>', () => this.turn(1));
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
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            {
                this.turn(event.key === 'ArrowLeft' ? -1 : 1);
                return;
            }

            const item = this.items[Number(event.key) - 1];
            if (item) { this.trade(item, 1); }
        });

        this.show('buy');
    }

    private turn (step: number)
    {
        this.show(this.tab, this.page + step);
    }

    private show (tab: Tab, page = 0)
    {
        this.tab = tab;
        this.rows.removeAll(true);
        this.owned = [];
        this.message.setText('');

        // The sell list is what is carried now; rows stay (at 0) so their numbers don't shift mid-sale.
        const all = tab === 'buy'
            ? SHOPS[this.shop].stock.map(id => (ITEMS as Record<string, ItemDef>)[id])
            : ALL_ITEMS.filter(item => item.sellPrice && hotbar.count(item.id) > 0);
        const pages = Math.max(1, Math.ceil(all.length / PAGE));
        this.page = (page + pages) % pages;
        this.items = all.slice(this.page * PAGE, (this.page + 1) * PAGE);

        (['buy', 'sell'] as const).forEach(t => this.tabs[t].setBackgroundColor(t === tab ? '#8a6d1f' : '#2c3147'));
        this.items.forEach((item, i) => this.createRow(item, i, this.top + 92 + i * ROW));

        if (this.items.length === 0)
        {
            this.rows.add(this.add.text(GAME_WIDTH / 2, this.top + 130, 'You have nothing to sell yet.', {
                ...OVERLAY_TEXT, fontSize: 16, color: '#9aa0b8'
            }).setOrigin(0.5));
        }

        const numbers = this.items.length > 1 ? `1-${this.items.length}` : '1';
        const paging = pages > 1 ? `Arrows: page ${this.page + 1}/${pages}    ` : '';
        this.help.setText(`${this.items.length ? `${numbers}: ${tab} one    ` : ''}${paging}Tab: buy / sell    ESC / E: close`);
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

        const buttons = this.tab === 'buy' && item.kind === 'animal'
            ? [this.button(left + WIDTH - 130, y + 20, 'Buy 1', () => this.trade(item, 1))]
            : this.tab === 'buy'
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
            if (item.kind === 'animal')
            {
                text.setText(`lays an egg a day when fed  ·  you have ${animals.hens.length}/${MAX_HENS}`);
                continue;
            }

            const crop = item.crop ? CROPS[item.crop] : undefined;
            const sells = crop ? (ITEMS as Record<string, ItemDef>)[crop.produce].sellPrice : undefined;
            text.setText(crop ? `ripe in ${crop.growDays} days, sells for ${sells}g  ·  ${have}` : have);
        }
    }
}
