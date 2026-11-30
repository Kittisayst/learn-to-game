import { GameObjects, Math as PMath } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import {
    BRANCHES,
    BUFF_SKILLS,
    SKILL_BY_ID,
    SKILL_NODES,
    upstreamNodes,
    type NodeShape,
    type SkillId,
    type SkillNodeDef,
} from '../skills/skillTree';
import { progress } from '../state/progress';
import { RESPEC_COST, skills } from '../state/skills';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 876;
const HEIGHT = 478;

const VP_OFFSET_X = 14;
const VP_OFFSET_Y = 58;
const VP_W = 556;
const VP_H = 400;

const DRAWER_OFFSET_X = VP_OFFSET_X + VP_W + 10;
const DRAWER_W = WIDTH - DRAWER_OFFSET_X - 14;
const DRAWER_H = VP_H;

const COL_PAD = 44;
const COL_STEP = 78;
const ROW_PAD = 25;
const ROW_STEP = 50;
const NODE_R = 17;

const TOOL_TIER_LABELS: Record<1 | 2 | 3, string> = {
    1: '★ Copper Tool Upgrades (Lv 1)',
    2: '★ Iron Tool Upgrades (Lv 2)',
    3: '★ Gold Tool Upgrades (Lv 3)',
};

interface NodeView
{
    node: SkillNodeDef;
    cx: number;
    cy: number;
    icon: GameObjects.Image;
    badgeText: GameObjects.Text;
}

/**
 * Unified DAG Skill & Tech Tree overlay (K):
 * Dark WoW-Dragonflight-inspired Talent Web (25 nodes across 7 cols × 8 rows) with
 * 3 distinct node shapes (Square, Circle, Octagon with chevrons), directional golden/slate arrows,
 * upstream prerequisite path illumination on hover, and a right-side Detail Inspector Drawer.
 */
export class Skills extends Overlay
{
    private selectedId: SkillId = 'woodcraft_camp';
    private hoveredId: SkillId | null = null;
    private left = 0;
    private top = 0;
    private views: NodeView[] = [];
    private viewById = new Map<SkillId, NodeView>();

    private edgeGfx: GameObjects.Graphics;
    private nodeGfx: GameObjects.Graphics;
    private badgeGfx: GameObjects.Graphics;
    private detailGfx: GameObjects.Graphics;

    private spValueText: GameObjects.Text;
    private spSubText: GameObjects.Text;
    private respecBtn: GameObjects.Text;

    private detailIcon: GameObjects.Image;
    private detailTitle: GameObjects.Text;
    private detailRole: GameObjects.Text;
    private detailDesc: GameObjects.Text;
    private detailUnlocks: GameObjects.Container;
    private detailReqs: GameObjects.Text;
    private actionBtn: GameObjects.Text;
    private actionHint: GameObjects.Text;
    private statusText: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Skills);
    }

    create ()
    {
        const { left, top } = this.panel('', WIDTH, HEIGHT, { tabs: true });
        this.left = left;
        this.top = top;
        this.selectedId = 'woodcraft_camp';
        this.hoveredId = null;
        this.views = [];
        this.viewById.clear();

        this.drawDarkBackdrop();
        this.buildHeader();

        // Layered graphics inside the DAG viewport: edges -> node frames -> icons -> badge pills
        this.edgeGfx = this.add.graphics();
        this.nodeGfx = this.add.graphics();
        this.buildGraphNodes();
        this.badgeGfx = this.add.graphics();
        this.buildNodeBadges();

        this.buildDetailDrawer();

        this.statusText = this.add.text(GAME_WIDTH / 2, top + HEIGHT - 11, '', {
            ...OVERLAY_TEXT, fontSize: 11, color: '#9aa5bc',
        }).setOrigin(0.5);

        this.closeOnKey('k');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') { this.navigate(-1, 0); }
            else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') { this.navigate(1, 0); }
            else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') { this.navigate(0, -1); }
            else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') { this.navigate(0, 1); }
            else if (event.key === 'Enter' || event.key === ' ') { this.onPrimaryAction(this.selectedId); }
        });

        this.refresh();
    }

    /** Paint the dark atmospheric obsidian-slate canvas inside the wooden Overlay rim. */
    private drawDarkBackdrop ()
    {
        const { left, top } = this;
        const vpX = left + VP_OFFSET_X;
        const vpY = top + VP_OFFSET_Y;
        const g = this.add.graphics();

        // Main dark obsidian interior
        g.fillStyle(0x10131b, 0.99).fillRoundedRect(left + 3, top + 3, WIDTH - 6, HEIGHT - 6, 5);
        g.lineStyle(1, 0x5c492d, 0.65).strokeRoundedRect(left + 4, top + 4, WIDTH - 8, HEIGHT - 8, 5);

        // Graph viewport recessed frame
        g.fillStyle(0x0b0e15, 1).fillRoundedRect(vpX, vpY, VP_W, VP_H, 6);

        // Soft layered atmospheric radial glow behind the center of the talent web
        const cx = vpX + VP_W / 2;
        const cy = vpY + VP_H * 0.44;
        g.fillStyle(0x1b2438, 0.34).fillEllipse(cx, cy, 480, 340);
        g.fillStyle(0x25324d, 0.24).fillEllipse(cx, cy - 10, 320, 230);
        g.fillStyle(0x2e3b52, 0.16).fillEllipse(cx, cy - 20, 190, 140);

        // Subtle gothic diamond lattice watermark
        g.lineStyle(1, 0x263147, 0.22);
        for (let i = -3; i <= 3; i++)
        {
            const ox = cx + i * 78;
            g.lineBetween(ox, vpY + 8, ox, vpY + VP_H - 8);
        }
        for (let r = 0; r < 8; r++)
        {
            const oy = vpY + ROW_PAD + r * ROW_STEP;
            g.lineBetween(vpX + 12, oy, vpX + VP_W - 12, oy);
        }

        // Viewport rim highlight
        g.lineStyle(1.2, 0x354059, 0.85).strokeRoundedRect(vpX, vpY, VP_W, VP_H, 6);
    }

    private buildHeader ()
    {
        const { left, top } = this;
        const vpCenterX = left + VP_OFFSET_X + VP_W / 2;

        // Left title & crisp vector shape legend
        this.add.text(left + 16, top + 11, 'SKILL & TECH TREE', {
            fontFamily: 'Georgia, Arial', fontSize: 13.5, fontStyle: 'bold', color: '#e5c882',
        });

        const lg = this.add.graphics();
        const ly = top + 38;
        this.strokeNodeShape(lg, 'square', left + 20, ly, 4, 0x9aa6c0, 1.2, 0.95);
        this.add.text(left + 28, ly, 'Active', { fontFamily: 'Arial', fontSize: 10, color: '#8d98b0' }).setOrigin(0, 0.5);
        this.strokeNodeShape(lg, 'circle', left + 68, ly, 4, 0x9aa6c0, 1.2, 0.95);
        this.add.text(left + 76, ly, 'Tech/Gear', { fontFamily: 'Arial', fontSize: 10, color: '#8d98b0' }).setOrigin(0, 0.5);
        this.strokeNodeShape(lg, 'octagon', left + 136, ly, 4.5, 0xf5c84c, 1.2, 0.95);
        this.add.text(left + 145, ly, 'Buff / Apex', { fontFamily: 'Arial', fontSize: 10, color: '#d8c28a' }).setOrigin(0, 0.5);

        // Centered WoW-style "SKILL POINTS AVAILABLE" + large bold number aligned over column 3
        this.add.text(vpCenterX, top + 10, 'SKILL POINTS AVAILABLE', {
            fontFamily: 'Georgia, Arial', fontSize: 11, fontStyle: 'bold', color: '#d5dbe8',
        }).setOrigin(0.5, 0);

        this.spValueText = this.add.text(vpCenterX, top + 24, '0', {
            fontFamily: 'Georgia, Arial', fontSize: 25, fontStyle: 'bold', color: '#f5c84c',
        }).setOrigin(0.5, 0);

        this.spSubText = this.add.text(left + DRAWER_OFFSET_X, top + 21, '', {
            fontFamily: 'Arial', fontSize: 11, color: '#9aa6bf',
        });

        // Right-aligned Reset button & crisp dark-themed Close (×) button on top of backdrop
        this.respecBtn = this.add.text(left + WIDTH - 102, top + 28, `Reset (${RESPEC_COST}g)`, {
            ...OVERLAY_TEXT, fontSize: 12, fontStyle: 'bold', color: '#e8d8b5',
            backgroundColor: '#2c2520', padding: { x: 9, y: 5 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        this.respecBtn.on('pointerover', () => this.respecBtn.setColor('#ffe066'));
        this.respecBtn.on('pointerout', () => this.respecBtn.setColor('#e8d8b5'));
        this.respecBtn.on('pointerdown', () => this.onRespec());

        const closeBtn = this.add.text(left + WIDTH - 28, top + 28, '×', {
            ...OVERLAY_TEXT, fontSize: 16, fontStyle: 'bold', color: '#d8dee9',
            backgroundColor: '#2a2024', padding: { x: 9, y: 4 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        closeBtn.on('pointerover', () => closeBtn.setColor('#ff8a80'));
        closeBtn.on('pointerout', () => closeBtn.setColor('#d8dee9'));
        closeBtn.on('pointerdown', () => this.close());
    }

    private buildGraphNodes ()
    {
        const vpX = this.left + VP_OFFSET_X;
        const vpY = this.top + VP_OFFSET_Y;

        for (const node of SKILL_NODES)
        {
            const cx = vpX + COL_PAD + node.col * COL_STEP;
            const cy = vpY + ROW_PAD + node.row * ROW_STEP;

            const icon = this.add.image(cx, cy, TextureKey.Items, node.icon).setScale(1.55);

            const hit = this.add.zone(cx, cy, NODE_R * 2 + 8, NODE_R * 2 + 8)
                .setInteractive({ useHandCursor: true });

            hit.on('pointerover', () =>
            {
                if (this.hoveredId !== node.id)
                {
                    this.hoveredId = node.id;
                    this.refresh();
                }
            });
            hit.on('pointerout', () =>
            {
                if (this.hoveredId === node.id)
                {
                    this.hoveredId = null;
                    this.refresh();
                }
            });
            hit.on('pointerdown', () =>
            {
                const alreadySelected = this.selectedId === node.id;
                this.selectedId = node.id;
                if (alreadySelected)
                {
                    this.onPrimaryAction(node.id);
                }
                else
                {
                    sfx.play('select', 0.45);
                    this.refresh();
                }
            });

            // Temporary placeholder for badgeText; created after badgeGfx so text sits on top of pills.
            const view: NodeView = { node, cx, cy, icon, badgeText: null as unknown as GameObjects.Text };
            this.views.push(view);
            this.viewById.set(node.id, view);
        }
    }

    private buildNodeBadges ()
    {
        for (const view of this.views)
        {
            view.badgeText = this.add.text(view.cx + NODE_R - 1, view.cy + NODE_R - 2, '', {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#f5c84c',
            }).setOrigin(0.5);
        }
    }

    private buildDetailDrawer ()
    {
        const dx = this.left + DRAWER_OFFSET_X;
        const dy = this.top + VP_OFFSET_Y;

        this.detailGfx = this.add.graphics();
        this.detailIcon = this.add.image(dx + 34, dy + 38, TextureKey.Items, 'campfire').setScale(2.1);

        this.detailTitle = this.add.text(dx + 66, dy + 14, '', {
            fontFamily: 'Georgia, Arial', fontSize: 15, fontStyle: 'bold', color: '#ffe599',
            wordWrap: { width: DRAWER_W - 76 },
        });
        this.detailRole = this.add.text(dx + 66, dy + 44, '', {
            fontFamily: 'Arial', fontSize: 11, fontStyle: 'bold', color: '#9aa8c4',
        });

        this.detailDesc = this.add.text(dx + 14, dy + 74, '', {
            fontFamily: 'Arial', fontSize: 11.5, color: '#dce2ee',
            wordWrap: { width: DRAWER_W - 28 }, lineSpacing: 3,
        });

        this.detailUnlocks = this.add.container(dx + 14, dy + 148);

        this.detailReqs = this.add.text(dx + 14, dy + 300, '', {
            fontFamily: 'Arial', fontSize: 11, color: '#b4bed4',
            wordWrap: { width: DRAWER_W - 28 }, lineSpacing: 2,
        });

        this.actionBtn = this.add.text(dx + DRAWER_W / 2, dy + 356, 'Unlock', {
            ...OVERLAY_TEXT, fontSize: 14, fontStyle: 'bold',
            backgroundColor: '#2e7d32', padding: { x: 22, y: 7 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        this.actionBtn.on('pointerover', () => this.actionBtn.setAlpha(0.92));
        this.actionBtn.on('pointerout', () => this.actionBtn.setAlpha(1));
        this.actionBtn.on('pointerdown', () => this.onPrimaryAction(this.selectedId));

        this.actionHint = this.add.text(dx + DRAWER_W / 2, dy + 384, '', {
            fontFamily: 'Arial', fontSize: 10.5, color: '#9ca7be',
        }).setOrigin(0.5);
    }

    /** Directional keyboard navigation: jump to the closest DAG node in the pressed direction. */
    private navigate (dx: number, dy: number)
    {
        const cur = SKILL_BY_ID[this.selectedId];
        let best: SkillNodeDef | null = null;
        let bestScore = Infinity;

        for (const cand of SKILL_NODES)
        {
            if (cand.id === cur.id) { continue; }
            const dcol = cand.col - cur.col;
            const drow = cand.row - cur.row;

            if (dx !== 0 && Math.sign(dcol) !== dx) { continue; }
            if (dy !== 0 && Math.sign(drow) !== dy) { continue; }

            const primary = dx !== 0 ? Math.abs(dcol) : Math.abs(drow);
            const cross = dx !== 0 ? Math.abs(drow) : Math.abs(dcol);
            const score = primary * 2.2 + cross * 3.1;
            if (score < bestScore)
            {
                bestScore = score;
                best = cand;
            }
        }

        if (best)
        {
            this.selectedId = best.id;
            this.hoveredId = null;
            sfx.play('select', 0.45);
            this.refresh();
        }
    }

    private onPrimaryAction (id: SkillId)
    {
        const node = SKILL_BY_ID[id];
        if (skills.has(node.id))
        {
            if (node.active && skills.activeSkillId !== node.active.id)
            {
                skills.equipActive(node.active.id);
                sfx.play('levelup', 0.55);
                this.refresh(`Equipped [V] Active Skill: ${node.name}`, '#ffe484');
            }
            else if (node.buffSkill && skills.activeBuffSkillId !== node.buffSkill)
            {
                skills.equipBuff(node.buffSkill);
                sfx.play('levelup', 0.55);
                this.refresh(`Equipped [B] Power Buff: ${BUFF_SKILLS[node.buffSkill].name}`, '#ffe484');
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

    private activeInspectId (): SkillId
    {
        return this.hoveredId ?? this.selectedId;
    }

    private refresh (feedback?: string, feedbackColor?: string)
    {
        const inspectId = this.activeInspectId();
        const inspectLocked = !skills.has(inspectId);
        const upstream = inspectLocked ? upstreamNodes(inspectId) : new Set<SkillId>();

        // Header SP readout
        const sp = skills.availablePoints;
        this.spValueText.setText(String(sp)).setColor(sp > 0 ? '#f5c84c' : '#8d96aa');
        const bonus = skills.bonusPoints;
        const bonusTxt = bonus > 0 ? ` · +${bonus} Bonus` : '';
        this.spSubText.setText(`Lv ${progress.level}${bonusTxt}  ·  ${skills.unlockedIds.length}/${SKILL_NODES.length} Unlocked`);

        const canRespec = skills.spentPoints > 0 && wallet.money >= RESPEC_COST;
        this.respecBtn.setAlpha(canRespec ? 1 : 0.42);

        this.drawEdges(inspectId, inspectLocked, upstream);
        this.drawNodes(inspectId, upstream);
        this.refreshDetail(SKILL_BY_ID[inspectId]);

        if (feedback)
        {
            this.statusText.setText(feedback).setColor(feedbackColor ?? '#ffe484');
        }
        else
        {
            this.statusText.setText('Hover: inspect  •  Click / Enter: unlock or equip [V]/[B]  •  Arrows: navigate  •  K / ESC: close')
                .setColor('#8d98b0');
        }
    }

    /** Draw directional DAG arrows between parent and child nodes. */
    private drawEdges (inspectId: SkillId, inspectLocked: boolean, upstream: Set<SkillId>)
    {
        const g = this.edgeGfx;
        g.clear();

        for (const child of SKILL_NODES)
        {
            const to = this.viewById.get(child.id)!;
            for (const parentId of child.requires)
            {
                const from = this.viewById.get(parentId)!;
                const dx = to.cx - from.cx;
                const dy = to.cy - from.cy;
                const dist = Math.hypot(dx, dy);
                if (dist < 1) { continue; }

                const ux = dx / dist;
                const uy = dy / dist;
                const startTrim = (from.node.shape === 'octagon' ? NODE_R + 3 : NODE_R + 2);
                const endTrim = (child.shape === 'octagon' ? NODE_R + 5 : NODE_R + 4);
                const x1 = from.cx + ux * startTrim;
                const y1 = from.cy + uy * startTrim;
                const x2 = to.cx - ux * endTrim;
                const y2 = to.cy - uy * endTrim;

                const parentUnlocked = skills.has(parentId);
                const childUnlocked = skills.has(child.id);
                const onUpstreamPath = inspectLocked
                    && (child.id === inspectId || upstream.has(child.id))
                    && upstream.has(parentId);

                let color = 0x52596e;
                let width = 1.6;
                let alpha = 0.72;

                if (parentUnlocked && childUnlocked)
                {
                    color = 0xf5c84c;
                    width = 2.6;
                    alpha = 0.96;
                }
                else if (parentUnlocked)
                {
                    color = 0xd9a838;
                    width = 2.2;
                    alpha = 0.88;
                }
                else if (onUpstreamPath)
                {
                    color = 0x5ce1ff;
                    width = 2.2;
                    alpha = 0.9;
                }

                const headLen = 6.5;
                const headHalfW = 3.8;
                const bx = x2 - ux * headLen;
                const by = y2 - uy * headLen;

                g.lineStyle(width, color, alpha);
                g.lineBetween(x1, y1, bx, by);

                // Crisp filled triangular arrowhead pointing directly into child
                g.fillStyle(color, alpha);
                g.fillTriangle(
                    x2, y2,
                    bx - uy * headHalfW, by + ux * headHalfW,
                    bx + uy * headHalfW, by - ux * headHalfW
                );
            }
        }
    }

    /** Draw each node's shape frame (square / circle / octagon + chevrons), icon tint, and rank badge. */
    private drawNodes (inspectId: SkillId, upstream: Set<SkillId>)
    {
        const g = this.nodeGfx;
        const bg = this.badgeGfx;
        g.clear();
        bg.clear();

        for (const view of this.views)
        {
            const { node, cx, cy } = view;
            const unlocked = skills.has(node.id);
            const canUnlock = !unlocked && skills.canUnlock(node.id).ok;
            const equippedV = !!node.active && skills.activeSkillId === node.active.id;
            const equippedB = !!node.buffSkill && skills.activeBuffSkillId === node.buffSkill;
            const equipped = equippedV || equippedB;
            const isSelected = node.id === this.selectedId;
            const isInspected = node.id === inspectId;
            const isUpstream = !unlocked && upstream.has(node.id);

            const fill = unlocked
                ? 0x262b1c
                : canUnlock
                ? 0x162921
                : isUpstream
                ? 0x172233
                : 0x151822;

            const border = equipped
                ? 0xffe478
                : unlocked
                ? 0xf5c84c
                : canUnlock
                ? 0x6de077
                : isUpstream
                ? 0x5ce1ff
                : 0x4f566b;

            const borderWidth = equipped ? 2.6 : unlocked ? 2.2 : canUnlock || isUpstream ? 2.0 : 1.5;

            // Soft golden aura halo behind unlocked or inspected nodes
            if (unlocked || isInspected || isSelected)
            {
                const haloColor = isInspected || isSelected ? 0xfff0b8 : 0xf5c84c;
                const haloAlpha = isInspected ? 0.34 : isSelected ? 0.28 : 0.18;
                this.fillNodeShape(g, node.shape, cx, cy, NODE_R + 4, haloColor, haloAlpha);
            }

            // Main body & bevel border
            this.fillNodeShape(g, node.shape, cx, cy, NODE_R, fill, 0.98);
            this.strokeNodeShape(g, node.shape, cx, cy, NODE_R, border, borderWidth, 1);

            // Inner dark rim inset for metallic depth
            this.strokeNodeShape(g, node.shape, cx, cy, NODE_R - 2.5, 0x090b10, 1, 0.7);

            // Signature WoW side chevron triangles ◀ ⬡ ▶ on octagon Buff & Apex Keystone nodes
            if (node.shape === 'octagon')
            {
                const chevColor = unlocked ? 0xf5c84c : canUnlock ? 0x8ce06c : isUpstream ? 0x5ce1ff : 0x5e657a;
                const chevAlpha = unlocked || canUnlock ? 0.95 : 0.75;
                g.fillStyle(chevColor, chevAlpha);
                // Left chevron ◀
                g.fillTriangle(cx - NODE_R - 7, cy, cx - NODE_R - 2, cy - 4.5, cx - NODE_R - 2, cy + 4.5);
                // Right chevron ▶
                g.fillTriangle(cx + NODE_R + 7, cy, cx + NODE_R + 2, cy - 4.5, cx + NODE_R + 2, cy + 4.5);
            }

            // Crisp selection / hover outer ring
            if (isSelected || isInspected)
            {
                this.strokeNodeShape(g, node.shape, cx, cy, NODE_R + 3, isSelected ? 0xffffff : 0xffe484, 1.8, 0.95);
            }

            // Icon state: vibrant full-color when unlocked/available, cool greyscale-tinted when locked
            if (unlocked)
            {
                view.icon.clearTint().setAlpha(1);
            }
            else if (canUnlock)
            {
                view.icon.clearTint().setAlpha(0.95);
            }
            else if (isUpstream)
            {
                view.icon.setTint(0x9cb4d6).setAlpha(0.75);
            }
            else
            {
                view.icon.setTint(0x6d7282).setAlpha(0.52);
            }

            // Bottom-right corner rank / active pill badge (matches WoW's crisp "1" / "2" pill)
            const bx = cx + NODE_R - 1;
            const by = cy + NODE_R - 2;
            const pillW = equipped ? 18 : 14;
            const pillH = 14;
            const pillFill = equipped ? 0x6b4b0e : unlocked ? 0x1b1e14 : 0x11141c;
            const pillBorder = equipped ? 0xffe066 : unlocked ? 0xf5c84c : canUnlock ? 0x6de077 : 0x4b5266;

            bg.fillStyle(pillFill, 0.98).fillRoundedRect(bx - pillW / 2, by - pillH / 2, pillW, pillH, 3);
            bg.lineStyle(1, pillBorder, 0.95).strokeRoundedRect(bx - pillW / 2, by - pillH / 2, pillW, pillH, 3);

            if (equippedV) { view.badgeText.setText('★V').setColor('#ffe57f'); }
            else if (equippedB) { view.badgeText.setText('★B').setColor('#ffe57f'); }
            else if (unlocked) { view.badgeText.setText(String(node.cost)).setColor('#f5c84c'); }
            else if (canUnlock) { view.badgeText.setText(String(node.cost)).setColor('#7dff8e'); }
            else { view.badgeText.setText(String(node.cost)).setColor('#798196'); }
        }
    }

    private fillNodeShape (g: GameObjects.Graphics, shape: NodeShape, cx: number, cy: number, r: number, color: number, alpha: number)
    {
        g.fillStyle(color, alpha);
        if (shape === 'circle')
        {
            g.fillCircle(cx, cy, r);
        }
        else if (shape === 'octagon')
        {
            g.fillPoints(this.octagonPoints(cx, cy, r + 1), true);
        }
        else
        {
            g.fillRoundedRect(cx - r, cy - r, r * 2, r * 2, 5);
        }
    }

    private strokeNodeShape (g: GameObjects.Graphics, shape: NodeShape, cx: number, cy: number, r: number, color: number, width: number, alpha: number)
    {
        g.lineStyle(width, color, alpha);
        if (shape === 'circle')
        {
            g.strokeCircle(cx, cy, r);
        }
        else if (shape === 'octagon')
        {
            g.strokePoints(this.octagonPoints(cx, cy, r + 1), true);
        }
        else
        {
            g.strokeRoundedRect(cx - r, cy - r, r * 2, r * 2, 5);
        }
    }

    private octagonPoints (cx: number, cy: number, r: number): PMath.Vector2[]
    {
        const c = r * 0.42;
        return [
            new PMath.Vector2(cx - c, cy - r),
            new PMath.Vector2(cx + c, cy - r),
            new PMath.Vector2(cx + r, cy - c),
            new PMath.Vector2(cx + r, cy + c),
            new PMath.Vector2(cx + c, cy + r),
            new PMath.Vector2(cx - c, cy + r),
            new PMath.Vector2(cx - r, cy + c),
            new PMath.Vector2(cx - r, cy - c),
        ];
    }

    /** Render the right-hand Detail Inspector Drawer for the currently hovered or selected node. */
    private refreshDetail (node: SkillNodeDef)
    {
        const dx = this.left + DRAWER_OFFSET_X;
        const dy = this.top + VP_OFFSET_Y;
        const branch = BRANCHES[node.branch];
        const unlocked = skills.has(node.id);
        const check = skills.canUnlock(node.id);
        const equippedV = !!node.active && skills.activeSkillId === node.active.id;
        const equippedB = !!node.buffSkill && skills.activeBuffSkillId === node.buffSkill;
        const buffMeta = node.buffSkill ? BUFF_SKILLS[node.buffSkill] : null;

        const g = this.detailGfx;
        g.clear();

        // Card container
        g.fillStyle(0x141822, 0.98).fillRoundedRect(dx, dy, DRAWER_W, DRAWER_H, 6);
        g.lineStyle(1.4, unlocked ? 0xcfa342 : 0x3b4661, 0.9).strokeRoundedRect(dx, dy, DRAWER_W, DRAWER_H, 6);

        // Header divider
        g.lineStyle(1, 0x2c3448, 0.85).lineBetween(dx + 12, dy + 66, dx + DRAWER_W - 12, dy + 66);

        // Matching shape icon socket in drawer header
        const iconCx = dx + 34;
        const iconCy = dy + 36;
        const socketBorder = unlocked ? 0xf5c84c : check.ok ? 0x6de077 : 0x566078;
        this.fillNodeShape(g, node.shape, iconCx, iconCy, 21, unlocked ? 0x262b1c : 0x1b202e, 1);
        this.strokeNodeShape(g, node.shape, iconCx, iconCy, 21, socketBorder, 2, 1);

        this.detailIcon.setPosition(iconCx, iconCy).setFrame(node.icon);
        if (unlocked || check.ok) { this.detailIcon.clearTint().setAlpha(1); }
        else { this.detailIcon.setTint(0x7c8294).setAlpha(0.75); }

        this.detailTitle.setText(node.name).setColor(unlocked ? '#ffe484' : branch.hex);

        const roleLabel = node.active
            ? `Active [V] · ${node.active.cooldownMs / 1000}s CD · ${node.cost} SP`
            : buffMeta
            ? `Power Buff [B] · ${buffMeta.durationMs / 1000}s · ${node.cost} SP`
            : node.shape === 'octagon'
            ? `Apex Keystone · ${node.cost} SP`
            : `${branch.name} · ${node.cost} SP`;
        this.detailRole.setText(roleLabel).setColor(node.active || buffMeta ? '#ffe484' : '#9aa8c4');

        this.detailDesc.setText(node.detail);

        // Populate unlocked items & ability showcase inside detailUnlocks container
        this.detailUnlocks.removeAll(true);
        const unlocks = node.unlocksItems ?? [];
        const hasToolTier = node.unlocksToolTier !== undefined;

        let uy = 0;
        const sectionTitle = unlocks.length > 0 || hasToolTier
            ? (unlocked ? 'UNLOCKED ITEMS & RECIPES' : 'UNLOCKS ITEMS & RECIPES')
            : node.active
            ? 'ACTIVE COMBAT SKILL [V]'
            : buffMeta
            ? 'POWER RELEASE AURA [B]'
            : 'KEYSTONE PASSIVE BONUS';

        this.detailUnlocks.add(this.add.text(0, uy, sectionTitle, {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: unlocked ? '#8ce06c' : '#e0c078',
        }));
        uy += 17;

        if (unlocks.length > 0)
        {
            const colW = Math.floor((DRAWER_W - 28) / 2);
            unlocks.forEach((itemId, idx) =>
            {
                const item = getItem(itemId);
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const ix = col * colW;
                const iy = uy + row * 24;

                const img = this.add.image(ix + 10, iy + 9, TextureKey.Items, itemId).setScale(1.15);
                if (!unlocked) { img.setAlpha(0.8); }
                const label = item?.name ?? itemId;
                const short = label.length > 14 ? `${label.slice(0, 13)}…` : label;
                const txt = this.add.text(ix + 23, iy + 2, short, {
                    fontFamily: 'Arial', fontSize: 11, color: unlocked ? '#eef4e8' : '#c7d0e0',
                });
                this.detailUnlocks.add([img, txt]);
            });
            uy += Math.ceil(unlocks.length / 2) * 24 + 4;
        }

        if (hasToolTier && node.unlocksToolTier)
        {
            const tierTxt = this.add.text(0, uy, TOOL_TIER_LABELS[node.unlocksToolTier], {
                fontFamily: 'Arial', fontSize: 11, fontStyle: 'bold', color: '#ffe066',
            });
            this.detailUnlocks.add(tierTxt);
            uy += 20;
        }

        if (node.active)
        {
            const box = this.add.text(0, uy, `Key [V] · ${node.active.label}\nCooldown: ${node.active.cooldownMs / 1000}s   Energy: ${node.active.energyCost}`, {
                fontFamily: 'Arial', fontSize: 11, color: '#9cebff', lineSpacing: 3,
            });
            this.detailUnlocks.add(box);
            uy += 34;
        }

        if (buffMeta)
        {
            const box = this.add.text(0, uy, `Key [B] · ${buffMeta.name} (${buffMeta.durationMs / 1000}s / ${buffMeta.cooldownMs / 1000}s CD)\n${buffMeta.summary}`, {
                fontFamily: 'Arial', fontSize: 10.5, color: buffMeta.hex,
                wordWrap: { width: DRAWER_W - 28 }, lineSpacing: 2,
            });
            this.detailUnlocks.add(box);
        }

        if (unlocks.length === 0 && !hasToolTier && !node.active && !buffMeta)
        {
            const box = this.add.text(0, uy, node.summary, {
                fontFamily: 'Arial', fontSize: 11.5, color: '#ffe484',
                wordWrap: { width: DRAWER_W - 28 }, lineSpacing: 3,
            });
            this.detailUnlocks.add(box);
        }

        // Prerequisites readout
        g.lineStyle(1, 0x2c3448, 0.85).lineBetween(dx + 12, dy + 292, dx + DRAWER_W - 12, dy + 292);
        if (node.requires.length === 0)
        {
            this.detailReqs.setText('★ Root Node — Unlocked from Level 1').setColor('#8ce06c');
        }
        else
        {
            const parentLabels = node.requires.map(pid => `${SKILL_BY_ID[pid].name} ${skills.has(pid) ? '✓' : '🔒'}`);
            const anyMet = node.requires.some(pid => skills.has(pid));
            const prefix = node.requires.length > 1 ? 'Req ANY: ' : 'Requires: ';
            this.detailReqs.setText(`${prefix}${parentLabels.join('  or  ')}`)
                .setColor(anyMet ? '#8ce06c' : '#ff9e8a');
        }

        // Primary action button (operates on selectedId; if hovering another node, still displays its status)
        if (equippedV)
        {
            this.actionBtn.setText('★ Active [V]').setBackgroundColor('#855e14').setColor('#ffe57f');
            this.actionHint.setText('Press [V] in world to cast').setColor('#ffe484');
        }
        else if (equippedB)
        {
            this.actionBtn.setText('★ Active [B]').setBackgroundColor('#855e14').setColor('#ffe57f');
            this.actionHint.setText('Press [B] in world to unleash').setColor('#ffe484');
        }
        else if (unlocked && node.active)
        {
            this.actionBtn.setText('Equip to [V]').setBackgroundColor('#1f6975').setColor('#ffffff');
            this.actionHint.setText('Click or Enter to bind [V]').setColor('#8ce8f0');
        }
        else if (unlocked && node.buffSkill)
        {
            this.actionBtn.setText('Equip to [B]').setBackgroundColor('#66367a').setColor('#ffffff');
            this.actionHint.setText('Click or Enter to bind [B]').setColor('#e6b8ff');
        }
        else if (unlocked)
        {
            this.actionBtn.setText('✓ Unlocked').setBackgroundColor('#244f2c').setColor('#9ef0b0');
            this.actionHint.setText('All items & bonuses active').setColor('#8ce06c');
        }
        else if (check.ok)
        {
            this.actionBtn.setText(`Unlock (${node.cost} SP)`).setBackgroundColor('#2e7d32').setColor('#ffffff');
            this.actionHint.setText('Click node again or press Enter').setColor('#b8f0b8');
        }
        else
        {
            this.actionBtn.setText(`Locked (${node.cost} SP)`).setBackgroundColor('#33282b').setColor('#b5a3a6');
            this.actionHint.setText(check.reason ?? '').setColor('#ff9e8a');
        }
    }
}
