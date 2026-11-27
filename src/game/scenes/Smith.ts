import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { hotbar } from '../state/hotbar';
import { LEVELS, UPGRADABLE, upgrades } from '../state/upgrades';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const TOOLS = Object.keys(UPGRADABLE);
const WIDTH = 640;
const ROW = 46;
/** Sold over the counter, below the upgrades. */
const WARES = 'sword';

/** The blacksmith: pay money and materials to improve a tool, or buy a sword. Click or press the row's number. */
export class Smith extends Overlay
{
    private rows: { tool: string; name: GameObjects.Text; detail: GameObjects.Text; button: GameObjects.Text }[] = [];
    private money: GameObjects.Text;
    private sword: { detail: GameObjects.Text; button: GameObjects.Text };
    private message: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Smith);
    }

    create ()
    {
        const height = 130 + (TOOLS.length + 1) * ROW;
        const { left, top } = this.panel('BLACKSMITH', WIDTH, height);

        this.money = this.add.text(left + WIDTH - 60, top + 18, '', { ...OVERLAY_TEXT, fontSize: 18 }).setOrigin(1, 0);

        this.rows = TOOLS.map((tool, i) =>
        {
            const y = top + 58 + i * ROW;
            this.add.image(left + 40, y + 20, TextureKey.Items, tool).setScale(2);
            const name = this.add.text(left + 68, y + 3, '', { ...OVERLAY_TEXT, fontSize: 17 });
            const detail = this.add.text(left + 68, y + 26, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' });
            const button = this.button(left + WIDTH - 66, y + 20, 'Upgrade', () => this.improve(tool));
            return { tool, name, detail, button };
        });

        const y = top + 58 + TOOLS.length * ROW;
        const price = getItem(WARES)!.buyPrice!;
        this.add.image(left + 40, y + 20, TextureKey.Items, WARES).setScale(2);
        this.add.text(left + 68, y + 3, `${TOOLS.length + 1}. ${getItem(WARES)!.name}  —  ${price}g`, { ...OVERLAY_TEXT, fontSize: 17 });
        this.sword = {
            detail: this.add.text(left + 68, y + 26, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' }),
            button: this.button(left + WIDTH - 66, y + 20, 'Buy', () => this.buySword()),
        };

        this.message = this.add.text(GAME_WIDTH / 2, top + height - 44, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, top + height - 18, `1-${TOOLS.length}: upgrade    ${TOOLS.length + 1}: buy    ESC / E: close`, {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8'
        }).setOrigin(0.5);

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            const tool = TOOLS[Number(event.key) - 1];
            if (tool) { this.improve(tool); }
            else if (Number(event.key) === TOOLS.length + 1) { this.buySword(); }
        });

        this.refresh();
    }

    private buySword ()
    {
        // One is enough.
        const result = hotbar.count(WARES) > 0 ? { ok: false, message: 'You already have a sword' } : wallet.buy(WARES, 1);
        sfx.play(result.ok ? 'coin' : 'deny');
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private improve (tool: string)
    {
        const result = upgrades.buy(tool);
        sfx.play(result.ok ? 'break' : 'deny');
        if (result.ok) { sfx.play('coin', 0.15); }
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        this.money.setText(`You have ${wallet.money}g`);
        const owned = hotbar.count(WARES) > 0;
        this.sword.detail.setText(owned ? 'You have one' : 'For wild places: strikes far harder than any tool');
        this.sword.button.setVisible(!owned);

        this.rows.forEach(({ tool, name, detail, button }, i) =>
        {
            const level = upgrades.level(tool);
            const cost = upgrades.next(tool);
            const current = level > 0 ? ` (${LEVELS[level - 1].name})` : '';
            name.setText(`${i + 1}. ${getItem(tool)!.name}${current}`);
            button.setVisible(!!cost);

            if (!cost) { detail.setText(`${UPGRADABLE[tool][level - 1]}  ·  fully improved`); return; }

            const needs = Object.entries(cost.needs)
                .map(([item, count]) => `${count} ${getItem(item)!.name} (${hotbar.count(item)})`);
            detail.setText(`${cost.name}: ${UPGRADABLE[tool][level]}  ·  ${cost.money}g, ${needs.join(', ')}`);
        });
    }
}
