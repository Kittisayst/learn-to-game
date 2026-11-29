// The dangerous animals on screen: who lives on this map, drawing them, and passing on their attacks.
// What each one decides is in beasts/brain.ts; which kinds there are, in beasts/species.ts. Where they stand
// isn't saved; only which of them were killed today (state/hunt.ts).
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { createBeast, RAIDER_AIM_MS, RAIDER_WINDUP_MS, rouse, stepBeastTarget, strike, type Beast, type Point } from '../beasts/brain';
import { BEASTS, isOut, type BeastDef, type BeastId } from '../beasts/species';
import type { RaidSpawnSpec } from '../guards/raid';
import { actorDepth, type Player } from '../entities/Player';
import { clock } from '../state/clock';
import { hunting } from '../state/hunt';
import type { Level } from '../world/Level';
import { burst } from './Effects';

/** Tiles from the way in, and from the player, that nothing appears within. */
const SAFE = 8;
/** Pack mates this near (px) come along. */
const PACK = 6 * TILE_SIZE;
/** Static combat-training dummy: absorbs hits, never attacks, never dies. */
const DUMMY_DEF: BeastDef = {
    id: 'snake', name: 'Straw Dummy', health: 100, damage: 0, xp: 0, attack: 'bite',
    roamSpeed: 0, rushSpeed: 0, notice: 0, giveUp: 0, drops: [],
};

export interface Prey
{
    id: string;
    def: BeastDef;
    mind: Beast;
}

interface Actor extends Prey
{
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    /** Drawn once it has been hurt. */
    bar: GameObjects.Graphics;
    /** Ground-level attack telegraph indicator (red danger zone for raiding goblins). */
    telegraphGfx?: GameObjects.Graphics;
    /** Remaining forward lunge animation after a goblin swing lands (ms). */
    lungeMs?: number;
    /** Timestamp until which hurt-flash tint takes priority over telegraph tint. */
    hurtTintUntil?: number;
    /** Training dummy: planted in place, wobbles on hit, resets HP instead of dying. */
    dummy?: boolean;
}

export class Beasts
{
    private readonly actors: Actor[] = [];
    /** Kinds that have already come out on this visit. */
    private readonly out = new Set<BeastId>();
    private lastBossKey = '';
    private allyTargets: (() => { id: string; x: number; y: number }[]) | null = null;
    private hurtAlly: ((id: string, damage: number, from: Point) => void) | null = null;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly hurt: (damage: number, from: Point) => void
    )
    {
        this.scene.events.once('shutdown', () => EventBus.emit(GameEvent.Boss, null));
        this.level.dummies.forEach((tile, i) =>
        {
            const at = this.level.tileCenter(tile.x, tile.y);
            this.actors.push({
                id: `${this.level.name}:dummy:${i}`,
                def: DUMMY_DEF,
                mind: createBeast(DUMMY_DEF, at),
                sprite: this.scene.add.image(at.x, at.y + 4, TextureKey.Dummy)
                    .setOrigin(0.5, 0.92)
                    .setDepth(actorDepth(at.y)),
                shadow: this.scene.add.image(at.x, at.y + 3, TextureKey.ShadowActor).setDepth(SHADOW_DEPTH),
                bar: this.scene.add.graphics(),
                dummy: true,
            });
        });
    }

    /** Register village defenders (guards) so raiding goblins target and fight them too. */
    setDefenders (
        allyTargets: () => { id: string; x: number; y: number }[],
        hurtAlly: (id: string, damage: number, from: Point) => void
    )
    {
        this.allyTargets = allyTargets;
        this.hurtAlly = hurtAlly;
    }

    /** Spawn a wave of raiding goblins at the village outer road gates. */
    spawnRaidWave (day: number, wave: number, specs: readonly RaidSpawnSpec[])
    {
        specs.forEach((spec, idx) =>
        {
            const def = BEASTS[spec.id];
            const at = this.level.tileCenter(spec.x, spec.y);
            const actor = this.createActor(`raid:${day}:${wave}:${idx}`, def, at);
            actor.mind.marchTarget = this.level.tileCenter(spec.marchX, spec.marchY);
            this.actors.push(actor);
        });
    }

    /** Living raid invaders currently on this map. */
    livingRaiders (): readonly Prey[]
    {
        return this.actors.filter(a => a.def.raider);
    }

    /** A Village Guard strikes a raiding goblin by id. True if it died. */
    strikeByGuard (id: string, damage: number, from: Point): boolean
    {
        const actor = this.actors.find(a => a.id === id);
        if (!actor) { return false; }
        burst(this.scene, actor.mind.x, actor.mind.y - 8, [0xffe066, 0xd8e2f0], 5);
        return this.strike(actor, damage, from);
    }

    /** The living beast drawn at a world point. */
    pick (x: number, y: number): Prey | null
    {
        return this.closest(actor =>
        {
            const d = PMath.Distance.Between(x, y, actor.sprite.x, actor.sprite.y - (actor.def.boss ? 12 : 6));
            return actor.def.boss ? d * 0.6 : d;
        }, 14);
    }

    /** The beast nearest a point on the ground, within `radius`. */
    near (x: number, y: number, radius: number): Prey | null
    {
        return this.closest(actor => PMath.Distance.Between(x, y, actor.mind.x, actor.mind.y), radius);
    }

    alive (prey: Prey): boolean
    {
        return this.actors.includes(prey as Actor);
    }

    /** All living beasts currently on this map. */
    living (): readonly Prey[]
    {
        return this.actors;
    }

    /** Strike one. True if that killed it (it is then gone, and stays so for the day). */
    strike (prey: Prey, damage: number, from?: Point): boolean
    {
        const actor = prey as Actor;
        if (!this.alive(actor)) { return false; }

        const { mind, sprite } = actor;
        const origin = from ?? this.player;
        if (actor.dummy)
        {
            sprite.setTint(0xffe08a);
            this.scene.time.delayedCall(120, () => sprite.active && sprite.clearTint());
            burst(this.scene, mind.x, mind.y - 8, [0xf2c94c, 0xd08850, 0xf4ead2], 6);
            const lean = origin.x <= mind.x ? 0.24 : -0.24;
            this.scene.tweens.killTweensOf(sprite);
            sprite.setRotation(lean);
            this.scene.tweens.add({ targets: sprite, rotation: 0, duration: 260, ease: 'Elastic.easeOut' });
            mind.health -= damage;
            if (mind.health <= 0) { mind.health = actor.def.health; }
            return false;
        }
        actor.hurtTintUntil = this.scene.time.now + 150;
        sprite.setTint(0xff8a7a);
        this.scene.time.delayedCall(150, () =>
        {
            if (sprite.active && (actor.hurtTintUntil ?? 0) <= this.scene.time.now) { sprite.clearTint(); }
        });
        if (!strike(mind, actor.def, damage, origin))
        {
            this.call(actor);
            return false;
        }

        if (!actor.def.raider) { hunting.kill(actor.id, clock.day); }
        burst(this.scene, mind.x, mind.y - 6, [0xf4ead2, 0xc9d2e6, 0x9a99a4], 14);
        actor.sprite.destroy();
        actor.shadow.destroy();
        actor.bar.destroy();
        actor.telegraphGfx?.destroy();
        this.actors.splice(this.actors.indexOf(actor), 1);
        return true;
    }

    update (delta: number)
    {
        this.arrive();
        const ms = Math.min(delta, 50);
        const defenders = this.allyTargets
            ? [{ id: 'player', x: this.player.x, y: this.player.y }, ...this.allyTargets()]
            : undefined;
        const ground = {
            player: { x: this.player.x, y: this.player.y },
            targets: defenders,
            blocked: (x: number, y: number) =>
            {
                const t = this.level.worldToTile(x, y);
                return this.level.isBlocked(t.x, t.y) || !!this.level.warpAt(t.x, t.y);
            },
        };

        for (const actor of this.actors)
        {
            if (actor.dummy) { this.drawDummy(actor); continue; }
            const before = actor.mind.mode;
            const hitId = stepBeastTarget(actor.mind, actor.def, ground, ms);
            if (actor.def.raider && before === 'windup' && actor.mind.mode === 'rest')
            {
                // Distinct forward lunge + slash sparks at the moment the goblin's swing lands
                actor.lungeMs = 220;
                burst(this.scene, actor.mind.x + actor.mind.facing * 12, actor.mind.y - 8, [0xff7a6b, 0xffe066, 0xffffff], 6);
            }
            if (hitId)
            {
                sfx.play(actor.def.id === 'snake' ? 'hiss' : 'growl');
                if (hitId === 'player')
                {
                    this.hurt(actor.def.damage, { x: actor.mind.x, y: actor.mind.y });
                }
                else
                {
                    this.hurtAlly?.(hitId, actor.def.damage, { x: actor.mind.x, y: actor.mind.y });
                }
            }
            else if (before !== 'windup' && actor.mind.mode === 'windup')
            {
                // Quiet warning sound as a snake coils, a dhole crouches, or a goblin raises its weapon.
                sfx.play(actor.def.id === 'snake' ? 'hiss' : 'growl', 0.75);
            }
            else if (before === 'idle' && actor.mind.mode !== 'idle')
            {
                sfx.play(actor.def.id === 'snake' ? 'hiss' : 'growl', 0.6);
                this.call(actor);
            }
            this.draw(actor, ms);
        }
        this.syncBossHud();
    }

    private syncBossHud ()
    {
        const boss = this.actors.find(a => a.def.boss && (a.mind.mode !== 'idle' || a.mind.health < a.def.health));
        const key = boss ? `${boss.id}:${Math.max(0, boss.mind.health)}` : '';
        if (key === this.lastBossKey) { return; }
        this.lastBossKey = key;
        EventBus.emit(GameEvent.Boss, boss ? { name: boss.def.name, hp: Math.max(0, boss.mind.health), max: boss.def.health } : null);
    }

    /** A pack hunts together. */
    private call (leader: Actor)
    {
        if (!leader.def.pack) { return; }

        for (const other of this.actors)
        {
            if (other.def === leader.def && PMath.Distance.Between(leader.mind.x, leader.mind.y, other.mind.x, other.mind.y) < PACK)
            {
                rouse(other.mind, other.def);
            }
        }
    }

    /** Put out each kind whose time has come. */
    private arrive ()
    {
        for (const [id, count] of Object.entries(this.level.beasts) as [BeastId, number][])
        {
            const def = BEASTS[id];
            if (this.out.has(id) || !isOut(def, clock.minutes)) { continue; }
            this.out.add(id);

            let den: Point | null = null;
            for (let i = 0; i < count; i++)
            {
                const name = `${this.level.name}:${id}:${i}`;
                // Pack animals come in twos and threes.
                if (!def.pack || i % 3 === 0) { den = this.somewhere(def); }
                if (!den || hunting.isDead(name, clock.day)) { continue; }

                const at = def.pack ? this.beside(den, i % 3) : den;
                this.actors.push(this.createActor(name, def, at));
            }
        }
    }

    /** A free spot well away from the way in and from the player: in tall grass for what lurks there. */
    private somewhere (def: BeastDef): Point | null
    {
        const gate = this.level.spawnPoint('default');
        const lair = def.lurks ? this.level.tallGrass() : null;
        const minRow = def.boss ? Math.floor(this.level.rows * 0.65) : 2;

        for (let tries = 0; tries < 200; tries++)
        {
            const tile = lair?.length
                ? PMath.RND.pick(lair)
                : { x: PMath.Between(2, this.level.cols - 3), y: PMath.Between(minRow, this.level.rows - 3) };
            const at = this.level.tileCenter(tile.x, tile.y);
            if (!this.level.isBlocked(tile.x, tile.y)
                && PMath.Distance.Between(at.x, at.y, gate.x, gate.y) > SAFE * TILE_SIZE
                && PMath.Distance.Between(at.x, at.y, this.player.x, this.player.y) > SAFE * TILE_SIZE)
            {
                return { x: at.x, y: at.y };
            }
        }
        return null;
    }

    private beside (den: Point, i: number): Point
    {
        const at = { x: den.x + [0, 14, -14][i], y: den.y + [0, 10, 8][i] };
        const t = this.level.worldToTile(at.x, at.y);
        return this.level.isBlocked(t.x, t.y) ? { ...den } : at;
    }

    private createActor (id: string, def: BeastDef, at: Point): Actor
    {
        const texture = def.id === 'slime_king'
            ? TextureKey.SlimeKing
            : def.id === 'obsidian_golem'
            ? TextureKey.ObsidianGolem
            : def.raider
            ? TextureKey.Goblins
            : TextureKey.Beasts;
        const shadow = this.scene.add.image(at.x, at.y, TextureKey.ShadowActor).setDepth(SHADOW_DEPTH);
        if (def.boss) { shadow.setScale(1.8, 1.4); }
        return {
            id,
            def,
            mind: createBeast(def, at),
            sprite: this.scene.add.image(at.x, at.y, texture, `${def.id}_a`).setOrigin(0.5, def.boss ? 0.88 : 0.85),
            shadow,
            bar: this.scene.add.graphics(),
            telegraphGfx: def.raider ? this.scene.add.graphics().setDepth(SHADOW_DEPTH + 0.15) : undefined,
        };
    }

    private drawDummy (actor: Actor)
    {
        const { mind, def, bar } = actor;
        bar.clear().setDepth(actorDepth(mind.y) + 0.000001);
        if (mind.health < def.health)
        {
            bar.fillStyle(0x2a1c26).fillRect(mind.x - 9, mind.y - 24, 18, 4);
            bar.fillStyle(0xf2c94c).fillRect(mind.x - 8, mind.y - 23, 16 * Math.max(0, mind.health) / def.health, 2);
        }
    }

    private draw (actor: Actor, ms = 16)
    {
        const { mind, def, sprite, shadow, bar } = actor;
        if (def.raider)
        {
            this.drawRaider(actor, ms);
            return;
        }
        const moving = mind.mode !== 'rest' && mind.mode !== 'aim' && mind.mode !== 'windup';
        const pace = mind.mode === 'idle' ? 360 : 150;
        // A boar pawing the ground or a biter coiling/crouching shakes before it strikes.
        const telegraph = mind.mode === 'aim' || mind.mode === 'windup';
        const shake = telegraph ? Math.sin(this.scene.time.now / 30) : 0;

        sprite.setFrame(`${def.id}_${moving && Math.floor(this.scene.time.now / pace) % 2 ? 'b' : 'a'}`)
            .setPosition(mind.x + shake, mind.y)
            .setFlipX(mind.facing > 0)
            .setDepth(actorDepth(mind.y));
        shadow.setPosition(mind.x, mind.y + 1);

        bar.clear().setDepth(actorDepth(mind.y) + 0.000001);
        if (telegraph)
        {
            // The warning mark: dodge or step out of reach.
            const markY = def.boss ? mind.y - 38 : mind.y - 26;
            bar.fillStyle(0x2a1c26).fillRect(mind.x - 2, markY, 4, 9);
            bar.fillStyle(mind.mode === 'windup' ? 0xff7a6b : 0xf2c94c)
                .fillRect(mind.x - 1, markY + 1, 2, 4)
                .fillRect(mind.x - 1, markY + 6, 2, 2);
        }
        if (!def.boss && mind.health < def.health)
        {
            bar.fillStyle(0x2a1c26).fillRect(mind.x - 9, mind.y - 16, 18, 4);
            bar.fillStyle(0xd9432f).fillRect(mind.x - 8, mind.y - 15, 16 * Math.max(0, mind.health) / def.health, 2);
        }
    }

    /**
     * Deliberate, readable Goblin animation:
     * - March / Chase: steady `_a` stance with natural walking bob (no frantic weapon-swing flickering).
     * - Windup / Aim: holds `_b` raised-weapon pose, pulls back + stretches tall, pulses warm warning tint,
     *   and fills a crimson ground danger ring in front of the goblin so players clearly see the incoming blow.
     * - Follow-through: quick forward lunge right when the blow lands.
     */
    private drawRaider (actor: Actor, ms: number)
    {
        const { mind, def, sprite, shadow, bar, telegraphGfx } = actor;
        const now = this.scene.time.now;
        actor.lungeMs = Math.max(0, (actor.lungeMs ?? 0) - ms);

        const telegraph = mind.mode === 'windup' || mind.mode === 'aim';
        const charging = mind.mode === 'charge';
        const lunging = actor.lungeMs > 0;
        const walking = mind.mode === 'idle' || mind.mode === 'chase';

        let frame = `${def.id}_a`;
        let ox = 0;
        let oy = 0;
        let sx = 1;
        let sy = 1;
        let rot = 0;

        telegraphGfx?.clear();

        if (telegraph)
        {
            const total = mind.mode === 'aim' ? RAIDER_AIM_MS : RAIDER_WINDUP_MS;
            const p = Math.max(0, Math.min(1, 1 - mind.timer / total));
            frame = `${def.id}_b`; // raised weapon wind-up pose!
            // Pull back away from target and stretch upward as the swing charges up
            ox = -mind.facing * p * 3.5 + (p > 0.7 ? Math.sin(now / 28) * 1.1 : 0);
            oy = -p * 1.5;
            sx = 1 - p * 0.08;
            sy = 1 + p * 0.14;
            rot = -mind.facing * p * 0.14;

            if ((actor.hurtTintUntil ?? 0) <= now)
            {
                sprite.setTint(p > 0.65 ? 0xffb38a : 0xffe49e);
            }

            // Red ground danger telegraph zone expanding in front of the goblin
            if (telegraphGfx)
            {
                const hitX = mind.x + mind.facing * (def.boss ? 16 : 11);
                const hitY = mind.y;
                const radius = def.boss ? 18 : 13;
                telegraphGfx.lineStyle(1.5, 0xff5a4e, 0.85);
                telegraphGfx.strokeEllipse(hitX, hitY, radius * 2, radius * 1.15);
                telegraphGfx.fillStyle(0xff4236, 0.18 + p * 0.32);
                telegraphGfx.fillEllipse(hitX, hitY, radius * 2 * p, radius * 1.15 * p);
            }
        }
        else if (lunging || charging)
        {
            const f = lunging ? actor.lungeMs / 220 : 1;
            frame = `${def.id}_b`;
            ox = mind.facing * f * 5.5;
            sx = 1 + f * 0.1;
            sy = 1 - f * 0.08;
            rot = mind.facing * f * 0.16;
            if ((actor.hurtTintUntil ?? 0) <= now) { sprite.clearTint(); }
        }
        else
        {
            if (walking)
            {
                oy = -Math.abs(Math.sin(now / 155)) * 1.6;
                rot = Math.sin(now / 155) * 0.05;
            }
            if ((actor.hurtTintUntil ?? 0) <= now) { sprite.clearTint(); }
        }

        sprite.setFrame(frame)
            .setPosition(mind.x + ox, mind.y + oy)
            .setFlipX(mind.facing > 0)
            .setScale(sx, sy)
            .setRotation(rot)
            .setDepth(actorDepth(mind.y));
        shadow.setPosition(mind.x, mind.y + 1);

        bar.clear().setDepth(actorDepth(mind.y) + 0.000001);
        if (telegraph)
        {
            const markY = def.boss ? mind.y - 42 : mind.y - 30;
            const pulse = Math.abs(Math.sin(now / 80)) * 2;
            bar.fillStyle(0x2a1c26).fillRect(mind.x - 2.5, markY - pulse, 5, 11);
            bar.fillStyle(mind.mode === 'windup' ? 0xff5a4e : 0xffe066)
                .fillRect(mind.x - 1.5, markY + 1 - pulse, 3, 5)
                .fillRect(mind.x - 1.5, markY + 7 - pulse, 3, 2.5);
        }
        if (!def.boss && mind.health < def.health)
        {
            bar.fillStyle(0x2a1c26).fillRect(mind.x - 9, mind.y - 24, 18, 4);
            bar.fillStyle(0xd9432f).fillRect(mind.x - 8, mind.y - 23, 16 * Math.max(0, mind.health) / def.health, 2);
        }
    }

    private closest (distance: (actor: Actor) => number, within: number): Prey | null
    {
        let best: Actor | null = null;
        let bestDistance = within;
        for (const actor of this.actors)
        {
            const d = distance(actor);
            if (d <= bestDistance) { best = actor; bestDistance = d; }
        }
        return best;
    }
}

