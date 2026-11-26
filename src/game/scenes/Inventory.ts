import { GameObjects, Input } from 'phaser';
import { sfx } from '../audio/sfx';
import { CHEST_SIZE, HOTBAR_SIZE, INVENTORY_SIZE, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { slotFor, type Container, type Slot } from '../state/containers';
import { hotbar } from '../state/hotbar';
import { placed } from '../state/placed';
import { storage } from '../state/storage';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const SIZE = 46;
const GAP = 4;
const GRID_WIDTH = HOTBAR_SIZE * SIZE + (HOTBAR_SIZE - 1) * GAP;
const GRID_HEIGHT = 3 * SIZE + 2 * GAP;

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

/**
 * The backpack (I), and the two-way view of a chest. Click a stack then a destination to move it;
 * right-click (or shift-click) sends it straight to the other side.
 */
export class Inventory extends Overlay
{
    private chest: Container | null = null;
    private held: SlotRef | null = null;
    private title = 'CHEST';
    private frames: GameObjects.Graphics;
    private cells: (SlotRef & { x: number; y: number; icon: GameObjects.Image; count: GameObjects.Text })[] = [];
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
        this.cells = [];
    }

    create ()
    {
        const height = this.chest ? 2 * GRID_HEIGHT + 150 : GRID_HEIGHT + 130;
        const { left, top } = this.panel(this.chest ? this.title : 'BACKPACK', GRID_WIDTH + 40, height);
        const x0 = left + 20;
        let y = top + 56;

        this.frames = this.add.graphics();

        if (this.chest)
        {
            this.grid('chest', CHEST_SIZE, x0, y);
            y += GRID_HEIGHT + 30;
            this.add.text(x0, y - 22, 'Backpack (top row is the hotbar)', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' });
        }
        this.grid('bag', INVENTORY_SIZE, x0, y);

        this.hint = this.add.text(left + (GRID_WIDTH + 40) / 2, top + height - 22, '', { ...OVERLAY_TEXT, fontSize: 14 })
            .setOrigin(0.5);

        this.closeOnKey(this.chest ? 'e' : 'i');
        this.describe(null);
        this.refresh();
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

            const icon = this.add.image(x + SIZE / 2, y + SIZE / 2, TextureKey.Items).setScale(2).setVisible(false);
            const count = this.add.text(x + SIZE - 3, y + SIZE - 1, '', {
                ...OVERLAY_TEXT, fontSize: 13, stroke: '#000000', strokeThickness: 3
            }).setOrigin(1, 1);

            this.cells.push({ side, index, x, y, icon, count });
        }
    }

    private slot ({ side, index }: SlotRef): Readonly<Slot> | null
    {
        return (side === 'chest' ? this.chest![index] : hotbar.slots[index]) ?? null;
    }

    private click (ref: SlotRef, quick: boolean)
    {
        if (quick)
        {
            this.held = null;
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
        const worth = item?.sellPrice ? `  —  sells for ${item.sellPrice}g` : '';

        this.hint.setText(item
            ? `${item.name}${worth}`
            : 'Click a stack, then where to put it.  Right-click: send across.  ESC: close');
    }

    private refresh ()
    {
        this.frames.clear();

        for (const cell of this.cells)
        {
            const slot = this.slot(cell);
            const held = this.held?.side === cell.side && this.held.index === cell.index;
            const selected = cell.side === 'bag' && cell.index === hotbar.selected;

            this.frames.fillStyle(cell.side === 'bag' && cell.index < HOTBAR_SIZE ? 0x2c3147 : 0x232738, 1);
            this.frames.fillRoundedRect(cell.x, cell.y, SIZE, SIZE, 6);
            this.frames.lineStyle(held ? 3 : 1, held ? 0x4dd0ff : selected ? 0xffe066 : 0x3a4058, 1);
            this.frames.strokeRoundedRect(cell.x, cell.y, SIZE, SIZE, 6);

            cell.icon.setVisible(!!slot);
            if (slot) { cell.icon.setFrame(slot.id); }
            cell.count.setText(slot && getItem(slot.id)?.kind !== 'tool' ? String(slot.count) : '');
        }
    }
}
