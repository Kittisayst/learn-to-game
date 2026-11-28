// The player's side of a fight: click a beast to walk up and strike it, or strike the way you face.
// Weapons and their sums are in items/weapons.ts; the beasts themselves in systems/Beasts.ts.
import { Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import { getItem } from '../items/items';
import { attackDamage, getWeapon, rollDrops, type WeaponDef } from '../items/weapons';
import { clock } from '../state/clock';
import { collection } from '../state/collection';
import { energy } from '../state/energy';
import { growth } from '../state/growth';
import { hotbar } from '../state/hotbar';
import { progress } from '../state/progress';
import { stats } from '../state/stats';
import { settings } from '../state/settings';
import type { Level } from '../world/Level';
import type { Beasts, Prey } from './Beasts';
import {
    armCounter,
    COMBO,
    consumeCounter,
    createCombo,
    hasCounter,
    nextStep,
    resetCombo,
    strikeDamage,
} from './Combo';
import { burst, hitStop, IMPACT_AT, popItem, slashArc, swingTool, thrust, thrustTrail } from './Effects';
import { findPath } from './Pathfinder';
import { FACING_VECTORS, facingFromVector } from './Targeting';

/** How often the way to a moving target is worked out again (ms). */
const REPATH = 250;

export class Combat
{
    private target: Prey | null = null;
    private since = 0;
    private readonly combo = createCombo();

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly beasts: Beasts
    ) {}

    /** Is something that can strike in hand? */
    get armed (): boolean
    {
        return !!this.weapon;
    }

    /** A weapon with no other use: it strikes the air when there is nothing else to do. */
    get onlyFights (): boolean
    {
        const id = hotbar.selectedItem()?.id;
        return id === 'spear' || id === 'sword' || id === 'iron_sword';
    }

    private get weapon (): WeaponDef | undefined
    {
        return getWeapon(hotbar.selectedItem()?.id);
    }

    /** Right click on a beast: go for it. False if there is none at that point. */
    clickAt (x: number, y: number): boolean
    {
        const prey = this.armed ? this.beasts.pick(x, y) : null;
        if (!prey) { return false; }

        this.target = prey;
        this.since = REPATH;
        return true;
    }

    /** The beast in reach the way the player faces, if any. */
    ahead (): Prey | null
    {
        const weapon = this.weapon;
        if (!weapon) { return null; }

        const way = FACING_VECTORS[this.player.facing];
        return this.beasts.near(this.player.x + way.x * weapon.reach * 0.6, this.player.y + way.y * weapon.reach * 0.6, weapon.reach * 0.75);
    }

    /** Strike the way the player faces, or toward a point. */
    swing (x?: number, y?: number)
    {
        if (this.player.isLocked || !this.armed) { return; }

        this.target = null;
        this.player.clearPath();
        if (x !== undefined && y !== undefined) { this.face(x, y); }
        this.attack(null);
    }

    cancel ()
    {
        this.target = null;
    }

    /** Called when the player takes a hit: drops the target and breaks any melee combo. */
    onHurt ()
    {
        this.target = null;
        resetCombo(this.combo);
    }

    /** Arm a counter-crit after a successful dodge. */
    armCounter ()
    {
        armCounter(this.combo, this.scene.time.now);
        burst(this.scene, this.player.x, this.player.y - 8, [0xffe066, 0xffffff], 6);
    }

    get counterReady (): boolean
    {
        return hasCounter(this.combo, this.scene.time.now);
    }

    get comboStep (): number
    {
        return this.combo.step;
    }

    update (delta: number)
    {
        const prey = this.target;
        const weapon = this.weapon;
        if (!prey) { return; }
        if (!weapon || !this.beasts.alive(prey)) { this.target = null; return; }
        if (this.player.isLocked) { return; }

        const { x, y } = prey.mind;
        if (PMath.Distance.Between(this.player.x, this.player.y, x, y) <= weapon.reach)
        {
            this.target = null;
            this.player.clearPath();
            this.face(x, y);
            this.attack(prey);
            return;
        }

        this.since += delta;
        if (this.since < REPATH) { return; }
        this.since = 0;

        const from = this.level.worldToTile(this.player.x, this.player.y);
        const goal = this.level.worldToTile(x, y);
        const tiles = findPath(this.level.walkGrid(), from, goal);
        if (!tiles) { this.target = null; return; }

        const points = this.level.waypoints(tiles);
        // The last step is to the beast itself, not the middle of its tile.
        if (points.length) { points[points.length - 1] = new PMath.Vector2(x, y); }
        else { points.push(new PMath.Vector2(x, y)); }
        this.player.setPath(points);
    }

    private face (x: number, y: number)
    {
        this.player.setFacing(facingFromVector(x - this.player.x, y - this.player.y, this.player.facing));
    }

    private attack (aimed: Prey | null)
    {
        const weapon = this.weapon!;
        const itemId = hotbar.selectedItem()!.id;
        const step = nextStep(this.combo, this.scene.time.now, weapon.cooldown);
        const reverse = step === 2;
        const heavy = step === COMBO.steps;
        const critArmed = hasCounter(this.combo, this.scene.time.now);

        this.player.lock(weapon.cooldown);
        // Even worn out you can defend yourself.
        energy.spend(itemId === 'axe' || itemId === 'pickaxe' ? 'net' : itemId);
        const pose = { x: this.player.x, y: this.player.y, facing: this.player.facing, itemId, duration: weapon.cooldown };
        if (weapon.style === 'thrust') { thrust(this.scene, pose); }
        else { swingTool(this.scene, pose, reverse); }
        sfx.play('swing');

        this.scene.time.delayedCall(weapon.cooldown * IMPACT_AT, () =>
        {
            const vfxPose = { ...pose, x: this.player.x, y: this.player.y };
            if (weapon.style === 'thrust') { thrustTrail(this.scene, vfxPose, { heavy, crit: critArmed }); }
            else { slashArc(this.scene, vfxPose, { reverse, heavy, crit: critArmed }); }

            const struck = aimed && this.beasts.alive(aimed)
                && PMath.Distance.Between(this.player.x, this.player.y, aimed.mind.x, aimed.mind.y) <= weapon.reach + TILE_SIZE / 2
                ? aimed
                : this.ahead();
            if (struck) { this.land(struck, weapon, step); }
        });
    }

    private land (prey: Prey, weapon: WeaponDef, step: number)
    {
        const counter = consumeCounter(this.combo, this.scene.time.now);
        const base = attackDamage(weapon, progress.stat('strength'));
        const { damage, crit, finisher } = strikeDamage(base, step, counter);
        const { x, y } = prey.mind;
        sfx.play('thud');
        if (crit) { sfx.play('dodged', 0.8); }
        const sparks = crit ? [0xffe066, 0xffffff, 0xffb347] : finisher ? [0xffb347, 0xf4ead2, 0xff8a7a] : [0xf4ead2, 0xff8a7a];
        burst(this.scene, x, y - 6, sparks, crit ? 10 : finisher ? 8 : 6);
        if (!settings.reduceMotion)
        {
            hitStop(this.scene, crit ? 68 : finisher ? 60 : 48);
            this.scene.cameras.main.shake(crit ? 115 : finisher ? 100 : 85, crit ? 0.0034 : finisher ? 0.0028 : 0.0022);
        }
        EventBus.emit(GameEvent.Struck, x, y - 14, damage, crit ? 'crit' : finisher ? 'finisher' : undefined);
        if (!this.beasts.strike(prey, damage)) { return; }

        const got: string[] = [];
        for (const { item, count } of rollDrops(prey.def.id, stats.luckChance))
        {
            if (!hotbar.add(item, count)) { continue; }
            collection.record(item, clock.day);
            popItem(this.scene, x, y, item);
            got.push(`+${count} ${getItem(item)!.name}`);
        }
        growth.gain(prey.def.xp);
        EventBus.emit(GameEvent.Toast, `Defeated the ${prey.def.name}${got.length ? `: ${got.join(', ')}` : ''}`);
    }
}
