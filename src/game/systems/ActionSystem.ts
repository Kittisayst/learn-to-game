import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx, type SoundName } from '../audio/sfx';
import { CAST_RANGE, GameEvent, HOME_MAP, HOTBAR_KEYS, TILE_SIZE, TOOL_REACH } from '../config';
import type { Player } from '../entities/Player';
import { CROPS, isRipe } from '../items/crops';
import { getItem, type ItemDef } from '../items/items';
import { getResource } from '../items/resources';
import { isOpen, OPENING, type ShopId } from '../items/shops';
import { getNpc } from '../npcs/npcs';
import { animals, MAX_FEED, type EggKind } from '../state/animals';
import { berries } from '../state/berries';
import { clock } from '../state/clock';
import { FRUIT_HARVEST_YIELD, fruitTrees } from '../state/fruitTrees';
import { seasonFor } from '../state/seasons';
import { energy } from '../state/energy';
import { gates } from '../state/gates';
import { hotbar } from '../state/hotbar';
import { house } from '../state/house';
import { livestock, MAX_BARN_ANIMALS, MAX_HAY } from '../state/livestock';
import { nature } from '../state/nature';
import { placed } from '../state/placed';
import { skills } from '../state/skills';
import { soil } from '../state/soil';
import { upgrades } from '../state/upgrades';
import { wallet } from '../state/wallet';
import { weather } from '../state/weather';
import { getBuilding } from '../world/buildings';
import type { Level } from '../world/Level';
import { isTillable } from '../world/tiles';
import { findApproach, findCastSpot, isWithinReach } from './Approach';
import { burst, fallTree, IMPACT_AT, popItem, pourWater, swarm, swingTool, tossSeeds } from './Effects';
import { resolveAction, type Effect, type Outcome } from './Farming';
import { canStoke, isBurning, stoked } from '../state/fire';
import { XP } from '../items/xp';
import { BEE_STING } from '../items/hazards';
import { hives } from '../state/hives';
import { growth } from '../state/growth';
import { stats } from '../state/stats';
import type { Fishing } from './Fishing';
import type { Forage } from './Forage';
import type { Combat } from './Combat';
import type { Hens } from './Hens';
import type { Livestock } from './Livestock';
import type { NetCatching } from './NetCatching';
import { AREA_EFFECT, toolArea } from './ToolArea';
import { facingFromVector, pickTarget, type Target } from './Targeting';

/** Tile outline and flash: above characters and trees, so a targeted trunk stays marked. */
const HIGHLIGHT_DEPTH = 11;

export const EXHAUSTED = "You're exhausted: eat something (F) or sleep";
const FIRE_OUT = 'The fire is out: hold wood and right click';

/** Actions that don't depend on the held item: swing time and highlight color. */
const HAND = { useMs: 200, color: 0xffffff };
const HAND_EFFECTS: ReadonlySet<Effect> = new Set<Effect>(['harvest', 'sleep', 'ship', 'shop', 'smith', 'talk', 'place', 'open', 'pet', 'feed', 'collect', 'livestock', 'barn_feed', 'barn_info', 'gate', 'cook', 'stoke', 'honey', 'sting', 'read', 'hang', 'workbench', 'furnace', 'cauldron', 'cheese_press', 'loom', 'forage', 'berry', 'fruit', 'quests', 'library', 'kitchen', 'pet_bed']);

/** Buildings used by clicking them: any part means the door. */
const CLICKABLE = ['coop', 'barn', 'general_store', 'blacksmith', 'carpenter', 'cabin'];

/** Tool effects: applied when the swing lands, with this sound and these flying bits. */
const IMPACTS: Partial<Record<Effect, { sound: SoundName; bits: number[] }>> = {
    till: { sound: 'till', bits: [0x9a704a, 0x66452c, 0xad835a] },
    water: { sound: 'water', bits: [] }, // the pouring already shows the drops
    clear: { sound: 'break', bits: [0xaaaab4, 0x82593c, 0x9a704a] },
};

export interface HoverPoint
{
    tx: number;
    ty: number;
}

/** A use waiting for the player to arrive (or to finish the current swing). */
interface PendingUse extends HoverPoint
{
    itemId: string | null;
    /** Opening a box or shop (left click): the held item doesn't matter. */
    open?: boolean;
    /** Casting a line: only has to be within casting range. */
    cast?: boolean;
}

export interface ActionHooks
{
    getHover: () => HoverPoint | null;
    /** The player used their bed: gets in, or goes to sleep if already in it. Returns what to say. */
    sleep: () => string | undefined;
    /** Is the player in bed? */
    abed: () => boolean;
    /** The player used the shop stall or the general store. */
    openShop: (shop: ShopId) => void;
    openSmith: () => void;
    /** The player is coming over to a villager: make them wait. Returns where they will be. */
    hail: (npcId: string) => { x: number; y: number } | undefined;
    /** The player spoke to a villager. */
    talk: (npcId: string) => void;
    /** The player opened the chest at a tile. */
    openCooking: () => void;
    combat: Combat;
    /** Something has hurt the player (damage before defense). */
    hurt: (damage: number) => void;
    openChest: (tx: number, ty: number) => void;
    openWorkbench: (tx: number, ty: number) => void;
    openFurnace: () => void;
    openCauldron: () => void;
    openCheesePress: () => void;
    openLoom: () => void;
    openQuests: () => void;
    openLibrary: () => void;
    openPets: () => void;
    forage: Forage;
    fishing: Fishing;
    hens: Hens;
    livestock: Livestock;
    net: NetCatching;
}

/**
 * Player actions: hotbar selection (number row / wheel), which tile is targeted, and acting on it.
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

            const slot = event.key.length === 1 ? HOTBAR_KEYS.indexOf(event.key) : -1;
            if (slot >= 0) { hotbar.select(slot); }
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
        if (this.hooks.fishing.active) { this.hooks.fishing.press(); return; }

        // In bed, the use key means sleep.
        if (this.hooks.abed()) { this.toast(this.hooks.sleep() ?? 'Good night'); return; }
        // A beast in front comes first.
        if (this.hooks.combat.ahead()) { this.cancel(); this.hooks.combat.swing(); return; }

        const target = this.computeTarget();
        if (!target) { return; }

        this.cancel();
        if (this.hooks.combat.onlyFights && !this.outcomeAt(target.tx, target.ty).effect) { this.hooks.combat.swing(); return; }
        // With the net, E swings unless there is something else to do here.
        if (this.hooks.net.holding && !this.outcomeAt(target.tx, target.ty).effect) { this.hooks.net.swingToward(); return; }
        this.perform(target.tx, target.ty);
    }

    /** Act on a specific tile, walking next to it first if it's out of reach. */
    useAt (clickedX: number, clickedY: number)
    {
        if (!this.enabled) { return; }
        let { x: tx, y: ty } = this.aim(clickedX, clickedY);
        const villager = this.level.npcAt(tx, ty);
        if (villager) { ({ x: tx, y: ty } = this.hooks.hail(villager.id) ?? { x: tx, y: ty }); }
        const hen = !villager && this.hooks.hens.at(tx, ty);
        if (hen) { ({ x: tx, y: ty } = this.hooks.hens.hail(hen.id) ?? { x: tx, y: ty }); }
        const animal = !villager && !hen && this.hooks.livestock.at(tx, ty);
        if (animal) { ({ x: tx, y: ty } = this.hooks.livestock.hail(animal.id) ?? { x: tx, y: ty }); }

        this.cancel();
        const start = this.playerTile();
        if (this.outcomeAt(tx, ty).effect === 'cast') { this.castAt(start, tx, ty); return; }
        // The net swings where you click, unless there is something else to do there.
        if (this.hooks.net.holding && !this.outcomeAt(tx, ty).effect)
        {
            const { x, y } = this.level.tileCenter(tx, ty);
            this.hooks.net.swingToward(x, y);
            return;
        }
        // A spear or sword swings where you click, unless there is something else to do there.
        if (this.hooks.combat.onlyFights && !this.outcomeAt(tx, ty).effect)
        {
            const { x, y } = this.level.tileCenter(tx, ty);
            this.hooks.combat.swing(x, y);
            return;
        }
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
            sfx.play('deny');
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

    /** Cast onto water, first walking close enough if need be. */
    private castAt (start: { x: number; y: number }, tx: number, ty: number)
    {
        const path = findCastSpot(this.level.walkGrid(), start, { x: tx, y: ty }, CAST_RANGE);
        if (!path)
        {
            this.toast(`Can't reach that water`);
            return;
        }

        if (path.length > 1) { this.player.setPath(this.level.waypoints(path)); }
        else { this.player.clearPath(); }
        this.pending = { tx, ty, itemId: hotbar.selectedItem()?.id ?? null, cast: true };
    }

    /**
     * Left click on something that opens (storage box, chest, shop): walk to it and open it, whatever is held.
     * Returns false if there is nothing to open there.
     */
    openAt (clickedX: number, clickedY: number): boolean
    {
        const { x: tx, y: ty } = this.aim(clickedX, clickedY);
        if (!this.enabled || !this.openable(tx, ty)) { return false; }

        this.cancel();
        const start = this.playerTile();
        if (isWithinReach(start, { x: tx, y: ty }, TOOL_REACH) && !this.player.isLocked)
        {
            this.player.clearPath();
            this.open(tx, ty);
            return true;
        }

        const path = findApproach(this.level.walkGrid(), start, { x: tx, y: ty });
        if (!path)
        {
            this.toast(`Can't reach that tile`);
            return true;
        }

        if (path.length > 1) { this.player.setPath(this.level.waypoints(path)); }
        else { this.player.clearPath(); }
        this.pending = { tx, ty, itemId: null, open: true };
        return true;
    }

    private openable (tx: number, ty: number): 'shop' | 'smith' | 'box' | 'coop' | 'barn' | 'gate' | 'campfire' | 'workbench' | 'furnace' | 'cauldron' | 'cheese_press' | 'loom' | 'quests' | 'kitchen' | 'pet_bed' | null
    {
        if (this.level.stoveAt(tx, ty)) { return 'kitchen'; }
        if (this.level.petBedAt(tx, ty)) { return 'pet_bed'; }
        const thing = placed.at(this.level.name, tx, ty)?.item;
        if (thing === 'campfire') { return 'campfire'; }
        if (thing === 'workbench') { return 'workbench'; }
        if (thing === 'furnace') { return 'furnace'; }
        if (thing === 'cauldron') { return 'cauldron'; }
        if (thing === 'cheese_press') { return 'cheese_press'; }
        if (thing === 'loom') { return 'loom'; }
        const standing = this.level.tileInfo(tx, ty)?.objects;
        if (standing === 'furnace') { return 'furnace'; }
        if (standing === 'cauldron') { return 'cauldron'; }
        if (standing === 'quest_board') { return 'quests'; }
        if (standing === 'gate' || standing === 'gate_open') { return 'gate'; }
        const building = this.level.buildingAt(tx, ty)?.type;
        if (building === 'coop') { return 'coop'; }
        if (building === 'barn') { return this.level.name === 'village' ? 'shop' : 'barn'; }
        if (building === 'general_store' || building === 'carpenter' || building === 'cabin') { return 'shop'; }
        if (building === 'blacksmith') { return 'smith'; }
        const objects = this.level.tileInfo(tx, ty)?.objects;
        if (objects === 'shop_stall') { return 'shop'; }
        return objects === 'storage_box' || thing === 'chest' ? 'box' : null;
    }

    private open (tx: number, ty: number)
    {
        const kind = this.openable(tx, ty);
        if (!kind) { return; }

        const from = this.playerTile();
        this.player.setFacing(facingFromVector(tx - from.x, ty - from.y, this.player.facing));
        if (kind === 'coop')
        {
            this.toast(this.collectEggs());
            return;
        }
        if (kind === 'barn')
        {
            this.toast(this.barnSummary());
            return;
        }
        if (kind === 'gate')
        {
            this.toast(this.swingGate(tx, ty));
            return;
        }
        if (kind === 'campfire')
        {
            const why = this.cook(tx, ty);
            if (why) { this.toast(why); }
            return;
        }
        if (kind === 'workbench')
        {
            sfx.play('select');
            this.hooks.openWorkbench(tx, ty);
            return;
        }
        if (kind === 'furnace')
        {
            sfx.play('select');
            this.hooks.openFurnace();
            return;
        }
        if (kind === 'cauldron')
        {
            sfx.play('select');
            this.hooks.openCauldron();
            return;
        }
        if (kind === 'cheese_press')
        {
            sfx.play('select');
            this.hooks.openCheesePress();
            return;
        }
        if (kind === 'loom')
        {
            sfx.play('select');
            this.hooks.openLoom();
            return;
        }
        if (kind === 'quests')
        {
            sfx.play('select');
            this.hooks.openQuests();
            return;
        }
        if (kind === 'kitchen')
        {
            const msg = this.openKitchen();
            if (msg) { this.toast(msg); }
            return;
        }
        if (kind === 'pet_bed')
        {
            sfx.play('select');
            this.hooks.openPets();
            return;
        }
        if (kind === 'shop' || kind === 'smith')
        {
            const closed = this.visit(kind, tx, ty);
            if (closed) { this.toast(closed); }
            return;
        }
        sfx.play('ship');
        this.hooks.openChest(tx, ty);
    }

    /** Open the indoor kitchen stove (free cooking once Farmhouse Lv 2 is unlocked). */
    private openKitchen (): string | undefined
    {
        if (!house.upgraded)
        {
            sfx.play('deny');
            return 'Upgrade your house with Boun (Carpenter) to unlock the Indoor Kitchen!';
        }
        sfx.play('select');
        this.hooks.openCooking();
        return undefined;
    }

    /** Go into the shop or smithy at a tile. Returns why not, if the door is locked. */
    private visit (kind: 'shop' | 'smith', tx: number, ty: number): string | undefined
    {
        const building = this.level.buildingAt(tx, ty);
        if (building && !isOpen(clock.minutes))
        {
            sfx.play('deny');
            return `Closed. Open ${OPENING.from / 60}:00 to ${OPENING.to / 60}:00`;
        }

        sfx.play('shop');
        if (kind === 'smith') { this.hooks.openSmith(); }
        else if (building?.type === 'carpenter') { this.hooks.openShop('carpenter'); }
        else if (building?.type === 'cabin') { this.hooks.openShop('hunter'); }
        else if (building?.type === 'barn') { this.hooks.openShop('ranch'); }
        else { this.hooks.openShop(building ? 'general' : this.level.name === 'beach' ? 'pier' : 'farm'); }
        return undefined;
    }

    private runPending ()
    {
        const pending = this.pending;
        if (!pending || !this.enabled || this.player.isLocked || this.player.isFollowingPath) { return; }

        this.pending = null;

        // Dropped if the held item was switched on the way, or we stopped short of the tile.
        const reach = pending.cast ? CAST_RANGE : TOOL_REACH;
        const inReach = isWithinReach(this.playerTile(), { x: pending.tx, y: pending.ty }, reach);
        if (!inReach) { return; }

        if (pending.open) { this.open(pending.tx, pending.ty); }
        else if ((hotbar.selectedItem()?.id ?? null) === pending.itemId) { this.perform(pending.tx, pending.ty); }
    }

    /** Act on a tile that is within reach. */
    private perform (tx: number, ty: number)
    {
        const item = hotbar.selectedItem();
        const outcome = this.outcomeAt(tx, ty);

        if (outcome.effect === 'cast')
        {
            this.hooks.fishing.start(tx, ty);
            return;
        }

        // Tools swing even when they achieve nothing; seeds, produce, bare hands and the rod only report why.
        const swings = outcome.effect !== null || (item?.kind === 'tool' && item.id !== 'fishing_rod');
        if (!swings)
        {
            if (item)
            {
                sfx.play('deny');
                this.toast(outcome.message);
            }
            return;
        }

        if (outcome.effect === 'harvest' && !this.canHarvest(tx, ty))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        const resource = outcome.effect === 'gather' ? getResource(this.level.tileInfo(tx, ty)?.objects ?? null) : undefined;
        if (resource && !hotbar.canAdd(resource.drop))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        if (outcome.effect === 'gather' && this.level.hiveAt(tx, ty) && !hotbar.canAdd('beehive'))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        if (outcome.effect === 'honey' && !hotbar.canAdd('honey'))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        const thing = outcome.effect === 'pickup' ? placed.at(this.level.name, tx, ty) : null;
        if (thing && !hotbar.canAdd(thing.item))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        if (outcome.effect === 'place' && item)
        {
            const gate = skills.gateReason(item.id);
            if (gate)
            {
                sfx.play('deny');
                this.toast(gate);
                return;
            }
        }

        // Real work with a tool takes energy; swinging at nothing and picking things back up don't.
        const { effect } = outcome;
        const works = item?.kind === 'tool' && effect !== null && effect !== 'pickup' && !HAND_EFFECTS.has(effect);
        if (works && energy.exhausted)
        {
            sfx.play('deny');
            this.toast(EXHAUSTED);
            return;
        }

        const from = this.playerTile();
        const area = this.areaOf(tx, ty); // taken now: where we stand decides which way it runs
        const { useMs, color } = !item || (outcome.effect && HAND_EFFECTS.has(outcome.effect)) ? HAND : item;

        this.player.setFacing(facingFromVector(tx - from.x, ty - from.y, this.player.facing));
        this.player.lock(useMs);
        if (effect === 'talk')
        {
            const npc = this.level.npcAt(tx, ty);
            if (npc) { this.hooks.talk(npc.id); }
            return;
        }

        this.flash(tx, ty, color, useMs);
        if (item?.kind === 'tool' && !(effect && HAND_EFFECTS.has(effect)))
        {
            this.useTool(item, effect, tx, ty, area);
            if (works) { energy.spend(item.id); }
            this.toast(works && energy.exhausted ? EXHAUSTED : outcome.message);
            return;
        }

        // Look before applying: harvesting removes the crop.
        const crop = soil.at(this.level.name, tx, ty)?.crop;
        const detail = effect ? this.apply(effect, tx, ty, item) : undefined;
        this.celebrate(effect, tx, ty, item, crop?.id);
        this.toast(detail ?? outcome.message);
    }

    /** Swing (or pour) the tool; the effect on the soil happens when it lands. */
    private useTool (item: ItemDef, effect: Effect | null, tx: number, ty: number, area: { x: number; y: number }[])
    {
        const { x, y } = this.level.tileCenter(tx, ty);
        const pose = { x: this.player.x, y: this.player.y, facing: this.player.facing, itemId: item.id, duration: item.useMs };

        if (item.id === 'watering_can') { pourWater(this.scene, pose, { x, y }, effect === 'water'); }
        else { swingTool(this.scene, pose); }
        this.player.playAction('swing', item.useMs);

        this.scene.time.delayedCall(item.useMs * IMPACT_AT, () =>
        {
            this.player.pose(true);

            // Every other tile of the area where the same thing can be done.
            const spread = effect && effect === AREA_EFFECT[item.id]
                ? area.slice(1).filter(t => this.tileOutcome(t.x, t.y).effect === effect)
                : [];

            if (effect === 'gather')
            {
                [{ x: tx, y: ty }, ...spread].forEach(t => this.gather(t.x, t.y));
                return;
            }
            if (effect === 'pickup')
            {
                this.pickUp(tx, ty);
                return;
            }

            const impact = effect ? IMPACTS[effect] : undefined;
            if (!effect || !impact)
            {
                sfx.play('swing');
                return;
            }

            this.apply(effect, tx, ty, item);
            for (const t of spread)
            {
                this.apply(effect, t.x, t.y, item);
                const at = this.level.tileCenter(t.x, t.y);
                burst(this.scene, at.x, at.y, effect === 'water' ? [0x5aa2e0, 0xbfe2ff] : impact.bits, 4);
            }
            sfx.play(impact.sound);
            if (impact.bits.length > 0) { burst(this.scene, x, y, impact.bits); }
        });
        this.scene.time.delayedCall(item.useMs, () => this.player.pose(false));
    }

    /** One swing at a tree, rock, bush...; the last one brings it down and gives the goods. */
    private gather (tx: number, ty: number)
    {
        const resource = getResource(this.level.tileInfo(tx, ty)?.objects ?? null);
        if (!resource) { return; }

        const map = this.level.name;
        const { x, y } = this.level.tileCenter(tx, ty);
        const kind = this.level.tileInfo(tx, ty)?.objects ?? '';
        const strong = resource.tool === 'scythe' ? 0 : stats.fewerSwings; // heavy work only
        const needed = Math.max(1, resource.hits - upgrades.level(resource.tool) - strong);
        // Taken now: a felled tree takes its hive with it.
        const hive = this.level.hiveAt(tx, ty);
        const ripe = hive && hives.isRipe(map, tx, ty, clock.day);
        const angry = hive && !hives.isSmoked(map, tx, ty);
        if (angry) { this.swarmAt(tx, ty); }
        const felled = nature.hit(map, tx, ty, needed, clock.day + resource.regrowDays);

        sfx.play(resource.tool === 'axe' ? 'chop' : resource.tool === 'pickaxe' ? 'break' : 'cut');
        burst(this.scene, x, y, resource.chips, felled ? 14 : 6);

        if (!felled)
        {
            this.toast(`${resource.name}: ${needed - nature.hitsAt(map, tx, ty)} more`);
            return;
        }

        if (hive) { this.bringDownHive(tx, ty, ripe); }

        if (resource.tool === 'axe')
        {
            sfx.play('fell');
            fallTree(this.scene, x, y, this.level.treeKind(tx, ty), this.player.x <= x ? 1 : -1); // away from the player
        }

        growth.gain(XP.gather[kind] ?? 0);
        const count = Math.floor(Math.random() * (resource.max - resource.min + 1)) + resource.min + this.lucky();
        if (count === 0)
        {
            this.toast(`Cut the ${resource.name.toLowerCase()}`);
            return;
        }

        hotbar.add(resource.drop, count);
        popItem(this.scene, x, y, resource.drop);
        this.toast(`+${count} ${getItem(resource.drop)?.name}${hive ? `, +1 Beehive${ripe ? ', +1 Honey' : ''}` : ''}`);
    }

    /** The hive comes home with whoever felled its tree, and its honey too if there was any. */
    private bringDownHive (tx: number, ty: number, ripe: boolean)
    {
        const map = this.level.name;
        const natural = this.level.naturalHives.some(h => h.x === tx && h.y === ty);
        hives.fell(map, tx, ty, natural, clock.day);
        hotbar.add('beehive');
        if (ripe) { hotbar.add('honey'); }
        const { x, y } = this.level.tileCenter(tx, ty);
        popItem(this.scene, x, y - 18, 'beehive');
    }

    private swarmAt (tx: number, ty: number)
    {
        const { x, y } = this.level.tileCenter(tx, ty);
        sfx.play('buzz');
        swarm(this.scene, { x: x + 5, y: y - 24 }, () => this.player);
        this.hooks.hurt(BEE_STING);
    }

    /** Take something the player put down back into the inventory. */
    private pickUp (tx: number, ty: number)
    {
        const thing = placed.at(this.level.name, tx, ty);
        if (!thing || !hotbar.add(thing.item)) { return; }

        const { x, y } = this.level.tileCenter(tx, ty);
        placed.remove(this.level.name, tx, ty);
        gates.set(this.level.name, tx, ty, false);
        sfx.play('chop');
        popItem(this.scene, x, y, thing.item);
    }

    /** Whether something could be put down on a tile. */
    private canPlaceAt (tx: number, ty: number, itemId: string): boolean
    {
        const info = this.level.tileInfo(tx, ty);
        const cell = soil.at(this.level.name, tx, ty);
        const here = this.playerTile();

        return !!info
            && !info.objects && !info.solid && !info.warp
            && !this.level.isBlocked(tx, ty) && !this.level.isEdge(tx, ty)
            && !this.level.npcAt(tx, ty)
            && !(here.x === tx && here.y === ty)
            && (itemId !== 'campfire' || this.level.outdoors) // no open fires in the house
            // A sprinkler may stand on bare tilled soil; nothing else goes on the farm patch's furrows.
            && (!cell || ((itemId === 'sprinkler' || itemId === 'quality_sprinkler') && !cell.crop));
    }

    /**
     * Pointing at a villager's head means the villager, at a stall's awning the stall; with the axe, any part
     * of a tree's crown means its trunk.
     */
    private aim (x: number, y: number): { x: number; y: number }
    {
        if (!this.level.npcAt(x, y) && this.level.npcAt(x, y + 1)) { return { x, y: y + 1 }; }

        if (this.hooks.hens.at(x, y) || this.hooks.livestock.at(x, y)) { return { x, y }; }

        // Pointing at a hive up in its tree means the tree.
        const hung = [1, 2].find(up => this.level.hiveAt(x, y + up));
        if (hung && !this.level.tileInfo(x, y)?.objects) { return { x, y: y + hung }; }

        // Walls and roof of the coop and the shops all mean the door.
        const building = [this.level.buildingAt(x, y), this.level.buildingAt(x, y + 1)]
            .find(b => b && CLICKABLE.includes(b.type));
        if (building) { return { x: building.x + getBuilding(building.type)!.door!, y: building.y + building.h - 1 }; }

        const stall = !this.level.npcAt(x, y) && this.level.stallFor(x, y);
        if (stall) { return stall; }

        const fruitTree = !this.level.npcAt(x, y) && this.level.fruitTreeFor(x, y);
        if (fruitTree) { return fruitTree; }

        const held = hotbar.selectedItem()?.id;
        return ((held === 'axe' || held === 'beehive') && this.level.trunkFor(x, y)) || { x, y };
    }

    private hover (): HoverPoint | null
    {
        const hover = this.hooks.getHover();
        if (!hover) { return null; }

        const { x, y } = this.aim(hover.tx, hover.ty);
        return { tx: x, ty: y };
    }

    /** Feedback for everything that isn't a tool swing. */
    private celebrate (effect: Effect | null, tx: number, ty: number, item: ItemDef | undefined, cropId: string | undefined)
    {
        const { x, y } = this.level.tileCenter(tx, ty);

        switch (effect)
        {
            case 'plant':
                sfx.play('plant');
                if (item) { tossSeeds(this.scene, this.player, { x, y }, item.color); }
                break;

            case 'harvest':
                sfx.play('harvest');
                burst(this.scene, x, y, [0x74b355, 0x4c8640, 0xf2c94c]);
                if (cropId) { popItem(this.scene, x, y, CROPS[cropId].produce); }
                break;

            case 'ship':
                sfx.play('ship');
                if (item) { popItem(this.scene, x, y, item.id); }
                break;

            case 'open': sfx.play('ship'); break;
            case 'workbench': sfx.play('select'); break;
            case 'stoke':
                sfx.play('ignite');
                burst(this.scene, x, y, [0xf58a2a, 0xffd23e, 0xd9432f], 10);
                break;
            case 'place':
                sfx.play('chop');
                if (item) { burst(this.scene, x, y, [item.color, 0xad835a], 6); }
                break;
        }
    }

    /** Carry out an effect. May return a more detailed HUD message. */
    private apply (effect: Effect, tx: number, ty: number, item: ItemDef | undefined): string | undefined
    {
        const map = this.level.name;

        switch (effect)
        {
            case 'till':
                soil.till(map, tx, ty);
                if (weather.isRaining) { soil.water(map, tx, ty); }
                break;
            case 'water':
                if (soil.at(map, tx, ty)?.state === 'tilled') { growth.gain(XP.water); }
                soil.water(map, tx, ty);
                break;
            case 'clear': soil.clear(map, tx, ty); break;
            case 'sleep': return this.hooks.sleep();
            case 'shop': return this.visit('shop', tx, ty);
            case 'smith': return this.visit('smith', tx, ty);
            case 'open': this.hooks.openChest(tx, ty); break;
            case 'workbench': this.hooks.openWorkbench(tx, ty); break;
            case 'furnace': this.hooks.openFurnace(); break;
            case 'cauldron': this.hooks.openCauldron(); break;
            case 'cheese_press': this.hooks.openCheesePress(); break;
            case 'loom': this.hooks.openLoom(); break;
            case 'quests': this.hooks.openQuests(); break;
            case 'library': this.hooks.openLibrary(); break;
            case 'kitchen': return this.openKitchen();
            case 'pet_bed': this.hooks.openPets(); break;
            case 'berry':
            {
                const count = 1 + (Math.random() < 0.45 ? 1 : 0);
                if (!hotbar.add('wild_berry', count)) { return 'Inventory full'; }
                berries.pick(map, tx, ty, clock.day, seasonFor(clock.day).id);
                this.level.shakeBerryBush(tx, ty);
                const { x, y } = this.level.tileCenter(tx, ty);
                sfx.play('plant');
                popItem(this.scene, x, y - 6, 'wild_berry');
                burst(this.scene, x, y - 4, [0x6b4ca8, 0x9b72e0, 0x5cb85c], 9);
                growth.gain(6);
                return `+${count} Wild Berry`;
            }
            case 'fruit':
            {
                const spot = fruitTrees.at(map, tx, ty);
                if (!spot) { break; }
                const count = FRUIT_HARVEST_YIELD + this.lucky();
                if (!hotbar.add(spot.kind, count)) { return 'Inventory full'; }
                fruitTrees.pick(map, tx, ty, clock.day);
                this.level.shakeFruitTree(tx, ty);
                const { x, y } = this.level.tileCenter(tx, ty);
                sfx.play('harvest');
                popItem(this.scene, x, y - 22, spot.kind);
                burst(
                    this.scene,
                    x,
                    y - 18,
                    spot.kind === 'apple' ? [0xe03a3a, 0xff7868, 0x62a848] : [0xf48c24, 0xffc448, 0x62a848],
                    11
                );
                growth.gain(8);
                return `+${count} ${getItem(spot.kind)?.name ?? spot.kind}`;
            }
            case 'forage':
            {
                const spot = this.hooks.forage.at(tx, ty);
                if (!spot) { break; }
                if (!hotbar.add(spot.id, 1)) { return 'Inventory full'; }
                this.hooks.forage.collect(tx, ty);
                const { x, y } = this.level.tileCenter(tx, ty);
                sfx.play('plant');
                popItem(this.scene, x, y, spot.id);
                burst(this.scene, x, y, [getItem(spot.id)?.color ?? 0x74b355, 0xf2e8c6], 8);
                growth.gain(5);
                return `+1 ${spot.name}`;
            }
            case 'cook': return this.cook(tx, ty);
            case 'stoke': return this.stoke(tx, ty);
            case 'honey': return this.takeHoney(tx, ty);
            case 'sting': return this.stung(tx, ty);
            case 'hang':
                hives.hang(map, tx, ty, clock.day);
                hotbar.consumeSelected();
                sfx.play('plant');
                return 'Hung the hive: honey in a few days';
            case 'collect': return this.collectEggs();
            case 'gate': return this.swingGate(tx, ty);

            case 'pet':
            {
                const hen = this.hooks.hens.at(tx, ty);
                if (!hen) { break; }

                sfx.play('cluck');
                if (!animals.pet(hen.id, clock.day)) { return 'Cluck. (Already petted today)'; }
                this.hooks.hens.love(hen.id);
                return 'Your hen is happy';
            }

            case 'feed':
            {
                const added = animals.addFeed(hotbar.count('chicken_feed'));
                if (added === 0) { return `The trough is full (${MAX_FEED})`; }

                hotbar.remove('chicken_feed', added);
                sfx.play('plant');
                return `Trough: ${animals.feed}/${MAX_FEED} feed`;
            }

            case 'barn_feed':
            {
                const added = livestock.addHay(hotbar.count('hay'));
                if (added === 0) { return `The hay trough is full (${MAX_HAY})`; }

                hotbar.remove('hay', added);
                sfx.play('plant');
                return `Barn hay: ${livestock.hay}/${MAX_HAY}`;
            }

            case 'barn_info': return this.barnSummary();

            case 'livestock':
            {
                const animal = this.hooks.livestock.at(tx, ty);
                if (!animal) { break; }

                const { x, y } = this.level.tileCenter(tx, ty);
                if (!animal.owned)
                {
                    sfx.play('cluck');
                    this.hooks.livestock.love(animal.id);
                    return animal.kind === 'cow' ? "Moo! (Uncle Kham's cow)" : "Baa! (Uncle Kham's sheep)";
                }

                // Harvest milk or wool first if ready!
                if (animal.ready)
                {
                    const drop = animal.kind === 'cow' ? 'milk' : 'wool';
                    if (!hotbar.canAdd(drop)) { return 'Inventory full'; }
                    const got = livestock.harvest(animal.id);
                    if (got)
                    {
                        hotbar.add(got, 1);
                        livestock.pet(animal.id, clock.day);
                        this.hooks.livestock.love(animal.id);
                        sfx.play('harvest');
                        popItem(this.scene, x, y - 14, got);
                        burst(this.scene, x, y - 8, got === 'milk' ? [0xffffff, 0xdff1ff, 0xffe066] : [0xf8f4e8, 0xe8dec8, 0xffffff], 8);
                        growth.gain(8);
                        return got === 'milk' ? '+1 Fresh Milk' : '+1 Soft Wool';
                    }
                }

                sfx.play('cluck');
                if (!livestock.pet(animal.id, clock.day))
                {
                    return animal.kind === 'cow' ? 'Moo. (Already cared for today)' : 'Baa. (Wool regrows after 2 fed days)';
                }
                this.hooks.livestock.love(animal.id);
                return animal.kind === 'cow' ? 'Your cow is happy!' : 'Your sheep is happy!';
            }


            case 'place':
                if (item)
                {
                    placed.add(map, tx, ty, item.id);
                    if (item.id === 'gate') { gates.set(map, tx, ty, true); }
                    hotbar.consumeSelected();
                    if (item.id === 'campfire') { return 'Hold wood and right click to light it'; }
                }
                break;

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
                if (crop && hotbar.add(CROPS[crop.id].produce))
                {
                    soil.removeCrop(map, tx, ty);
                    growth.gain(XP.harvest[crop.id] ?? 0);
                    if (this.lucky()) { hotbar.add(CROPS[crop.id].produce); }
                }
                break;
            }
        }

        return undefined;
    }

    private takeHoney (tx: number, ty: number): string
    {
        const count = 1 + this.lucky();
        hives.take(this.level.name, tx, ty, clock.day);
        hotbar.add('honey', count);
        growth.gain(XP.honey);
        const { x, y } = this.level.tileCenter(tx, ty);
        sfx.play('harvest');
        popItem(this.scene, x, y - 14, 'honey');
        return `+${count} Honey`;
    }

    private stung (tx: number, ty: number): string
    {
        this.swarmAt(tx, ty);
        return 'The bees sting! Smoke from a torch calms them';
    }

    /** Open the cooking screen, or say why not. */
    private cook (tx: number, ty: number): string | undefined
    {
        if (!isBurning(placed.at(this.level.name, tx, ty)?.fuelUntil))
        {
            sfx.play('deny');
            return FIRE_OUT;
        }
        this.hooks.openCooking();
        return undefined;
    }

    /** Put the held log on the fire. */
    private stoke (tx: number, ty: number): string | undefined
    {
        const map = this.level.name;
        const fire = placed.at(map, tx, ty);
        if (!fire) { return undefined; }

        const wasOut = !isBurning(fire.fuelUntil);
        placed.fuel(map, tx, ty, stoked(fire.fuelUntil));
        hotbar.consumeSelected();
        return wasOut ? 'The campfire is burning' : 'Added wood to the fire';
    }

    /** Open a shut gate or shut an open one. Not on top of anyone. */
    private swingGate (tx: number, ty: number): string
    {
        const map = this.level.name;
        const shut = !gates.isShut(map, tx, ty);
        const here = this.playerTile();
        if (shut && ((here.x === tx && here.y === ty) || this.level.npcAt(tx, ty) || this.hooks.hens.at(tx, ty)))
        {
            sfx.play('deny');
            return 'Someone is in the way';
        }

        gates.set(map, tx, ty, shut);
        sfx.play('door');
        return shut ? 'Shut the gate' : 'Opened the gate';
    }

    /** Empty the nests into the inventory, or say how the coop is doing. Returns the message. */
    private collectEggs (): string
    {
        const coop = this.level.findBuilding('coop');
        const got: string[] = [];
        let full = false;

        for (const kind of ['large_egg', 'egg'] as EggKind[])
        {
            if (animals.eggs[kind] === 0) { continue; }
            if (!hotbar.canAdd(kind)) { full = true; continue; }

            const count = animals.takeEggs(kind);
            hotbar.add(kind, count);
            growth.gain(XP.egg * count);
            got.push(`+${count} ${getItem(kind)!.name}`);
            if (coop)
            {
                const door = this.level.tileCenter(coop.x + 4, coop.y + coop.h - 1);
                popItem(this.scene, door.x, door.y, kind);
            }
        }

        if (got.length > 0) { sfx.play('harvest'); return got.join(', '); }
        if (full) { return 'Inventory full'; }
        const hens = animals.hens.length;
        if (hens === 0) { return 'No hens yet: buy one at the shop'; }
        return `${hens} hen${hens > 1 ? 's' : ''}, ${animals.feed} feed in the trough. No eggs yet`;
    }

    private barnSummary (): string
    {
        const list = livestock.animals;
        if (list.length === 0) { return 'No barn animals yet: buy a Cow or Sheep from Uncle Kham!'; }
        const cows = list.filter(a => a.kind === 'cow').length;
        const sheep = list.filter(a => a.kind === 'sheep').length;
        return `Barn (${list.length}/${MAX_BARN_ANIMALS}): ${cows} cow${cows === 1 ? '' : 's'}, ${sheep} sheep · ${livestock.hay}/${MAX_HAY} hay`;
    }

    /** One more of what was just gathered, now and then. */
    private lucky (): number
    {
        return Math.random() < stats.luckChance ? 1 : 0;
    }

    private canHarvest (tx: number, ty: number): boolean
    {
        const crop = soil.at(this.level.name, tx, ty)?.crop;
        return !!crop && hotbar.canAdd(CROPS[crop.id].produce);
    }

    /** The tiles the held tool would cover when used on this one. */
    private areaOf (tx: number, ty: number): { x: number; y: number }[]
    {
        const id = hotbar.selectedItem()?.id ?? '';
        const from = this.playerTile();
        const level = AREA_EFFECT[id] ? upgrades.level(id) : 0;
        return toolArea(level, { x: tx, y: ty }, facingFromVector(tx - from.x, ty - from.y, this.player.facing));
    }

    /**
     * What acting on a tile with the held item would do (does not change anything). An upgraded tool also
     * counts if only the rest of its area has something to do.
     */
    private outcomeAt (tx: number, ty: number): Outcome
    {
        const outcome = this.tileOutcome(tx, ty);
        const wanted = AREA_EFFECT[hotbar.selectedItem()?.id ?? ''];
        if (outcome.effect || !wanted) { return outcome; }

        const rest = this.areaOf(tx, ty).slice(1).some(t => this.tileOutcome(t.x, t.y).effect === wanted);
        return rest ? { effect: wanted, message: '' } : outcome;
    }

    private tileOutcome (tx: number, ty: number): Outcome
    {
        const info = this.level.tileInfo(tx, ty);
        const ground = info?.ground ?? null;
        const cell = soil.at(this.level.name, tx, ty);
        const crop = cell?.crop;
        const resource = this.level.isEdge(tx, ty) ? undefined : getResource(info?.objects ?? null);

        const npc = this.level.npcAt(tx, ty);
        const thing = placed.at(this.level.name, tx, ty);
        const held = hotbar.selectedItem();

        return resolveAction(held, {
            ownBed: this.level.name === HOME_MAP || this.level.name === 'house_lv2',
            placed: thing
                ? { item: thing.item, name: getItem(thing.item)!.name, empty: !thing.contents?.some(Boolean) }
                : null,
            canPlace: held?.kind === 'placeable' && this.canPlaceAt(tx, ty, held.id),
            hive: this.level.hiveAt(tx, ty)
                ? { ripe: hives.isRipe(this.level.name, tx, ty, clock.day), smoked: hives.isSmoked(this.level.name, tx, ty) }
                : null,
            hangable: this.level.treeAt(tx, ty) && !this.level.hiveAt(tx, ty) && !this.level.isEdge(tx, ty),
            fire: thing?.item === 'campfire' ? { lit: isBurning(thing.fuelUntil), hasRoom: canStoke(thing.fuelUntil) } : null,
            npc: npc ? { name: getNpc(npc.id)?.name ?? npc.id } : null,
            hen: !!this.hooks.hens.at(tx, ty),
            livestock: this.hooks.livestock.at(tx, ty) ?? null,
            coop: this.level.buildingAt(tx, ty)?.type === 'coop',
            barn: this.level.name !== 'village' && this.level.buildingAt(tx, ty)?.type === 'barn',
            service: this.serviceAt(tx, ty),
            forage: this.hooks.forage.at(tx, ty),
            bookshelf: this.level.bookshelfAt(tx, ty),
            stove: this.level.stoveAt(tx, ty),
            petBed: this.level.petBedAt(tx, ty),
            berryBush: info?.objects === 'berry_bush'
                ? { ripe: berries.isRipe(this.level.name, tx, ty, clock.day), daysLeft: berries.daysLeft(this.level.name, tx, ty, clock.day) }
                : null,
            fruitTree: (() =>
            {
                const ft = fruitTrees.at(this.level.name, tx, ty);
                return ft
                    ? { kind: ft.kind, ripe: fruitTrees.isRipe(this.level.name, tx, ty, clock.day), daysLeft: fruitTrees.daysLeft(this.level.name, tx, ty, clock.day) }
                    : null;
            })(),
            signText: this.level.signAt(tx, ty),
            water: ground === 'water',
            ground,
            objects: info?.objects ?? null,
            tillable: ground !== null && isTillable(ground),
            soil: cell?.state ?? null,
            crop: crop ? { name: CROPS[crop.id].name, ripe: isRipe(crop.id, crop.days) } : null,
            resource: resource
                ? { name: resource.name, tool: resource.tool, toolName: getItem(resource.tool)!.name }
                : null,
        });
    }

    private serviceAt (tx: number, ty: number): 'general' | 'smith' | 'carpenter' | 'hunter' | 'ranch' | null
    {
        const type = this.level.buildingAt(tx, ty)?.type;
        if (type === 'general_store') { return 'general'; }
        if (type === 'blacksmith') { return 'smith'; }
        if (type === 'carpenter') { return 'carpenter'; }
        if (type === 'cabin') { return 'hunter'; }
        if (type === 'barn' && this.level.name === 'village') { return 'ranch'; }
        return null;
    }

    private playerTile ()
    {
        return this.level.worldToTile(this.player.x, this.player.y);
    }

    private computeTarget (): Target | null
    {
        const hover = this.hover();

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
        if (this.hooks.fishing.active || this.hooks.net.holding || this.hooks.combat.onlyFights) { return; }

        const item = hotbar.selectedItem();
        const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / 160);
        const hover = this.hover();
        const farHover = hover
            && !isWithinReach(this.playerTile(), { x: hover.tx, y: hover.ty }, TOOL_REACH)
            && this.outcomeAt(hover.tx, hover.ty).effect
            ? hover : null;

        let tile: HoverPoint;
        let alpha: number;

        if (this.pending) { tile = this.pending; alpha = 0.65 + 0.35 * pulse; }
        else if (farHover) { tile = farHover; alpha = 0.55; }
        else if (this.target && (item?.kind === 'tool' || item?.kind === 'seed' || item?.kind === 'placeable'
            || this.outcomeAt(this.target.tx, this.target.ty).effect))
        {
            tile = this.target;
            alpha = this.target.source === 'mouse' ? 0.65 + 0.35 * pulse : 0.35 + 0.25 * pulse;
        }
        else { return; }

        const px = 1 / this.scene.cameras.main.zoom; // one screen pixel in world units
        const outline = (x: number, y: number, opacity: number) =>
        {
            g.lineStyle(2 * px, item?.color ?? HAND.color, opacity);
            g.strokeRect(x * TILE_SIZE + px, y * TILE_SIZE + px, TILE_SIZE - 2 * px, TILE_SIZE - 2 * px);
        };
        outline(tile.tx, tile.ty, alpha);
        // The rest of an upgraded tool's area, fainter.
        this.areaOf(tile.tx, tile.ty).slice(1).forEach(t => outline(t.x, t.y, alpha * 0.5));
    }

    private flash (tx: number, ty: number, color: number, duration: number)
    {
        const flash = this.scene.add
            .rectangle((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, TILE_SIZE, TILE_SIZE, color, 0.35)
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
