import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { CROPS } from '../items/crops';
import { getItem, ITEMS, type ItemDef } from '../items/items';
import { SHOPS, type ShopId } from '../items/shops';
import { animals, MAX_HENS } from '../state/animals';
import { clock } from '../state/clock';
import { buyPriceFor, dailyHotItem, economy, sellPriceFor, type ShopListing } from '../state/economy';
import { getGear } from '../state/equipment';
import { hotbar } from '../state/hotbar';
import { livestock, MAX_BARN_ANIMALS } from '../state/livestock';
import { seasonFor } from '../state/seasons';
import { skills } from '../state/skills';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const ALL_ITEMS = Object.values(ITEMS) as ItemDef[];
const WIDTH = 680;
const ROW = 50;
/** Rows shown at once; the buy/sell list may need more than one page. */
const PAGE = 6;

type Tab = 'buy' | 'sell';

interface RowView
{
    item: ItemDef;
    /** `null` = unlimited base supply; number >= 0 = limited fresh NPC stock. */
    isNpcStock: boolean;
    detail: GameObjects.Text;
    stockBadge?: GameObjects.Text;
}

/**
 * Stardew-style Village & Specialty Shop overlay with live NPC-supplied stock,
 * seasonal discounts (-15% SALE), seasonal demand bonuses (+25% HOT), and Daily Hot Item (+35%).
 */
export class Shop extends Overlay
{
    private tab: Tab = 'buy';
    private page = 0;
    private shop: ShopId = 'farm';
    /** Rows of the current tab. Rebuilt on switching tabs or paging, relabelled after a trade. */
    private rows: GameObjects.Container;
    private listings: ShopListing[] = [];
    private rowViews: RowView[] = [];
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
        const shopDef = SHOPS[this.shop];
        const height = 200 + PAGE * ROW;
        const { left, top } = this.panel(shopDef.owner ? '' : shopDef.title, WIDTH, height);
        this.left = left;
        this.top = top;

        // Optional shopkeeper portrait badge + aligned shop title in the header
        if (shopDef.owner)
        {
            const pg = this.add.graphics();
            pg.fillStyle(0x5a2f12, 1).fillRoundedRect(left + 18, top + 14, 46, 54, 6);
            pg.fillStyle(0xf6d49b, 1).fillRoundedRect(left + 20, top + 16, 42, 50, 4);
            this.add.image(left + 41, top + 42, TextureKey.Npcs, `${shopDef.owner}_down`).setScale(2);
            this.add.text(left + 74, top + 15, shopDef.title, {
                ...OVERLAY_TEXT, fontSize: 20, fontStyle: 'bold', color: '#f6cb67',
            });
        }

        // Gold readout
        this.money = this.add.text(left + WIDTH - 54, top + 18, '', {
            ...OVERLAY_TEXT, fontSize: 17, fontStyle: 'bold', color: '#ffe484',
        }).setOrigin(1, 0);

        // Seasonal Market & Daily Hot Item banner
        const season = seasonFor(clock.day);
        const hotId = dailyHotItem(clock.day);
        const hotName = getItem(hotId)?.name ?? hotId;
        const bannerX = shopDef.owner ? left + 74 : left + 20;
        const bannerW = shopDef.owner ? WIDTH - 128 : WIDTH - 74;
        const bannerBg = this.add.graphics();
        bannerBg.fillStyle(0x7c4a1d, 0.92).fillRoundedRect(bannerX, top + 44, bannerW, 24, 5);
        this.add.text(
            bannerX + 10,
            top + 50,
            `${season.name} Market  ·  ★ Today's Hot (+35% sell): ${hotName}`,
            { ...OVERLAY_TEXT, fontSize: 12, fontStyle: 'bold', color: '#ffe9a3' }
        );

        this.tabs = {
            buy: this.button(left + 58, top + 88, 'Buy', () => this.show('buy')),
            sell: this.button(left + 126, top + 88, 'Sell', () => this.show('sell')),
        };

        this.button(left + WIDTH - 148, top + 88, '<', () => this.turn(-1));
        this.button(left + WIDTH - 110, top + 88, '>', () => this.turn(1));
        this.rows = this.add.container();
        this.message = this.add.text(GAME_WIDTH / 2, top + height - 40, '', { ...OVERLAY_TEXT, fontSize: 14, fontStyle: 'bold' }).setOrigin(0.5);
        this.help = this.add.text(GAME_WIDTH / 2, top + height - 16, '', { ...OVERLAY_TEXT, fontSize: 12, color: '#ead2aa' })
            .setOrigin(0.5);

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }

            if (event.key === 'Tab')
            {
                event.preventDefault();
                this.show(this.tab === 'buy' ? 'sell' : 'buy');
                return;
            }
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            {
                this.turn(event.key === 'ArrowLeft' ? -1 : 1);
                return;
            }

            const listing = this.listings[Number(event.key) - 1];
            if (listing)
            {
                const item = getItem(listing.id);
                if (item) { this.trade(item, 1, listing.stock !== null); }
            }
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
        this.rowViews = [];
        this.message.setText('');

        const all: ShopListing[] = tab === 'buy'
            ? economy.catalogFor(this.shop)
            : ALL_ITEMS
                .filter(item => item.sellPrice && hotbar.count(item.id) > 0)
                .map(item => ({ id: item.id, stock: null }));

        const pages = Math.max(1, Math.ceil(all.length / PAGE));
        this.page = (page + pages) % pages;
        this.listings = all.slice(this.page * PAGE, (this.page + 1) * PAGE);

        (['buy', 'sell'] as const).forEach(t =>
            this.tabs[t].setBackgroundColor(t === tab ? '#b97b2c' : '#4a2c16'));

        this.listings.forEach((listing, i) =>
        {
            const item = getItem(listing.id);
            if (item) { this.createRow(item, listing.stock !== null, i, this.top + 114 + i * ROW); }
        });

        if (this.listings.length === 0)
        {
            this.rows.add(this.add.text(GAME_WIDTH / 2, this.top + 165, 'You have nothing to sell yet.', {
                ...OVERLAY_TEXT, fontSize: 16, color: '#6b3e1d',
            }).setOrigin(0.5));
        }

        const numbers = this.listings.length > 1 ? `1-${this.listings.length}` : '1';
        const paging = pages > 1 ? `Arrows: page ${this.page + 1}/${pages}    ` : '';
        this.help.setText(`${this.listings.length ? `${numbers}: ${tab} one    ` : ''}${paging}Tab: buy / sell    ESC / E: close`);
        this.refresh();
    }

    private createRow (item: ItemDef, isNpcStock: boolean, index: number, y: number)
    {
        const { left } = this;
        const quote = this.tab === 'buy'
            ? buyPriceFor(item.id, clock.day)
            : sellPriceFor(item.id, clock.day);
        const price = quote?.price ?? (this.tab === 'buy' ? item.buyPrice : item.sellPrice) ?? 0;

        // Warm parchment row card
        const card = this.add.graphics();
        card.fillStyle(0xb97b42, 0.9).fillRoundedRect(left + 18, y + 1, WIDTH - 36, ROW - 6, 5);
        card.fillStyle(isNpcStock ? 0xfff3d4 : 0xf6d8a4, 1).fillRoundedRect(left + 20, y + 3, WIDTH - 40, ROW - 10, 4);

        const icon = this.add.image(left + 44, y + 22, TextureKey.Items, item.id).setScale(2);

        let badge = '';
        let badgeColor = '#4a220c';
        if (quote?.tag === 'sale') { badge = '  ▼ -15% SALE'; badgeColor = '#1e7a34'; }
        else if (quote?.tag === 'daily_hot') { badge = '  ★ +35% HOT'; badgeColor = '#b34700'; }
        else if (quote?.tag === 'season_hot') { badge = '  ▲ +25% HOT'; badgeColor = '#9b5900'; }

        const name = this.add.text(left + 72, y + 5, `${index + 1}. ${item.name}  —  ${price}g`, {
            fontFamily: 'Arial', fontSize: 15, fontStyle: 'bold', color: '#4a220c',
        });
        const badgeText = badge
            ? this.add.text(left + 72 + name.width, y + 6, badge, {
                fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: badgeColor,
            })
            : null;

        const detail = this.add.text(left + 72, y + 25, '', {
            fontFamily: 'Arial', fontSize: 12, color: '#6b3e1d',
        });

        const stockBadge = this.tab === 'buy' && isNpcStock
            ? this.add.text(left + WIDTH - 208, y + 14, '', {
                fontFamily: 'Arial', fontSize: 11, fontStyle: 'bold', color: '#1d5d8c',
                backgroundColor: '#dff1ff', padding: { x: 5, y: 2 },
            }).setOrigin(1, 0)
            : undefined;

        this.rowViews.push({ item, isNpcStock, detail, stockBadge });

        const buttons = this.tab === 'buy' && item.kind === 'animal'
            ? [this.button(left + WIDTH - 128, y + 22, 'Buy 1', () => this.trade(item, 1, isNpcStock))]
            : this.tab === 'buy'
            ? [
                this.button(left + WIDTH - 128, y + 22, 'Buy 1', () => this.trade(item, 1, isNpcStock)),
                this.button(left + WIDTH - 54, y + 22, 'Buy 5', () => this.trade(item, 5, isNpcStock)),
            ]
            : [
                this.button(left + WIDTH - 138, y + 22, 'Sell 1', () => this.trade(item, 1, false)),
                this.button(left + WIDTH - 56, y + 22, 'Sell all', () => this.trade(item, hotbar.count(item.id), false)),
            ];

        this.rows.add([card, icon, name, ...(badgeText ? [badgeText] : []), detail, ...(stockBadge ? [stockBadge] : []), ...buttons]);
    }

    private trade (item: ItemDef, count: number, isNpcStock: boolean)
    {
        if (this.tab === 'buy')
        {
            let qty = count;
            if (isNpcStock)
            {
                const available = economy.stockOf(this.shop, item.id);
                if (available <= 0)
                {
                    sfx.play('deny');
                    this.message.setText(`Sold out! Wait for villagers to gather more ${item.name}.`).setColor('#ffb3a7');
                    return;
                }
                qty = Math.min(count, available);
            }
            const unitPrice = buyPriceFor(item.id, clock.day)?.price;
            const result = wallet.buy(item.id, qty, unitPrice);
            if (result.ok && isNpcStock)
            {
                economy.consumeStock(this.shop, item.id, qty);
            }
            sfx.play(result.ok ? 'coin' : 'deny');
            this.message.setText(result.message).setColor(result.ok ? '#a8ff9e' : '#ffb3a7');
            this.refresh();
            return;
        }

        const unitPrice = sellPriceFor(item.id, clock.day)?.price;
        const result = wallet.sell(item.id, count, unitPrice);
        sfx.play(result.ok ? 'coin' : 'deny');
        this.message.setText(result.message).setColor(result.ok ? '#a8ff9e' : '#ffb3a7');
        this.refresh();
    }

    private refresh ()
    {
        this.money.setText(`Gold: ${wallet.money}g`);

        for (const view of this.rowViews)
        {
            const { item, isNpcStock, detail, stockBadge } = view;
            const have = `you have ${hotbar.count(item.id)}`;
            if (this.tab === 'sell') { detail.setText(have); continue; }

            if (stockBadge && isNpcStock)
            {
                const left = economy.stockOf(this.shop, item.id);
                if (left > 0)
                {
                    stockBadge.setText(`Stock: ${left} (NPC)`).setColor('#1d5d8c').setBackgroundColor('#dff1ff');
                }
                else
                {
                    stockBadge.setText('SOLD OUT').setColor('#9e2a2b').setBackgroundColor('#ffd8d8');
                }
            }

            if (item.kind === 'animal')
            {
                if (item.id === 'cow')
                {
                    detail.setText(`produces fresh milk daily when fed hay  ·  barn ${livestock.animals.length}/${MAX_BARN_ANIMALS}`);
                    continue;
                }
                if (item.id === 'sheep')
                {
                    detail.setText(`grows soft wool every 2 days when fed hay  ·  barn ${livestock.animals.length}/${MAX_BARN_ANIMALS}`);
                    continue;
                }
                detail.setText(`lays an egg a day when fed  ·  you have ${animals.hens.length}/${MAX_HENS}`);
                continue;
            }

            const req = skills.requiredSkillFor(item.id);
            const skillTag = req && !skills.has(req.id) ? `  ·  🔒 Skill: ${req.name}` : '';

            const gear = getGear(item.id);
            if (gear)
            {
                detail.setText(`${gear.summary}  ·  ${have}${skillTag}`);
                continue;
            }

            const crop = item.crop ? CROPS[item.crop] : undefined;
            const sells = crop ? sellPriceFor(crop.produce, clock.day)?.price : undefined;
            detail.setText(crop ? `ripe in ${crop.growDays} days, sells for ${sells}g  ·  ${have}` : `${have}${skillTag}`);
        }
    }
}
