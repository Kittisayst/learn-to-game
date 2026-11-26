// The wild creatures on screen: how many of each, drawing them and their sounds. What each one decides is in
// critters/brain.ts; which kinds there are, in critters/species.ts. Outdoor maps only, and nothing is saved.
import { BlendModes, GameObjects, Math as PMath, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import {
    isCalm, nearestThreat, stepCritter, turnUp, vanish, type Critter, type Point, type Spot, type Surroundings, type Threat,
} from '../critters/brain';
import { isAbout, SPECIES, type Habitat, type Species } from '../critters/species';
import { actorDepth } from '../entities/Player';
import { clock } from '../state/clock';
import { weather } from '../state/weather';
import type { Level } from '../world/Level';
import { glowAt } from '../world/daylight';

/** Above the night (35), for what gives its own light. */
const LIT_DEPTH = 36;
/** Over trees and roofs, for what is flying off. */
const HIGH_DEPTH = 31;
/** How often habitat spots are looked up again (trees fall, grass is cut). */
const SPOTS_MS = 700;
/** Sounds carry this far (px). */
const EARSHOT = 9 * TILE_SIZE;

interface Actor
{
    species: Species;
    variant: string;
    /** Null while none of its kind has turned up. */
    mind: Critter | null;
    sprite: GameObjects.Image;
    shadow: GameObjects.Image;
    /** Firefly light, or a bat's eyes. */
    glow: GameObjects.Graphics | null;
    age: number;
    /** Ms until it next makes its sound. */
    voice: number;
    was: Critter['mode'];
}

/** A creature the net is after. */
export interface Quarry
{
    species: Species;
    /** Where it is drawn, and the spot on the ground below it. */
    at: () => Point;
    ground: () => Point;
    isCalm: () => boolean;
    /** Remove it from the world. */
    take: () => void;
}

export class Critters
{
    private readonly actors: Actor[] = [];
    private spots: Record<Habitat, Spot[]> | null = null;
    private spotsAge = 0;

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        if (!level.outdoors) { return; }

        for (const species of SPECIES)
        {
            for (let i = 0; i < species.max; i++) { this.actors.push(this.createActor(species, i)); }
        }
    }

    /** The creature drawn at a world point, if any. */
    pick (x: number, y: number): Quarry | null
    {
        return this.closest(actor => PMath.Distance.Between(x, y, actor.sprite.x, actor.sprite.y), 9);
    }

    /** The calm creature whose ground spot is nearest a point, within `radius`. */
    pickNear (x: number, y: number, radius: number): Quarry | null
    {
        return this.closest(actor => (isCalm(actor.mind!) ? PMath.Distance.Between(x, y, actor.mind!.x, actor.mind!.y) : Infinity), radius);
    }

    private closest (distance: (actor: Actor) => number, within: number): Quarry | null
    {
        let best: Actor | null = null;
        let bestDistance = within;
        for (const actor of this.actors)
        {
            if (!actor.mind || actor.mind.mode === 'gone') { continue; }
            const d = distance(actor);
            if (d <= bestDistance) { best = actor; bestDistance = d; }
        }
        if (!best) { return null; }

        const actor = best;
        const mind = actor.mind!;
        return {
            species: actor.species,
            at: () => ({ x: actor.sprite.x, y: actor.sprite.y }),
            ground: () => ({ x: mind.x, y: mind.y }),
            isCalm: () => isCalm(mind),
            take: () =>
            {
                vanish(mind, actor.species);
                this.draw(actor, 0, glowAt(clock.minutes));
            },
        };
    }

    /** `threats`: where the player (first) and villagers are. */
    update (delta: number, threats: Threat[])
    {
        if (this.actors.length === 0) { return; }

        this.spotsAge -= delta;
        const first = this.spots === null;
        if (!this.spots || this.spotsAge <= 0)
        {
            this.spots = this.level.habitats();
            this.spotsAge = SPOTS_MS;
        }

        const view = this.scene.cameras.main.worldView;
        const unseen = (spot: Spot) => !view.contains(spot.x, spot.y - spot.z);
        const night = glowAt(clock.minutes);

        for (const actor of this.actors)
        {
            const around: Surroundings = {
                spots: this.spots[actor.species.habitat],
                threats,
                active: isAbout(actor.species, clock.minutes, weather.isRaining),
                // Those already about when the map opens may be in view.
                unseen: first ? undefined : unseen,
            };

            if (actor.mind) { stepCritter(actor.mind, actor.species, around, Math.min(delta, 50)); }
            else if (around.active) { actor.mind = turnUp(actor.species, around); }

            this.draw(actor, delta, night);
            this.sound(actor, delta, threats);
        }
    }

    /** How many of each kind can be seen now (for tests and the debug console). */
    census (): Record<string, number>
    {
        const count: Record<string, number> = {};
        for (const { species, mind } of this.actors)
        {
            if (mind && mind.mode !== 'gone') { count[species.id] = (count[species.id] ?? 0) + 1; }
        }
        return count;
    }

    private createActor (species: Species, index: number): Actor
    {
        const variant = species.variants[index % species.variants.length];
        const first = { bird: 'sit', butterfly: 'open', firefly: 'off', cricket: 'sit', bat: 'hang' }[species.move];

        let glow: Actor['glow'] = null;
        if (species.move === 'firefly')
        {
            // a bright speck in a faint halo
            glow = this.scene.add.graphics().setBlendMode(BlendModes.ADD).setDepth(LIT_DEPTH);
            for (const radius of [4, 2.6, 1.6]) { glow.fillStyle(0xd8ff6a, 0.13).fillCircle(0, 0, radius); }
            glow.fillStyle(0xf6ff9a, 1).fillRect(-0.7, -0.7, 1.4, 1.4);
        }
        else if (species.move === 'bat')
        {
            glow = this.scene.add.graphics().setDepth(LIT_DEPTH);
            glow.fillStyle(0xff7a6a).fillRect(-1.5, 0, 1, 1).fillRect(0.5, 0, 1, 1);
        }

        return {
            species,
            variant,
            mind: null,
            sprite: this.scene.add.image(0, 0, TextureKey.Critters, `${variant}_${first}`).setVisible(false),
            shadow: this.scene.add.image(0, 0, TextureKey.ShadowActor).setScale(0.5).setDepth(SHADOW_DEPTH).setVisible(false),
            glow: glow?.setVisible(false) ?? null,
            age: PMath.Between(0, 5000),
            voice: PMath.Between(1000, 6000),
            was: 'gone',
        };
    }

    private draw (actor: Actor, delta: number, night: number)
    {
        const { mind, sprite, shadow, glow, species, variant } = actor;
        const here = mind !== null && mind.mode !== 'gone';
        sprite.setVisible(here);
        if (!mind || !here)
        {
            shadow.setVisible(false);
            glow?.setVisible(false);
            return;
        }

        actor.age += delta;
        const { age } = actor;
        const moving = mind.mode !== 'rest';
        const move = species.move;
        const beat = (ms: number, frames: string[]) => frames[Math.floor(age / ms) % frames.length];

        let pose: string;
        let bob = 0;
        switch (move)
        {
            case 'bird':
                pose = moving ? beat(90, ['up', 'down']) : mind.z < 1 ? beat(260, ['sit', 'peck', 'sit', 'peck', 'sit', 'sit']) : 'sit';
                break;
            case 'butterfly':
                pose = moving ? beat(80, ['open', 'half', 'shut', 'half']) : beat(420, ['open', 'shut', 'open', 'open']);
                if (moving) { bob = Math.sin(age / 90) * 2.5; }
                break;
            case 'firefly':
                pose = mind.mode !== 'flee' && Math.sin(age / 420) > -0.2 ? 'on' : 'off';
                bob = Math.sin(age / 500) * 1.5;
                break;
            case 'cricket':
                pose = moving ? 'leap' : 'sit';
                break;
            case 'bat':
            {
                const hanging = !moving && Math.abs(mind.z - mind.home.z) < 1 && Math.abs(mind.x - mind.home.x) < 1;
                pose = hanging ? 'hang' : beat(80, ['up', 'level', 'down', 'level']);
                if (!hanging) { bob = Math.sin(age / 130) * 3; }
                break;
            }
        }

        const x = mind.x;
        const y = mind.y - mind.z + bob;
        sprite.setPosition(x, y).setFrame(`${variant}_${pose}`);
        if (mind.goal) { sprite.setFlipX(mind.goal.x > mind.x); }
        else if (mind.mode === 'flee') { sprite.setFlipX(mind.away.x > 0); }

        const leaving = mind.mode === 'flee' && !mind.goal;
        // A cricket sits in front of the grass on its tile; everything else sorts by the ground below it.
        sprite.setDepth(move === 'firefly' ? LIT_DEPTH
            : leaving ? HIGH_DEPTH
                : actorDepth(mind.y + (move === 'cricket' ? 8 : 0)) + 0.000002);
        // In the dark a firefly is its light, not its body.
        sprite.setAlpha(move === 'firefly' ? 0.3 : leaving ? Math.min(1, mind.timer / 500) : 1);

        // A shadow under low flyers and leapers.
        shadow.setVisible(move !== 'firefly' && mind.z > 1 && mind.z < 26)
            .setPosition(mind.x, mind.y)
            .setAlpha(1 - mind.z / 30);

        if (move === 'firefly' && glow)
        {
            const lit = pose === 'on';
            glow.setVisible(lit && night > 0).setPosition(x, y + 1).setAlpha((0.75 + 0.25 * Math.sin(age / 260)) * night);
        }
        else if (move === 'bat' && glow)
        {
            // Only the eyes show in the dark.
            glow.setVisible(night > 0.5).setPosition(x, y + (pose === 'hang' ? 1 : -1));
        }
    }

    private sound (actor: Actor, delta: number, threats: Threat[])
    {
        const { mind, species } = actor;
        if (!mind) { return; }

        // A takeoff when something is frightened.
        if (mind.mode === 'flee' && actor.was !== 'flee')
        {
            const volume = this.loudness(mind, threats);
            if (species.move === 'bird') { sfx.play('flap', 0, volume); }
            else if (species.move === 'bat') { sfx.play('squeak', 0, volume); }
        }
        actor.was = mind.mode;

        if (species.move !== 'cricket' && species.move !== 'bird') { return; }

        actor.voice -= delta;
        if (actor.voice > 0 || mind.mode !== 'rest') { return; }

        const cricket = species.move === 'cricket';
        actor.voice = cricket ? PMath.Between(1500, 3500) : PMath.Between(6000, 15000);

        const volume = this.loudness(mind, threats);
        if (volume <= 0) { return; }

        sfx.play(cricket ? 'cricket' : 'chirp', 0, volume);
        if (cricket) { this.note(mind.x, mind.y - 8); }
    }

    /** 1 beside the player, fading to nothing at the edge of earshot. The player is the first threat. */
    private loudness (at: Point, threats: Threat[]): number
    {
        const { x, y } = threats[0];
        return Math.max(0, 1 - nearestThreat(at, [{ x, y }]) / EARSHOT);
    }

    /** A little rising note, so a chirping cricket can be found in the dark. */
    private note (x: number, y: number)
    {
        const g = this.scene.add.graphics().setDepth(LIT_DEPTH);
        g.fillStyle(0xc0dc6a).fillRect(0, -4, 1, 5).fillRect(1, -4, 2, 1).fillRect(-2, 0, 2, 2);
        g.setPosition(x + 3, y);
        this.scene.tweens.add({ targets: g, y: y - 8, alpha: 0, duration: 700, onComplete: () => g.destroy() });
    }
}
