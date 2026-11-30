import { Scene, Input } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import type { LearningRequest } from '../../learning/LearningScreen';
import { GAME_HEIGHT, GameEvent, HOME_MAP, SceneKey, SNEAK, START_MAP } from '../config';
import { DebugOverlay, type HoverTile } from '../debug/DebugOverlay';
import { DebugEvent, debugStore, type DebugStats } from '../debug/debugStore';
import { Player } from '../entities/Player';
import { CROPS } from '../items/crops';
import { POTIONS } from '../items/alchemy';
import { seedMaliFarm } from '../npcs/npcFarm';
import { berries } from '../state/berries';
import { buffs } from '../state/buffs';
import { clock } from '../state/clock';
import { fruitTrees } from '../state/fruitTrees';
import { greenhouse } from '../state/greenhouse';
import type { Slot } from '../state/containers';
import { energy } from '../state/energy';
import { isBurning } from '../state/fire';
import { gates } from '../state/gates';
import { faintFine, healFrom, health, type Waking } from '../state/health';
import { hives } from '../state/hives';
import { hotbar } from '../state/hotbar';
import { house } from '../state/house';
import { nature } from '../state/nature';
import { pets } from '../state/pets';
import { placed } from '../state/placed';
import { getItem } from '../items/items';
import type { ShopId } from '../items/shops';
import { social } from '../state/social';
import { BAR_Y, isOverHotbar } from '../state/hotbarLayout';
import { saveGame } from '../state/save';
import { settings } from '../state/settings';
import { skills } from '../state/skills';
import { soil } from '../state/soil';
import { wallet } from '../state/wallet';
import { weather } from '../state/weather';
import { ActionSystem } from '../systems/ActionSystem';
import { Critters } from '../systems/Critters';
import { Defenses } from '../systems/Defenses';
import { Drops } from '../systems/Drops';
import { Dodging } from '../systems/Dodging';
import { Fishing } from '../systems/Fishing';
import { Forage } from '../systems/Forage';
import { Guards } from '../systems/Guards';
import { Beasts } from '../systems/Beasts';
import { Bed } from '../systems/Bed';
import { Combat } from '../systems/Combat';
import { Wilds } from '../systems/Wilds';
import { HeldItem } from '../systems/HeldItem';
import { Hens } from '../systems/Hens';
import { Lighting } from '../systems/Lighting';
import { Livestock } from '../systems/Livestock';
import { NetCatching } from '../systems/NetCatching';
import { PetCompanion } from '../systems/PetCompanion';
import { PlayerAura } from '../systems/PlayerAura';
import { Rain } from '../systems/Rain';
import { Seasons } from '../systems/Seasons';
import { InputController } from '../systems/InputController';
import { findPath } from '../systems/Pathfinder';
import { FACING_VECTORS, facingFromVector } from '../systems/Targeting';
import { Villagers } from '../systems/Villagers';
import { burst, popItem } from '../systems/Effects';
import type { WarpJson } from '../world/MapData';
import { Level } from '../world/Level';
import { loadMap, MAP_NAMES } from '../world/maps';

const STATS_INTERVAL_MS = 100;
const FADE_MS = 180;
const SLEEP_FADE_MS = 600;
const AUTOSAVE_MS = 5000;

/** Data passed when (re)starting this scene: which map to enter and where. */
export interface GameSceneData
{
    map?: string;
    spawn?: string;
    /** Exact tile to appear on (loading a save). Falls back to the spawn if it isn't walkable. */
    at?: { x: number; y: number };
    /** HUD message to show once the scene is up. */
    toast?: string;
    /** Start the day tucked up in the bed. */
    inBed?: boolean;
}

export class Game extends Scene
{
    level: Level;
    player: Player;
    private controls: InputController;
    private overlay: DebugOverlay;
    private actions: ActionSystem;
    private villagers: Villagers;
    private fishing: Fishing;
    private forage: Forage;
    private hens: Hens;
    private livestock: Livestock;
    private lighting: Lighting;
    private critters: Critters;
    private net: NetCatching;
    private rain: Rain;
    private seasons: Seasons;
    private beasts: Beasts;
    private guards: Guards;
    private defenses: Defenses;
    pet: PetCompanion;
    private aura: PlayerAura;
    private combat: Combat;
    private wilds: Wilds;
    private bed: Bed;
    private drops: Drops;
    private dodging: Dodging;
    /** Having just got out of bed with the movement keys: no walking until they are let go. */
    private stillRising = false;
    /** A blow just landed: no other can until then. */
    private safeUntil = 0;
    private sneakKey: Input.Keyboard.Key | undefined;

    private mapName = START_MAP;
    private spawnName = 'default';
    /** True during a fade (warp or end of day): input and time are on hold. */
    private busy = false;
    private pointerInside = false;
    private statsTimer = 0;
    private autosaveTimer = 0;
    private tendTimer = 0;
    private saveFailed = false;

    constructor ()
    {
        super(SceneKey.Game);
    }

    init (data: GameSceneData)
    {
        // A save may name a map that no longer exists.
        this.mapName = data?.map && MAP_NAMES.includes(data.map) ? data.map : START_MAP;
        this.spawnName = data?.spawn ?? 'default';
        this.busy = false;
        this.pointerInside = false;
        this.statsTimer = 0;
        this.autosaveTimer = 0;
        this.tendTimer = 0;
        this.safeUntil = 0;
        this.stillRising = false;
    }

    create (data: GameSceneData)
    {
        this.cameras.main.setBackgroundColor('#1a1c2c');
        this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);

        // World
        this.level = new Level(this, loadMap(this.mapName));
        this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);

        // Soil lives in the state store; seed Mali's Village Farm on fresh games, then draw & follow changes.
        seedMaliFarm();
        soil.cells(this.mapName).forEach(c => this.level.showSoil(c.x, c.y, c));
        const unsubscribeSoil = soil.subscribe((map, x, y) =>
        {
            if (map === this.mapName) { this.level.showSoil(x, y, soil.at(map, x, y)); }
        });
        const unsubscribeBerries = berries.subscribe((map, x, y) =>
        {
            if (map === this.mapName) { this.level.refreshBerryBush(x, y, berries.isRipe(map, x, y, clock.day)); }
        });
        const unsubscribeFruitTrees = fruitTrees.subscribe((map, x, y) =>
        {
            if (map === this.mapName) { this.level.refreshFruitTree(x, y, fruitTrees.isRipe(map, x, y, clock.day)); }
        });

        // Likewise for felled trees, broken rocks, etc.
        nature.gone(this.mapName).forEach(s => this.level.setCleared(s.x, s.y, true));
        const unsubscribeNature = nature.subscribe((map, x, y) =>
        {
            if (map !== this.mapName) { return; }
            this.level.setCleared(x, y, nature.isGone(map, x, y));
            this.overlay.redrawCollision();
        });

        // And what the player has put down.
        this.clearBuildings();
        const showBuilt = (x: number, y: number) =>
        {
            const thing = placed.at(this.mapName, x, y);
            this.level.setBuilt(x, y, thing ? getItem(thing.item)!.tile! : null);
            if (thing?.item === 'campfire') { this.level.setFire(x, y, isBurning(thing.fuelUntil)); }
        };
        placed.all(this.mapName).forEach(p => showBuilt(p.x, p.y));
        const unsubscribePlaced = placed.subscribe((map, x, y) =>
        {
            if (map !== this.mapName) { return; }
            showBuilt(x, y);
            this.overlay.redrawCollision();
        });

        // Gates: shut the ones left shut, and follow changes.
        const showGate = (x: number, y: number) =>
        {
            const tile = this.level.tileInfo(x, y)?.objects;
            if (tile === 'gate' || tile === 'gate_open') { this.level.setGate(x, y, gates.isShut(this.mapName, x, y)); }
        };
        for (let y = 0; y < this.level.rows; y++)
        {
            for (let x = 0; x < this.level.cols; x++) { showGate(x, y); }
        }
        const unsubscribeGates = gates.subscribe((map, x, y) =>
        {
            if (map !== this.mapName) { return; }
            showGate(x, y);
            this.overlay.redrawCollision();
        });

        this.tendHives();

        // Player
        const at = data?.at;
        const spawn = at && !this.level.isBlocked(at.x, at.y) && !this.level.warpAt(at.x, at.y)
            ? this.level.tileCenter(at.x, at.y)
            : this.level.spawnPoint(this.spawnName);
        this.player = new Player(this, spawn.x, spawn.y);
        this.level.solidLayers.forEach(layer => this.physics.add.collider(this.player, layer));

        this.bed = new Bed(this, this.level.bed);
        this.drops = new Drops(this, this.level, this.player);
        this.villagers = new Villagers(this, this.level, this.player, {
            forage: () => this.forage,
            beasts: () => this.beasts,
            onToast: msg => EventBus.emit(GameEvent.Toast, msg),
        });
        this.hens = new Hens(this, this.level);
        this.livestock = new Livestock(this, this.level);
        // Before Fishing: both answer Space, and a press that reels the line in must not also roll.
        this.dodging = new Dodging(this, this.player, {
            direction: () =>
            {
                const keys = this.controls.direction;
                return keys.lengthSq() > 0 ? { x: keys.x, y: keys.y } : FACING_VECTORS[this.player.facing];
            },
            allowed: () => !this.busy && !this.bed.occupied && !this.fishing.active,
            interrupt: () =>
            {
                this.actions.cancel();
                this.combat.cancel();
                this.net.cancel();
                this.player.clearPath();
            },
            onDodged: () => this.combat.armCounter(),
        });
        this.fishing = new Fishing(this, this.level, this.player);
        this.forage = new Forage(this, this.level);
        new HeldItem(this, this.player, () => this.busy || this.fishing.active || this.bed.occupied);
        this.lighting = new Lighting(this, this.level, this.player);
        this.rain = new Rain(this, this.level);
        this.seasons = new Seasons(this, this.level);
        this.critters = new Critters(this, this.level);
        this.net = new NetCatching(this, this.level, this.player, this.critters);
        this.beasts = new Beasts(this, this.level, this.player, (damage, from) => this.hurt(damage, from));
        this.guards = new Guards(this, this.level, this.player, this.beasts);
        this.defenses = new Defenses(this, this.level, this.beasts);
        this.pet = new PetCompanion(this, this.level, this.player, this.beasts, this.forage);
        this.beasts.setDefenders(
            () =>
            {
                const petDef = this.pet.defender();
                return petDef ? [...this.guards.defenders(), petDef] : this.guards.defenders();
            },
            (id, dmg, from) =>
            {
                if (id === 'pet') { this.pet.hurt(dmg, from); }
                else { this.guards.hurtGuard(id, dmg, from); }
            }
        );
        this.combat = new Combat(this, this.level, this.player, this.beasts, prey => this.pet.assist(prey.id));
        this.aura = new PlayerAura(this, this.player, (x, y, r) => this.combat.applySolarPulse(x, y, r));
        this.lighting.setExtraLights(() => [...this.guards.lights(), ...this.pet.lights(), ...this.aura.lights()]);
        this.wilds = new Wilds(this, this.level, this.player, damage => this.hurt(damage), () => this.endDay('faint'));
        this.sneakKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.SHIFT, false);

        // Camera (bounds depend on the zoom, see fitCameraBounds)
        this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

        // Input
        this.controls = new InputController(this);
        this.input.keyboard?.on('keydown-ESC', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            this.save();
            this.scene.launch(SceneKey.Pause);
            this.scene.pause();
        });

        // I: backpack, C: crafting, J: collection book, P: stats, K: skill tree, M: world map, N: town villagers, H: controls.
        const menus = [['I', SceneKey.Inventory], ['C', SceneKey.Crafting], ['J', SceneKey.Book], ['P', SceneKey.Character], ['K', SceneKey.Skills], ['M', SceneKey.Map], ['N', SceneKey.Town], ['H', SceneKey.Controls]] as const;
        for (const [key, menu] of menus)
        {
            this.input.keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) =>
            {
                const typing = event.target instanceof HTMLInputElement;
                if (!event.repeat && !typing && !this.busy) { this.openMenu(menu); }
            });
        }

        // L: lesson results.
        this.input.keyboard?.on('keydown-L', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy) { this.openLearning('summary'); }
        });

        // F: eat what is in hand.
        this.input.keyboard?.on('keydown-F', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy && !this.fishing.active) { this.eat(); }
        });

        // R: trigger active companion pet's Active Skill.
        this.input.keyboard?.on('keydown-R', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy && !this.bed.occupied) { this.pet.activateSkill(); }
        });

        // V: trigger equipped Active Combat Skill (Whirlwind Cleave, Twin Volley, or Aegis Pulse).
        this.input.keyboard?.on('keydown-V', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy && !this.bed.occupied && !this.fishing.active) { this.combat.activateSkill(); }
        });

        // B: trigger equipped [B] Power-Release Buff Aura (Inner Focus, Crimson Berserk, Tempest Focus, or Solar Aegis).
        this.input.keyboard?.on('keydown-B', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy && !this.bed.occupied && !this.fishing.active) { this.activatePowerBuff(); }
        });

        // Q: toggle enemy lock-on; Tab: cycle locked enemy.
        this.input.keyboard?.on('keydown-Q', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!event.repeat && !typing && !this.busy && !this.bed.occupied && !this.fishing.active) { this.combat.toggleLock(); }
        });
        this.input.keyboard?.on('keydown-TAB', (event: KeyboardEvent) =>
        {
            const typing = event.target instanceof HTMLInputElement;
            if (!typing && !this.busy && !this.bed.occupied && !this.fishing.active)
            {
                event.preventDefault();
                if (!event.repeat) { this.combat.cycleLock(); }
            }
        });

        this.input.mouse?.disableContextMenu(); // right click = use tool
        this.actions = new ActionSystem(this, this.level, this.player, {
            getHover: () => this.getHoverTile(),
            sleep: () => this.useBed(),
            abed: () => this.bed.occupied,
            hurt: damage => this.hurt(damage, undefined, true),
            openShop: shop => this.openShop(shop),
            openSmith: () => this.openMenu(SceneKey.Smith),
            openCooking: () => this.openMenu(SceneKey.Crafting, { cooking: true }),
            talk: npcId => this.talk(npcId),
            hail: npcId => this.villagers.hail(npcId),
            openChest: (x, y) => this.openMenu(SceneKey.Inventory, { chest: { map: this.mapName, x, y } }),
            openWorkbench: (x, y) => this.openMenu(SceneKey.Crafting, { workbench: { map: this.mapName, x, y } }),
            openFurnace: () => this.openMenu(SceneKey.Crafting, { furnace: true }),
            openCauldron: () => this.openMenu(SceneKey.Crafting, { cauldron: true }),
            openCheesePress: () => this.openMenu(SceneKey.Crafting, { cheesePress: true }),
            openLoom: () => this.openMenu(SceneKey.Crafting, { loom: true }),
            openQuests: () => this.openMenu(SceneKey.Quests),
            // The library's shelves hold the lessons (and the almanac); a shelf at home has the almanac only.
            openLibrary: () => (this.mapName === 'library' ? this.openLearning('shelf') : this.openMenu(SceneKey.LibraryBook)),
            openPets: () => this.openMenu(SceneKey.Pets),
            forage: this.forage,
            fishing: this.fishing,
            hens: this.hens,
            livestock: this.livestock,
            net: this.net,
            combat: this.combat,
        });

        this.input.on(Input.Events.POINTER_MOVE, () => { this.pointerInside = true; });
        this.input.on('gameout', () => { this.pointerInside = false; });
        this.input.on(Input.Events.POINTER_DOWN, this.onPointerDown, this);

        // Debug tools
        this.overlay = new DebugOverlay(this, this.level, this.player);
        const applySettings = () =>
        {
            const settings = debugStore.getState();
            this.player.speed = settings.playerSpeed;
            this.cameras.main.setZoom(settings.zoom);
            this.fitCameraBounds();
            this.overlay.apply(settings);
        };
        applySettings();

        const onTeleport = (tx: number, ty: number) => { this.fishing.cancel(); this.teleport(tx, ty); };
        const onStop = () => { this.actions.cancel(); this.player.clearPath(); };
        const onReset = () => this.scene.restart({ map: this.mapName, spawn: 'default' } satisfies GameSceneData);
        const onLoadMap = (name: string) => this.scene.restart({ map: name, spawn: 'default' } satisfies GameSceneData);

        const onSaveNow = () =>
        {
            this.save();
            EventBus.emit(GameEvent.Toast, 'Game saved');
        };
        const onNewGame = () =>
        {
            buffs.clear();
            saveGame.startNew();
            this.scene.stop(SceneKey.Pause);
            this.scene.stop(SceneKey.Shop);
            this.scene.stop(SceneKey.Smith);
            this.scene.stop(SceneKey.Quests);
            this.scene.stop(SceneKey.Map);
            this.scene.stop(SceneKey.Town);
            this.scene.stop(SceneKey.LibraryBook);
            this.scene.stop(SceneKey.Controls);
            this.scene.stop(SceneKey.Book);
            this.scene.stop(SceneKey.Character);
            this.scene.stop(SceneKey.Skills);
            this.scene.stop(SceneKey.Pets);
            this.scene.stop(SceneKey.Dialogue);
            this.scene.restart({ map: START_MAP, spawn: 'default', toast: 'New game' } satisfies GameSceneData);
        };

        // Save when the tab is closed, reloaded or put in the background.
        const onPageHide = () => this.save();
        const onVisibility = () => { if (document.visibilityState === 'hidden') { this.save(); } };
        window.addEventListener('pagehide', onPageHide);
        document.addEventListener('visibilitychange', onVisibility);
        const removePageListeners = () =>
        {
            window.removeEventListener('pagehide', onPageHide);
            document.removeEventListener('visibilitychange', onVisibility);
        };
        // Destroying the whole game (React remount) doesn't fire "shutdown".
        this.events.once('destroy', removePageListeners);

        const unsubscribe = debugStore.subscribe(applySettings);
        EventBus.on(DebugEvent.Teleport, onTeleport);
        EventBus.on(DebugEvent.StopPlayer, onStop);
        EventBus.on(DebugEvent.ResetPlayer, onReset);
        EventBus.on(DebugEvent.LoadMap, onLoadMap);
        EventBus.on(DebugEvent.SaveNow, onSaveNow);
        EventBus.on(DebugEvent.NewGame, onNewGame);
        const onHurt = (damage: number) => this.hurt(damage);
        EventBus.on(DebugEvent.Hurt, onHurt);

        // HUD runs as its own scene on top of this one.
        this.scene.launch(SceneKey.UI);

        const message = data?.toast;
        if (message) { this.time.delayedCall(SLEEP_FADE_MS / 2, () => EventBus.emit(GameEvent.Toast, message)); }

        this.events.once('shutdown', () =>
        {
            unsubscribe();
            unsubscribeSoil();
            unsubscribeBerries();
            unsubscribeFruitTrees();
            unsubscribeNature();
            unsubscribePlaced();
            unsubscribeGates();
            EventBus.off(DebugEvent.Teleport, onTeleport);
            EventBus.off(DebugEvent.StopPlayer, onStop);
            EventBus.off(DebugEvent.ResetPlayer, onReset);
            EventBus.off(DebugEvent.LoadMap, onLoadMap);
            EventBus.off(DebugEvent.SaveNow, onSaveNow);
            EventBus.off(DebugEvent.NewGame, onNewGame);
            EventBus.off(DebugEvent.Hurt, onHurt);
            EventBus.off(GameEvent.LearningClosed, this.afterLearning, this);
            EventBus.emit(GameEvent.CloseLearning);
            removePageListeners();
            this.scene.stop(SceneKey.UI);
            this.scene.stop(SceneKey.Shop);
            this.scene.stop(SceneKey.Dialogue);
            this.scene.stop(SceneKey.Inventory);
            this.scene.stop(SceneKey.Smith);
            this.scene.stop(SceneKey.Quests);
            this.scene.stop(SceneKey.Map);
            this.scene.stop(SceneKey.Town);
            this.scene.stop(SceneKey.LibraryBook);
            this.scene.stop(SceneKey.Controls);
            this.scene.stop(SceneKey.Book);
            this.scene.stop(SceneKey.Crafting);
            this.scene.stop(SceneKey.Character);
            this.scene.stop(SceneKey.Skills);
            this.scene.stop(SceneKey.Pets);
        });

        if (data?.inBed) { this.getIntoBed(); }

        EventBus.emit('current-scene-ready', this);
        this.writeSave(); // entering a map is a checkpoint
    }

    /** A building added to a map may now stand where an older save put things: move them out front. */
    private clearBuildings ()
    {
        const taken = (x: number, y: number) => this.level.isBlocked(x, y) || !!this.level.warpAt(x, y)
            || placed.at(this.mapName, x, y) !== null || soil.at(this.mapName, x, y) !== null;

        for (const thing of placed.all(this.mapName))
        {
            if (!this.level.isStructure(thing.x, thing.y)) { continue; }

            // Below the building if it is one, otherwise (a room laid out anew) from where it was downward and up.
            const building = this.level.buildingAt(thing.x, thing.y);
            const first = building ? building.y + building.h : thing.y;
            const rows = Array.from({ length: this.level.rows }, (_, i) => (first + i) % this.level.rows);
            for (const y of rows)
            {
                const x = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map(dx => thing.x + dx).find(at => !taken(at, y));
                if (x !== undefined) { placed.relocate(this.mapName, thing, { x, y }); break; }
            }
        }
    }

    /** Unpicked wild forageables on the current map (used by WorldMap radar). */
    forageSpots (): { x: number; y: number; item: string }[]
    {
        return this.forage?.positions() ?? [];
    }

    private eat ()
    {
        const item = hotbar.selectedItem();
        if (!item || this.player.isLocked) { return; }

        const gate = skills.gateReason(item.id);
        if (gate)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, gate);
            return;
        }

        const potion = POTIONS[item.id];
        if (potion)
        {
            this.drinkPotion(item.id, item.name, item.color, potion);
            return;
        }

        if (!item.energy || (energy.isFull && health.isFull))
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, item.energy ? "You're not hungry" : `You can't eat the ${item.name}`);
            return;
        }

        this.actions.cancel();
        this.net.cancel();
        this.player.lock(450);
        hotbar.consumeSelected();
        const gained = energy.restoreBy(item.energy);
        const healed = health.heal(healFrom(item.energy));
        sfx.play('eat');
        popItem(this, this.player.x, this.player.y - 18, item.id);
        EventBus.emit(GameEvent.Toast, `Ate the ${item.name}: +${gained} energy${healed ? `, +${healed} health` : ''}`);
    }

    private drinkPotion (id: string, name: string, color: number, potion: (typeof POTIONS)[string])
    {
        this.actions.cancel();
        this.net.cancel();
        this.player.lock(350);
        hotbar.consumeSelected();

        const parts: string[] = [];
        const pwr = skills.potionPowerFactor;
        const dur = skills.potionDurationFactor;
        if (potion.full)
        {
            const h = health.heal(health.max);
            const e = energy.restoreBy(energy.max);
            parts.push(`Full HP (+${h}) & EN (+${e})`);
        }
        else
        {
            if (potion.heal) { parts.push(`+${health.heal(Math.round(potion.heal * pwr))} HP`); }
            if (potion.energy) { parts.push(`+${energy.restoreBy(Math.round(potion.energy * pwr))} EN`); }
        }
        if (potion.curePoison && this.wilds.curePoison())
        {
            parts.push('Poison cured');
        }
        if (potion.buff)
        {
            const ms = Math.round(potion.buff.ms * dur);
            buffs.apply(potion.buff.kind, ms);
            parts.push(`${potion.buff.label} (${Math.round(ms / 1000)}s)`);
        }

        sfx.play('eat');
        popItem(this, this.player.x, this.player.y - 18, id);
        burst(this, this.player.x, this.player.y - 8, [color, 0xffffff], 10);
        EventBus.emit(GameEvent.Toast, `Drank ${name}${parts.length ? `: ${parts.join(', ')}` : ''}`);
    }

    /** Get into the bed, or if already in it, sleep. Returns a hint to show. */
    private useBed (): string | undefined
    {
        if (this.bed.occupied)
        {
            this.endDay('bed');
            return undefined;
        }
        this.getIntoBed();
        return 'Right click the bed again to sleep, or walk to get up';
    }

    private getIntoBed ()
    {
        if (!this.level.bed) { return; }

        this.actions.cancel();
        this.combat.cancel();
        this.net.cancel();
        // Stand (unseen) where one gets out, so that saving and loading find a free tile.
        const side = this.level.spawnPoint('bed');
        this.player.clearPath();
        this.player.body?.reset(side.x, side.y);
        this.player.setHidden(true);
        this.bed.getIn();
    }

    private leaveBed ()
    {
        this.bed.getUp();
        this.player.setHidden(false);
        this.player.setFacing('left');
    }

    /** Take a blow: it shows, and with no health left the player faints. `from` knocks the player away. */
    private hurt (damage: number, from?: { x: number; y: number }, own = false)
    {
        // A moment's grace after each, so that a pack can't finish you at once. Not for what you do to yourself
        // (`own`): every swing at a hive tree stings.
        if (this.busy || debugStore.getState().godMode) { return; }
        // Rolled out of the way: nothing lands, and the beast's attack is wasted. Not for what you do to yourself.
        if (!own && this.dodging.avoids()) { return; }
        if (!own && this.time.now < this.safeUntil) { return; }
        this.safeUntil = this.time.now + 1000;

        if (from)
        {
            const away = Math.atan2(this.player.y - from.y, this.player.x - from.x);
            this.dodging.cancel();
            this.player.shove(Math.cos(away) * 150, Math.sin(away) * 150, 140);
            this.actions.cancel();
            this.combat.onHurt();
        }
        this.fishing.cancel();
        const lost = health.damage(damage);
        sfx.play('hurt');
        this.player.playAction('hurt', 220);
        this.player.setTint(0xff7a6b);
        this.time.delayedCall(220, () => this.player.clearTint());
        if (!settings.reduceMotion) { this.cameras.main.shake(140, 0.004); }
        EventBus.emit(GameEvent.Hurt, lost);
        if (health.fainted) { this.endDay('faint'); }
    }

    /** Face each other and open the conversation; the game waits while it's open. */
    private talk (npcId: string)
    {
        this.villagers.face(npcId, this.player.x, this.player.y);
        const at = this.level.npcTile(npcId);
        if (at)
        {
            const { x, y } = this.level.tileCenter(at.x, at.y);
            this.player.setFacing(facingFromVector(x - this.player.x, y - this.player.y, this.player.facing));
        }

        this.player.clearPath();
        this.player.setVelocity(0, 0);
        social.chat(npcId, clock.day);
        this.scene.launch(SceneKey.Dialogue, { npc: npcId });
        this.scene.pause();
    }

    /** Show the lesson screens (drawn by React) over the game, which waits (with its clock) until they close. */
    openLearning (view: LearningRequest['view'])
    {
        this.standStill();
        this.scene.pause();
        EventBus.once(GameEvent.LearningClosed, this.afterLearning, this);
        EventBus.emit(GameEvent.OpenLearning, { view, day: clock.day } satisfies LearningRequest);
    }

    private afterLearning (then?: 'almanac')
    {
        this.save();
        // The almanac is a screen of its own: the game goes on waiting for that one.
        if (then === 'almanac') { this.scene.launch(SceneKey.LibraryBook, {}); return; }
        this.scene.resume();
    }

    /** Drop whatever the player was doing, and save, before a screen opens. */
    private standStill ()
    {
        this.actions.cancel();
        this.fishing.cancel();
        this.net.cancel();
        this.player.clearPath();
        this.player.setVelocity(0, 0);
        this.dodging.cancel();
        this.save();
    }

    /** Open a menu screen over the game, which waits (with its clock) until the screen closes. */
    private openMenu (key: string, data?: object)
    {
        this.standStill();
        // Always pass something: given nothing, Phaser hands the screen the data of the last time again.
        this.scene.launch(key, data ?? {});
        this.scene.pause();
    }

    /** The shop is its own scene; the game (and the clock) waits while it's open. */
    private openShop (shop: ShopId)
    {
        this.fishing.cancel();
        this.player.clearPath();
        this.player.setVelocity(0, 0);
        this.scene.launch(SceneKey.Shop, { shop });
        this.scene.pause();
    }

    /** Toss an item stack onto the ground near the player (from the backpack or a storage box). */
    dropItem (slot: Slot)
    {
        this.drops.spawn(slot);
    }

    /** Save now, unless a fade is in progress (the player may be on a warp or mid-sleep). */
    save ()
    {
        if (!this.busy) { this.writeSave(); }
    }

    private writeSave ()
    {
        const tile = this.level.worldToTile(this.player.x, this.player.y);
        const ok = saveGame.write({ map: this.mapName, x: tile.x, y: tile.y });

        if (!ok && !this.saveFailed) { EventBus.emit(GameEvent.Toast, 'Could not save the game'); }
        this.saveFailed = !ok;
    }

    /**
     * Keep the camera inside the map; a map smaller than the view is centred, clear of the hotbar if it fits.
     * It may scroll past the bottom edge by the hotbar's height, so the last rows are never hidden under it.
     */
    private fitCameraBounds ()
    {
        const camera = this.cameras.main;
        const { widthPx, heightPx, margin } = this.level;
        const width = widthPx + 2 * margin.side;
        const height = heightPx + margin.top + margin.bottom;
        const padX = Math.max(0, camera.width / camera.zoom - width) / 2;
        const freeY = Math.max(0, camera.height / camera.zoom - height);
        // Room the hotbar still needs below, beyond what the scenery already gives.
        const below = Math.max(0, (GAME_HEIGHT - BAR_Y) / camera.zoom - margin.bottom);
        const padTop = Math.max(0, freeY - below) / 2;

        camera.setBounds(
            -margin.side - padX, -margin.top - padTop,
            width + 2 * padX, height + padTop + Math.max(freeY - padTop, below),
        );
    }

    update (time: number, delta: number)
    {
        this.level.animate(time);
        const direction = this.controls.direction;
        // A press of the movement keys gets you out of bed, and does nothing more.
        if (this.bed.occupied && direction.lengthSq() > 0 && !this.busy)
        {
            this.leaveBed();
            this.stillRising = true;
        }
        if (this.stillRising)
        {
            this.stillRising = direction.lengthSq() > 0;
            direction.set(0, 0);
        }
        this.bed.update(time);
        this.player.sneaking = this.sneakKey?.isDown ?? false;
        if (direction.lengthSq() > 0)
        {
            this.actions.cancel(); // keyboard overrides walking to a tile
            this.net.cancel();
            this.combat.cancel();
            if (this.fishing.isWaiting) { this.fishing.cancel(); }
        }
        if (this.fishing.active) { direction.set(0, 0); } // stand still while a fish is on
        this.dodging.update();
        this.player.updateMovement(direction);

        this.checkWarps();
        this.passTime(delta);
        buffs.tick(delta);
        skills.tick(delta);
        this.tendTimer += delta;
        if (this.tendTimer >= 250)
        {
            this.tendTimer = 0;
            this.tendFires();
            this.tendHives();
        }
        this.villagers.update(delta);
        this.hens.update(delta);
        this.livestock.update(delta);
        this.fishing.update(delta);
        this.aura.update(delta);
        this.lighting.update(time);
        this.seasons.update(delta);
        this.rain.update(delta);
        // The player first: creature sounds are heard from there. Reuse villagerPositions once per frame.
        const { x, y } = this.player;
        const villagerPositions = this.villagers.positions();
        const critterScale = pets.nimbleStalkActive ? 0.25 : this.player.sneaking ? SNEAK.noticed : 1;
        this.critters.update(delta, [{ x, y, scale: critterScale }, ...villagerPositions]);
        this.net.update();
        if (!this.busy)
        {
            this.drops.update(delta, time);
            this.guards.update(delta);
            this.defenses.update(delta);
            this.pet.update(delta);
            this.beasts.update(delta);
            this.combat.update(delta);
            this.wilds.update(delta);
        }
        this.level.fadeTall(this.player.x, this.player.y);
        if (this.level.stir('player', this.player.x, this.player.y)) { sfx.play('rustle'); }
        for (let i = 0; i < villagerPositions.length; i++)
        {
            const v = villagerPositions[i];
            this.level.stir(v.id, v.x, v.y);
        }
        const henPositions = this.hens.positions();
        for (let i = 0; i < henPositions.length; i++)
        {
            const h = henPositions[i];
            this.level.stir(h.id, h.x, h.y);
        }

        this.autosaveTimer += delta;
        if (this.autosaveTimer >= AUTOSAVE_MS)
        {
            this.autosaveTimer = 0;
            this.save();
        }

        const hover = this.getHoverTile();
        this.actions.update();
        this.overlay.update(hover);

        this.statsTimer += delta;
        if (this.statsTimer >= STATS_INTERVAL_MS)
        {
            this.statsTimer = 0;
            this.publishStats(hover);
        }
    }

    /** Which hives there are today, and which hold honey. */
    private tendHives ()
    {
        const map = this.mapName;
        const natural = this.level.naturalHives;
        const spots = [...natural, ...hives.hungOn(map).filter(h => !natural.some(n => n.x === h.x && n.y === h.y))];

        this.level.setHives(spots
            .filter(({ x, y }) => hives.isThere(map, x, y, natural.some(n => n.x === x && n.y === y), clock.day))
            .map(({ x, y }) => ({ x, y, ripe: hives.isRipe(map, x, y, clock.day) })));
    }

    /** Campfires go out when their wood is used up. */
    private tendFires ()
    {
        for (const thing of placed.all(this.mapName))
        {
            if (thing.item === 'campfire') { this.level.setFire(thing.x, thing.y, isBurning(thing.fuelUntil)); }
        }
    }

    /** Stepping onto a warp tile fades out and enters the target map at its spawn. */
    private checkWarps ()
    {
        if (this.busy) { return; }

        const { x, y } = this.level.worldToTile(this.player.x, this.player.y);
        const warp = this.level.warpAt(x, y);
        if (!warp) { return; }
        if (warp.to === 'greenhouse' && !greenhouse.unlocked)
        {
            sfx.play('deny');
            this.player.clearPath();
            this.player.body?.reset(this.player.x, this.level.tileCenter(x, y + 1).y);
            EventBus.emit(GameEvent.Toast, 'Greenhouse needs repairs! Talk to Boun (Carpenter): 1200g, 30 Wood, 20 Stone');
            return;
        }
        this.warpTo(warp);
    }

    private warpTo (warp: WarpJson)
    {
        this.hold();
        sfx.play('door');

        const camera = this.cameras.main;
        camera.once('camerafadeoutcomplete', () =>
        {
            const dest = warp.to === HOME_MAP ? house.mapName : warp.to;
            this.scene.restart({ map: dest, spawn: warp.spawn } satisfies GameSceneData);
        });
        camera.fade(FADE_MS, 0, 0, 0, true); // force: a fade-in may still be running
    }

    /** Stop the player and input ahead of a fade. */
    private hold ()
    {
        this.busy = true;
        this.dodging.cancel();
        this.actions.enabled = false;
        this.actions.cancel();
        this.fishing.cancel();
        this.net.cancel();
        this.player.clearPath();
        this.player.setVelocity(0, 0);
    }

    private passTime (delta: number)
    {
        if (this.busy) { return; }

        clock.advance(delta * debugStore.getState().timeScale);
        if (clock.isDayOver) { this.endDay('late'); }
    }

    /** Fade to black, start the next day. Passing out (too late) or fainting also puts you back home. */
    private endDay (how: Waking)
    {
        if (this.busy) { return; }

        this.hold();
        this.player.lock(SLEEP_FADE_MS * 2);

        const camera = this.cameras.main;
        camera.once('camerafadeoutcomplete', () =>
        {
            // Fainting costs part of what you had; tonight's sales come after.
            const fine = how === 'faint' ? faintFine(wallet.money) : 0;
            wallet.earn(-fine);
            const sales = clock.nextDay();
            energy.wake(how !== 'bed');
            health.wake(how);
            sfx.play('newday');
            if (sales.total > 0) { sfx.play('coin', 0.9); }
            const earned = (weather.isRaining ? ' — it is raining' : '')
                + (sales.total > 0 ? ` — sold ${sales.count} for ${sales.total}g` : '');

            if (how !== 'bed')
            {
                const what = how === 'faint' ? `You fainted and lost ${fine}g` : 'You passed out';
                const toast = `${what}... Day ${clock.day}${earned}`;
                this.scene.restart({ map: house.mapName, spawn: 'bed', toast, inBed: true } satisfies GameSceneData);
                return;
            }

            this.writeSave();
            camera.fadeFrom(SLEEP_FADE_MS, 0, 0, 0, true);
            this.busy = false;
            this.actions.enabled = true;
            EventBus.emit(GameEvent.Toast, `Day ${clock.day}${earned}`);
        });
        camera.fade(SLEEP_FADE_MS, 0, 0, 0, true);
    }

    /**
     * Left click: walk to that tile (if reachable), or open the box / shop clicked on.
     * Right click: use the selected tool there (walking up to it).
     */
    private onPointerDown (pointer: Phaser.Input.Pointer)
    {
        if (this.busy || isOverHotbar(pointer.x, pointer.y)) { return; }
        // Ignore clicks on the top-left Status Medallion, far-left [R] Pet button, and visible bottom-right [B]/[V] buttons.
        if (pointer.x >= 8 && pointer.x <= 78 && pointer.y >= 6 && pointer.y <= 78) { return; }
        if (pointer.x >= 12 && pointer.x <= 76 && pointer.y >= 468 && pointer.y <= 532) { return; }
        const hasV = !!skills.activeSkillDef;
        const hasB = !!skills.activeBuffSkillDef;
        if ((hasV || hasB) && pointer.x >= 884 && pointer.x <= 948 && pointer.y >= (hasV && hasB ? 404 : 468) && pointer.y <= 532) { return; }

        this.pointerInside = true;
        if (this.bed.occupied)
        {
            // Right click on the bed: sleep. Any other click: get up, and no more than that.
            const at = this.getHoverTile();
            const onBed = !!at && this.level.tileInfo(at.tx, at.ty)?.objects === 'bed';
            if (pointer.rightButtonDown() && onBed) { EventBus.emit(GameEvent.Toast, this.useBed() ?? 'Good night'); }
            else { this.leaveBed(); }
            return;
        }
        if (this.fishing.active) { this.fishing.press(); return; }

        if (pointer.rightButtonDown())
        {
            if (this.combat.armed)
            {
                const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
                if (this.combat.clickAt(point.x, point.y)) { this.actions.cancel(); return; }
            }
            this.combat.cancel();
            if (this.net.holding)
            {
                const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
                this.actions.cancel();
                if (this.net.clickAt(point.x, point.y)) { return; }
            }
            const tile = this.getHoverTile();
            if (tile) { this.actions.useAt(tile.tx, tile.ty); }
            return;
        }

        if (!pointer.leftButtonDown()) { return; }

        // Left click on a box or the shop walks over and opens it.
        const clicked = this.getHoverTile();
        if (clicked && this.actions.openAt(clicked.tx, clicked.ty)) { return; }

        if (!debugStore.getState().clickToMove) { return; }

        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const goal = this.level.worldToTile(world.x, world.y);
        const start = this.level.worldToTile(this.player.x, this.player.y);

        const tiles = findPath(this.level.walkGrid(goal), start, goal);
        if (!tiles) { return; } // solid or unreachable: ignore the click, like Stardew

        this.actions.cancel();
        this.net.cancel();
        this.combat.cancel();
        this.player.setPath(this.level.waypoints(tiles));
    }

    private getHoverTile (): HoverTile | null
    {
        if (!this.pointerInside) { return null; }

        const pointer = this.input.activePointer;
        if (isOverHotbar(pointer.x, pointer.y)) { return null; }

        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const { x: tx, y: ty } = this.level.worldToTile(world.x, world.y);

        if (tx < 0 || ty < 0 || tx >= this.level.cols || ty >= this.level.rows) { return null; }
        return { tx, ty, blocked: this.level.isBlocked(tx, ty) };
    }

    /** Trigger the equipped [V] Active Combat Skill (also callable from the HUD button). */
    activateCombatSkill ()
    {
        if (this.busy || this.bed.occupied || this.fishing.active) { return; }
        this.combat.activateSkill();
    }

    /** Trigger the equipped [B] Power-Release Buff Aura (also callable from the HUD button). */
    activatePowerBuff ()
    {
        if (this.busy || this.bed.occupied || this.fishing.active) { return; }
        this.combat.activatePowerBuff(this.aura, () => this.wilds.curePoison());
    }

    private teleport (tx: number, ty: number)
    {
        if (this.level.isBlocked(tx, ty)) { return; }

        const { x, y } = this.level.tileCenter(tx, ty);
        if (this.bed.occupied) { this.leaveBed(); }
        this.actions.cancel();
        this.player.clearPath();
        this.player.body?.reset(x, y);
    }

    private publishStats (hover: HoverTile | null)
    {
        const { x, y } = this.player;
        const tile = this.level.worldToTile(x, y);

        const stats: DebugStats = {
            fps: this.game.loop.actualFps,
            map: this.mapName,
            x, y,
            tx: tile.x, ty: tile.y,
            hover: hover
                ? {
                    ...hover,
                    info: this.level.tileInfo(hover.tx, hover.ty),
                    soil: soil.at(this.mapName, hover.tx, hover.ty)?.state ?? null,
                    crop: this.describeCrop(hover.tx, hover.ty),
                }
                : null,
            pathLength: this.player.path.length,
            facing: this.player.facing,
            tool: hotbar.selectedItem()?.name ?? null,
            day: clock.day,
            time: clock.timeLabel(),
            savedAt: saveGame.lastSavedAt?.toLocaleTimeString() ?? null,
            money: wallet.money,
            binValue: wallet.binValue,
            target: this.actions.target
                ? { tx: this.actions.target.tx, ty: this.actions.target.ty, source: this.actions.target.source }
                : null,
        };

        EventBus.emit(DebugEvent.Stats, stats);
    }

    /** "turnip 1/3" for the debug panel. */
    private describeCrop (tx: number, ty: number): string | null
    {
        const crop = soil.at(this.mapName, tx, ty)?.crop;
        return crop ? `${crop.id} ${crop.days}/${CROPS[crop.id].growDays}` : null;
    }
}
