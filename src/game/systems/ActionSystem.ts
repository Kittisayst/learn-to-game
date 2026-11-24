import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { GameEvent, TILE_SIZE, TOOL_REACH } from '../config';
import type { Player } from '../entities/Player';
import type { ItemDef } from '../items/items';
import { hotbar } from '../state/hotbar';
import type { Level } from '../world/Level';
import { pickTarget, type Target } from './Targeting';

/** Depth just above the ground/objects tile layers and below the player (10). */
const HIGHLIGHT_DEPTH = 3;

export interface HoverPoint
{
    tx: number;
    ty: number;
}

/**
 * Player actions: hotbar selection (1-9 / wheel), which tile is targeted, and using the selected item
 * (right-click or E). What a tool actually *does* lives in `performTool`.
 */
export class ActionSystem
{
    /** The tile the selected item would act on right now (null = nothing in front / no item). */
    target: Target | null = null;

    /** Set false while the scene is busy (e.g. fading out for a warp). */
    enabled = true;

    private readonly highlight: GameObjects.Graphics;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly getHover: () => HoverPoint | null
    )
    {
        this.highlight = scene.add.graphics().setDepth(HIGHLIGHT_DEPTH);

        scene.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat || isTyping(event)) { return; }

            const slot = Number(event.key);
            if (event.key.length === 1 && slot >= 1 && slot <= 9) { hotbar.select(slot - 1); }
        });

        scene.input.keyboard?.on('keydown-E', (event: KeyboardEvent) =>
        {
            if (!event.repeat && !isTyping(event)) { this.use(); }
        });

        scene.input.on(Input.Events.POINTER_WHEEL, (_pointer: unknown, _over: unknown, _dx: number, dy: number) =>
        {
            if (dy !== 0) { hotbar.cycle(dy > 0 ? 1 : -1); }
        });
    }

    /** Per frame: recompute the target and draw the tile highlight. */
    update ()
    {
        this.target = hotbar.selectedItem() ? this.computeTarget() : null;

        const g = this.highlight;
        g.clear();

        const item = hotbar.selectedItem();
        if (!this.target || !item) { return; }

        const px = 1 / this.scene.cameras.main.zoom; // one screen pixel in world units
        const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 160);
        const alpha = this.target.source === 'mouse' ? 0.65 + 0.35 * pulse : 0.35 + 0.25 * pulse;

        g.lineStyle(2 * px, item.color, alpha);
        g.strokeRect(
            this.target.tx * TILE_SIZE + px, this.target.ty * TILE_SIZE + px,
            TILE_SIZE - 2 * px, TILE_SIZE - 2 * px
        );
    }

    /** Use the selected item on the targeted tile. Returns true if something was used. */
    use (): boolean
    {
        if (!this.enabled || this.player.isLocked) { return false; }

        const item = hotbar.selectedItem();
        const target = item ? this.computeTarget() : null;
        if (!item || !target) { return false; }

        this.player.setFacing(target.facing);
        this.player.lock(item.useMs);
        this.flash(target, item);

        EventBus.emit(GameEvent.Toast, this.performTool(item, target));
        return true;
    }

    private computeTarget (): Target | null
    {
        const hover = this.getHover();
        const tile = this.level.worldToTile(this.player.x, this.player.y);

        return pickTarget({
            player: tile,
            facing: this.player.facing,
            hover: hover ? { x: hover.tx, y: hover.ty } : null,
            reach: TOOL_REACH,
            cols: this.level.cols,
            rows: this.level.rows,
        });
    }

    /** What the tool does to the tile. Returns a message for the HUD. (Placeholder until tilling/watering exist.) */
    private performTool (item: ItemDef, target: Target): string
    {
        const info = this.level.tileInfo(target.tx, target.ty);
        const what = info?.objects ?? info?.ground ?? 'nothing';
        return `${item.name} on ${what} (${target.tx}, ${target.ty})`;
    }

    private flash (target: Target, item: ItemDef)
    {
        const flash = this.scene.add
            .rectangle(
                (target.tx + 0.5) * TILE_SIZE, (target.ty + 0.5) * TILE_SIZE,
                TILE_SIZE, TILE_SIZE, item.color, 0.7
            )
            .setDepth(HIGHLIGHT_DEPTH);

        this.scene.tweens.add({
            targets: flash,
            alpha: 0,
            duration: item.useMs,
            onComplete: () => flash.destroy(),
        });
    }
}

/** Don't treat keys typed into the debug panel's inputs as game input. */
function isTyping (event: KeyboardEvent): boolean
{
    const target = event.target;
    return target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
