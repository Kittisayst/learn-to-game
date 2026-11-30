// Companion Pet world entity, assist-combat executor, Active Skill ([R]) VFX, and Home Pet Bed sleeper.
// Pure state lives in state/pets.ts; pure follow/leash/assist FSM lives in pets/petBrain.ts.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx, type SoundName } from '../audio/sfx';
import { DEFAULT_ZOOM, GAME_HEIGHT, GAME_WIDTH, GameEvent, SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import type { Point } from '../beasts/brain';
import { actorDepth, type Player } from '../entities/Player';
import {
    createPetBody,
    followAnchor,
    recallPet,
    setAssistTarget,
    stepPet,
    type PetBody,
} from '../pets/petBrain';
import { berries } from '../state/berries';
import { clock } from '../state/clock';
import { PET_DEFS, pets, type PetId } from '../state/pets';
import type { Level } from '../world/Level';
import type { Beasts } from './Beasts';
import { burst } from './Effects';
import type { Forage } from './Forage';
import type { Light } from './Lighting';

const EAGLE_EYE_ZOOM = 2.15;
/** Cozy 2-frame animation cadences (ms per frame) tuned so every pose reads clearly without jitter. */
const ANIM_MS = {
    attack: 360,
    dogWalk: 260, dogChase: 190, dogWag: 460, dogSit: 440,
    catWalk: 250, catChase: 180, catWag: 560, catGroom: 580,
    birdFly: 220, birdChase: 165, birdPerch: 820,
} as const;

function petSound (id: PetId): SoundName
{
    if (id === 'dog') { return 'bark'; }
    if (id === 'cat') { return 'meow'; }
    return 'screech';
}

export class PetCompanion
{
    private readonly body: PetBody;
    private readonly sprite: GameObjects.Image;
    private readonly shadow: GameObjects.Ellipse;
    private readonly hpBar: GameObjects.Graphics;
    private readonly zzzText: GameObjects.Text;
    private readonly vfxGfx: GameObjects.Graphics;

    private animMs = 0;
    private lungeMs = 0;
    private attackAnimMs = 0;
    private idleMs = 0;
    private birdHoverY = -24;
    private lastPlayerX = 0;
    private lastPlayerY = 0;
    private animState: 'walk' | 'wag' | 'sit' | 'groom' | 'perch' | 'attack' | 'sleep' = 'wag';
    private hurtFlashUntil = 0;
    private lastActiveId: PetId | null = null;
    private zoomActive = false;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly beasts: Beasts,
        private readonly forage: Forage
    )
    {
        const anchor = followAnchor(this.player, this.player.facing);
        const start = this.isBlockedWorld(anchor.x, anchor.y) ? { x: this.player.x, y: this.player.y } : anchor;
        this.body = createPetBody(start);
        this.lastPlayerX = this.player.x;
        this.lastPlayerY = this.player.y;
        this.lastActiveId = pets.activeId;

        this.shadow = this.scene.add.ellipse(start.x, start.y + 3, 12, 4.5, 0x000000, 0.28)
            .setDepth(SHADOW_DEPTH)
            .setVisible(false);

        this.sprite = this.scene.add.image(start.x, start.y, TextureKey.Pets, 'dog_a')
            .setOrigin(0.5, 0.85)
            .setDepth(actorDepth(start.y))
            .setVisible(false);

        this.hpBar = this.scene.add.graphics().setDepth(900);

        this.zzzText = this.scene.add.text(start.x, start.y - 12, 'Zzz', {
            fontFamily: 'Arial',
            fontSize: '7px',
            fontStyle: 'bold',
            color: '#e8f4ff',
            stroke: '#1b263b',
            strokeThickness: 2,
        })
            .setOrigin(0.5)
            .setDepth(920)
            .setVisible(false);

        this.vfxGfx = this.scene.add.graphics().setDepth(905);

        this.scene.events.once('shutdown', () =>
        {
            if (this.zoomActive)
            {
                this.scene.cameras?.main?.setZoom(DEFAULT_ZOOM);
                this.zoomActive = false;
            }
        });
    }

    /** Command the active pet to assist-attack an enemy the player just struck. */
    assist (enemyId: string)
    {
        if (!pets.isActiveAlive) { return; }
        setAssistTarget(this.body, enemyId);
    }

    /** Living active companion as a targetable ally for nearby enemies. */
    defender (): { id: string; x: number; y: number } | null
    {
        if (!pets.isActiveAlive) { return null; }
        return { id: 'pet', x: this.body.x, y: this.body.y };
    }

    /** Enemy strikes the companion pet. Sends it to the Home Pet Bed on 0 HP (60s cooldown). */
    hurt (damage: number, _from?: Point)
    {
        const id = pets.activeId;
        if (!id || !pets.isActiveAlive) { return; }

        const res = pets.hurt(damage);
        sfx.play('hurt', 0, 0.65);
        this.hurtFlashUntil = this.scene.time.now + 180;
        this.sprite.setTint(0xff8070);
        burst(this.scene, this.body.x, this.body.y - 6, [0xff8a7a, 0xffe0c2], 5);

        if (res.downed)
        {
            burst(this.scene, this.body.x, this.body.y - 6, [0xffffff, 0xb8dcff, 0xffe066], 10);
            EventBus.emit(
                GameEvent.Toast,
                `🐾 ${PET_DEFS[id].name} fainted and retreated to your Home Pet Bed (60s recovery)!`
            );
        }
    }

    /** Trigger the active companion's pressable [R] Active Skill AND call/whistle the pet back to the player. */
    activateSkill ()
    {
        const activeId = pets.activeId;
        if (!activeId)
        {
            // If an owned pet is resting at home, [R] calls it straight back to follow you!
            if (pets.owned.length > 0)
            {
                const first = pets.owned[0];
                pets.select(first);
                this.idleMs = 0;
                recallPet(this.body);
                sfx.play(petSound(first), 0, 0.75);
                this.spawnWhistleFx();
                EventBus.emit(GameEvent.Toast, `🐾 Called ${PET_DEFS[first].name} to your side!`);
                return;
            }
            sfx.play('deny');
            EventBus.emit(GameEvent.Toast, 'No companion pet yet — visit the Pet Bed inside your house!');
            return;
        }

        if (pets.isRespawning)
        {
            sfx.play('deny');
            const left = Math.ceil(pets.respawnRemainingMs(activeId) / 1000);
            EventBus.emit(GameEvent.Toast, `${PET_DEFS[activeId].name} is resting at home (${left}s left)`);
            return;
        }

        // Always whistle/recall the pet straight back to the player's side (even while skill is on cooldown)
        this.idleMs = 0;
        recallPet(this.body);
        this.spawnWhistleFx();

        const res = pets.triggerSkill();
        if (!res.ok || !res.id)
        {
            sfx.play(petSound(activeId), 0, 0.65);
            const cd = Math.ceil(pets.skillCooldownRemainingMs(activeId) / 1000);
            EventBus.emit(GameEvent.Toast, `🐾 Called ${PET_DEFS[activeId].name} to you! (${PET_DEFS[activeId].skillName} CD ${cd}s)`);
            return;
        }

        sfx.play(petSound(res.id), 0, 0.85);
        const colors = res.id === 'dog'
            ? [0xffd84d, 0xfff3b0, 0xf29f05]
            : res.id === 'cat'
            ? [0x6ce5c8, 0xb5fff0, 0x45b89d]
            : [0x88d4ff, 0xffe066, 0xffffff];
        burst(this.scene, this.body.x, this.body.y - 8, colors, 12);
        EventBus.emit(GameEvent.Toast, `🐾 ${res.message}`);
    }

    /** Extra night/cave vision light emitted around the player during Bird's Eagle Eye skill. */
    lights (): Light[]
    {
        if (!pets.eagleEyeActive) { return []; }
        return [{ x: this.player.x, y: this.player.y, radius: 145, kind: 'always' }];
    }

    /** Live companion snapshot for debugging and E2E tests. */
    snapshot ()
    {
        const id = pets.activeId;
        return {
            activeId: id,
            owned: pets.owned,
            alive: pets.isActiveAlive,
            respawning: pets.isRespawning,
            hp: id ? pets.hpOf(id) : 0,
            respawnMs: id ? pets.respawnRemainingMs(id) : 0,
            skillActiveMs: id ? pets.skillActiveRemainingMs(id) : 0,
            skillCooldownMs: id ? pets.skillCooldownRemainingMs(id) : 0,
            x: Math.round(this.body.x),
            y: Math.round(this.body.y),
            mode: this.body.mode,
            animState: this.animState,
            sleepingOnBed: this.zzzText.visible,
            zoom: Number(this.scene.cameras.main.zoom.toFixed(2)),
        };
    }

    update (delta: number)
    {
        this.animMs += delta;
        if (this.lungeMs > 0) { this.lungeMs = Math.max(0, this.lungeMs - delta); }
        if (this.attackAnimMs > 0) { this.attackAnimMs = Math.max(0, this.attackAnimMs - delta); }

        // 1. Tick skill durations, cooldowns & 60s home bed respawn timers
        const respawned = pets.tick(delta);
        if (respawned)
        {
            const anchor = followAnchor(this.player, this.player.facing);
            const dest = (PET_DEFS[respawned].flies || !this.isBlockedWorld(anchor.x, anchor.y))
                ? anchor
                : { x: this.player.x, y: this.player.y };
            this.body.x = dest.x;
            this.body.y = dest.y;
            this.body.mode = 'follow';
            this.body.targetId = null;
            sfx.play(petSound(respawned), 0, 0.75);
            burst(this.scene, this.body.x, this.body.y - 6, [0xffe066, 0x9ef0b0, 0xffffff], 10);
            EventBus.emit(GameEvent.Toast, `🐾 ${PET_DEFS[respawned].name} has recovered and is ready!`);
        }

        // 2. Smooth Eagle Eye far-vision camera zoom (clamped so small maps never show black bars)
        this.updateEagleEyeZoom(delta);

        // 3. Render active companion OR sleeping pet on the Home Pet Bed
        const activeId = pets.activeId;
        if (activeId && pets.isActiveAlive)
        {
            this.updateFollowingPet(activeId, delta);
        }
        else
        {
            this.updateSleepingOnBed(activeId);
        }

        // 4. Draw Active Skill VFX (Forage Radar, Eagle Eye Threat Pings, Cat Stealth Aura)
        this.drawSkillVfx();
    }

    private updateEagleEyeZoom (delta: number)
    {
        const cam = this.scene.cameras.main;
        const wantsZoomOut = pets.eagleEyeActive && this.level.outdoors;
        if (!wantsZoomOut && !this.zoomActive) { return; }

        const minFitZoom = Math.max(GAME_WIDTH / this.level.widthPx, GAME_HEIGHT / this.level.heightPx);
        const target = wantsZoomOut ? Math.max(EAGLE_EYE_ZOOM, minFitZoom) : DEFAULT_ZOOM;
        const next = PMath.Linear(cam.zoom, target, Math.min(1, delta / 180));
        if (Math.abs(next - target) < 0.01)
        {
            cam.setZoom(target);
            this.zoomActive = wantsZoomOut;
        }
        else
        {
            cam.setZoom(next);
            this.zoomActive = true;
        }
    }

    private updateFollowingPet (id: PetId, delta: number)
    {
        const def = PET_DEFS[id];
        const stats = pets.statsOf(id);

        if (this.lastActiveId !== id)
        {
            const anchor = followAnchor(this.player, this.player.facing);
            const dest = (def.flies || !this.isBlockedWorld(anchor.x, anchor.y))
                ? anchor
                : { x: this.player.x, y: this.player.y };
            this.body.x = dest.x;
            this.body.y = dest.y;
            this.body.mode = 'follow';
            this.body.targetId = null;
            this.lastActiveId = id;
        }

        const targets = this.beasts.living().map(b => ({ id: b.id, x: b.mind.x, y: b.mind.y }));
        const res = stepPet(
            this.body,
            {
                player: { x: this.player.x, y: this.player.y },
                playerFacing: this.player.facing,
                speed: stats.speed,
                flies: stats.flies,
                targets,
                blocked: (x, y) => this.isBlockedWorld(x, y),
            },
            delta
        );

        if (res.teleported)
        {
            burst(this.scene, this.body.x, this.body.y - 6, [0xffffff, 0xffe8a3], 6);
        }

        if (res.struckId)
        {
            const target = this.beasts.living().find(b => b.id === res.struckId);
            const crit = Math.random() < stats.critChance;
            const damage = crit ? Math.round(stats.attack * 1.5) : stats.attack;
            this.lungeMs = 240;
            this.attackAnimMs = ANIM_MS.attack;
            this.idleMs = 0;
            sfx.play(petSound(id), 0, 0.5);
            this.beasts.strikeByGuard(res.struckId, damage, { x: this.body.x, y: this.body.y });
            if (target)
            {
                if (id === 'cat') { this.spawnClawFx(target.mind.x, target.mind.y - 6, this.body.facing, crit); }
                else if (id === 'bird') { this.spawnDiveFx(target.mind.x, target.mind.y - 6, this.body.facing, crit); }
                else { this.spawnBiteFx(target.mind.x, target.mind.y - 6, this.body.facing, crit); }
                EventBus.emit(GameEvent.Struck, target.mind.x, target.mind.y - 12, damage, crit ? 'crit' : undefined);
            }
        }

        // Track idle duration (only advances while BOTH player and pet are calm & stationary)
        const playerMoved = Math.hypot(this.player.x - this.lastPlayerX, this.player.y - this.lastPlayerY) > 0.4;
        this.lastPlayerX = this.player.x;
        this.lastPlayerY = this.player.y;
        if (playerMoved || this.body.moving || this.body.mode !== 'follow' || this.attackAnimMs > 0)
        {
            this.idleMs = 0;
        }
        else
        {
            this.idleMs += delta;
        }

        // Frame, idle behavior & attack motion arcs per pet species
        let frame: string;
        let lungeX = 0;
        let pounceY = 0;
        let hoverY = 0;

        if (id === 'dog')
        {
            if (this.attackAnimMs > 0)
            {
                frame = 'dog_attack';
                this.animState = 'attack';
                const p = 1 - this.attackAnimMs / ANIM_MS.attack;
                const arc = Math.sin(p * Math.PI);
                lungeX = this.body.facing * arc * 7;
                pounceY = -arc * 3.5;
            }
            else if (this.body.moving)
            {
                const strideMs = this.body.mode === 'assist_chase' ? ANIM_MS.dogChase : ANIM_MS.dogWalk;
                frame = Math.floor(this.animMs / strideMs) % 2 === 1 ? 'dog_b' : 'dog_a';
                this.animState = 'walk';
            }
            else if (this.idleMs >= 2200)
            {
                frame = Math.floor(this.animMs / ANIM_MS.dogSit) % 2 === 1 ? 'dog_sit_b' : 'dog_sit_a';
                this.animState = 'sit';
            }
            else
            {
                frame = Math.floor(this.animMs / ANIM_MS.dogWag) % 2 === 1 ? 'dog_wag' : 'dog_a';
                this.animState = 'wag';
            }
        }
        else if (id === 'cat')
        {
            if (this.attackAnimMs > 0)
            {
                frame = 'cat_attack';
                this.animState = 'attack';
                const p = 1 - this.attackAnimMs / ANIM_MS.attack;
                const arc = Math.sin(p * Math.PI);
                lungeX = this.body.facing * arc * 8.5;
                pounceY = -arc * 2.5;
            }
            else if (this.body.moving)
            {
                const strideMs = this.body.mode === 'assist_chase' ? ANIM_MS.catChase : ANIM_MS.catWalk;
                frame = Math.floor(this.animMs / strideMs) % 2 === 1 ? 'cat_b' : 'cat_a';
                this.animState = 'walk';
            }
            else if (this.idleMs >= 2200)
            {
                frame = Math.floor(this.animMs / ANIM_MS.catGroom) % 2 === 1 ? 'cat_groom_b' : 'cat_groom_a';
                this.animState = 'groom';
            }
            else
            {
                frame = Math.floor(this.animMs / ANIM_MS.catWag) % 2 === 1 ? 'cat_wag' : 'cat_a';
                this.animState = 'wag';
            }
        }
        else
        {
            // Valley Falcon: soars high above trees/roofs when flying (higher still during Eagle Eye!),
            // glides down to perch beside the player when standing still, and plunges in a steep dive on attack!
            const wantsPerch = !this.body.moving && this.attackAnimMs <= 0 && !pets.eagleEyeActive && this.idleMs >= 2200;
            const cruiseAlt = !this.level.outdoors ? -14 : pets.eagleEyeActive ? -34 : -24;
            const targetHover = wantsPerch ? 0 : cruiseAlt + Math.sin(this.animMs / 240) * 3;
            this.birdHoverY = PMath.Linear(this.birdHoverY, targetHover, Math.min(1, delta / 220));
            hoverY = this.birdHoverY;

            if (this.attackAnimMs > 0)
            {
                frame = 'bird_attack';
                this.animState = 'attack';
                const p = 1 - this.attackAnimMs / ANIM_MS.attack;
                const arc = Math.sin(p * Math.PI);
                lungeX = this.body.facing * arc * 9;
                pounceY = arc * Math.max(10, Math.abs(this.birdHoverY) - 2); // dramatic plunge from flight altitude onto prey!
            }
            else if (wantsPerch && this.birdHoverY > -2)
            {
                frame = Math.floor(this.animMs / ANIM_MS.birdPerch) % 2 === 1 ? 'bird_perch_b' : 'bird_perch_a';
                this.animState = 'perch';
                hoverY = 0;
            }
            else
            {
                const flapMs = this.body.mode === 'assist_chase' ? ANIM_MS.birdChase : ANIM_MS.birdFly;
                frame = Math.floor(this.animMs / flapMs) % 2 === 1 ? 'bird_b' : 'bird_a';
                this.animState = this.body.moving ? 'walk' : 'wag';
            }
        }

        const walkHopY = (!def.flies && this.body.moving && this.attackAnimMs <= 0)
            ? -Math.abs(Math.sin(this.animMs / 130)) * (id === 'cat' ? 1.4 : 1.8)
            : 0;

        const baseScale = id === 'dog' ? 0.86 : id === 'cat' ? 0.8 : 0.84;
        const airborne = def.flies && this.animState !== 'perch';
        const highAltitude = def.flies && hoverY < -10;
        this.sprite
            .setVisible(true)
            .setFrame(frame)
            .setFlipX(this.body.facing > 0)
            .setScale(this.attackAnimMs > 0 ? baseScale * 1.1 : baseScale)
            .setPosition(this.body.x + lungeX, this.body.y + 3 + hoverY + walkHopY + pounceY)
            .setDepth(highAltitude ? 32 : airborne ? actorDepth(this.body.y) + 8 : actorDepth(this.body.y));

        if (this.hurtFlashUntil <= this.scene.time.now) { this.sprite.clearTint(); }

        const altFrac = def.flies ? Math.min(1, Math.abs(hoverY) / 34) : 0;
        this.shadow
            .setVisible(true)
            .setPosition(this.body.x, this.body.y + 3)
            .setScale(def.flies ? 1 - altFrac * 0.42 : 1)
            .setAlpha(def.flies ? 0.28 - altFrac * 0.13 : 0.28);

        this.zzzText.setVisible(false);

        // Mini HP bar only when damaged
        this.hpBar.clear();
        const hp = pets.hpOf(id);
        if (hp < stats.maxHp)
        {
            const w = 16;
            const h = 2.5;
            const x = this.body.x - w / 2;
            const y = this.body.y + hoverY - 17;
            const pct = Math.max(0, Math.min(1, hp / stats.maxHp));
            this.hpBar.fillStyle(0x1a1412, 0.85).fillRect(x - 1, y - 1, w + 2, h + 2);
            this.hpBar.fillStyle(pct > 0.35 ? 0x62d96b : 0xf05252, 1).fillRect(x, y, w * pct, h);
        }
    }

    private updateSleepingOnBed (activeId: PetId | null)
    {
        this.hpBar.clear();
        this.shadow.setVisible(false);

        const bed = this.level.petBedTile();
        const sleepingId: PetId | null = (activeId && pets.isRespawning)
            ? activeId
            : (!activeId && pets.owned.length > 0 ? pets.owned[0] : null);

        if (!bed || !sleepingId)
        {
            this.sprite.setVisible(false);
            this.zzzText.setVisible(false);
            return;
        }

        const center = this.level.tileCenter(bed.x, bed.y);
        const sleepBase = 0.78;
        const breathe = 1 + Math.sin(this.animMs / 500) * 0.04;
        this.animState = 'sleep';
        this.sprite
            .setVisible(true)
            .setFrame(`${sleepingId}_sleep`)
            .setFlipX(false)
            .setScale(sleepBase * breathe, sleepBase / breathe)
            .clearTint()
            .setPosition(center.x, center.y + 4)
            .setDepth(actorDepth(center.y) + 2);

        const floatY = Math.sin(this.animMs / 420) * 2.5;
        this.zzzText
            .setVisible(true)
            .setPosition(center.x + 7, center.y - 10 + floatY)
            .setAlpha(0.65 + Math.sin(this.animMs / 420) * 0.35);
    }

    private drawSkillVfx ()
    {
        this.vfxGfx.clear();
        const now = this.scene.time.now;
        const pulse = (Math.sin(now / 180) + 1) * 0.5;
        const cam = this.scene.cameras.main;
        const view = cam.worldView;

        // 1. Dog Scent Tracker (and Bird Eagle Eye): highlight all wild forageables & ripe berry bushes
        if (pets.forageRadarActive)
        {
            const spots: { x: number; y: number }[] = [];
            for (const f of this.forage.positions())
            {
                const c = this.level.tileCenter(f.x, f.y);
                spots.push({ x: c.x, y: c.y });
            }
            for (const b of this.level.berryBushPositions())
            {
                if (!berries.isRipe(this.level.name, b.x, b.y, clock.day)) { continue; }
                const c = this.level.tileCenter(b.x, b.y);
                spots.push({ x: c.x, y: c.y });
            }

            const offscreen: { x: number; y: number; dist: number }[] = [];
            for (const s of spots)
            {
                if (view.contains(s.x, s.y))
                {
                    const r = 8 + pulse * 5;
                    this.vfxGfx.lineStyle(1.4, 0xffdf59, 0.5 + pulse * 0.45);
                    this.vfxGfx.strokeCircle(s.x, s.y, r);
                    this.vfxGfx.fillStyle(0xfff5b8, 0.85);
                    this.vfxGfx.fillCircle(s.x, s.y - 11 - pulse * 2, 2.2);
                }
                else
                {
                    offscreen.push({ ...s, dist: Math.hypot(s.x - this.player.x, s.y - this.player.y) });
                }
            }

            // Directional golden chevrons at camera edges for up to 6 nearest off-screen forage spots
            offscreen.sort((a, b) => a.dist - b.dist);
            const pad = 14;
            for (const s of offscreen.slice(0, 6))
            {
                const angle = Math.atan2(s.y - view.centerY, s.x - view.centerX);
                const ex = PMath.Clamp(s.x, view.left + pad, view.right - pad);
                const ey = PMath.Clamp(s.y, view.top + pad, view.bottom - pad);
                const tipX = ex + Math.cos(angle) * 5;
                const tipY = ey + Math.sin(angle) * 5;
                const leftX = ex + Math.cos(angle + 2.4) * 4;
                const leftY = ey + Math.sin(angle + 2.4) * 4;
                const rightX = ex + Math.cos(angle - 2.4) * 4;
                const rightY = ey + Math.sin(angle - 2.4) * 4;
                this.vfxGfx.fillStyle(0xffdf59, 0.8 + pulse * 0.2);
                this.vfxGfx.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
            }
        }

        // 2. Bird Eagle Eye: amber threat radar rings around visible beasts
        if (pets.eagleEyeActive)
        {
            for (const b of this.beasts.living())
            {
                const r = 10 + pulse * 4;
                this.vfxGfx.lineStyle(1.4, 0xff7b47, 0.55 + pulse * 0.35);
                this.vfxGfx.strokeCircle(b.mind.x, b.mind.y - 4, r);
            }
        }

        // 3. Cat Nimble Stalk: gentle teal stealth aura around the player
        if (pets.nimbleStalkActive)
        {
            this.vfxGfx.lineStyle(1.2, 0x6ce5c8, 0.35 + pulse * 0.35);
            this.vfxGfx.strokeCircle(this.player.x, this.player.y + 2, 13 + pulse * 3);
        }

        // 4. Playful idle accent lines: Dog tail-wag ticks & Cat grooming sparkle
        if (pets.activeId === 'dog' && pets.isActiveAlive && (this.animState === 'sit' || this.animState === 'wag'))
        {
            const wagBeat = Math.floor(this.animMs / (this.animState === 'sit' ? ANIM_MS.dogSit : ANIM_MS.dogWag)) % 2 === 1;
            if (wagBeat)
            {
                const dir = -this.body.facing;
                const tx = this.body.x + dir * 9;
                const ty = this.body.y - 11;
                this.vfxGfx.lineStyle(1, 0xfff5d6, 0.75);
                this.vfxGfx.lineBetween(tx, ty - 2, tx + dir * 2.5, ty - 4);
                this.vfxGfx.lineBetween(tx + dir * 1.5, ty + 1, tx + dir * 3.5, ty - 1);
            }
        }
        else if (pets.activeId === 'cat' && pets.isActiveAlive && this.animState === 'groom')
        {
            const glintBeat = Math.floor(this.animMs / ANIM_MS.catGroom) % 2 === 1;
            if (glintBeat)
            {
                const sx = this.body.x + this.body.facing * 8;
                const sy = this.body.y - 12;
                this.vfxGfx.lineStyle(1, 0xb5fff0, 0.85);
                this.vfxGfx.lineBetween(sx - 2, sy, sx + 2, sy);
                this.vfxGfx.lineBetween(sx, sy - 2, sx, sy + 2);
            }
        }
    }

    /** Rapid triple claw-scratch marks VFX when Nimble Cat pounces. */
    private spawnClawFx (x: number, y: number, facing: -1 | 1, crit: boolean)
    {
        const fx = this.scene.add.graphics({ x, y }).setDepth(915);
        const col = crit ? 0xffe066 : 0xb5fff0;
        fx.lineStyle(1.8, col, 0.95);
        for (const off of [-3.5, 0, 3.5])
        {
            fx.lineBetween(-facing * 6, off - 4, facing * 6, off + 4);
        }
        this.scene.tweens.add({
            targets: fx,
            alpha: 0,
            scale: 1.3,
            duration: 170,
            ease: 'Quad.easeOut',
            onComplete: () => fx.destroy(),
        });
    }

    /** Aerial talon dive wind-slash VFX when Valley Falcon swoops onto prey. */
    private spawnDiveFx (x: number, y: number, facing: -1 | 1, crit: boolean)
    {
        const fx = this.scene.add.graphics({ x, y }).setDepth(915);
        const col = crit ? 0xffe066 : 0x88d4ff;
        fx.lineStyle(2.2, col, 0.95);
        fx.lineBetween(-facing * 7, -8, facing * 7, 6);
        fx.lineStyle(1.4, 0xffffff, 0.85);
        fx.lineBetween(-facing * 4, -9, facing * 8, 2);
        fx.strokeCircle(0, 0, 7);
        this.scene.tweens.add({
            targets: fx,
            alpha: 0,
            scale: 1.35,
            duration: 210,
            ease: 'Quad.easeOut',
            onComplete: () => fx.destroy(),
        });
    }

    /** Expanding warm whistle ripple around the player when calling the pet with [R]. */
    private spawnWhistleFx ()
    {
        const ring = this.scene.add.circle(this.player.x, this.player.y - 4, 5)
            .setStrokeStyle(1.6, 0xffe57f, 0.9)
            .setFillStyle(0xffe57f, 0.08)
            .setDepth(914);
        this.scene.tweens.add({
            targets: ring,
            scale: 3.2,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy(),
        });
    }

    /** Snappy claw/bite slash crescent VFX when the companion pet lands an assist attack. */
    private spawnBiteFx (x: number, y: number, facing: -1 | 1, crit: boolean)
    {
        const fx = this.scene.add.graphics({ x, y }).setDepth(915);
        const col = crit ? 0xffe066 : 0xffffff;
        const accent = crit ? 0xff9f43 : 0xffd180;
        fx.lineStyle(2.2, col, 0.95);
        const startA = facing < 0 ? -Math.PI * 0.75 : -Math.PI * 0.25;
        const endA = facing < 0 ? Math.PI * 0.75 : Math.PI * 0.25;
        fx.beginPath();
        fx.arc(0, 0, 8, startA, endA, facing < 0);
        fx.strokePath();
        fx.lineStyle(1.4, accent, 0.85);
        fx.lineBetween(-facing * 4, -4, facing * 5, 3);
        fx.lineBetween(-facing * 3, 3, facing * 5, -3);
        this.scene.tweens.add({
            targets: fx,
            alpha: 0,
            scale: 1.25,
            duration: 180,
            ease: 'Quad.easeOut',
            onComplete: () => fx.destroy(),
        });
    }

    private isBlockedWorld (x: number, y: number): boolean
    {
        return this.level.isBlocked(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
    }
}
