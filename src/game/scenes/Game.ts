import { Scene, Input } from 'phaser';
import { EventBus } from '../EventBus';
import { SceneKey, START_MAP } from '../config';
import { DebugOverlay, type HoverTile } from '../debug/DebugOverlay';
import { DebugEvent, debugStore, type DebugStats } from '../debug/debugStore';
import { Player } from '../entities/Player';
import { hotbar } from '../state/hotbar';
import { isOverHotbar } from '../state/hotbarLayout';
import { soil } from '../state/soil';
import { ActionSystem } from '../systems/ActionSystem';
import { InputController } from '../systems/InputController';
import { findPath } from '../systems/Pathfinder';
import type { WarpJson } from '../world/MapData';
import { Level } from '../world/Level';
import { loadMap } from '../world/maps';

const STATS_INTERVAL_MS = 100;
const FADE_MS = 180;

/** Data passed when (re)starting this scene: which map to enter and where. */
export interface GameSceneData
{
    map?: string;
    spawn?: string;
}

export class Game extends Scene
{
    level: Level;
    player: Player;
    private controls: InputController;
    private overlay: DebugOverlay;
    private actions: ActionSystem;

    private mapName = START_MAP;
    private spawnName = 'default';
    private warping = false;
    private pointerInside = false;
    private statsTimer = 0;

    constructor ()
    {
        super(SceneKey.Game);
    }

    init (data: GameSceneData)
    {
        this.mapName = data?.map ?? START_MAP;
        this.spawnName = data?.spawn ?? 'default';
        this.warping = false;
        this.pointerInside = false;
        this.statsTimer = 0;
    }

    create ()
    {
        this.cameras.main.setBackgroundColor('#1a1c2c');
        this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);

        // World
        this.level = new Level(this, loadMap(this.mapName));
        this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);

        // Soil lives in the state store; draw what's there and follow changes.
        soil.cells(this.mapName).forEach(c => this.level.setSoil(c.x, c.y, c.state));
        const unsubscribeSoil = soil.subscribe((map, x, y) =>
        {
            if (map === this.mapName) { this.level.setSoil(x, y, soil.stateAt(map, x, y)); }
        });

        // Player
        const spawn = this.level.spawnPoint(this.spawnName);
        this.player = new Player(this, spawn.x, spawn.y);
        this.level.solidLayers.forEach(layer => this.physics.add.collider(this.player, layer));

        // Camera
        this.cameras.main
            .setBounds(0, 0, this.level.widthPx, this.level.heightPx)
            .startFollow(this.player, true, 0.12, 0.12);

        // Input
        this.controls = new InputController(this);
        this.input.keyboard?.on('keydown-ESC', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            this.scene.launch(SceneKey.Pause);
            this.scene.pause();
        });

        this.input.mouse?.disableContextMenu(); // right click = use tool
        this.actions = new ActionSystem(this, this.level, this.player, () => this.getHoverTile());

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
            this.overlay.apply(settings);
        };
        applySettings();

        const onTeleport = (tx: number, ty: number) => this.teleport(tx, ty);
        const onStop = () => { this.actions.cancel(); this.player.clearPath(); };
        const onReset = () => this.scene.restart({ map: this.mapName, spawn: 'default' } satisfies GameSceneData);
        const onLoadMap = (name: string) => this.scene.restart({ map: name, spawn: 'default' } satisfies GameSceneData);

        const unsubscribe = debugStore.subscribe(applySettings);
        EventBus.on(DebugEvent.Teleport, onTeleport);
        EventBus.on(DebugEvent.StopPlayer, onStop);
        EventBus.on(DebugEvent.ResetPlayer, onReset);
        EventBus.on(DebugEvent.LoadMap, onLoadMap);

        // HUD runs as its own scene on top of this one.
        this.scene.launch(SceneKey.UI);

        this.events.once('shutdown', () =>
        {
            unsubscribe();
            unsubscribeSoil();
            EventBus.off(DebugEvent.Teleport, onTeleport);
            EventBus.off(DebugEvent.StopPlayer, onStop);
            EventBus.off(DebugEvent.ResetPlayer, onReset);
            EventBus.off(DebugEvent.LoadMap, onLoadMap);
            this.scene.stop(SceneKey.UI);
        });

        EventBus.emit('current-scene-ready', this);
    }

    update (_time: number, delta: number)
    {
        const direction = this.controls.direction;
        if (direction.lengthSq() > 0) { this.actions.cancel(); } // keyboard overrides walking to a tile
        this.player.updateMovement(direction);

        this.checkWarps();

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

    /** Stepping onto a warp tile fades out and enters the target map at its spawn. */
    private checkWarps ()
    {
        if (this.warping) { return; }

        const { x, y } = this.level.worldToTile(this.player.x, this.player.y);
        const warp = this.level.warpAt(x, y);
        if (warp) { this.warpTo(warp); }
    }

    private warpTo (warp: WarpJson)
    {
        this.warping = true;
        this.actions.enabled = false;
        this.player.clearPath();
        this.player.setVelocity(0, 0);

        const camera = this.cameras.main;
        camera.once('camerafadeoutcomplete', () =>
        {
            this.scene.restart({ map: warp.to, spawn: warp.spawn } satisfies GameSceneData);
        });
        camera.fadeOut(FADE_MS, 0, 0, 0);
    }

    /** Left click: walk to that tile (if reachable). Right click: use the selected tool there (walking up to it). */
    private onPointerDown (pointer: Phaser.Input.Pointer)
    {
        if (this.warping || isOverHotbar(pointer.x, pointer.y)) { return; }

        this.pointerInside = true;

        if (pointer.rightButtonDown())
        {
            const tile = this.getHoverTile();
            if (tile) { this.actions.useAt(tile.tx, tile.ty); }
            return;
        }

        if (!pointer.leftButtonDown() || !debugStore.getState().clickToMove) { return; }

        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const goal = this.level.worldToTile(world.x, world.y);
        const start = this.level.worldToTile(this.player.x, this.player.y);

        const tiles = findPath(this.level.walkGrid(goal), start, goal);
        if (!tiles) { return; } // solid or unreachable: ignore the click, like Stardew

        this.actions.cancel();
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

    private teleport (tx: number, ty: number)
    {
        if (this.level.isBlocked(tx, ty)) { return; }

        const { x, y } = this.level.tileCenter(tx, ty);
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
                    soil: soil.stateAt(this.mapName, hover.tx, hover.ty),
                }
                : null,
            pathLength: this.player.path.length,
            facing: this.player.facing,
            tool: hotbar.selectedItem()?.name ?? null,
            target: this.actions.target
                ? { tx: this.actions.target.tx, ty: this.actions.target.ty, source: this.actions.target.source }
                : null,
        };

        EventBus.emit(DebugEvent.Stats, stats);
    }
}
