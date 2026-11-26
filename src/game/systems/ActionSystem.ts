import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { GameEvent, TILE_SIZE, TOOL_REACH } from '../config';
import type { Player } from '../entities/Player';
import type { ItemDef } from '../items/items';
import { hotbar } from '../state/hotbar';
import { soil } from '../state/soil';
import type { Level } from '../world/Level';
import { isTillable } from '../world/tiles';
import { findApproach, isWithinReach } from './Approach';
import { resolveTool, type ToolOutcome } from './Farming';
import { facingFromVector, pickTarget, type Target } from './Targeting';

/** Depth just above the ground/objects tile layers and below the player (10). */
const HIGHLIGHT_DEPTH = 3;

export interface HoverPoint
{
    tx: number;
    ty: number;
}

/** A use waiting for the player to arrive (or to finish the current swing). */
interface PendingUse extends HoverPoint
{
    itemId: string;
}

/**
 * Player actions: hotbar selection (1-9 / wheel), which tile is targeted, and using the selected item.
 * - `useAt` (right click): use on a given tile, walking next to it first if needed.
 * - `use` (E): use on the tile at hand (hovered within reach, else in front).
 * What a tool actually *does* is decided by the rules in `Farming.ts`.
 */
export class ActionSystem
{
    /** The tile `use` would act on right now (null = nothing in front / no item). */
    target: Target | null = null;

    /** Set false while the scene is busy (e.g. fading out for a warp). */
    enabled = true;

    private pending: PendingUse | null = null;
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

    /** Per frame (after movement): run a pending use once we're there, then draw the highlight. */
    update ()
    {
        this.runPending();
        this.target = hotbar.selectedItem() ? this.computeTarget() : null;
        this.drawHighlight();
    }

    /** Forget a queued use (the player decided to do something else). */
    cancel ()
    {
        this.pending = null;
    }

    /** Use the selected item on the tile at hand, without walking. */
    use ()
    {
        if (!this.enabled || this.player.isLocked) { return; }

        const target = hotbar.selectedItem() ? this.computeTarget() : null;
        if (!target) { return; }

        this.cancel();
        this.perform(target.tx, target.ty);
    }

    /** Use the selected item on a specific tile, walking next to it first if it's out of reach. */
    useAt (tx: number, ty: number)
    {
        const item = hotbar.selectedItem();
        if (!this.enabled || !item) { return; }

        this.cancel();
        const start = this.playerTile();
        const near = isWithinReach(start, { x: tx, y: ty }, TOOL_REACH);

        if (near && !this.player.isLocked)
        {
            this.perform(tx, ty);
            return;
        }

        // Don't walk over for nothing: say why instead.
        const outcome = this.outcomeFor(item, tx, ty);
        if (!near && !outcome.change)
        {
            this.toast(outcome.message);
            return;
        }

        const path = findApproach(this.level.walkGrid(), start, { x: tx, y: ty });
        if (!path)
        {
            this.toast(`Can't reach that tile`);
            return;
        }

        if (path.length > 1) { this.player.setPath(this.level.waypoints(path)); }
        else { this.player.clearPath(); }

        this.pending = { tx, ty, itemId: item.id };
    }

    private runPending ()
    {
        const pending = this.pending;
        if (!pending || !this.enabled || this.player.isLocked || this.player.isFollowingPath) { return; }

        this.pending = null;

        // Dropped if the tool was switched on the way, or we stopped short of the tile.
        const inReach = isWithinReach(this.playerTile(), { x: pending.tx, y: pending.ty }, TOOL_REACH);
        if (inReach && hotbar.selectedItem()?.id === pending.itemId) { this.perform(pending.tx, pending.ty); }
    }

    /** Swing at a tile that is within reach. */
    private perform (tx: number, ty: number)
    {
        const item = hotbar.selectedItem();
        if (!item) { return; }

        const from = this.playerTile();
        this.player.setFacing(facingFromVector(tx - from.x, ty - from.y, this.player.facing));
        this.player.lock(item.useMs);
        this.flash(tx, ty, item);

        const outcome = this.outcomeFor(item, tx, ty);
        if (outcome.change) { soil.apply(this.level.name, tx, ty, outcome.change); }
        this.toast(outcome.message);
    }

    /** What the selected tool would do to a tile (does not change anything). */
    private outcomeFor (item: ItemDef, tx: number, ty: number): ToolOutcome
    {
        const info = this.level.tileInfo(tx, ty);
        const ground = info?.ground ?? null;

        return resolveTool(item, {
            ground,
            objects: info?.objects ?? null,
            tillable: ground !== null && isTillable(ground),
            soil: soil.stateAt(this.level.name, tx, ty),
        });
    }

    private playerTile ()
    {
        return this.level.worldToTile(this.player.x, this.player.y);
    }

    private computeTarget (): Target | null
    {
        const hover = this.getHover();

        return pickTarget({
            player: this.playerTile(),
            facing: this.player.facing,
            hover: hover ? { x: hover.tx, y: hover.ty } : null,
            reach: TOOL_REACH,
            cols: this.level.cols,
            rows: this.level.rows,
        });
    }

    /**
     * One outline at a time:
     * the tile we're walking to, else a far hovered tile the tool can work on (right click walks there),
     * else the tile at hand.
     */
    private drawHighlight ()
    {
        const g = this.highlight;
        g.clear();

        const item = hotbar.selectedItem();
        if (!item) { return; }

        const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 160);
        const hover = this.getHover();
        const farHover = hover
            && !isWithinReach(this.playerTile(), { x: hover.tx, y: hover.ty }, TOOL_REACH)
            && this.outcomeFor(item, hover.tx, hover.ty).change
            ? hover : null;

        let tile: HoverPoint;
        let alpha: number;

        if (this.pending) { tile = this.pending; alpha = 0.65 + 0.35 * pulse; }
        else if (farHover) { tile = farHover; alpha = 0.55; }
        else if (this.target)
        {
            tile = this.target;
            alpha = this.target.source === 'mouse' ? 0.65 + 0.35 * pulse : 0.35 + 0.25 * pulse;
        }
        else { return; }

        const px = 1 / this.scene.cameras.main.zoom; // one screen pixel in world units
        g.lineStyle(2 * px, item.color, alpha);
        g.strokeRect(tile.tx * TILE_SIZE + px, tile.ty * TILE_SIZE + px, TILE_SIZE - 2 * px, TILE_SIZE - 2 * px);
    }

    private flash (tx: number, ty: number, item: ItemDef)
    {
        const flash = this.scene.add
            .rectangle((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, TILE_SIZE, TILE_SIZE, item.color, 0.7)
            .setDepth(HIGHLIGHT_DEPTH);

        this.scene.tweens.add({
            targets: flash,
            alpha: 0,
            duration: item.useMs,
            onComplete: () => flash.destroy(),
        });
    }

    private toast (message: string)
    {
        EventBus.emit(GameEvent.Toast, message);
    }
}

/** Don't treat keys typed into the debug panel's inputs as game input. */
function isTyping (event: KeyboardEvent): boolean
{
    const target = event.target;
    return target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
