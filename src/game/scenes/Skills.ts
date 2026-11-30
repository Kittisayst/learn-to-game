import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import {
    BRANCHES,
    BRANCH_ORDER,
    BUFF_SKILLS,
    nodesInBranch,
    SKILL_BY_ID,
    type SkillBranchId,
    type SkillNodeDef,
} from '../skills/skillTree';
import { progress } from '../state/progress';
import { RESPEC_COST, skills } from '../state/skills';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 820;
const HEIGHT = 452;
const COL_W = 248;
const COL_GAP = 18;
const NODE_H = 52;
const NODE_GAP = 12;

interface NodeView
{
    node: SkillNodeDef;
    col: number;
    row: number;
    x: number;
    y: number;
    icon: GameObjects.Image;
    nameText: GameObjects.Text;
    subText: GameObjects.Text;
    badgeText: GameObjects.Text;
}

/**
 * Combat Skill Tree overlay (K): 3 branches × 4 tiers with skill-gated weapons/tools,
 * equippable [V] Active Combat Skills, and 250g full Respec.
 */
export class Skills extends Overlay
{
    private selectedCol = 0;
    private selectedRow = 0;
    private left = 0;
    private top = 0;
    private grid: SkillNodeDef[][] = [];
    private views: NodeView[] = [];
    private treeGfx: GameObjects.Graphics;
    private spText: GameObjects.Text;
    private respecBtn: GameObjects.Text;
    private detailGfx: GameObjects.Graphics;
    private detailIcon: GameObjects.Image;
    private detailTitle: GameObjects.Text;
    private detailDesc: GameObjects.Text;
    private detailUnlocks: GameObjects.Container;
    private actionBtn: GameObjects.Text;
    private actionHint: GameObjects.Text;
    private statusText: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Skills);
    }

    create ()
    {
        const { left, top } = this.panel('COMBAT SKILL TREE', WIDTH, HEIGHT, { tabs: true });
        this.left = left;
        this.top = top;
        this.selectedCol = 0;
        this.selectedRow = 0;
        this.views = [];
        this.grid = BRANCH_ORDER.map(branch => nodesInBranch(branch));

        // Header SP readout & Respec button
        this.spText = this.add.text(left + 258, top + 18, '', {
            ...OVERLAY_TEXT, fontSize: 14, fontStyle: 'bold', color: '#ffe484',
        });

        this.respecBtn = this.button(left + WIDTH - 122, top + 26, `Reset (${RESPEC_COST}g)`, () => this.onRespec());
        this.respecBtn.setFontSize(13);

        this.treeGfx = this.add.graphics();
        this.buildColumns();
        this.buildDetailBar();

        this.statusText = this.add.text(GAME_WIDTH / 2, top + HEIGHT - 13, '', {
            ...OVERLAY_TEXT, fontSize: 11, color: '#d8c3a5',
        }).setOrigin(0.5);

        this.closeOnKey('k');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A')
            {
                this.selectedCol = (this.selectedCol + BRANCH_ORDER.length - 1) % BRANCH_ORDER.length;
                sfx.play('select', 0.45);
                this.refresh();
            }
            else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D')
            {
                this.selectedCol = (this.selectedCol + 1) % BRANCH_ORDER.length;
                sfx.play('select', 0.45);
                this.refresh();
            }
            else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W')
            {
                this.selectedRow = (this.selectedRow + 3) % 4;
                sfx.play('select', 0.45);
                this.refresh();
            }
            else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S')
            {
                this.selectedRow = (this.selectedRow + 1) % 4;
                sfx.play('select', 0.45);
                this.refresh();
            }
            else if (event.key === 'Enter' || event.key === ' ')
            {
                this.onPrimaryAction();
            }
        });

        this.refresh();
    }

    private selectedNode (): SkillNodeDef
    {
        return this.grid[this.selectedCol][this.selectedRow];
    }

    private buildColumns ()
    {
        const startX = this.left + 20;
        const headerY = this.top + 50;
        const nodesTop = this.top + 90;

        BRANCH_ORDER.forEach((branchId: SkillBranchId, col: number) =>
        {
            const branch = BRANCHES[branchId];
            const colX = startX + col * (COL_W + COL_GAP);

            // Static column header banner
            const hg = this.add.graphics();
            hg.fillStyle(0x302119, 1).fillRoundedRect(colX, headerY, COL_W, 32, 6);
            hg.fillStyle(branch.color, 0.95).fillRoundedRect(colX, headerY, 6, 32, { tl: 6, bl: 6, tr: 0, br: 0 });
            hg.lineStyle(1, branch.color, 0.55).strokeRoundedRect(colX, headerY, COL_W, 32, 6);

            this.add.image(colX + 22, headerY + 16, TextureKey.Items, branch.icon).setScale(1.35);
            this.add.text(colX + 38, headerY + 4, branch.name, {
                ...OVERLAY_TEXT, fontSize: 13, fontStyle: 'bold', color: branch.hex,
            });
            this.add.text(colX + 38, headerY + 19, branch.subtitle, {
                ...OVERLAY_TEXT, fontSize: 10, color: '#c8b49c',
            });

            this.grid[col].forEach((node, row) =>
            {
                const y = nodesTop + row * (NODE_H + NODE_GAP);

                const icon = this.add.image(colX + 25, y + NODE_H / 2, TextureKey.Items, node.icon).setScale(1.75);
                const nameText = this.add.text(colX + 48, y + 5, node.name, {
                    ...OVERLAY_TEXT, fontSize: 13, fontStyle: 'bold',
                });
                const subText = this.add.text(colX + 48, y + 22, this.nodeSubtitle(node), {
                    ...OVERLAY_TEXT, fontSize: 10, color: '#c7b8a3',
                    wordWrap: { width: COL_W - 102 }, lineSpacing: -1,
                });
                const badgeText = this.add.text(colX + COL_W - 8, y + NODE_H / 2, '', {
                    ...OVERLAY_TEXT, fontSize: 11, fontStyle: 'bold',
                }).setOrigin(1, 0.5);

                const zone = this.add.zone(colX, y, COL_W, NODE_H).setOrigin(0).setInteractive({ useHandCursor: true });
                zone.on('pointerdown', () =>
                {
                    const alreadySelected = this.selectedCol === col && this.selectedRow === row;
                    this.selectedCol = col;
                    this.selectedRow = row;
                    if (alreadySelected)
                    {
                        this.onPrimaryAction();
                    }
                    else
                    {
                        sfx.play('select', 0.5);
                        this.refresh();
                    }
                });

                this.views.push({ node, col, row, x: colX, y, icon, nameText, subText, badgeText });
            });
        });
    }

    private nodeSubtitle (node: SkillNodeDef): string
    {
        if (node.active) { return `Active [V]: ${node.active.label} (${node.active.cooldownMs / 1000}s)`; }
        if (node.unlocksItems?.length)
        {
            const names = node.unlocksItems.map(id => getItem(id)?.name ?? id);
            if (node.unlocksGoldTools) { names.push('Gold Tools'); }
            return `Unlocks: ${names.join(', ')}`;
        }
        return node.tier === 4 ? 'Keystone Passive' : node.summary;
    }

    private buildDetailBar ()
    {
        const x = this.left + 20;
        const y = this.top + 346;
        const w = WIDTH - 40;

        this.detailGfx = this.add.graphics();
        this.detailIcon = this.add.image(x + 34, y + 34, TextureKey.Items, 'sword').setScale(2.15);
        this.detailTitle = this.add.text(x + 68, y + 10, '', {
            ...OVERLAY_TEXT, fontSize: 13.5, fontStyle: 'bold', color: '#ffe484',
        });
        this.detailDesc = this.add.text(x + 68, y + 30, '', {
            ...OVERLAY_TEXT, fontSize: 12, color: '#efe2ce',
            wordWrap: { width: w - 255 },
        });
        this.detailUnlocks = this.add.container(x + 68, y + 65);

        this.actionBtn = this.button(x + w - 92, y + 34, 'Unlock', () => this.onPrimaryAction());
        this.actionBtn.setFontSize(14);
        this.actionHint = this.add.text(x + w - 92, y + 62, '', {
            ...OVERLAY_TEXT, fontSize: 11, color: '#cbb79d',
        }).setOrigin(0.5);
    }

    private onPrimaryAction ()
    {
        const node = this.selectedNode();
        if (skills.has(node.id))
        {
            if (node.active && skills.activeSkillId !== node.active.id)
            {
                skills.equipActive(node.active.id);
                sfx.play('levelup', 0.55);
                this.refresh(`Equipped [V] Active Skill: ${node.name}`);
            }
            else if (node.buffSkill && skills.activeBuffSkillId !== node.buffSkill)
            {
                skills.equipBuff(node.buffSkill);
                sfx.play('levelup', 0.55);
                this.refresh(`Equipped [B] Power Buff: ${BUFF_SKILLS[node.buffSkill].name}`);
            }
            return;
        }

        const res = skills.unlock(node.id);
        if (!res.ok)
        {
            sfx.play('deny');
            this.refresh(res.message, '#ff8a80');
            return;
        }

        sfx.play('levelup', 0.75);
        this.refresh(res.message, '#9ef0b0');
    }

    private onRespec ()
    {
        const res = skills.respec();
        sfx.play(res.ok ? 'coin' : 'deny');
        this.refresh(res.message, res.ok ? '#ffe484' : '#ff8a80');
    }

    private refresh (feedback?: string, feedbackColor?: string)
    {
        const bonus = skills.bonusPoints;
        const bonusStr = bonus > 0 ? ` · +${bonus} Bonus` : '';
        this.spText.setText(`★ Available SP: ${skills.availablePoints}  (Lv ${progress.level}${bonusStr})`);

        const canRespec = skills.spentPoints > 0 && wallet.money >= RESPEC_COST;
        this.respecBtn.setAlpha(canRespec ? 1 : 0.45);

        this.treeGfx.clear();

        // Draw vertical connector lines between tiers first
        for (let col = 0; col < BRANCH_ORDER.length; col++)
        {
            const branch = BRANCHES[BRANCH_ORDER[col]];
            const colViews = this.views.filter(v => v.col === col);
            for (let row = 0; row < colViews.length - 1; row++)
            {
                const topV = colViews[row];
                const botV = colViews[row + 1];
                const cx = topV.x + COL_W / 2;
                const y1 = topV.y + NODE_H;
                const y2 = botV.y;
                const bothUnlocked = skills.has(topV.node.id) && skills.has(botV.node.id);
                const parentUnlocked = skills.has(topV.node.id);

                this.treeGfx.lineStyle(bothUnlocked ? 4 : 2.5, bothUnlocked ? 0xf6cb67 : parentUnlocked ? branch.color : 0x5c4738, bothUnlocked ? 1 : 0.8);
                this.treeGfx.lineBetween(cx, y1, cx, y2);
            }
        }

        // Draw each node card
        for (const view of this.views)
        {
            const { node, col, row, x, y } = view;
            const branch = BRANCHES[node.branch];
            const unlocked = skills.has(node.id);
            const canUnlock = !unlocked && skills.canUnlock(node.id).ok;
            const equippedActive = !!node.active && skills.activeSkillId === node.active.id;
            const equippedBuff = !!node.buffSkill && skills.activeBuffSkillId === node.buffSkill;
            const equipped = equippedActive || equippedBuff;
            const selected = col === this.selectedCol && row === this.selectedRow;

            const fill = unlocked ? 0x3b2c1d : canUnlock ? 0x2c2b1f : 0x1b1513;
            const border = equipped
                ? 0xffe066
                : unlocked
                ? branch.color
                : canUnlock
                ? 0x8ce06c
                : 0x4f3e33;

            this.treeGfx.fillStyle(fill, 0.98).fillRoundedRect(x, y, COL_W, NODE_H, 6);
            this.treeGfx.lineStyle(selected ? 2.5 : 1.5, selected ? 0xffffff : border, selected ? 1 : 0.9);
            this.treeGfx.strokeRoundedRect(x, y, COL_W, NODE_H, 6);

            // Inner icon socket
            this.treeGfx.fillStyle(unlocked ? 0x523922 : 0x261d18, 1).fillRoundedRect(x + 7, y + 8, 36, 36, 5);
            this.treeGfx.lineStyle(1, border, 0.85).strokeRoundedRect(x + 7, y + 8, 36, 36, 5);

            view.icon.setAlpha(unlocked ? 1 : canUnlock ? 0.9 : 0.45);
            view.nameText.setColor(unlocked ? '#fff4d2' : canUnlock ? '#e9f7df' : '#9c8c7e');
            view.subText.setColor(unlocked ? '#d8c29e' : canUnlock ? '#b8d6a8' : '#7a6c60');

            if (equippedActive)
            {
                view.badgeText.setText('★ [V]').setColor('#ffe066');
            }
            else if (equippedBuff)
            {
                view.badgeText.setText('★ [B]').setColor('#ffe066');
            }
            else if (unlocked)
            {
                view.badgeText.setText(node.active ? '✓ [V]' : node.buffSkill ? '✓ [B]' : '✓').setColor('#9ef0b0');
            }
            else if (canUnlock)
            {
                view.badgeText.setText(`${node.cost} SP`).setColor('#ffe484');
            }
            else
            {
                view.badgeText.setText(`🔒 ${node.cost}SP`).setColor('#8c7a6b');
            }
        }

        this.refreshDetail();

        if (feedback)
        {
            this.statusText.setText(feedback).setColor(feedbackColor ?? '#ffe484');
        }
        else
        {
            this.statusText.setText('Arrows / Click: select node  •  Enter / Double-click: unlock or equip [V]/[B]  •  K / ESC: close')
                .setColor('#c8b094');
        }
    }

    private refreshDetail ()
    {
        const node = this.selectedNode();
        const branch = BRANCHES[node.branch];
        const unlocked = skills.has(node.id);
        const check = skills.canUnlock(node.id);
        const equippedActive = !!node.active && skills.activeSkillId === node.active.id;
        const equippedBuff = !!node.buffSkill && skills.activeBuffSkillId === node.buffSkill;
        const buffMeta = node.buffSkill ? BUFF_SKILLS[node.buffSkill] : null;

        const x = this.left + 20;
        const y = this.top + 346;
        const w = WIDTH - 40;
        const h = 86;

        this.detailGfx.clear();
        this.detailGfx.fillStyle(0x2b1e16, 1).fillRoundedRect(x, y, w, h, 7);
        this.detailGfx.lineStyle(1.5, branch.color, 0.85).strokeRoundedRect(x, y, w, h, 7);
        this.detailGfx.fillStyle(0x3f2a1b, 1).fillRoundedRect(x + 12, y + 12, 44, 44, 6);
        this.detailGfx.lineStyle(1, 0xd68c45, 0.85).strokeRoundedRect(x + 12, y + 12, 44, 44, 6);

        this.detailIcon.setFrame(node.icon).setAlpha(unlocked || check.ok ? 1 : 0.6);

        const activeTag = node.active
            ? `  ·  [V] ${node.active.label} (${node.active.cooldownMs / 1000}s CD)`
            : buffMeta
            ? `  ·  [B] ${buffMeta.name} (${buffMeta.durationMs / 1000}s / ${buffMeta.cooldownMs / 1000}s CD)`
            : '';
        this.detailTitle.setText(`${node.name} (T${node.tier} · ${branch.name})${activeTag}`).setColor(branch.hex);
        this.detailDesc.setText(node.detail);

        // Render unlocked item badges inside detailUnlocks container
        this.detailUnlocks.removeAll(true);
        let ox = 0;
        const unlocks = node.unlocksItems ?? [];
        if (unlocks.length > 0 || node.unlocksGoldTools)
        {
            const lbl = this.add.text(0, 0, unlocked ? 'Unlocked Gear:' : 'Unlocks Gear:', {
                ...OVERLAY_TEXT, fontSize: 11, fontStyle: 'bold', color: unlocked ? '#9ef0b0' : '#ffe484',
            }).setOrigin(0, 0.5);
            this.detailUnlocks.add(lbl);
            ox = lbl.width + 10;

            for (const itemId of unlocks)
            {
                const item = getItem(itemId);
                const img = this.add.image(ox + 8, 0, TextureKey.Items, itemId).setScale(1.15);
                const txt = this.add.text(ox + 20, 0, item?.name ?? itemId, {
                    ...OVERLAY_TEXT, fontSize: 11, color: '#fff4d2',
                }).setOrigin(0, 0.5);
                this.detailUnlocks.add([img, txt]);
                ox += 20 + txt.width + 12;
            }
            if (node.unlocksGoldTools)
            {
                const txt = this.add.text(ox, 0, '★ Gold Tools (Lv 3)', {
                    ...OVERLAY_TEXT, fontSize: 11, fontStyle: 'bold', color: '#ffe066',
                }).setOrigin(0, 0.5);
                this.detailUnlocks.add(txt);
            }
        }
        else if (node.requires)
        {
            const reqName = SKILL_BY_ID[node.requires].name;
            const reqDone = skills.has(node.requires);
            const txt = this.add.text(0, 0, `Prerequisite: ${reqName} ${reqDone ? '✓' : '🔒'}`, {
                ...OVERLAY_TEXT, fontSize: 11, color: reqDone ? '#9ef0b0' : '#e0a090',
            }).setOrigin(0, 0.5);
            this.detailUnlocks.add(txt);
        }

        // Primary Action button state
        if (equippedActive)
        {
            this.actionBtn.setText('★ Active [V]').setBackgroundColor('#805d16').setColor('#ffe57f').setAlpha(1);
            this.actionHint.setText('Press [V] in world to cast').setColor('#ffe484');
        }
        else if (equippedBuff)
        {
            this.actionBtn.setText('★ Active [B]').setBackgroundColor('#805d16').setColor('#ffe57f').setAlpha(1);
            this.actionHint.setText('Press [B] in world to unleash').setColor('#ffe484');
        }
        else if (unlocked && node.active)
        {
            this.actionBtn.setText('Equip to [V]').setBackgroundColor('#246a73').setColor('#ffffff').setAlpha(1);
            this.actionHint.setText('Bind to [V] skill slot').setColor('#8ce8f0');
        }
        else if (unlocked && node.buffSkill)
        {
            this.actionBtn.setText('Equip to [B]').setBackgroundColor('#6b3b7a').setColor('#ffffff').setAlpha(1);
            this.actionHint.setText('Bind to [B] buff aura slot').setColor('#e6b8ff');
        }
        else if (unlocked)
        {
            this.actionBtn.setText('✓ Unlocked').setBackgroundColor('#2a5934').setColor('#9ef0b0').setAlpha(0.85);
            this.actionHint.setText('Passive bonus active').setColor('#9ef0b0');
        }
        else if (check.ok)
        {
            this.actionBtn.setText(`Unlock (${node.cost} SP)`).setBackgroundColor('#2e7d32').setColor('#ffffff').setAlpha(1);
            this.actionHint.setText('Click or press Enter').setColor('#b8f0b8');
        }
        else
        {
            this.actionBtn.setText(`Locked (${node.cost} SP)`).setBackgroundColor('#4a332a').setColor('#c0a696').setAlpha(0.75);
            this.actionHint.setText(check.reason ?? '').setColor('#ff9e8a');
        }
    }
}
