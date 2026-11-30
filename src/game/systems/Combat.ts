// The player's side of a fight: click a beast to walk up and strike it, or strike the way you face.
// Weapons and their sums are in items/weapons.ts; the beasts themselves in systems/Beasts.ts.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import type { Player } from '../entities/Player';
import { getItem } from '../items/items';
import { attackDamage, getWeapon, rollDrops, type WeaponDef } from '../items/weapons';
import { buffs } from '../state/buffs';
import { clock } from '../state/clock';
import { collection } from '../state/collection';
import { energy } from '../state/energy';
import { growth } from '../state/growth';
import { health } from '../state/health';
import { hotbar } from '../state/hotbar';
import { progress } from '../state/progress';
import { skills } from '../state/skills';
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
import { burst, drawBow, hitStop, IMPACT_AT, popItem, slashArc, swingTool, thrust, thrustTrail } from './Effects';
import { cycleLockTarget, pickLockTarget, shouldKeepLock } from './LockOn';
import { findPath } from './Pathfinder';
import type { PlayerAura } from './PlayerAura';
import { ARROW, createProjectile, stepProjectile, type Projectile } from './Projectiles';
import { FACING_VECTORS, facingFromVector, type Facing8 } from './Targeting';

/** How often the way to a moving target is worked out again (ms). */
const REPATH = 250;

const LOOK_VECTORS: Record<Facing8, { x: number; y: number }> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
    up_left: { x: -1, y: -1 },
    up_right: { x: 1, y: -1 },
    down_left: { x: -1, y: 1 },
    down_right: { x: 1, y: 1 },
};

export class Combat
{
    private target: Prey | null = null;
    private locked: Prey | null = null;
    private readonly reticle: GameObjects.Graphics;
    private readonly arrows: { body: Projectile; sprite: GameObjects.Image; pierce?: boolean; hitIds?: Set<string> }[] = [];
    private readonly arrowPool: GameObjects.Image[] = [];
    private since = 0;
    private readonly combo = createCombo();

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly beasts: Beasts,
        private readonly onAttack?: (prey: Prey) => void
    )
    {
        this.reticle = scene.add.graphics().setDepth(SHADOW_DEPTH + 0.25);
        scene.events.once('shutdown', () =>
        {
            this.clearLock();
            this.arrows.forEach(a => a.sprite.destroy());
            this.arrows.length = 0;
            this.arrowPool.forEach(s => s.destroy());
            this.arrowPool.length = 0;
        });
    }

    /** Is something that can strike in hand? */
    get armed (): boolean
    {
        return !!this.weapon;
    }

    /** A weapon with no other use: it strikes the air when there is nothing else to do. */
    get onlyFights (): boolean
    {
        const id = hotbar.selectedItem()?.id;
        return id === 'spear' || id === 'sword' || id === 'iron_sword' || id === 'iridium_sword' || id === 'bow';
    }

    private get weapon (): WeaponDef | undefined
    {
        return getWeapon(hotbar.selectedItem()?.id);
    }

    /** Right click on a beast: go for it (or shoot it immediately with a bow). False if there is none at that point. */
    clickAt (x: number, y: number): boolean
    {
        const prey = this.armed ? this.beasts.pick(x, y) : null;
        if (!prey) { return false; }

        const gate = skills.gateReason(hotbar.selectedItem()?.id);
        if (gate)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, gate);
            return true;
        }

        if (this.weapon?.style === 'ranged')
        {
            this.swing(prey.mind.x, prey.mind.y);
            return true;
        }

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
        const reach = weapon.reach + (this.isSword(hotbar.selectedItem()?.id) ? skills.swordReachBonus : 0);
        return this.beasts.near(this.player.x + way.x * reach * 0.6, this.player.y + way.y * reach * 0.6, reach * 0.75);
    }

    private isSword (id: string | undefined): boolean
    {
        return id === 'sword' || id === 'iron_sword' || id === 'iridium_sword';
    }

    /** Strike the way the player faces, toward a point, or at the locked-on enemy. */
    swing (x?: number, y?: number)
    {
        if (this.player.isLocked || !this.armed) { return; }

        const gate = skills.gateReason(hotbar.selectedItem()?.id);
        if (gate)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, gate);
            return;
        }

        this.target = null;
        this.player.clearPath();
        if (this.weapon?.style === 'ranged')
        {
            this.shoot(x, y);
            return;
        }
        if (x !== undefined && y !== undefined)
        {
            this.face(x, y);
            this.attack(null);
            return;
        }
        if (this.locked && this.beasts.alive(this.locked))
        {
            this.face(this.locked.mind.x, this.locked.mind.y);
            this.attack(this.locked);
            return;
        }
        this.attack(null);
    }

    /** Trigger the player's equipped Active Combat Skill bound to [V] (Whirlwind, Twin Volley, or Aegis Pulse). */
    activateSkill ()
    {
        if (this.player.isLocked) { return; }
        const def = skills.activeSkillDef;
        if (!def?.active)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, 'No Active Combat Skill unlocked yet — press [K] to open Skill Tree!');
            return;
        }
        if (skills.cooldownRemainingMs > 0)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, `${def.active.label} recharging (${Math.ceil(skills.cooldownRemainingMs / 1000)}s)`);
            return;
        }
        if (def.active.id === 'twin_volley' && hotbar.count('arrow') <= 0)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, 'Out of arrows for Twin Volley!');
            return;
        }

        skills.startActiveCooldown();
        energy.spend('net');

        if (def.active.id === 'whirlwind_slash')
        {
            this.castWhirlwind();
        }
        else if (def.active.id === 'twin_volley')
        {
            this.castTwinVolley();
        }
        else
        {
            this.castAegisPulse();
        }
    }

    private castWhirlwind ()
    {
        const px = this.player.x;
        const py = this.player.y - 4;
        const radius = 44;
        this.player.lock(320);
        this.player.playAction('cast', 320);
        sfx.play('swing');
        sfx.play('dodged', 0.65);

        // Dual sweeping steel/gold spin-slash rings
        const ring = this.scene.add.graphics({ x: px, y: py }).setDepth(11.3);
        ring.lineStyle(4, 0xff7a6b, 0.9).strokeCircle(0, 0, radius - 4);
        ring.lineStyle(2, 0xffe066, 0.95).strokeCircle(0, 0, radius - 10);
        ring.fillStyle(0xffb347, 0.18).fillCircle(0, 0, radius - 4);
        this.scene.tweens.add({
            targets: ring,
            scale: { from: 0.45, to: 1.15 },
            alpha: 0,
            rotation: Math.PI * 1.5,
            duration: 280,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy(),
        });

        const heldWeapon = this.weapon && this.isSword(hotbar.selectedItem()?.id) ? this.weapon : { damage: 22, reach: 24, cooldown: 400, style: 'swing' as const };
        const dmg = Math.round(attackDamage(heldWeapon, progress.stat('strength')) * stats.attackFactor * 1.6);
        const hits = this.beasts.living().filter(b => PMath.Distance.Between(px, py + 4, b.mind.x, b.mind.y) <= radius + 8);
        for (const prey of hits)
        {
            this.applyHit(prey, dmg, true, false);
        }
        burst(this.scene, px, py, [0xff7a6b, 0xffe066, 0xffffff], 14);
        EventBus.emit(GameEvent.Toast, hits.length > 0 ? `Whirlwind Cleave! (${hits.length} hit)` : 'Whirlwind Cleave!');
    }

    private castTwinVolley ()
    {
        const free = Math.random() < skills.freeArrowChance;
        if (!free) { hotbar.remove('arrow', 1); }

        let dx: number;
        let dy: number;
        if (this.locked && this.beasts.alive(this.locked))
        {
            dx = this.locked.mind.x - this.player.x;
            dy = this.locked.mind.y - this.player.y;
        }
        else
        {
            const v = LOOK_VECTORS[this.player.look];
            dx = v.x;
            dy = v.y;
        }
        const baseAngle = Math.atan2(dy, dx);
        this.player.aimToward(dx, dy);
        this.player.lock(240);
        sfx.play('swing');
        sfx.play('dodged', 0.55);

        const bowDef = { damage: 18, reach: 160, cooldown: 420, style: 'ranged' as const };
        const counter = consumeCounter(this.combo, this.scene.time.now);
        const base = Math.round(attackDamage(bowDef, progress.stat('strength')) * stats.attackFactor);
        const crit = counter || Math.random() < skills.rangedCritBonus;
        const damage = crit ? Math.round(base * 1.5) : base;
        const speed = ARROW.speed * skills.arrowSpeedFactor;
        const pierce = counter && skills.hasPiercingCounter;

        for (const spreadDeg of [-15, 0, 15])
        {
            const a = baseAngle + PMath.DegToRad(spreadDeg);
            this.spawnArrow(Math.cos(a), Math.sin(a), damage, crit, speed, pierce);
        }
        burst(this.scene, this.player.x + Math.cos(baseAngle) * 8, this.player.y - 6 + Math.sin(baseAngle) * 8, [0x8ce06c, 0xffe066, 0xffffff], 10);
        EventBus.emit(GameEvent.Toast, free ? 'Twin Volley! (Free Arrow!)' : 'Twin Volley!');
    }

    private castAegisPulse ()
    {
        const px = this.player.x;
        const py = this.player.y - 4;
        const radius = 50;
        const durationMs = Math.round(5000 * skills.potionDurationFactor);
        this.player.lock(240);
        this.player.playAction('cast', 240);
        buffs.apply('ironbark', durationMs);
        sfx.play('levelup', 0.7);

        const ring = this.scene.add.graphics({ x: px, y: py }).setDepth(11.3);
        ring.lineStyle(3.5, 0x74c8ff, 0.95).strokeCircle(0, 0, radius);
        ring.lineStyle(2, 0xffffff, 0.85).strokeCircle(0, 0, radius - 8);
        ring.fillStyle(0x4cc9f0, 0.22).fillCircle(0, 0, radius);
        this.scene.tweens.add({
            targets: ring,
            scale: { from: 0.25, to: 1.2 },
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy(),
        });

        const hits = this.beasts.living().filter(b => PMath.Distance.Between(px, py + 4, b.mind.x, b.mind.y) <= radius + 8);
        for (const prey of hits)
        {
            this.applyHit(prey, 14, false, false);
        }
        burst(this.scene, px, py, [0x74c8ff, 0xffe066, 0xffffff], 14);
        EventBus.emit(GameEvent.Toast, `Aegis Pulse! +Ironbark Shield (${Math.round(durationMs / 1000)}s)`);
    }

    /** Trigger the equipped [B] Power-Release Buff Aura (3-phase wind-up -> burst -> sustained aura). */
    activatePowerBuff (aura: PlayerAura, onCurePoison?: () => boolean)
    {
        if (this.player.isLocked || aura.isCharging) { return; }
        const def = skills.activeBuffSkillDef;
        if (!def)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, '🔒 Unlock Inner Focus [B] in the Skill Tree ([K])!');
            return;
        }
        if (skills.buffCooldownRemainingMs > 0)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, `${def.name} recharging (${Math.ceil(skills.buffCooldownRemainingMs / 1000)}s)`);
            return;
        }

        skills.startBuffCooldown();
        energy.spend('net');

        aura.release(def.id, () =>
        {
            buffs.apply(def.id, def.durationMs);
            const px = this.player.x;
            const py = this.player.y;
            const radius = def.id === 'focus_aura' ? 42 : 56;
            const nearby = this.beasts.living().filter(b => PMath.Distance.Between(px, py, b.mind.x, b.mind.y) <= radius);

            if (def.id === 'crimson_berserk')
            {
                const weapon = this.weapon ?? getWeapon('iron_sword')!;
                const burstDmg = Math.round(attackDamage(weapon, progress.stat('strength')) * stats.attackFactor);
                for (const prey of nearby) { this.applyHit(prey, burstDmg, false, true); }
                EventBus.emit(GameEvent.Toast, `🔥 ${def.name}! +40% ATK · +25% Speed (${def.durationMs / 1000}s)`);
            }
            else if (def.id === 'tempest_focus')
            {
                const gained = energy.restoreBy(25);
                for (const prey of nearby) { this.applyHit(prey, 10, false, false); }
                EventBus.emit(GameEvent.Toast, `🌪️ ${def.name}! +${gained} EN · +35% Crit (${def.durationMs / 1000}s)`);
            }
            else if (def.id === 'solar_aegis')
            {
                const healed = health.heal(Math.round(health.max * 0.2));
                const cured = skills.has('arcane_alchemist') && onCurePoison?.();
                for (const prey of nearby) { this.applyHit(prey, 16, false, false); }
                const extra = `${healed > 0 ? ` +${healed} HP` : ''}${cured ? ' · Poison Cured' : ''}`;
                EventBus.emit(GameEvent.Toast, `🛡️ ${def.name}! +12 DEF${extra} (${def.durationMs / 1000}s)`);
            }
            else
            {
                for (const prey of nearby) { this.applyHit(prey, 8, false, false); }
                EventBus.emit(GameEvent.Toast, `✨ ${def.name}! +15% ATK · +12% Speed (${def.durationMs / 1000}s)`);
            }
        });
    }

    /** Periodic AoE holy shock emitted by Solar Aegis every 2.5s. */
    applySolarPulse (px: number, py: number, radius: number)
    {
        const dmg = Math.max(10, Math.round(14 * stats.attackFactor));
        const hits = this.beasts.living().filter(b => PMath.Distance.Between(px, py, b.mind.x, b.mind.y) <= radius + 6);
        for (const prey of hits)
        {
            this.applyHit(prey, dmg, false, false);
        }
    }

    private spawnArrow (dx: number, dy: number, damage: number, crit: boolean, speed: number, pierce = false)
    {
        const body = createProjectile({ x: this.player.x, y: this.player.y - 6 }, { x: dx, y: dy }, damage, crit, speed);
        const reused = this.arrowPool.pop();
        const sprite = (reused ?? this.scene.add.image(body.x, body.y, TextureKey.Items, 'arrow').setScale(0.75).setDepth(11.2))
            .setPosition(body.x, body.y)
            .setRotation(Math.atan2(body.vy, body.vx) + Math.PI / 4)
            .clearTint()
            .setActive(true)
            .setVisible(true);
        if (pierce) { sprite.setTint(0x74f0ff); }
        else if (crit) { sprite.setTint(0xffe066); }
        this.arrows.push({ body, sprite, pierce, hitIds: pierce ? new Set<string>() : undefined });
    }

    /** Toggle enemy target lock-on (Q): locks nearest enemy in range, or releases current lock. */
    toggleLock ()
    {
        if (this.locked)
        {
            this.clearLock();
            sfx.play('select', 0.6);
            return;
        }

        const chosen = this.pickCandidate();
        if (!chosen)
        {
            sfx.play('deny', 0.6);
            EventBus.emit(GameEvent.Toast, 'No enemy in range');
            return;
        }
        this.setLock(chosen);
    }

    /** Switch lock-on to the next enemy in range (Tab), or acquire a lock if none is active. */
    cycleLock ()
    {
        if (!this.locked) { this.toggleLock(); return; }

        const candidates = this.lockCandidates();
        const next = cycleLockTarget(this.player, candidates, this.locked.id, FACING_VECTORS[this.player.facing]);
        if (!next || next.prey === this.locked) { return; }
        this.setLock(next.prey);
    }

    /** Clear any active target lock-on. */
    clearLock ()
    {
        this.locked = null;
        this.player.lockedTarget = null;
        this.reticle.clear();
    }

    get lockedPrey (): Prey | null
    {
        return this.locked;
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
        this.updateLock();
        this.updateArrows(Math.min(delta, 50));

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

    private lockCandidates ()
    {
        return this.beasts.living().map(prey => ({ id: prey.id, x: prey.mind.x, y: prey.mind.y, prey }));
    }

    private pickCandidate (excludeId?: string): Prey | null
    {
        return pickLockTarget(this.player, this.lockCandidates(), FACING_VECTORS[this.player.facing], excludeId)?.prey ?? null;
    }

    private setLock (prey: Prey)
    {
        this.locked = prey;
        this.player.lockedTarget = prey.mind;
        sfx.play('select');
    }

    /** Keep lock valid, auto-switch when a locked enemy dies, and draw the ground reticle. */
    private updateLock ()
    {
        if (this.locked)
        {
            if (!this.beasts.alive(this.locked))
            {
                const next = this.pickCandidate();
                if (next) { this.setLock(next); }
                else { this.clearLock(); }
            }
            else if (!shouldKeepLock(this.player, { id: this.locked.id, x: this.locked.mind.x, y: this.locked.mind.y }))
            {
                this.clearLock();
            }
        }

        this.player.lockedTarget = this.locked ? this.locked.mind : null;
        this.reticle.clear();
        if (!this.locked) { return; }

        const { x, y, mode } = this.locked.mind;
        const pulse = settings.reduceMotion ? 0 : Math.sin(this.scene.time.now / 140) * 1.2;
        const r = 10 + pulse;
        const telegraph = mode === 'windup' || mode === 'aim';
        const color = this.counterReady ? 0xffe066 : telegraph ? 0xff7a6b : 0x9ad1ff;

        // Subtle floor ring + 4 corner ticks under the locked enemy's feet.
        this.reticle.lineStyle(1.5, color, 0.85);
        this.reticle.strokeEllipse(x, y + 1, r * 2, r * 1.15);
        this.reticle.fillStyle(color, 0.95);
        this.reticle.fillRect(x - 1, y - r * 0.65 - 2, 2, 3);
        this.reticle.fillRect(x - 1, y + r * 0.65 + 1, 2, 3);
        this.reticle.fillRect(x - r - 2, y, 3, 2);
        this.reticle.fillRect(x + r, y, 3, 2);
    }

    private face (x: number, y: number)
    {
        this.player.setFacing(facingFromVector(x - this.player.x, y - this.player.y, this.player.facing));
    }

    private attack (aimed: Prey | null)
    {
        const weapon = this.weapon!;
        const itemId = hotbar.selectedItem()!.id;
        const sword = this.isSword(itemId);
        const cooldown = Math.round(weapon.cooldown * (sword ? skills.swordCooldownFactor : 1) * buffs.attackCooldownFactor);
        const reach = weapon.reach + (sword ? skills.swordReachBonus : 0);
        const step = nextStep(this.combo, this.scene.time.now, cooldown);
        const reverse = step === 2;
        const heavy = step === COMBO.steps;
        const critArmed = hasCounter(this.combo, this.scene.time.now);

        this.player.lock(cooldown);
        this.player.playAction('swing', cooldown);
        // Even worn out you can defend yourself.
        energy.spend(itemId === 'axe' || itemId === 'pickaxe' ? 'net' : itemId);
        const pose = { x: this.player.x, y: this.player.y, facing: this.player.facing, itemId, duration: cooldown };
        if (weapon.style === 'thrust') { thrust(this.scene, pose); }
        else { swingTool(this.scene, pose, reverse); }
        sfx.play('swing');

        this.scene.time.delayedCall(cooldown * IMPACT_AT, () =>
        {
            const vfxPose = { ...pose, x: this.player.x, y: this.player.y };
            if (weapon.style === 'thrust') { thrustTrail(this.scene, vfxPose, { heavy, crit: critArmed }); }
            else { slashArc(this.scene, vfxPose, { reverse, heavy, crit: critArmed }); }

            // Master Forged Blade (T3): 3-Hit Sword Finisher launches a piercing blade shockwave (+28px)!
            if (sword && heavy && skills.hasFinisherShockwave)
            {
                this.castSwordShockwave(weapon);
                return;
            }

            const struck = aimed && this.beasts.alive(aimed)
                && PMath.Distance.Between(this.player.x, this.player.y, aimed.mind.x, aimed.mind.y) <= reach + TILE_SIZE / 2
                ? aimed
                : this.ahead();
            if (struck) { this.land(struck, weapon, step); }
        });
    }

    private castSwordShockwave (weapon: WeaponDef)
    {
        const way = FACING_VECTORS[this.player.facing];
        const px = this.player.x + way.x * 12;
        const py = this.player.y - 6 + way.y * 12;
        const angle = Math.atan2(way.y, way.x);
        const wave = this.scene.add.graphics({ x: px, y: py }).setDepth(11.25).setRotation(angle);
        wave.lineStyle(3.5, 0xffe066, 0.95).beginPath().arc(0, 0, 14, -0.9, 0.9).strokePath();
        wave.lineStyle(2, 0x9ad1ff, 0.9).beginPath().arc(-2, 0, 11, -0.8, 0.8).strokePath();
        this.scene.tweens.add({
            targets: wave,
            x: px + way.x * 32,
            y: py + way.y * 32,
            scale: 1.35,
            alpha: 0,
            duration: 210,
            ease: 'Quad.easeOut',
            onComplete: () => wave.destroy(),
        });

        const counter = consumeCounter(this.combo, this.scene.time.now);
        const base = Math.round(attackDamage(weapon, progress.stat('strength')) * stats.attackFactor);
        const { damage, crit, finisher } = strikeDamage(base, COMBO.steps, counter);
        const maxDist = weapon.reach + skills.swordReachBonus + 28;
        const hits = this.beasts.living().filter(b =>
        {
            const ddx = b.mind.x - this.player.x;
            const ddy = b.mind.y - this.player.y;
            const dist = Math.hypot(ddx, ddy);
            if (dist > maxDist) { return false; }
            const dot = (ddx * way.x + ddy * way.y) / (dist || 1);
            return dot >= 0.35;
        });
        for (const prey of hits) { this.applyHit(prey, damage, crit, finisher); }
    }

    private land (prey: Prey, weapon: WeaponDef, step: number)
    {
        const counter = consumeCounter(this.combo, this.scene.time.now);
        const base = Math.round(attackDamage(weapon, progress.stat('strength')) * stats.attackFactor);
        const critChance = (weapon.style === 'thrust' ? skills.rangedCritBonus : 0) + buffs.critBonus;
        const bonusCrit = !counter && critChance > 0 && Math.random() < critChance;
        const { damage, crit, finisher } = strikeDamage(base, step, counter || bonusCrit);
        this.applyHit(prey, damage, crit, finisher);
    }

    private shoot (x?: number, y?: number)
    {
        const weapon = this.weapon!;
        if (hotbar.count('arrow') <= 0)
        {
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, 'Out of arrows!');
            return;
        }

        let dx: number;
        let dy: number;
        if (x !== undefined && y !== undefined)
        {
            dx = x - this.player.x;
            dy = y - this.player.y;
        }
        else if (this.locked && this.beasts.alive(this.locked))
        {
            dx = this.locked.mind.x - this.player.x;
            dy = this.locked.mind.y - this.player.y;
        }
        else
        {
            const v = LOOK_VECTORS[this.player.look];
            dx = v.x;
            dy = v.y;
        }

        const lockMs = Math.round(weapon.cooldown * 0.65 * buffs.attackCooldownFactor);
        const angle = Math.atan2(dy, dx);
        this.player.aimToward(dx, dy);
        this.player.lock(lockMs);
        this.player.playAction('bow', lockMs);
        if (Math.random() >= skills.freeArrowChance) { hotbar.remove('arrow', 1); }
        if (Math.random() < skills.bowEnergyFactor) { energy.spend('bow'); }

        const counter = consumeCounter(this.combo, this.scene.time.now);
        const base = Math.round(attackDamage(weapon, progress.stat('strength')) * stats.attackFactor);
        const deadeyeCrit = !counter && Math.random() < (skills.rangedCritBonus + buffs.critBonus);
        const { damage, crit } = strikeDamage(base, 1, counter || deadeyeCrit);
        const speed = ARROW.speed * skills.arrowSpeedFactor;
        const pierce = counter && skills.hasPiercingCounter;
        const tempestWindBolt = buffs.has('tempest_focus');

        drawBow(this.scene, { x: this.player.x, y: this.player.y, angle, duration: lockMs, crit }, () =>
        {
            if (!this.scene.sys.isActive()) { return; }
            sfx.play('swing');
            this.spawnArrow(dx, dy, damage, crit, speed, pierce);
            if (tempestWindBolt)
            {
                const windAngle = angle + 0.09;
                this.spawnArrow(Math.cos(windAngle), Math.sin(windAngle), Math.max(4, Math.round(damage * 0.6)), crit, speed * 1.15, true);
            }
        });
        this.scene.time.delayedCall(lockMs, () => this.player.pose(false));
    }

    private updateArrows (ms: number)
    {
        if (this.arrows.length === 0) { return; }
        const living = this.beasts.living();
        const blocked = (x: number, y: number) =>
        {
            const t = this.level.worldToTile(x, y);
            return this.level.isBlocked(t.x, t.y);
        };

        for (let i = this.arrows.length - 1; i >= 0; i--)
        {
            const arrow = this.arrows[i];
            const targets = living
                .filter(prey => !arrow.hitIds?.has(prey.id))
                .map(prey => ({ id: prey.id, x: prey.mind.x, y: prey.mind.y - 4, prey }));
            const out = stepProjectile(arrow.body, ms, blocked, targets);
            arrow.sprite.setPosition(arrow.body.x, arrow.body.y);
            if (out.kind === 'flying') { continue; }

            if (out.kind === 'hit')
            {
                this.applyHit(out.target.prey, arrow.body.damage, arrow.body.crit, false);
                if (arrow.pierce && arrow.hitIds)
                {
                    arrow.hitIds.add(out.target.prey.id);
                    continue;
                }
            }
            else if (out.kind === 'wall')
            {
                sfx.play('thud', 0.35);
                burst(this.scene, arrow.body.x, arrow.body.y, [0xdcdce4, 0xb07d4d], 4);
            }
            if (this.arrowPool.length < 24)
            {
                arrow.sprite.setActive(false).setVisible(false);
                this.arrowPool.push(arrow.sprite);
            }
            else { arrow.sprite.destroy(); }
            this.arrows.splice(i, 1);
        }
    }

    private applyHit (prey: Prey, damage: number, crit: boolean, finisher: boolean)
    {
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
        this.onAttack?.(prey);
        const died = this.beasts.strike(prey, damage);

        // Bloodsteel Executioner (T4): Crit or Kill heals +8 HP, -2.5s [V] CD, and extends Crimson Berserk on kill!
        if ((crit || died) && skills.hasVanguardSustain)
        {
            health.heal(8);
            skills.reduceCooldown(2500);
            if (died && buffs.has('crimson_berserk'))
            {
                buffs.extend('crimson_berserk', 2500, 5000);
            }
            burst(this.scene, this.player.x, this.player.y - 10, [0xff5a6b, 0xffe066], 5);
        }

        // Eagle Deadeye (T4): Crits during Tempest Focus reduce [V] cooldown by 2s!
        if (crit && buffs.has('tempest_focus') && skills.has('deadeye_focus'))
        {
            skills.reduceCooldown(2000);
        }

        if (!died) { return; }

        // Boss kill milestone: +1 permanent Bonus Skill Point!
        let bonusNote = '';
        if (prey.def.boss && skills.awardMilestone(prey.def.id))
        {
            bonusNote = ' · +1 Bonus SP!';
        }

        const got: string[] = [];
        for (const { item, count } of rollDrops(prey.def.id, stats.luckChance))
        {
            if (!hotbar.add(item, count)) { continue; }
            collection.record(item, clock.day);
            popItem(this.scene, x, y, item);
            got.push(`+${count} ${getItem(item)!.name}`);
        }
        growth.gain(prey.def.xp);
        EventBus.emit(GameEvent.Toast, `Defeated the ${prey.def.name}${got.length ? `: ${got.join(', ')}` : ''}${bonusNote}`);
    }
}
