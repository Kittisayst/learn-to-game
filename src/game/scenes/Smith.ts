import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { guardUpgrades } from '../state/guardUpgrades';
import { hotbar } from '../state/hotbar';
import { skills } from '../state/skills';
import { LEVELS, UPGRADABLE, upgrades } from '../state/upgrades';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const TOOLS = Object.keys(UPGRADABLE);
const WIDTH = 660;
const ROW = 42;
/** Sold over the counter, below the upgrades. */
const WARES = 'sword';

/** The blacksmith: pay money and materials to improve a tool, buy a sword, or upgrade Village Guard armor. */
export class Smith extends Overlay
{
    private rows: { tool: string; name: GameObjects.Text; detail: GameObjects.Text; button: GameObjects.Text }[] = [];
    private money: GameObjects.Text;
    private sword: { detail: GameObjects.Text; button: GameObjects.Text };
    private guardsRow: { name: GameObjects.Text; detail: GameObjects.Text; button: GameObjects.Text };
    private message: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Smith);
    }

    create ()
    {
        const height = 126 + (TOOLS.length + 2) * ROW;
        const { left, top } = this.panel('BLACKSMITH', WIDTH, height);

        this.money = this.add.text(left + WIDTH - 60, top + 18, '', { ...OVERLAY_TEXT, fontSize: 18 }).setOrigin(1, 0);

        this.rows = TOOLS.map((tool, i) =>
        {
            const y = top + 54 + i * ROW;
            this.add.image(left + 40, y + 18, TextureKey.Items, tool).setScale(2);
            const name = this.add.text(left + 68, y + 2, '', { ...OVERLAY_TEXT, fontSize: 16 });
            const detail = this.add.text(left + 68, y + 22, '', { ...OVERLAY_TEXT, fontSize: 12, color: '#9aa0b8' });
            const button = this.button(left + WIDTH - 66, y + 18, 'Upgrade', () => this.improve(tool));
            return { tool, name, detail, button };
        });

        const y = top + 54 + TOOLS.length * ROW;
        const price = getItem(WARES)!.buyPrice!;
        this.add.image(left + 40, y + 18, TextureKey.Items, WARES).setScale(2);
        this.add.text(left + 68, y + 2, `${TOOLS.length + 1}. ${getItem(WARES)!.name}  —  ${price}g`, { ...OVERLAY_TEXT, fontSize: 16 });
        this.sword = {
            detail: this.add.text(left + 68, y + 22, '', { ...OVERLAY_TEXT, fontSize: 12, color: '#9aa0b8' }),
            button: this.button(left + WIDTH - 66, y + 18, 'Buy', () => this.buySword()),
        };

        // Village Guard Armory Tier Upgrade row
        const gy = top + 54 + (TOOLS.length + 1) * ROW;
        this.add.image(left + 40, gy + 18, TextureKey.Guards, 'guard_down').setScale(1.1);
        this.guardsRow = {
            name: this.add.text(left + 68, gy + 2, '', { ...OVERLAY_TEXT, fontSize: 16, color: '#ffe484' }),
            detail: this.add.text(left + 68, gy + 22, '', { ...OVERLAY_TEXT, fontSize: 12, color: '#c8d6e8' }),
            button: this.button(left + WIDTH - 66, gy + 18, 'Upgrade', () => this.improveGuards()),
        };

        this.message = this.add.text(GAME_WIDTH / 2, top + height - 42, '', { ...OVERLAY_TEXT, fontSize: 14 }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, top + height - 18, `1-${TOOLS.length}: tools    ${TOOLS.length + 1}: sword    ${TOOLS.length + 2}: guards    ESC / E: close`, {
            ...OVERLAY_TEXT, fontSize: 12, color: '#9aa0b8'
        }).setOrigin(0.5);

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            const n = Number(event.key);
            const tool = TOOLS[n - 1];
            if (tool) { this.improve(tool); }
            else if (n === TOOLS.length + 1) { this.buySword(); }
            else if (n === TOOLS.length + 2) { this.improveGuards(); }
        });

        this.refresh();
    }

    private improveGuards ()
    {
        const result = guardUpgrades.buy();
        sfx.play(result.ok ? 'break' : 'deny');
        if (result.ok) { sfx.play('levelup', 0.5); }
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private buySword ()
    {
        const gate = skills.gateReason(WARES);
        if (gate)
        {
            sfx.play('deny');
            this.message.setText(gate).setColor('#ff6b6b');
            return;
        }
        // One is enough.
        const result = hotbar.count(WARES) > 0 ? { ok: false, message: 'You already have a sword' } : wallet.buy(WARES, 1);
        sfx.play(result.ok ? 'coin' : 'deny');
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private improve (tool: string)
    {
        const nextLevel = upgrades.level(tool) + 1;
        if (!skills.canUpgradeToolTo(nextLevel))
        {
            const req = skills.toolTierSkill(nextLevel);
            sfx.play('deny');
            this.message.setText(`🔒 Requires Skill: ${req?.name ?? 'Tool Mastery'} (Press [K] to unlock)`).setColor('#ff6b6b');
            return;
        }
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
        const swordReq = skills.requiredSkillFor(WARES);
        const swordLocked = !!swordReq && !skills.has(swordReq.id);
        const swordGate = swordLocked ? `  ·  🔒 Req Skill: ${swordReq.name} ([K])` : '';
        this.sword.detail.setText(owned ? 'You have one' : `For wild places: strikes far harder than any tool${swordGate}`);
        this.sword.button.setVisible(!owned).setAlpha(swordLocked ? 0.4 : 1);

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
            const tierLocked = !skills.canUpgradeToolTo(level + 1);
            const tierReq = skills.toolTierSkill(level + 1);
            const lockTag = tierLocked && tierReq ? `  ·  🔒 Req: ${tierReq.name}` : '';
            detail.setText(`${cost.name}: ${UPGRADABLE[tool][level]}  ·  ${cost.money}g, ${needs.join(', ')}${lockTag}`);
            button.setAlpha(tierLocked ? 0.4 : 1);
        });

        const cur = guardUpgrades.current;
        const nxt = guardUpgrades.next;
        this.guardsRow.name.setText(`${TOOLS.length + 2}. Village Guards (${cur.name} · ${cur.maxHp} HP, ${cur.damage} DMG)`);
        this.guardsRow.button.setVisible(!!nxt);
        if (!nxt)
        {
            this.guardsRow.detail.setText('Maxed out — Village Guards are elite Iridium Vanguard!');
        }
        else
        {
            const needs = Object.entries(nxt.needs)
                .map(([item, count]) => `${count} ${getItem(item)!.name} (${hotbar.count(item)})`);
            this.guardsRow.detail.setText(`Next: ${nxt.name} (${nxt.maxHp} HP, ${nxt.damage} DMG)  ·  ${nxt.money}g, ${needs.join(', ')}`);
        }
    }
}
