// 3-Phase Power Release VFX & Sustained Character Aura (ground rune ring, rising motes,
// afterimages, dynamic aura light, Solar Aegis periodic shockwave, and Grand Alchemist HP regen).
import { GameObjects, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { TextureKey } from '../config';
import type { Player } from '../entities/Player';
import { BUFF_SKILLS, type BuffSkillId } from '../skills/skillTree';
import { buffs } from '../state/buffs';
import { health } from '../state/health';
import { skills } from '../state/skills';
import { burst } from './Effects';
import type { Light } from './Lighting';

interface AuraMote
{
    ox: number;
    oy: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    bright: boolean;
}

const MOTE_COUNT = 14;
const WINDUP_MS = 160;
const SOLAR_PULSE_MS = 2500;
const SOLAR_PULSE_RADIUS = 54;
const REGEN_TICK_MS = 1000;
const AFTERIMAGE_MS = 95;

export class PlayerAura
{
    private readonly groundGfx: GameObjects.Graphics;
    private readonly moteGfx: GameObjects.Graphics;
    private readonly motes: AuraMote[] = [];
    private phase = 0;
    private pulseTimer = 0;
    private regenTimer = 0;
    private trailTimer = 0;
    private lastX = 0;
    private lastY = 0;
    private charging = false;
    private visible = false;

    constructor (
        private readonly scene: Scene,
        private readonly player: Player,
        private readonly onSolarPulse: (x: number, y: number, radius: number) => void
    )
    {
        this.groundGfx = scene.add.graphics().setDepth(9.95).setVisible(false);
        this.moteGfx = scene.add.graphics().setDepth(10.55).setVisible(false);
        this.lastX = player.x;
        this.lastY = player.y;

        // Pre-allocate pooled aura motes (zero per-frame GC)
        for (let i = 0; i < MOTE_COUNT; i++)
        {
            this.motes.push(this.spawnMote(i / MOTE_COUNT));
        }
    }

    get isCharging (): boolean
    {
        return this.charging;
    }

    /**
     * Trigger 3-Phase Power Release:
     * 1. 160ms Anticipation squash + inward energy suction + rising charge SFX
     * 2. Explosive dual shockwave + radial sparks + camera trauma shake + stretch pop + burst SFX
     * 3. Invokes `onBurst()` on impact frame to apply the sustained buff aura & AoE effect
     */
    release (kind: BuffSkillId, onBurst: () => void)
    {
        if (this.charging) { return; }
        this.charging = true;
        const def = BUFF_SKILLS[kind];

        this.player.lock(WINDUP_MS + 90);
        this.player.playAction('cast', WINDUP_MS + 220);
        sfx.play('powerup_charge', 0.9);

        // Phase 1: Squash wind-up + inward energy motes converging on the player
        this.scene.tweens.killTweensOf(this.player);
        this.player.setScale(1, 1);
        this.scene.tweens.add({
            targets: this.player,
            scaleX: 1.24,
            scaleY: 0.78,
            duration: WINDUP_MS - 20,
            ease: 'Quad.easeIn',
        });

        const cx = this.player.x;
        const cy = this.player.y - 6;
        for (let i = 0; i < 10; i++)
        {
            const a = (i / 10) * Math.PI * 2;
            const sx = cx + Math.cos(a) * 28;
            const sy = cy + Math.sin(a) * 24;
            const dot = this.scene.add.rectangle(sx, sy, 3, 3, i % 2 === 0 ? def.color : def.accentColor)
                .setDepth(11.4);
            this.scene.tweens.add({
                targets: dot,
                x: cx,
                y: cy,
                alpha: 0.25,
                duration: WINDUP_MS,
                ease: 'Quad.easeIn',
                onComplete: () => dot.destroy(),
            });
        }

        // Phase 2: Impact frame release
        this.scene.time.delayedCall(WINDUP_MS, () =>
        {
            this.charging = false;
            if (!this.scene.scene.isActive()) { return; }

            const px = this.player.x;
            const py = this.player.y - 5;

            // Stretch pop back to exact (1, 1) with Back.easeOut
            this.scene.tweens.killTweensOf(this.player);
            this.player.setScale(0.84, 1.26);
            this.scene.tweens.add({
                targets: this.player,
                scaleX: 1,
                scaleY: 1,
                duration: 210,
                ease: 'Back.easeOut',
            });

            // Camera trauma shake + punchy burst audio
            this.scene.cameras.main.shake(190, 0.0055);
            sfx.play('powerup_burst', 0.95);

            // Dual expanding shockwave rings
            const radius = kind === 'focus_aura' ? 38 : 52;
            const ring = this.scene.add.graphics({ x: px, y: py }).setDepth(11.35);
            ring.fillStyle(def.color, 0.24).fillCircle(0, 0, radius);
            ring.lineStyle(4, def.color, 0.95).strokeCircle(0, 0, radius);
            ring.lineStyle(2, def.accentColor, 0.95).strokeCircle(0, 0, radius - 8);
            ring.setScale(0.2);
            this.scene.tweens.add({
                targets: ring,
                scale: 1.22,
                alpha: 0,
                duration: 340,
                ease: 'Cubic.easeOut',
                onComplete: () => ring.destroy(),
            });

            // Vertical power-pillar flash right behind player
            const pillar = this.scene.add.rectangle(px, py - 10, 18, 46, def.accentColor, 0.55)
                .setDepth(this.player.depth - 0.01);
            this.scene.tweens.add({
                targets: pillar,
                scaleX: 2.2,
                scaleY: 1.35,
                alpha: 0,
                duration: 260,
                ease: 'Quad.easeOut',
                onComplete: () => pillar.destroy(),
            });

            // Radial particle eruption
            burst(this.scene, px, py, [def.color, def.accentColor, 0xffffff], 22);

            this.pulseTimer = SOLAR_PULSE_MS;
            this.regenTimer = REGEN_TICK_MS;
            onBurst();
        });
    }

    /** Dynamic night/mine glow emitted by the powered-up player. */
    lights (): Light[]
    {
        const active = buffs.activePowerBuff;
        if (!active) { return []; }
        return [{
            x: this.player.x,
            y: this.player.y - 6,
            radius: active.kind === 'focus_aura' ? 54 : 74,
            kind: 'always',
            flicker: true,
            phase: 2.3,
        }];
    }

    update (delta: number)
    {
        const active = buffs.activePowerBuff;
        if (!active)
        {
            if (this.visible)
            {
                this.visible = false;
                this.groundGfx.clear().setVisible(false);
                this.moteGfx.clear().setVisible(false);
            }
            this.lastX = this.player.x;
            this.lastY = this.player.y;
            return;
        }

        const def = BUFF_SKILLS[active.kind];
        const px = this.player.x;
        const py = this.player.y;
        const dt = delta / 1000;
        this.phase += dt * 3.4;

        if (!this.visible)
        {
            this.visible = true;
            this.groundGfx.setVisible(true);
            this.moteGfx.setVisible(true);
        }

        // Fade pulse smoothly during the final 1.2s so expiry is telegraphed cleanly
        const fade = active.remainingMs < 1200 ? Math.max(0.25, active.remainingMs / 1200) : 1;
        const breathe = 0.88 + Math.sin(this.phase * 2) * 0.12;

        // 1. Ground rune ring under player feet (below character sprite)
        this.groundGfx.setDepth(this.player.depth - 0.02);
        const g = this.groundGfx.clear();
        const rx = (active.kind === 'focus_aura' ? 11 : 14) * breathe;
        const ry = rx * 0.56;
        g.fillStyle(def.color, 0.18 * fade).fillEllipse(px, py + 2, rx * 2, ry * 2);
        g.lineStyle(1.5, def.color, 0.8 * fade).strokeEllipse(px, py + 2, rx * 2, ry * 2);

        // 4 orbiting rune nodes along the ellipse
        for (let i = 0; i < 4; i++)
        {
            const a = this.phase + (i * Math.PI) / 2;
            const nx = px + Math.cos(a) * rx;
            const ny = py + 2 + Math.sin(a) * ry;
            g.fillStyle(def.accentColor, 0.9 * fade).fillRect(Math.round(nx) - 1, Math.round(ny) - 1, 2, 2);
        }

        // 2. Rising aura motes hugging the character silhouette
        this.moteGfx.setDepth(this.player.depth + 0.02);
        const mg = this.moteGfx.clear();
        for (let i = 0; i < this.motes.length; i++)
        {
            const m = this.motes[i];
            m.life += dt;
            if (m.life >= m.maxLife)
            {
                this.motes[i] = this.spawnMote(0);
                continue;
            }
            const t = m.life / m.maxLife;
            const mx = px + m.ox + Math.sin(this.phase * 1.6 + i) * 1.8;
            const my = py + m.oy - m.vy * m.life;
            const alpha = (1 - t) * 0.85 * fade;
            mg.fillStyle(m.bright ? def.accentColor : def.color, alpha);
            mg.fillRect(Math.round(mx), Math.round(my), m.size, m.size);
        }

        // 3. Speed afterimages during high-speed Berserk / Tempest states
        if (active.kind === 'crimson_berserk' || active.kind === 'tempest_focus')
        {
            this.trailTimer -= delta;
            const moved = Math.hypot(px - this.lastX, py - this.lastY);
            if (this.trailTimer <= 0 && moved > 0.6)
            {
                this.trailTimer = AFTERIMAGE_MS;
                this.spawnAfterimage(def.color);
            }
        }

        // 4. Solar Aegis periodic shockwave + Grand Alchemist HP regeneration
        if (active.kind === 'solar_aegis')
        {
            this.pulseTimer -= delta;
            if (this.pulseTimer <= 0)
            {
                this.pulseTimer = SOLAR_PULSE_MS;
                this.emitSolarPulse(px, py - 4, def.color, def.accentColor);
            }

            if (skills.has('arcane_alchemist'))
            {
                this.regenTimer -= delta;
                if (this.regenTimer <= 0)
                {
                    this.regenTimer = REGEN_TICK_MS;
                    const healed = health.heal(5);
                    if (healed > 0)
                    {
                        const pop = this.scene.add.text(px, py - 20, `+${healed} HP`, {
                            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#9ef0b0',
                            stroke: '#000000', strokeThickness: 2,
                        }).setOrigin(0.5).setDepth(12);
                        this.scene.tweens.add({
                            targets: pop,
                            y: py - 34,
                            alpha: 0,
                            duration: 700,
                            onComplete: () => pop.destroy(),
                        });
                    }
                }
            }
        }

        this.lastX = px;
        this.lastY = py;
    }

    private emitSolarPulse (px: number, py: number, color: number, accent: number)
    {
        sfx.play('aura_pulse', 0.8);
        const wave = this.scene.add.graphics({ x: px, y: py }).setDepth(11.2);
        wave.lineStyle(3, color, 0.9).strokeCircle(0, 0, SOLAR_PULSE_RADIUS);
        wave.lineStyle(1.5, accent, 0.9).strokeCircle(0, 0, SOLAR_PULSE_RADIUS - 6);
        wave.fillStyle(color, 0.14).fillCircle(0, 0, SOLAR_PULSE_RADIUS);
        wave.setScale(0.25);
        this.scene.tweens.add({
            targets: wave,
            scale: 1.05,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => wave.destroy(),
        });
        this.onSolarPulse(px, py, SOLAR_PULSE_RADIUS);
    }

    private spawnAfterimage (tint: number)
    {
        const ghost = this.scene.add.image(this.player.x, this.player.y, TextureKey.Player, this.player.frame.name)
            .setOrigin(this.player.originX, this.player.originY)
            .setDepth(this.player.depth - 0.03)
            .setTint(tint)
            .setAlpha(0.38);
        this.scene.tweens.add({
            targets: ghost,
            alpha: 0,
            duration: 180,
            onComplete: () => ghost.destroy(),
        });
    }

    private spawnMote (initialProgress: number): AuraMote
    {
        const side = Math.random() < 0.5 ? -1 : 1;
        const maxLife = 0.55 + Math.random() * 0.45;
        return {
            ox: side * (4 + Math.random() * 7),
            oy: 2 - Math.random() * 6,
            vy: 18 + Math.random() * 14,
            life: initialProgress * maxLife,
            maxLife,
            size: Math.random() < 0.35 ? 3 : 2,
            bright: Math.random() < 0.45,
        };
    }
}
