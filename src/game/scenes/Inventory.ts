import { GameObjects, Input } from 'phaser';
import { sfx } from '../audio/sfx';
import { CHEST_SIZE, HOTBAR_KEYS, HOTBAR_SIZE, INVENTORY_SIZE, SceneKey, TextureKey } from '../config';
import { standFrame } from '../entities/playerSprite';
import { getItem } from '../items/items';
import { clock } from '../state/clock';
import { canDiscard, slotFor, takeStack, type Container, type Slot } from '../state/containers';
import { energy } from '../state/energy';
import { equipment, getGear, type EquipSlot } from '../state/equipment';
import { health } from '../state/health';
import { hotbar } from '../state/hotbar';
import { PET_DEFS, pets } from '../state/pets';
import { placed } from '../state/placed';
import { progress } from '../state/progress';
import { seasonFor } from '../state/seasons';
import { skills } from '../state/skills';
import { storage } from '../state/storage';
import { wallet } from '../state/wallet';
import type { Game } from './Game';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const SIZE = 46;
const GAP = 4;
const GRID_WIDTH = HOTBAR_SIZE * SIZE + (HOTBAR_SIZE - 1) * GAP;
const GRID_HEIGHT = 3 * SIZE + 2 * GAP;
const TRASH_SIZE = 54;

export interface InventoryData
{
    /** Set when opened from a chest or storage box: where it stands. */
    chest?: { map: string; x: number; y: number };
}

type Side = 'bag' | 'chest';

interface SlotRef
{
    side: Side;
    index: number;
}

interface Rect
{
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * The backpack (I), and the two-way view of a chest or storage box. Click a stack then a destination to move it;
 * right-click (or shift-click) sends it straight to the other side; click the trash slot to delete it, or click
 * outside the panel to drop it onto the ground.
 */
export class Inventory extends Overlay
{
    private chest: Container | null = null;
    private held: SlotRef | null = null;
    private title = 'CHEST';
    private frames: GameObjects.Graphics;
    private trashGfx: GameObjects.Graphics;
    private trashLabel: GameObjects.Text;
    private trashHover = false;
    private panelRect: Rect = { left: 0, top: 0, width: 0, height: 0 };
    private trashRect: Rect = { left: 0, top: 0, width: 0, height: 0 };
    private cells: (SlotRef & { x: number; y: number; icon: GameObjects.Image; count: GameObjects.Text; lock: GameObjects.Text })[] = [];
    private equipGfx: GameObjects.Graphics | null = null;
    private equipSlots: { slot: EquipSlot; x: number; y: number; icon: GameObjects.Image; emptyMark: GameObjects.Text }[] = [];
    private equipSummary: GameObjects.Text | null = null;
    private cursorIcon: GameObjects.Image;
    private cursorCount: GameObjects.Text;
    private hint: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Inventory);
    }

    init (data: InventoryData)
    {
        const at = data?.chest;
        // A chest the player put down, otherwise a storage box that is part of the map.
        this.chest = at ? placed.at(at.map, at.x, at.y)?.contents ?? storage.at(at.map, at.x, at.y) : null;
        this.title = at && placed.at(at.map, at.x, at.y) ? 'CHEST' : 'STORAGE BOX';
        this.held = null;
        this.trashHover = false;
        this.cells = [];
        this.equipGfx = null;
        this.equipSlots = [];
        this.equipSummary = null;
    }

    create ()
    {
        const width = GRID_WIDTH + 40;
        const height = this.chest ? 2 * GRID_HEIGHT + 150 : GRID_HEIGHT + 238;
        const { left, top } = this.panel(this.chest ? this.title : 'BACKPACK', width, height, { tabs: !this.chest });
        this.panelRect = { left, top, width, height };

        const x0 = left + 20;
        let y = top + 56;

        this.frames = this.add.graphics();

        if (this.chest)
        {
            this.grid('chest', CHEST_SIZE, x0, y);
            y += GRID_HEIGHT + 30;
            this.add.text(x0, y - 22, 'Backpack (top row is the hotbar)', { ...OVERLAY_TEXT, fontSize: 13, color: '#e6c59c' });
        }
        this.grid('bag', INVENTORY_SIZE, x0, y);

        if (!this.chest)
        {
            this.drawFarmerCard(x0, y + GRID_HEIGHT + 18, GRID_WIDTH);
        }

        this.buildTrashSlot(left + width + 12, y + GRID_HEIGHT - TRASH_SIZE);

        this.cursorIcon = this.add.image(0, 0, TextureKey.Items).setScale(2).setAlpha(0.9).setDepth(50).setVisible(false);
        this.cursorCount = this.add.text(0, 0, '', {
            ...OVERLAY_TEXT, fontSize: 13, stroke: '#000000', strokeThickness: 3
        }).setOrigin(1, 1).setDepth(51).setVisible(false);

        this.hint = this.add.text(left + width / 2, top + height - 18, '', { ...OVERLAY_TEXT, fontSize: 12, color: '#e6d2b8' })
            .setOrigin(0.5);

        this.input.on('pointermove', (pointer: Input.Pointer) => this.positionCursor(pointer.x, pointer.y));
        this.input.on('pointerdown', (pointer: Input.Pointer, over: GameObjects.GameObject[]) =>
        {
            if (over.length > 0 || !this.held) { return; }
            if (!this.inRect(pointer.x, pointer.y, this.panelRect) && !this.inRect(pointer.x, pointer.y, this.trashRect))
            {
                this.dropHeld();
            }
        });

        this.closeOnKey(this.chest ? 'e' : 'i');
        this.describe(null);
        this.refresh();
    }

    /** Stardew-style lower farmer summary card: wooden divider, sky/meadow portrait, funds, level & season date. */
    private drawFarmerCard (x: number, y: number, w: number)
    {
        const h = 122;
        const g = this.add.graphics();

        // Warm wooden divider & parchment card
        g.fillStyle(0xc9823c, 1).fillRect(x - 16, y - 8, w + 32, 4);
        g.fillStyle(0x5a2f12, 1).fillRoundedRect(x - 2, y, w + 4, h + 4, 7);
        g.fillStyle(0xb97b42, 1).fillRoundedRect(x, y + 2, w, h, 6);
        g.fillStyle(0xf6d49b, 1).fillRoundedRect(x + 2, y + 4, w - 4, h - 4, 4);

        // Portrait frame with sunny sky & grass meadow behind the player sprite
        const px = x + 16;
        const py = y + 14;
        const pw = 74;
        const ph = 82;
        g.fillStyle(0x5a2f12, 1).fillRoundedRect(px - 3, py - 3, pw + 6, ph + 6, 5);
        g.fillStyle(0xd68c45, 1).fillRoundedRect(px - 1, py - 1, pw + 2, ph + 2, 4);
        g.fillStyle(0x7ac5f4, 1).fillRect(px, py, pw, 50);
        g.fillStyle(0x59a84a, 1).fillRect(px, py + 50, pw, ph - 50);
        g.fillStyle(0x74c25e, 1).fillRect(px, py + 50, pw, 6);

        this.add.image(px + pw / 2, py + ph / 2 + 4, TextureKey.Player, standFrame('down')).setScale(2.15);
        this.add.text(px + pw / 2, py + ph + 10, `Farmer  Lv ${progress.level}`, {
            fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: '#4a220c',
        }).setOrigin(0.5);

        // Equipment slots (Boots & Ring) beside the portrait
        this.equipGfx = this.add.graphics();
        const defs: { slot: EquipSlot; label: string; glyph: string; sx: number }[] = [
            { slot: 'boots', label: 'BOOTS', glyph: 'B', sx: x + 108 },
            { slot: 'ring',  label: 'RING',  glyph: 'R', sx: x + 168 },
        ];
        const sy = y + 16;
        for (const def of defs)
        {
            const zone = this.add.zone(def.sx, sy, 48, 48).setOrigin(0).setInteractive({ useHandCursor: true });
            zone.on('pointerdown', () => this.clickEquip(def.slot));
            zone.on('pointerover', () => this.describeEquip(def.slot));
            zone.on('pointerout', () => { if (!this.trashHover) { this.describe(null); } });

            const emptyMark = this.add.text(def.sx + 24, sy + 24, def.glyph, {
                fontFamily: 'Arial', fontSize: 18, fontStyle: 'bold', color: '#c49a6c',
            }).setOrigin(0.5);
            const icon = this.add.image(def.sx + 24, sy + 24, TextureKey.Items).setScale(2).setVisible(false);
            this.add.text(def.sx + 24, sy + 52, def.label, {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#5c3317',
            }).setOrigin(0.5, 0);

            this.equipSlots.push({ slot: def.slot, x: def.sx, y: sy, icon, emptyMark });
        }

        this.equipSummary = this.add.text(x + 108, y + 84, '', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#3b5c22',
            wordWrap: { width: 130 }, lineSpacing: 2,
        });

        // Subtle divider before farm ledger
        g.fillStyle(0xd6a76c, 1).fillRect(x + 230, y + 14, 2, h - 24);

        // Middle Stardew-style farm ledger
        const tx = x + 242;
        const season = seasonFor(clock.day);
        this.add.text(tx, y + 16, 'Meadow Farm', {
            fontFamily: 'Arial', fontSize: 17, fontStyle: 'bold', color: '#4a220c',
        });
        this.add.text(tx, y + 42, `Funds:  ${wallet.money}g`, {
            fontFamily: 'Arial', fontSize: 14, fontStyle: 'bold', color: '#7a1f16',
        });
        this.add.text(tx, y + 66, `HP ${health.value}/${health.max}  •  EN ${energy.value}/${energy.max}`, {
            fontFamily: 'Arial', fontSize: 12, color: '#5c3317',
        });
        this.add.text(tx, y + 90, `Day ${season.dayOfSeason} of ${season.name}, Yr ${season.year}`, {
            fontFamily: 'Arial', fontSize: 13, fontStyle: 'bold', color: '#5c3317',
        });

        // Right-hand clickable Companion Pet summary card inside [I] Backpack
        const petX = x + w - 154;
        const petY = y + 12;
        const petW = 142;
        const petH = 98;
        g.fillStyle(0xd6a76c, 1).fillRect(petX - 10, y + 14, 2, h - 24);
        g.fillStyle(0x5a2f12, 1).fillRoundedRect(petX - 2, petY - 2, petW + 4, petH + 4, 6);
        g.fillStyle(0xe5b878, 1).fillRoundedRect(petX, petY, petW, petH, 5);

        const activeId = pets.activeId;
        const petCenter = petX + petW / 2;
        if (activeId)
        {
            const def = PET_DEFS[activeId];
            const st = pets.statsOf(activeId);
            const hp = pets.hpOf(activeId);
            const respawnMs = pets.respawnRemainingMs(activeId);
            const pct = Math.max(0, Math.min(1, hp / st.maxHp));

            g.fillStyle(0x522a11, 1).fillRoundedRect(petX + 8, petY + 8, 38, 34, 4);
            g.fillStyle(activeId === 'bird' ? 0x6cb5f0 : 0x6cb35c, 1).fillRoundedRect(petX + 9, petY + 9, 36, 32, 3);
            this.add.image(petX + 27, petY + 26, TextureKey.Pets, respawnMs > 0 ? `${activeId}_sleep` : `${activeId}_a`)
                .setScale(1.15);

            this.add.text(petX + 52, petY + 9, def.name.split(' ')[1] ?? def.name, {
                fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: '#4a220c',
            });
            this.add.text(petX + 52, petY + 25, `Lv ${st.level} • ATK ${st.attack}`, {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#7a4318',
            });

            // HP bar
            const barX = petX + 8;
            const barY = petY + 50;
            const barW = petW - 16;
            g.fillStyle(0x3a2010, 1).fillRoundedRect(barX - 1, barY - 1, barW + 2, 10, 3);
            if (pct > 0)
            {
                g.fillStyle(pct > 0.35 ? 0x4db848 : 0xd9432f, 1).fillRect(barX, barY, Math.round(barW * pct), 8);
            }
            const sub = respawnMs > 0
                ? `Resting on Bed (${Math.ceil(respawnMs / 1000)}s)`
                : `HP ${hp}/${st.maxHp}  •  [R] Skill`;
            this.add.text(petCenter, petY + 67, sub, {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: respawnMs > 0 ? '#a8261a' : '#335c24',
            }).setOrigin(0.5, 0);
        }
        else
        {
            const ownedAny = pets.owned.length > 0;
            this.add.image(petCenter, petY + 28, ownedAny ? TextureKey.Pets : TextureKey.Furniture, ownedAny ? `${pets.owned[0]}_sleep` : 'pet_bed')
                .setScale(ownedAny ? 1.4 : 1.5);
            this.add.text(petCenter, petY + 52, ownedAny ? 'Pet Resting' : 'No Pet Yet', {
                fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: '#4a220c',
            }).setOrigin(0.5, 0);
            this.add.text(petCenter, petY + 67, ownedAny ? 'Click to call' : 'First Pet FREE!', {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#2b6b33',
            }).setOrigin(0.5, 0);
        }

        const petBtn = this.add.text(petCenter, petY + petH - 11, 'Manage Pets ▸', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#fff6e8',
            backgroundColor: '#6b3b19', padding: { x: 8, y: 2 },
        }).setOrigin(0.5);

        const petHit = this.add.zone(petCenter, petY + petH / 2, petW, petH).setInteractive({ useHandCursor: true });
        petHit.on('pointerover', () => petBtn.setColor('#ffe066'));
        petHit.on('pointerout', () => petBtn.setColor('#fff6e8'));
        petHit.on('pointerdown', () =>
        {
            sfx.play('select');
            this.scene.launch(SceneKey.Pets);
            this.scene.stop(SceneKey.Inventory);
        });
    }

    private grid (side: Side, size: number, x0: number, y0: number)
    {
        for (let index = 0; index < size; index++)
        {
            const x = x0 + (index % HOTBAR_SIZE) * (SIZE + GAP);
            const y = y0 + Math.floor(index / HOTBAR_SIZE) * (SIZE + GAP) + (side === 'bag' && index >= HOTBAR_SIZE ? 6 : 0);

            const zone = this.add.zone(x, y, SIZE, SIZE).setOrigin(0).setInteractive({ useHandCursor: true });
            zone.on('pointerdown', (pointer: Input.Pointer) =>
            {
                const event = pointer.event as MouseEvent;
                this.click({ side, index }, pointer.rightButtonDown() || event.shiftKey);
            });
            zone.on('pointerover', () => this.describe({ side, index }));
            zone.on('pointerout', () => { if (!this.trashHover) { this.describe(null); } });

            const icon = this.add.image(x + SIZE / 2, y + SIZE / 2, TextureKey.Items).setScale(2).setVisible(false);
            if (side === 'bag' && index < HOTBAR_SIZE)
            {
                this.add.text(x + 3, y + 1, HOTBAR_KEYS[index], {
                    fontFamily: 'Arial', fontSize: 9, fontStyle: 'bold', color: '#7a451c',
                });
            }
            const count = this.add.text(x + SIZE - 3, y + SIZE - 1, '', {
                ...OVERLAY_TEXT, fontSize: 13, stroke: '#000000', strokeThickness: 3
            }).setOrigin(1, 1);
            const lock = this.add.text(x + SIZE - 2, y + 1, '🔒', {
                fontFamily: 'Arial', fontSize: 11,
            }).setOrigin(1, 0).setVisible(false);

            this.cells.push({ side, index, x, y, icon, count, lock });
        }
    }

    private buildTrashSlot (x: number, y: number)
    {
        this.trashRect = { left: x, top: y, width: TRASH_SIZE, height: TRASH_SIZE };
        this.trashGfx = this.add.graphics();
        this.trashLabel = this.add.text(x + TRASH_SIZE / 2, y + TRASH_SIZE + 8, 'TRASH', {
            ...OVERLAY_TEXT, fontSize: 11, color: '#9aa0b8'
        }).setOrigin(0.5, 0);

        const zone = this.add.zone(x, y, TRASH_SIZE, TRASH_SIZE).setOrigin(0).setInteractive({ useHandCursor: true });
        zone.on('pointerover', () =>
        {
            this.trashHover = true;
            this.drawTrash();
            this.describeTrash();
        });
        zone.on('pointerout', () =>
        {
            this.trashHover = false;
            this.drawTrash();
            this.describe(null);
        });
        zone.on('pointerdown', () => this.trashHeld());
    }

    private drawTrash ()
    {
        const { left: x, top: y, width: w, height: h } = this.trashRect;
        const heldSlot = this.held ? this.slot(this.held) : null;
        const armed = !!heldSlot && canDiscard(heldSlot.id);
        const blocked = !!heldSlot && !canDiscard(heldSlot.id);
        const hot = this.trashHover && armed;

        this.trashGfx.clear();
        this.trashGfx.fillStyle(0x5a2f12, 1).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 9);
        this.trashGfx.fillStyle(hot ? 0x6e2424 : 0xd68c45, 1).fillRoundedRect(x, y, w, h, 7);
        this.trashGfx.fillStyle(hot ? 0x4d191d : 0xf6d49b, 1).fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 5);
        this.trashGfx.lineStyle(2, hot ? 0xff6b6b : armed ? 0xc0504d : blocked && this.trashHover ? 0x7c451c : 0xb97b42, 1);
        this.trashGfx.strokeRoundedRect(x + 3, y + 3, w - 6, h - 6, 5);

        // Simple trash can silhouette: lid lifts slightly when hovering with a discardable stack.
        const cx = x + w / 2;
        const cy = y + h / 2 + 2;
        const ink = hot ? 0xff9494 : armed ? 0xa82a2a : 0x5c3317;
        const lift = hot ? 4 : 0;

        this.trashGfx.fillStyle(ink, 1);
        // Handle and lid
        this.trashGfx.fillRect(cx - 4, cy - 15 - lift, 8, 2);
        this.trashGfx.fillRect(cx - 11, cy - 12 - lift, 22, 3);
        // Bin body
        this.trashGfx.lineStyle(2, ink, 1);
        this.trashGfx.strokeRoundedRect(cx - 9, cy - 7, 18, 20, 2);
        // Vertical ribs
        this.trashGfx.lineBetween(cx - 4, cy - 3, cx - 4, cy + 9);
        this.trashGfx.lineBetween(cx, cy - 3, cx, cy + 9);
        this.trashGfx.lineBetween(cx + 4, cy - 3, cx + 4, cy + 9);

        this.trashLabel.setColor(hot ? '#ff8585' : armed ? '#e08a8a' : '#9aa0b8');
    }

    private slot ({ side, index }: SlotRef): Readonly<Slot> | null
    {
        return (side === 'chest' ? this.chest![index] : hotbar.slots[index]) ?? null;
    }

    private takeSlot ({ side, index }: SlotRef): Slot | null
    {
        return side === 'chest' ? takeStack(this.chest!, index) : hotbar.takeAt(index);
    }

    private click (ref: SlotRef, quick: boolean)
    {
        if (quick)
        {
            this.held = null;
            const slot = this.slot(ref);
            if (!this.chest && ref.side === 'bag' && slot && getGear(slot.id))
            {
                this.equipFromBag(ref.index);
                return;
            }
            this.sendAcross(ref);
        }
        else if (!this.held)
        {
            if (this.slot(ref)) { this.held = ref; }
        }
        else
        {
            this.move(this.held, ref);
            this.held = null;
        }

        sfx.play('select');
        this.refresh();
        this.describe(ref);
    }

    /** Equip a gear item from a bag slot, swapping any previously worn gear back into the backpack. */
    private equipFromBag (index: number)
    {
        const slot = hotbar.slots[index];
        if (!slot) { return; }
        const gear = getGear(slot.id);
        if (!gear) { return; }

        const gate = skills.gateReason(slot.id);
        if (gate)
        {
            sfx.play('deny');
            this.hint.setText(gate);
            return;
        }

        const previous = equipment.get(gear.slot);
        if (slot.count > 1 && previous && !hotbar.canAdd(previous))
        {
            sfx.play('deny');
            this.hint.setText('Backpack full');
            return;
        }

        if (slot.count === 1) { hotbar.takeAt(index); }
        else { hotbar.remove(slot.id, 1); }

        equipment.equip(slot.id);
        if (previous) { hotbar.add(previous, 1); }

        sfx.play('select');
        this.refresh();
        const item = getItem(slot.id);
        this.hint.setText(`Equipped ${item?.name ?? slot.id}  —  ${gear.summary}`);
    }

    /** Clicking the Boots or Ring slot: equip a held piece, or unequip the worn piece back to bag. */
    private clickEquip (slot: EquipSlot)
    {
        if (this.held)
        {
            const heldSlot = this.slot(this.held);
            const gear = heldSlot ? getGear(heldSlot.id) : undefined;
            if (this.held.side === 'bag' && heldSlot && gear?.slot === slot)
            {
                const index = this.held.index;
                this.held = null;
                this.equipFromBag(index);
                return;
            }
            sfx.play('deny');
            this.hint.setText(`Only ${slot === 'boots' ? 'Boots' : 'Rings'} can be worn here`);
            return;
        }

        const worn = equipment.get(slot);
        if (!worn)
        {
            this.describeEquip(slot);
            return;
        }
        if (!hotbar.canAdd(worn))
        {
            sfx.play('deny');
            this.hint.setText('Backpack full');
            return;
        }

        equipment.unequip(slot);
        hotbar.add(worn, 1);
        sfx.play('select');
        this.refresh();
        const item = getItem(worn);
        this.hint.setText(`Unequipped ${item?.name ?? worn}`);
    }

    private describeEquip (slot: EquipSlot)
    {
        const worn = equipment.get(slot);
        if (!worn)
        {
            this.hint.setText(`Empty ${slot === 'boots' ? 'Boots' : 'Ring'} slot  —  right-click gear in bag or drag it here`);
            return;
        }
        const item = getItem(worn);
        const gear = getGear(worn);
        this.hint.setText(`${item?.name ?? worn}  —  ${gear?.summary ?? ''}  (Click to unequip)`);
    }

    private drawEquipSlots ()
    {
        if (!this.equipGfx) { return; }
        const heldSlot = this.held?.side === 'bag' ? this.slot(this.held) : null;
        const heldGear = heldSlot ? getGear(heldSlot.id) : undefined;

        this.equipGfx.clear();
        for (const view of this.equipSlots)
        {
            const worn = equipment.get(view.slot);
            const accepts = heldGear?.slot === view.slot;
            this.equipGfx.fillStyle(worn ? 0xffe4aa : 0xebc28b, 1);
            this.equipGfx.fillRoundedRect(view.x, view.y, 48, 48, 6);
            this.equipGfx.lineStyle(accepts ? 3 : worn ? 2.5 : 1.5, accepts ? 0x2d8cff : worn ? 0x9c5a18 : 0xb97b42, 1);
            this.equipGfx.strokeRoundedRect(view.x, view.y, 48, 48, 6);

            view.icon.setVisible(!!worn);
            view.emptyMark.setVisible(!worn);
            if (worn) { view.icon.setFrame(worn); }
        }

        if (this.equipSummary)
        {
            const parts: string[] = [];
            if (equipment.defenseBonus > 0) { parts.push(`+${equipment.defenseBonus} DEF`); }
            if (equipment.speedFactor > 1) { parts.push(`+${Math.round((equipment.speedFactor - 1) * 100)}% SPD`); }
            if (equipment.attackFactor > 1) { parts.push(`+${Math.round((equipment.attackFactor - 1) * 100)}% ATK`); }
            if (equipment.luckBonus > 0) { parts.push(`+${Math.round(equipment.luckBonus * 100)}% LUCK`); }
            if (equipment.glowRadius > 0) { parts.push('Glow'); }
            this.equipSummary
                .setText(parts.length > 0 ? parts.join(' · ') : 'No gear equipped')
                .setColor(parts.length > 0 ? '#2e5e1e' : '#8a623c');
        }
    }

    private trashHeld ()
    {
        if (!this.held)
        {
            this.describeTrash();
            return;
        }

        const slot = this.slot(this.held);
        if (!slot)
        {
            this.held = null;
            this.refresh();
            return;
        }

        const item = getItem(slot.id);
        if (!canDiscard(slot.id))
        {
            sfx.play('deny');
            this.hint.setText(`Can't delete ${item?.name ?? slot.id}`);
            return;
        }

        this.takeSlot(this.held);
        this.held = null;
        sfx.play('ship');
        this.refresh();
        const qty = slot.count > 1 ? ` x${slot.count}` : '';
        this.hint.setText(`Deleted ${item?.name ?? slot.id}${qty}`);
    }

    private dropHeld ()
    {
        if (!this.held) { return; }

        const slot = this.slot(this.held);
        if (!slot)
        {
            this.held = null;
            this.refresh();
            return;
        }

        const item = getItem(slot.id);
        if (!canDiscard(slot.id))
        {
            sfx.play('deny');
            this.hint.setText(`Can't drop ${item?.name ?? slot.id}`);
            return;
        }

        const taken = this.takeSlot(this.held);
        this.held = null;
        if (taken)
        {
            (this.scene.get(SceneKey.Game) as Game).dropItem(taken);
            sfx.play('select');
            const qty = taken.count > 1 ? ` x${taken.count}` : '';
            this.hint.setText(`Dropped ${item?.name ?? taken.id}${qty}`);
        }
        this.refresh();
    }

    private move (from: SlotRef, to: SlotRef)
    {
        if (from.side === 'bag' && to.side === 'bag') { hotbar.move(from.index, to.index); }
        else if (from.side === 'bag') { hotbar.move(from.index, to.index, this.chest!, 'toChest'); }
        else if (to.side === 'bag') { hotbar.move(from.index, to.index, this.chest!, 'fromChest'); }
        else
        {
            const chest = this.chest!;
            [chest[from.index], chest[to.index]] = [chest[to.index], chest[from.index]];
        }
    }

    /** Chest open: bag <-> chest. Otherwise: hotbar <-> backpack. */
    private sendAcross (ref: SlotRef)
    {
        const slot = this.slot(ref);
        if (!slot) { return; }

        if (this.chest)
        {
            const target: Side = ref.side === 'bag' ? 'chest' : 'bag';
            const index = slotFor(target === 'chest' ? this.chest : [...hotbar.slots], slot.id);
            if (index >= 0) { this.move(ref, { side: target, index }); }
            return;
        }

        const [start, end] = ref.index < HOTBAR_SIZE ? [HOTBAR_SIZE, INVENTORY_SIZE] : [0, HOTBAR_SIZE];
        const index = slotFor(hotbar.slots.slice(start, end), slot.id);
        if (index >= 0) { hotbar.move(ref.index, start + index); }
    }

    /** Name of the stack under the pointer, else how to use the screen. */
    private describe (ref: SlotRef | null)
    {
        const slot = ref ? this.slot(ref) : null;
        const item = slot ? getItem(slot.id) : undefined;
        const gear = item ? getGear(item.id) : undefined;
        const req = item ? skills.requiredSkillFor(item.id) : null;
        const lockedNote = req && !skills.has(req.id) ? `  ·  🔒 Req Skill: ${req.name} ([K])` : '';
        const worth = gear
            ? `  —  ${gear.summary}  (Right-click to equip)`
            : item?.sellPrice
            ? `  —  sells for ${item.sellPrice}g`
            : '';

        this.hint.setText(item
            ? `${item.name}${worth}${lockedNote}`
            : 'Click: move  •  Right-click: send across / equip gear  •  Trash: delete  •  Click outside: drop');
    }

    private describeTrash ()
    {
        const heldSlot = this.held ? this.slot(this.held) : null;
        if (!heldSlot)
        {
            this.hint.setText('Trash: click an item, then click here to delete it');
            return;
        }
        const item = getItem(heldSlot.id);
        const qty = heldSlot.count > 1 ? ` x${heldSlot.count}` : '';
        this.hint.setText(canDiscard(heldSlot.id)
            ? `Click to delete ${item?.name ?? heldSlot.id}${qty}`
            : `Can't delete ${item?.name ?? heldSlot.id}`);
    }

    private positionCursor (x: number, y: number)
    {
        this.cursorIcon.setPosition(x, y);
        this.cursorCount.setPosition(x + 18, y + 18);
    }

    private inRect (x: number, y: number, r: Rect): boolean
    {
        return x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height;
    }

    private refresh ()
    {
        this.frames.clear();

        for (const cell of this.cells)
        {
            const slot = this.slot(cell);
            const held = this.held?.side === cell.side && this.held.index === cell.index;
            const selected = cell.side === 'bag' && cell.index === hotbar.selected;

            this.frames.fillStyle(cell.side === 'bag' && cell.index < HOTBAR_SIZE ? 0xf6d49b : 0xebc28b, 1);
            this.frames.fillRoundedRect(cell.x, cell.y, SIZE, SIZE, 5);
            this.frames.lineStyle(held ? 3 : selected ? 3 : 1.5, held ? 0x2d8cff : selected ? 0xd93829 : 0xb97b42, 1);
            this.frames.strokeRoundedRect(cell.x, cell.y, SIZE, SIZE, 5);

            const locked = !!slot && !skills.canUseItem(slot.id);
            cell.icon.setVisible(!!slot).setAlpha(held ? 0.35 : locked ? 0.58 : 1);
            if (slot) { cell.icon.setFrame(slot.id); }
            cell.count.setText(slot && getItem(slot.id)?.kind !== 'tool' ? String(slot.count) : '').setAlpha(held ? 0.35 : 1);
            cell.lock.setVisible(locked && !held);
        }

        const heldSlot = this.held ? this.slot(this.held) : null;
        if (heldSlot)
        {
            this.cursorIcon.setFrame(heldSlot.id).setVisible(true);
            const showCount = getItem(heldSlot.id)?.kind !== 'tool';
            this.cursorCount.setText(showCount ? String(heldSlot.count) : '').setVisible(showCount);
            this.positionCursor(this.input.activePointer.x, this.input.activePointer.y);
        }
        else
        {
            this.cursorIcon.setVisible(false);
            this.cursorCount.setVisible(false);
        }

        this.drawEquipSlots();
        this.drawTrash();
    }
}
