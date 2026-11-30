// Catching creatures with the net. Right-click one to go up to it and swing; E swings at whatever is in
// front. Something already fleeing gets away, so walk up quietly (Shift) or own a longer net.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import { getItem } from '../items/items';
import { clock } from '../state/clock';
import { collection } from '../state/collection';
import { energy } from '../state/energy';
import { hotbar } from '../state/hotbar';
import { XP } from '../items/xp';
import { growth } from '../state/growth';
import { pets } from '../state/pets';
import { skills } from '../state/skills';
import { upgrades } from '../state/upgrades';
import type { Level } from '../world/Level';
import { EXHAUSTED } from './ActionSystem';
import type { Critters, Quarry } from './Critters';
import { burst, IMPACT_AT, popItem, swingTool } from './Effects';
import { findPath } from './Pathfinder';
import { FACING_VECTORS, facingFromVector } from './Targeting';

/** How far from the player's feet the net reaches (px), at net level 0, 1 and 2. */
const REACH = [24, 30, 36];
/** Times we step after something that has drifted off while we crept up. */
const FOLLOW = 3;

export class NetCatching
{
    /** What we're walking up to. */
    private chasing: Quarry | null = null;
    private follows = 0;
    private readonly marker: GameObjects.Graphics;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly critters: Critters
    )
    {
        this.marker = scene.add.graphics().setDepth(37);
    }

    get holding (): boolean
    {
        return hotbar.selectedItem()?.id === 'net';
    }

    private get reach (): number
    {
        const base = REACH[upgrades.level('net')];
        return pets.nimbleStalkActive ? Math.round(base * 1.5) : base;
    }

    /** Right click at a world point. False if there is no creature there. */
    clickAt (x: number, y: number): boolean
    {
        const quarry = this.critters.pick(x, y);
        if (!quarry) { return false; }

        this.chasing = null;
        if (this.player.isLocked) { return true; }

        if (this.distanceTo(quarry) <= this.reach)
        {
            this.player.clearPath();
            this.swing(quarry);
            return true;
        }

        this.follows = FOLLOW;
        this.approach(quarry);
        return true;
    }

    /** Walk to where the net just reaches, no closer than need be. */
    private approach (quarry: Quarry)
    {
        const ground = quarry.ground();
        const from = this.level.worldToTile(this.player.x, this.player.y);
        // Points all round it that we could stand on (it may be over water), nearest to us first.
        const stands = [0.85, 0.6].flatMap(part => Array.from({ length: 12 }, (_, i) =>
        {
            const angle = i * Math.PI / 6;
            return new PMath.Vector2(ground.x + Math.cos(angle) * this.reach * part, ground.y + Math.sin(angle) * this.reach * part);
        }))
            // room for our feet: a point hard against water or a wall can never be reached
            .filter(p => [[-5, -5], [5, -5], [-5, 5], [5, 5]].every(([dx, dy]) =>
            {
                const t = this.level.worldToTile(p.x + dx, p.y + dy);
                return !this.level.isBlocked(t.x, t.y);
            }))
            .sort((a, b) => PMath.Distance.Between(this.player.x, this.player.y, a.x, a.y)
                - PMath.Distance.Between(this.player.x, this.player.y, b.x, b.y));

        let stand: PMath.Vector2 | undefined;
        let tiles: ReturnType<typeof findPath> = null;
        for (stand of stands)
        {
            const goal = this.level.worldToTile(stand.x, stand.y);
            tiles = findPath(this.level.walkGrid(goal), from, goal);
            if (tiles) { break; }
        }
        if (!tiles || !stand)
        {
            this.chasing = null;
            this.toast(`Can't get close enough`);
            return;
        }

        const points = this.level.waypoints(tiles);
        points[points.length - 1] = stand;
        this.player.setPath(points);
        this.chasing = quarry;
    }

    /** Swing toward a point, or the way the player faces. */
    swingToward (x?: number, y?: number)
    {
        if (this.player.isLocked) { return; }

        this.chasing = null;
        this.player.clearPath();
        if (x !== undefined && y !== undefined)
        {
            this.player.setFacing(facingFromVector(x - this.player.x, y - this.player.y, this.player.facing));
        }
        this.swing(null);
    }

    cancel ()
    {
        this.chasing = null;
    }

    update ()
    {
        const g = this.marker;
        g.clear();
        if (!this.holding) { this.chasing = null; return; }

        // Corners round the creature under the pointer, or the one we're after.
        const pointer = this.scene.input.activePointer;
        const at = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const marked = this.chasing ?? this.critters.pick(at.x, at.y);
        if (marked)
        {
            const { x, y } = marked.at();
            g.lineStyle(0.7, 0x74b2e0, 0.9);
            for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
            {
                g.lineBetween(x + dx * 7, y + dy * 6, x + dx * 4, y + dy * 6);
                g.lineBetween(x + dx * 7, y + dy * 6, x + dx * 7, y + dy * 3);
            }
        }

        if (!this.chasing) { return; }
        if (!this.chasing.isCalm())
        {
            this.chasing = null;
            this.player.clearPath();
            this.toast('It noticed you!');
        }
        else if (!this.player.isFollowingPath && !this.player.isLocked)
        {
            const quarry = this.chasing;
            if (this.distanceTo(quarry) > this.reach && this.follows > 0)
            {
                this.follows--;
                this.approach(quarry);
                return;
            }
            this.chasing = null;
            this.swing(quarry);
        }
    }

    /** `quarry` is what was aimed at; without one, whatever is calm in front. */
    private swing (quarry: Quarry | null)
    {
        const gate = skills.gateReason('net');
        if (gate)
        {
            sfx.play('deny');
            this.toast(gate);
            return;
        }
        if (energy.exhausted)
        {
            sfx.play('deny');
            this.toast(EXHAUSTED);
            return;
        }
        energy.spend('net');

        const item = getItem('net')!;
        if (quarry)
        {
            const { x, y } = quarry.ground();
            this.player.setFacing(facingFromVector(x - this.player.x, y - this.player.y, this.player.facing));
        }

        const { useMs } = item;
        this.player.lock(useMs);
        swingTool(this.scene, { x: this.player.x, y: this.player.y, facing: this.player.facing, itemId: 'net', duration: useMs });
        sfx.play('swing');

        this.scene.time.delayedCall(useMs * IMPACT_AT, () => this.land(quarry));
    }

    /** The net comes down. */
    private land (aimed: Quarry | null)
    {
        const ahead = FACING_VECTORS[this.player.facing];
        const caught = aimed
            ?? this.critters.pickNear(this.player.x + ahead.x * TILE_SIZE, this.player.y + ahead.y * TILE_SIZE, this.reach * 0.7);

        if (!caught) { return; }
        if (!caught.isCalm() || this.distanceTo(caught) > this.reach + 5)
        {
            sfx.play('deny');
            this.toast('It got away...');
            return;
        }

        const itemId = caught.species.catch?.item;
        if (!itemId)
        {
            this.toast(`A net alone won't catch that ${caught.species.name.toLowerCase()}`);
            return;
        }
        if (!hotbar.add(itemId))
        {
            this.toast('Inventory full');
            return;
        }

        const { x, y } = caught.at();
        caught.take();
        sfx.play('harvest');
        burst(this.scene, x, y, [0xf2c94c, 0xffffff, 0x74b2e0], 7);
        popItem(this.scene, x, y, itemId);
        growth.gain(XP.catch);
        const news = collection.record(itemId, clock.day);
        this.toast(`Caught: ${getItem(itemId)!.name}!${news ? `  ${news}` : ''}`);
    }

    private distanceTo (quarry: Quarry): number
    {
        const { x, y } = quarry.ground();
        return PMath.Distance.Between(this.player.x, this.player.y, x, y);
    }

    private toast (message: string)
    {
        EventBus.emit(GameEvent.Toast, message);
    }
}
