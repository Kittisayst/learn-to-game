import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { GameEvent, TILE_SIZE, TOOL_REACH } from '../config';
import type { Player } from '../entities/Player';
import { CROPS, isRipe } from '../items/crops';
import type { ItemDef } from '../items/items';
import { hotbar } from '../state/hotbar';
import { soil } from '../state/soil';
import { wallet } from '../state/wallet';
import type { Level } from '../world/Level';
import { isTillable } from '../world/tiles';
import { findApproach, isWithinReach } from './Approach';
import { resolveAction, type Effect, type Outcome } from './Farming';
import { facingFromVector, pickTarget, type Target } from './Targeting';

/** Depth just above the ground/soil/crop/object layers and below the player (10). */
const HIGHLIGHT_DEPTH = 3;

/** Actions that don't depend on the held item: swing time and highlight color. */
const HAND = { useMs: 200, color: 0xffffff };
const HAND_EFFECTS: ReadonlySet<Effect> = new Set<Effect>(['harvest', 'sleep', 'ship', 'shop']);

export interface HoverPoint
{
    tx: number;
    ty: number;
}

/** A use waiting for the player to arrive (or to finish the current swing). */
interface PendingUse extends HoverPoint
{
    itemId: string | null;
}

export interface ActionHooks
{
    getHover: () => HoverPoint | null;
    /** The player used a bed. */
    sleep: () => void;
    /** The player used the shop stall. */
    openShop: () => void;
}

/**
 * Player actions: hotbar selection (1-9 / wheel), which tile is targeted, and acting on it.
 * - `useAt` (right click): act on a given tile, walking next to it first if needed.
 * - `use` (E): act on the tile at hand (hovered within reach, else in front).
 * What happens on a tile is decided by the rules in `Farming.ts`.
 */
export class ActionSystem
{
    /** The tile `use` would act on right now (null = nothing in front). */
    target: Target | null = null;

    /** Set false while the scene is busy (e.g. fading out for a warp or sleep). */
    enabled = true;

    private pending: PendingUse | null = null;
    private readonly highlight: GameObjects.Graphics;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly hooks: ActionHooks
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
        this.target = this.computeTarget();
        this.drawHighlight();
    }

    /** Forget a queued use (the player decided to do something else). */
    cancel ()
    {
        this.pending = null;
    }

    /** Act on the tile at hand, without walking. */
    use ()
    {
        if (!this.enabled || this.player.isLocked) { return; }

        const target = this.computeTarget();
        if (!target) { return; }

        this.cancel();
        this.perform(target.tx, target.ty);
    }

    /** Act on a specific tile, walking next to it first if it's out of reach. */
    useAt (tx: number, ty: number)
    {
        if (!this.enabled) { return; }

        this.cancel();
        const start = this.playerTile();
        const near = isWithinReach(start, { x: tx, y: ty }, TOOL_REACH);

        if (near && !this.player.isLocked)
        {
            this.perform(tx, ty);
            return;
        }

        // Don't walk over for nothing: say why instead.
        const outcome = this.outcomeAt(tx, ty);
        if (!near && !outcome.effect)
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

        this.pending = { tx, ty, itemId: hotbar.selectedItem()?.id ?? null };
    }

    private runPending ()
    {
        const pending = this.pending;
        if (!pending || !this.enabled || this.player.isLocked || this.player.isFollowingPath) { return; }

        this.pending = null;

        // Dropped if the held item was switched on the way, or we stopped short of the tile.
        const inReach = isWithinReach(this.playerTile(), { x: pending.tx, y: pending.ty }, TOOL_REACH);
        if (inReach && (hotbar.selectedItem()?.id ?? null) === pending.itemId) { this.perform(pending.tx, pending.ty); }
    }

    /** Act on a tile that is within reach. */
    private perform (tx: number, ty: number)
    {
        const item = hotbar.selectedItem();
        const outcome = this.outcomeAt(tx, ty);

        // Tools swing even when they achieve nothing; seeds, produce and bare hands only report why.
        const swings = outcome.effect !== null || item?.kind === 'tool';
        if (!swings)
        {
            if (item) { this.toast(outcome.message); }
            return;
        }

        if (outcome.effect === 'harvest' && !this.canHarvest(tx, ty))
        {
            this.toast('Inventory full');
            return;
        }

        const from = this.playerTile();
        const { useMs, color } = !item || (outcome.effect && HAND_EFFECTS.has(outcome.effect)) ? HAND : item;

        this.player.setFacing(facingFromVector(tx - from.x, ty - from.y, this.player.facing));
        this.player.lock(useMs);
        this.flash(tx, ty, color, useMs);

        const detail = outcome.effect ? this.apply(outcome.effect, tx, ty, item) : undefined;
        this.toast(detail ?? outcome.message);
    }

    /** Carry out an effect. May return a more detailed HUD message. */
    private apply (effect: Effect, tx: number, ty: number, item: ItemDef | undefined): string | undefined
    {
        const map = this.level.name;

        switch (effect)
        {
            case 'till': soil.till(map, tx, ty); break;
            case 'water': soil.water(map, tx, ty); break;
            case 'clear': soil.clear(map, tx, ty); break;
            case 'sleep': this.hooks.sleep(); break;
            case 'shop': this.hooks.openShop(); break;

            case 'ship':
            {
                if (!item?.sellPrice) { break; }

                const stack = hotbar.takeSelected();
                if (!stack) { break; }

                wallet.ship(stack.id, stack.count);
                return `Shipped ${stack.count} ${item.name} (+${stack.count * item.sellPrice}g tonight)`;
            }

            case 'plant':
                if (item?.crop)
                {
                    soil.plant(map, tx, ty, item.crop);
                    hotbar.consumeSelected();
                }
                break;

            case 'harvest':
            {
                const crop = soil.at(map, tx, ty)?.crop;
                if (crop && hotbar.add(CROPS[crop.id].produce)) { soil.removeCrop(map, tx, ty); }
                break;
            }
        }

        return undefined;
    }

    private canHarvest (tx: number, ty: number): boolean
    {
        const crop = soil.at(this.level.name, tx, ty)?.crop;
        return !!crop && hotbar.canAdd(CROPS[crop.id].produce);
    }

    /** What acting on a tile with the held item would do (does not change anything). */
    private outcomeAt (tx: number, ty: number): Outcome
    {
        const info = this.level.tileInfo(tx, ty);
        const ground = info?.ground ?? null;
        const cell = soil.at(this.level.name, tx, ty);
        const crop = cell?.crop;

        return resolveAction(hotbar.selectedItem(), {
            ground,
            objects: info?.objects ?? null,
            tillable: ground !== null && isTillable(ground),
            soil: cell?.state ?? null,
            crop: crop ? { name: CROPS[crop.id].name, ripe: isRipe(crop.id, crop.days) } : null,
        });
    }

    private playerTile ()
    {
        return this.level.worldToTile(this.player.x, this.player.y);
    }

    private computeTarget (): Target | null
    {
        const hover = this.hooks.getHover();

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
     * the tile we're walking to, else a far hovered tile where something can be done (right click walks there),
     * else the tile at hand (only if holding a tool/seed or there's something to do).
     */
    private drawHighlight ()
    {
        const g = this.highlight;
        g.clear();

        const item = hotbar.selectedItem();
        const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 160);
        const hover = this.hooks.getHover();
        const farHover = hover
            && !isWithinReach(this.playerTile(), { x: hover.tx, y: hover.ty }, TOOL_REACH)
            && this.outcomeAt(hover.tx, hover.ty).effect
            ? hover : null;

        let tile: HoverPoint;
        let alpha: number;

        if (this.pending) { tile = this.pending; alpha = 0.65 + 0.35 * pulse; }
        else if (farHover) { tile = farHover; alpha = 0.55; }
        else if (this.target && (item?.kind === 'tool' || item?.kind === 'seed'
            || this.outcomeAt(this.target.tx, this.target.ty).effect))
        {
            tile = this.target;
            alpha = this.target.source === 'mouse' ? 0.65 + 0.35 * pulse : 0.35 + 0.25 * pulse;
        }
        else { return; }

        const px = 1 / this.scene.cameras.main.zoom; // one screen pixel in world units
        g.lineStyle(2 * px, item?.color ?? HAND.color, alpha);
        g.strokeRect(tile.tx * TILE_SIZE + px, tile.ty * TILE_SIZE + px, TILE_SIZE - 2 * px, TILE_SIZE - 2 * px);
    }

    private flash (tx: number, ty: number, color: number, duration: number)
    {
        const flash = this.scene.add
            .rectangle((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, TILE_SIZE, TILE_SIZE, color, 0.7)
            .setDepth(HIGHLIGHT_DEPTH);

        this.scene.tweens.add({
            targets: flash,
            alpha: 0,
            duration,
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
