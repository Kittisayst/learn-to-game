// Village Guard NPCs (2 daytime patrols, 5 nighttime torch-bearing defenders) and Blood/Goblin Raid Night controller.
// Pure HFSM & wave schedules live in guards/guardBrain.ts and guards/raid.ts.
import { GameObjects, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, SHADOW_DEPTH, TextureKey } from '../config';
import type { Point } from '../beasts/brain';
import { actorDepth, type Player } from '../entities/Player';
import {
    createGuard,
    GUARD_DAMAGE,
    GUARD_RECOVER_MS,
    GUARD_TORCH_RADIUS,
    guardsOnDuty,
    hurtGuard,
    NIGHT_SHIFT_MINUTES,
    stepGuard,
    type GuardDef,
    type GuardState,
} from '../guards/guardBrain';
import {
    isRaidCleared,
    isRaidDay,
    isRaidTime,
    markRaidCleared,
    RAID_REWARD_GOLD,
    RAID_REWARD_XP,
    RAID_WAVES,
    type RaidHudState,
} from '../guards/raid';
import { clock } from '../state/clock';
import { growth } from '../state/growth';
import { guardUpgrades } from '../state/guardUpgrades';
import { skills } from '../state/skills';
import { wallet } from '../state/wallet';
import type { Level } from '../world/Level';
import type { Beasts } from './Beasts';
import { burst } from './Effects';
import type { Light } from './Lighting';

const WAVE_DELAY_MS = 2500;
const VICTORY_BANNER_MS = 5000;
const GUARD_ANIM = {
    patrolStride: 280,
    chargeStride: 190,
    attackMs: 340,
    blockMs: 260,
    sentryGlanceMs: 2200,
} as const;

interface GuardActor
{
    def: GuardDef;
    state: GuardState;
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    torch: GameObjects.Image;
    bar: GameObjects.Graphics;
    shout?: GameObjects.Text;
    shoutTimer: number;
    animMs: number;
    attackMs: number;
    blockMs: number;
    idleMs: number;
    recoilX: number;
    recoilY: number;
}

export class Guards
{
    private readonly actors = new Map<string, GuardActor>();
    private raidActive = false;
    private raidWave = 0; // 1-based while active
    private nextWaveTimer = 0;
    private victoryTimer = 0;
    private lastHudKey = '';
    private readonly active: boolean;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly beasts: Beasts
    )
    {
        this.active = this.level.name === 'village';
        this.scene.events.once('shutdown', () =>
        {
            EventBus.emit(GameEvent.Raid, null);
        });
        if (this.active)
        {
            this.syncShift();
            // Emit once UI scene has finished booting after Game.create()
            this.scene.time.delayedCall(50, () =>
            {
                this.lastHudKey = '';
                this.publishRaidHud();
            });
        }
    }

    /** Number of guards currently on duty in the village (2 daytime, 5 nighttime). */
    get count (): number
    {
        return this.actors.size;
    }

    /** Standing (non-recovering) guards that raiding goblins can target. */
    defenders (): { id: string; x: number; y: number }[]
    {
        const out: { id: string; x: number; y: number }[] = [];
        for (const actor of this.actors.values())
        {
            if (actor.state.mode !== 'recover')
            {
                out.push({ id: actor.def.id, x: actor.state.x, y: actor.state.y });
            }
        }
        return out;
    }

    /** Guard positions & modes (for E2E/debug inspection). */
    snapshot (): { id: string; mode: string; hp: number; x: number; y: number }[]
    {
        return [...this.actors.values()].map(a => ({
            id: a.def.id, mode: a.state.mode, hp: a.state.hp, x: a.state.x, y: a.state.y,
        }));
    }

    /** Torch lights carried by the 5 Night Watch guards. */
    lights (): Light[]
    {
        if (!this.active || clock.minutes < NIGHT_SHIFT_MINUTES) { return []; }
        const out: Light[] = [];
        for (const actor of this.actors.values())
        {
            if (actor.state.mode === 'recover') { continue; }
            out.push({
                x: actor.state.x,
                y: actor.state.y - 10,
                radius: GUARD_TORCH_RADIUS,
                kind: 'always',
                flicker: true,
                phase: actor.def.id.length * 1.7,
            });
        }
        return out;
    }

    /** Called by Beasts when a Goblin strikes a Village Guard. */
    hurtGuard (id: string, damage: number, from: Point)
    {
        const actor = this.actors.get(id);
        if (!actor || actor.state.mode === 'recover') { return; }

        const downed = hurtGuard(actor.state, damage);
        if (downed) { actor.state.recoverMs = guardUpgrades.current.recoverMs; }
        else
        {
            // Raise kite shield to brace against the blow with a brief recoil nudge
            actor.blockMs = GUARD_ANIM.blockMs;
            const dx = actor.state.x - from.x;
            const dy = actor.state.y - from.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            actor.recoilX = (dx / len) * 2.5;
            actor.recoilY = (dy / len) * 2.5;
        }
        actor.sprite.setTint(downed ? 0xff8a7a : 0xffe4a0);
        this.scene.time.delayedCall(150, () =>
        {
            if (!actor.sprite.active) { return; }
            const tierTint = guardUpgrades.current.tint;
            if (tierTint) { actor.sprite.setTint(tierTint); }
            else { actor.sprite.clearTint(); }
        });
        burst(this.scene, actor.state.x, actor.state.y - 11, [0xffe484, 0xffffff, 0xb8d4f0], 7);
        sfx.play('clang', 0.7);

        if (downed)
        {
            this.say(actor, 'Catching breath...');
        }
    }

    update (delta: number)
    {
        if (!this.active) { return; }
        const ms = Math.min(delta, 50);

        this.syncShift();
        this.updateRaid(ms);

        const raiders = this.beasts.livingRaiders().map(r => ({ id: r.id, x: r.mind.x, y: r.mind.y }));
        const allies = [...this.actors.values()].map(a => ({ id: a.def.id, x: a.state.x, y: a.state.y }));
        const grid = this.level.walkGrid();
        const blocked = (x: number, y: number) =>
        {
            const t = this.level.worldToTile(x, y);
            return this.level.isBlocked(t.x, t.y) || !!this.level.warpAt(t.x, t.y);
        };
        const ctx = { grid, threats: raiders, allies, blocked };

        for (const actor of this.actors.values())
        {
            // Keep guard stats synced with any Guard Armory upgrade purchased at Thong's Blacksmith
            const tier = guardUpgrades.current;
            if (actor.state.maxHp !== tier.maxHp)
            {
                const gained = Math.max(0, tier.maxHp - actor.state.maxHp);
                actor.state.maxHp = tier.maxHp;
                if (actor.state.mode !== 'recover') { actor.state.hp = Math.min(tier.maxHp, actor.state.hp + gained); }
                if (tier.tint) { actor.sprite.setTint(tier.tint); }
            }
            const res = stepGuard(actor.state, actor.def, ctx, ms);
            if (res.alerted)
            {
                this.say(actor, 'Halt! Goblins!');
            }
            if (res.revived)
            {
                burst(this.scene, actor.state.x, actor.state.y - 10, [0xffe066, 0xffffff, 0x74b2e0], 10);
                this.say(actor, 'Back on duty!');
            }
            if (res.struckId)
            {
                const target = this.beasts.livingRaiders().find(r => r.id === res.struckId);
                actor.attackMs = GUARD_ANIM.attackMs;
                actor.blockMs = 0;
                actor.idleMs = 0;
                sfx.play('clang', 0.8);
                if (target)
                {
                    this.spawnThrustFx(actor.state.x, actor.state.y - 10, target.mind.x, target.mind.y - 8);
                }
                this.beasts.strikeByGuard(res.struckId, tier.damage ?? GUARD_DAMAGE, { x: actor.state.x, y: actor.state.y });
            }
            this.draw(actor, ms);
        }

        this.publishRaidHud();
    }

    /** Ensure 2 guards patrol during daytime and 5 guards patrol during night watch (>= 19:00). */
    private syncShift ()
    {
        const wanted = guardsOnDuty(clock.minutes);
        const wantedIds = new Set(wanted.map(g => g.id));

        for (const [id, actor] of this.actors)
        {
            if (!wantedIds.has(id))
            {
                actor.sprite.destroy();
                actor.shadow.destroy();
                actor.torch.destroy();
                actor.bar.destroy();
                actor.shout?.destroy();
                this.actors.delete(id);
            }
        }

        wanted.forEach((def, idx) =>
        {
            if (this.actors.has(def.id)) { return; }
            const tier = guardUpgrades.current;
            const state = createGuard(def, idx);
            state.maxHp = tier.maxHp;
            state.hp = tier.maxHp;
            const sprite = this.scene.add.image(state.x, state.y, TextureKey.Guards, 'guard_down')
                .setOrigin(0.5, 0.9)
                .setDepth(actorDepth(state.y));
            if (tier.tint) { sprite.setTint(tier.tint); }
            const shadow = this.scene.add.image(state.x, state.y + 1, TextureKey.ShadowActor)
                .setDepth(SHADOW_DEPTH);
            const torch = this.scene.add.image(state.x + 8, state.y - 10, TextureKey.Torch, 0)
                .setScale(0.85)
                .setVisible(false);
            const bar = this.scene.add.graphics();
            this.actors.set(def.id, {
                def, state, sprite, shadow, torch, bar,
                shoutTimer: 0,
                animMs: idx * 310,
                attackMs: 0,
                blockMs: 0,
                idleMs: 0,
                recoilX: 0,
                recoilY: 0,
            });
        });
    }

    /** Manage the 3-wave Blood/Goblin Raid Night starting at 19:00 every 3rd day. */
    private updateRaid (ms: number)
    {
        if (this.victoryTimer > 0)
        {
            this.victoryTimer = Math.max(0, this.victoryTimer - ms);
        }

        const day = clock.day;
        if (!isRaidTime(day, clock.minutes) || isRaidCleared(day))
        {
            return;
        }

        if (!this.raidActive)
        {
            this.raidActive = true;
            this.raidWave = 1;
            this.spawnWave(1);
            EventBus.emit(GameEvent.Toast, '⚔ Goblin Raid! Defend the village with the 5 Guards!');
            return;
        }

        // Check if current wave is cleared
        const remaining = this.beasts.livingRaiders().length;
        if (remaining > 0) { return; }

        if (this.raidWave < RAID_WAVES.length)
        {
            if (this.nextWaveTimer <= 0)
            {
                this.nextWaveTimer = WAVE_DELAY_MS;
                EventBus.emit(GameEvent.Toast, `Wave ${this.raidWave} cleared! Next wave approaching...`);
                return;
            }
            this.nextWaveTimer -= ms;
            if (this.nextWaveTimer <= 0)
            {
                this.raidWave += 1;
                this.spawnWave(this.raidWave);
                const msg = this.raidWave === RAID_WAVES.length
                    ? '⚔ Final Wave! The Goblin War Chief approaches!'
                    : `⚔ Goblin Raid Wave ${this.raidWave}/${RAID_WAVES.length}!`;
                EventBus.emit(GameEvent.Toast, msg);
            }
            return;
        }

        // All 3 waves defeated -> Raid Victory!
        this.raidActive = false;
        markRaidCleared(day);
        wallet.earn(RAID_REWARD_GOLD);
        growth.gain(RAID_REWARD_XP);
        const bonusSp = skills.awardMilestone('raid_clear');
        sfx.play('levelup');
        this.victoryTimer = VICTORY_BANNER_MS;
        burst(this.scene, this.player.x, this.player.y - 12, [0xffe066, 0x74b2e0, 0xffffff], 18);
        EventBus.emit(GameEvent.Toast, `🏆 Village Defended! +${RAID_REWARD_GOLD}g, +${RAID_REWARD_XP} XP${bonusSp ? ' & +1 Bonus SP!' : '!'}`);
    }

    private spawnWave (waveNumber: number)
    {
        const specs = RAID_WAVES[waveNumber - 1];
        if (!specs) { return; }
        sfx.play('horn');
        this.beasts.spawnRaidWave(clock.day, waveNumber, specs);
    }

    private publishRaidHud ()
    {
        let payload: RaidHudState | null = null;
        if (this.victoryTimer > 0)
        {
            payload = { status: 'victory', wave: RAID_WAVES.length, totalWaves: RAID_WAVES.length, remaining: 0 };
        }
        else if (this.raidActive)
        {
            payload = {
                status: 'active',
                wave: this.raidWave,
                totalWaves: RAID_WAVES.length,
                remaining: this.beasts.livingRaiders().length,
            };
        }
        else if (isRaidDay(clock.day) && !isRaidCleared(clock.day) && clock.minutes < NIGHT_SHIFT_MINUTES)
        {
            payload = { status: 'warning', wave: 0, totalWaves: RAID_WAVES.length, remaining: 0 };
        }

        const key = payload ? `${payload.status}:${payload.wave}:${payload.remaining}` : '';
        if (key === this.lastHudKey) { return; }
        this.lastHudKey = key;
        EventBus.emit(GameEvent.Raid, payload);
    }

    private say (actor: GuardActor, text: string)
    {
        actor.shout?.destroy();
        actor.shout = this.scene.add.text(actor.state.x, actor.state.y - 30, text, {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe484',
            stroke: '#1b1224', strokeThickness: 3,
        }).setOrigin(0.5, 1).setScale(0.6).setDepth(32);
        actor.shoutTimer = 1800;
    }

    private draw (actor: GuardActor, ms: number)
    {
        const { state, sprite, shadow, torch, bar } = actor;
        const now = this.scene.time.now;
        const isNight = clock.minutes >= NIGHT_SHIFT_MINUTES;

        actor.animMs += ms;
        if (actor.attackMs > 0) { actor.attackMs = Math.max(0, actor.attackMs - ms); }
        if (actor.blockMs > 0) { actor.blockMs = Math.max(0, actor.blockMs - ms); }
        actor.recoilX *= 0.8;
        actor.recoilY *= 0.8;

        if (state.moving || state.mode !== 'patrol' || actor.attackMs > 0 || actor.blockMs > 0)
        {
            actor.idleMs = 0;
        }
        else
        {
            actor.idleMs += ms;
        }

        // Choose directional frame + lunge/bounce offsets across all guard states
        let frame: string;
        let ox = actor.recoilX;
        let oy = actor.recoilY;
        let scaleY = 1;

        if (state.mode === 'recover')
        {
            frame = 'guard_kneel';
            // Slow heavy breathing while catching breath on one knee
            scaleY = 1 + Math.sin(actor.animMs / 420) * 0.03;
        }
        else if (this.victoryTimer > 0)
        {
            frame = 'guard_salute';
            oy -= Math.abs(Math.sin(actor.animMs / 260)) * 2.5;
        }
        else if (actor.attackMs > 0)
        {
            frame = `guard_attack_${state.facing}`;
            const p = 1 - actor.attackMs / GUARD_ANIM.attackMs;
            const thrust = Math.sin(p * Math.PI) * 4.5;
            if (state.facing === 'left') { ox -= thrust; }
            else if (state.facing === 'right') { ox += thrust; }
            else if (state.facing === 'up') { oy -= thrust * 0.7; }
            else { oy += thrust * 0.7; }
        }
        else if (actor.blockMs > 0)
        {
            frame = 'guard_block';
            oy += 0.6;
        }
        else if (state.moving)
        {
            const strideMs = state.mode === 'chase' || state.mode === 'attack'
                ? GUARD_ANIM.chargeStride
                : GUARD_ANIM.patrolStride;
            const stepB = Math.floor(actor.animMs / strideMs) % 2 === 1;
            frame = stepB ? `guard_${state.facing}_walk` : `guard_${state.facing}`;
            oy -= stepB ? 1 : 0;
        }
        else
        {
            // Calm sentry watch: periodic head/body glance scanning left, down, right + subtle armor breath
            const glanceCycle = Math.floor(actor.idleMs / GUARD_ANIM.sentryGlanceMs) % 4;
            const sentryFacing = actor.idleMs < GUARD_ANIM.sentryGlanceMs
                ? state.facing
                : glanceCycle === 1 ? 'left' : glanceCycle === 3 ? 'right' : 'down';
            frame = `guard_${sentryFacing}`;
            scaleY = 1 + Math.sin(actor.animMs / 650) * 0.018;
        }

        sprite.setFrame(frame)
            .setScale(1, scaleY)
            .setPosition(state.x + ox, state.y + oy)
            .setDepth(actorDepth(state.y));
        shadow.setPosition(state.x, state.y + 1);

        // Night watch torch held on the guard's side
        const showTorch = isNight && state.mode !== 'recover';
        torch.setVisible(showTorch);
        if (showTorch)
        {
            const tox = state.facing === 'left' ? -8 : 8;
            torch.setFrame(Math.floor(now / 180) % 2)
                .setPosition(state.x + tox + ox * 0.5, state.y - 10 + oy)
                .setDepth(actorDepth(state.y) + 0.000002);
        }

        // HP bar (when damaged) or Golden Recovery bar (when kneeling for 15s)
        bar.clear().setDepth(actorDepth(state.y) + 0.000003);
        if (state.mode === 'recover')
        {
            const pct = 1 - Math.max(0, state.recoverMs / (guardUpgrades.current.recoverMs || GUARD_RECOVER_MS));
            bar.fillStyle(0x2a1c26).fillRect(state.x - 10, state.y - 25, 20, 4);
            bar.fillStyle(0xf2c94c).fillRect(state.x - 9, state.y - 24, 18 * pct, 2);
        }
        else if (state.hp < state.maxHp)
        {
            const pct = Math.max(0, state.hp / state.maxHp);
            bar.fillStyle(0x2a1c26).fillRect(state.x - 10, state.y - 27, 20, 4);
            bar.fillStyle(0x4cc9f0).fillRect(state.x - 9, state.y - 26, 18 * pct, 2);
        }

        if (actor.shout)
        {
            actor.shoutTimer -= ms;
            actor.shout.setPosition(state.x, state.y - 28 + oy);
            if (actor.shoutTimer <= 0)
            {
                actor.shout.destroy();
                actor.shout = undefined;
            }
        }
    }

    /** Gleaming steel halberd-thrust streak VFX when a Village Guard strikes a Goblin. */
    private spawnThrustFx (fromX: number, fromY: number, toX: number, toY: number)
    {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const angle = Math.atan2(dy, dx);
        const fx = this.scene.add.graphics({ x: (fromX + toX) * 0.5, y: (fromY + toY) * 0.5 })
            .setRotation(angle)
            .setDepth(31);
        fx.lineStyle(2.4, 0xe8f4ff, 0.95);
        fx.lineBetween(-9, 0, 10, 0);
        fx.lineStyle(1.4, 0x8cc8ff, 0.8);
        fx.lineBetween(-6, -2.5, 8, 0);
        fx.lineBetween(-6, 2.5, 8, 0);
        this.scene.tweens.add({
            targets: fx,
            alpha: 0,
            scaleX: 1.35,
            duration: 190,
            ease: 'Quad.easeOut',
            onComplete: () => fx.destroy(),
        });
    }
}
