import { Scene, Input } from 'phaser';
import { EventBus } from '../EventBus';
import { SceneKey } from '../config';
import { DebugOverlay, type HoverTile } from '../debug/DebugOverlay';
import { DebugEvent, debugStore, type DebugStats } from '../debug/debugStore';
import { Player } from '../entities/Player';
import { InputController } from '../systems/InputController';
import { findPath } from '../systems/Pathfinder';
import { LEVEL_1, Level } from '../world/Level';

const STATS_INTERVAL_MS = 100;

export class Game extends Scene
{
    level: Level;
    player: Player;
    private controls: InputController;
    private overlay: DebugOverlay;

    private pointerInside = false;
    private statsTimer = 0;

    constructor ()
    {
        super(SceneKey.Game);
    }

    create ()
    {
        this.pointerInside = false;
        this.statsTimer = 0;
        this.cameras.main.setBackgroundColor('#1a1c2c');

        // World
        this.level = new Level(this, LEVEL_1);
        this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);

        // Player
        this.player = new Player(this, this.level.spawn.x, this.level.spawn.y);
        this.physics.add.collider(this.player, this.level.layer);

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
        const onStop = () => this.player.clearPath();
        const onReset = () =>
        {
            const { x, y } = this.level.worldToTile(this.level.spawn.x, this.level.spawn.y);
            this.teleport(x, y);
        };

        const unsubscribe = debugStore.subscribe(applySettings);
        EventBus.on(DebugEvent.Teleport, onTeleport);
        EventBus.on(DebugEvent.StopPlayer, onStop);
        EventBus.on(DebugEvent.ResetPlayer, onReset);

        // HUD runs as its own scene on top of this one.
        this.scene.launch(SceneKey.UI);

        this.events.once('shutdown', () =>
        {
            unsubscribe();
            EventBus.off(DebugEvent.Teleport, onTeleport);
            EventBus.off(DebugEvent.StopPlayer, onStop);
            EventBus.off(DebugEvent.ResetPlayer, onReset);
            this.scene.stop(SceneKey.UI);
        });

        EventBus.emit('current-scene-ready', this);
    }

    update (_time: number, delta: number)
    {
        this.player.updateMovement(this.controls.direction);

        const hover = this.getHoverTile();
        this.overlay.update(hover);

        this.statsTimer += delta;
        if (this.statsTimer >= STATS_INTERVAL_MS)
        {
            this.statsTimer = 0;
            this.publishStats(hover);
        }
    }

    /** Left click: walk to that tile (if reachable). */
    private onPointerDown (pointer: Phaser.Input.Pointer)
    {
        if (!pointer.leftButtonDown() || !debugStore.getState().clickToMove) { return; }

        this.pointerInside = true;
        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const goal = this.level.worldToTile(world.x, world.y);
        const start = this.level.worldToTile(this.player.x, this.player.y);

        const tiles = findPath(this.level, start, goal);
        if (!tiles) { return; } // solid or unreachable: ignore the click, like Stardew

        const waypoints = tiles.map(t => this.level.tileCenter(t.x, t.y));
        if (waypoints.length > 1) { waypoints.shift(); } // we're already standing on the first tile

        this.player.setPath(waypoints);
    }

    private getHoverTile (): HoverTile | null
    {
        if (!this.pointerInside) { return null; }

        const pointer = this.input.activePointer;
        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const { x: tx, y: ty } = this.level.worldToTile(world.x, world.y);

        if (tx < 0 || ty < 0 || tx >= this.level.cols || ty >= this.level.rows) { return null; }
        return { tx, ty, blocked: this.level.isBlocked(tx, ty) };
    }

    private teleport (tx: number, ty: number)
    {
        if (this.level.isBlocked(tx, ty)) { return; }

        const { x, y } = this.level.tileCenter(tx, ty);
        this.player.clearPath();
        this.player.body?.reset(x, y);
    }

    private publishStats (hover: HoverTile | null)
    {
        const { x, y } = this.player;
        const tile = this.level.worldToTile(x, y);

        const stats: DebugStats = {
            fps: this.game.loop.actualFps,
            x, y,
            tx: tile.x, ty: tile.y,
            hover,
            pathLength: this.player.path.length,
        };

        EventBus.emit(DebugEvent.Stats, stats);
    }
}
