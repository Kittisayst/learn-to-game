import { Animations, Math as PMath, Physics, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { PLAYER_SPEED, SHADOW_DEPTH, SNEAK, TextureKey } from '../config';
import { stats } from '../state/stats';
import { LOCK_ON } from '../systems/LockOn';
import { facing8FromVector, facingFromVector, type Facing, type Facing8 } from '../systems/Targeting';
import {
    bowKey,
    castKey,
    fishKey,
    hurtKey,
    idleKey,
    PLAYER_FRAME,
    rollKey,
    standFrame,
    swingKey,
    walkKey,
    type PlayerActionAnim,
} from './playerSprite';

/** Collision box, centred on the sprite's position (which is near the feet). */
const BODY = 10;
/** The sprite's position within its 24x28 frame, measured from the top (feet sit on y=24). */
const ANCHOR_Y = 24;

/** Draw depth of a character standing at world y: between 10 and 10.5, below effects and roofs. */
export function actorDepth (y: number): number
{
    return 10 + y / 100000;
}

export class Player extends Physics.Arcade.Sprite
{
    /** Pixels per second. Public so debug tools can tweak it. */
    speed = PLAYER_SPEED;
    /** Creeping along: slower, and quieter to creatures. */
    sneaking = false;

    /** Remaining waypoints (world px) for click-to-move. Empty = not following a path. */
    readonly path: PMath.Vector2[] = [];

    /** Side the player is facing (4 directions). Tools act on the tile in front. */
    facing: Facing = 'down';
    /** Visual direction the player faces (8 directions, including diagonals). */
    look: Facing8 = 'down';
    /** Locked-on enemy position: while set, the player keeps facing it while moving/strafing. */
    lockedTarget: { x: number; y: number } | null = null;

    private readonly heading = new PMath.Vector2();
    private lockedUntil = 0;
    private actionUntil = 0;
    private shadow: Phaser.GameObjects.Image;
    /** Knocked back by a blow: this velocity until then. */
    private shoved = { until: 0, x: 0, y: 0 };
    /** Rolling: asked each frame for the velocity to move at; null ends it (systems/Dodging.ts). */
    private dashing: (() => { x: number; y: number } | null) | null = null;

    constructor (scene: Scene, x: number, y: number)
    {
        super(scene, x, y, TextureKey.Player, standFrame('down'));

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setDepth(actorDepth(y));
        this.setCollideWorldBounds(true);

        // The head overlaps the tile above; only a small box around the feet collides.
        this.setOrigin(0.5, ANCHOR_Y / PLAYER_FRAME.height);
        const body = this.body as Physics.Arcade.Body;
        body.setSize(BODY, BODY);
        body.setOffset((PLAYER_FRAME.width - BODY) / 2, ANCHOR_Y - BODY / 2);

        // The shadow follows after physics has moved us.
        const shadow = this.shadow = scene.add.image(x, y + 3, TextureKey.ShadowActor).setDepth(SHADOW_DEPTH);
        const follow = () => shadow.setPosition(Math.round(this.x), Math.round(this.y) + 3);
        scene.events.on('postupdate', follow);
        this.once('destroy', () => scene.events.off('postupdate', follow));
        scene.events.once('shutdown', () => scene.events.off('postupdate', follow));

        // Walk cycle frames 1 and 3 are the two footfalls (ignore idle/swing/roll/cast).
        this.on(Animations.Events.ANIMATION_UPDATE, (anim: Animations.Animation, frame: Animations.AnimationFrame) =>
        {
            if (anim.key.startsWith('player-walk-') && frame.index % 2 === 1) { sfx.play('step'); }
        });

        this.anims.play(idleKey('down'), true);
    }

    get isFollowingPath (): boolean
    {
        return this.path.length > 0;
    }

    setPath (points: PMath.Vector2[])
    {
        this.path.length = 0;
        this.path.push(...points);
    }

    clearPath ()
    {
        this.path.length = 0;
    }

    /** True while a tool swing holds the player in place, or a roll carries them: nothing else can be started. */
    get isLocked (): boolean
    {
        return this.dashing !== null || this.scene.time.now < this.lockedUntil;
    }

    /** Roll: move at whatever `velocity` returns each frame, until it returns null. */
    dashWith (velocity: () => { x: number; y: number } | null)
    {
        this.clearPath();
        this.dashing = velocity;
    }

    /** End a roll at once (knocked, or the scene is changing). */
    stopDash ()
    {
        if (!this.dashing) { return; }

        this.dashing = null;
        this.setVelocity(0, 0);
        this.stand();
    }

    /** Stop and ignore input for `ms` (tool swing). Cancels any path. */
    lock (ms: number)
    {
        this.lockedUntil = this.scene.time.now + ms;
        this.clearPath();
        this.setVelocity(0, 0);
        this.stand();
    }

    /** Send the player reeling: they can't steer until it is over. */
    shove (x: number, y: number, ms: number)
    {
        this.clearPath();
        this.shoved = { until: this.scene.time.now + ms, x, y };
    }

    /** Out of sight, shadow and all (tucked up in bed). */
    setHidden (hidden: boolean)
    {
        this.setVisible(!hidden);
        this.shadow.setVisible(!hidden);
    }

    /** Play a dedicated action animation (swing, bow, roll, cast, hurt, fish) for `durationMs`. */
    playAction (kind: PlayerActionAnim, durationMs = 280)
    {
        this.actionUntil = this.scene.time.now + durationMs;
        this.anims.timeScale = 1;
        const key = kind === 'swing' ? swingKey(this.facing)
            : kind === 'bow' ? bowKey(this.facing)
            : kind === 'roll' ? rollKey(this.facing)
            : kind === 'cast' ? castKey(this.facing)
            : kind === 'fish' ? fishKey(this.facing)
            : hurtKey();
        this.anims.play(key, false);
    }

    /** While standing still: trigger a short swing pose, or return to breathing idle. */
    pose (bent: boolean)
    {
        if (bent)
        {
            if (this.scene.time.now >= this.actionUntil) { this.playAction('swing', 220); }
        }
        else if (this.scene.time.now >= this.actionUntil)
        {
            this.stand();
        }
    }

    /** Turn to face a side right away. */
    setFacing (facing: Facing)
    {
        this.facing = facing;
        this.look = facing;
        this.stand();
    }

    /** Turn to face an arbitrary vector in 8 visual directions (e.g. aiming a bow). */
    aimToward (dx: number, dy: number)
    {
        this.facing = facingFromVector(dx, dy, this.facing);
        this.look = facing8FromVector(dx, dy, this.look);
        this.stand();
    }

    private stand ()
    {
        if (this.scene.time.now < this.actionUntil) { return; }
        this.anims.timeScale = 1;
        this.anims.play(idleKey(this.look), true);
    }

    /**
     * Call once per frame. Keyboard input wins and cancels any path;
     * otherwise the player walks along its current path.
     */
    updateMovement (keyboardDirection: PMath.Vector2)
    {
        // Whoever is lower on screen is drawn in front (villagers use the same rule).
        this.setDepth(actorDepth(this.y));

        if (this.scene.time.now < this.shoved.until)
        {
            this.setVelocity(this.shoved.x, this.shoved.y);
            return;
        }

        if (this.dashing)
        {
            const velocity = this.dashing();
            if (velocity)
            {
                this.clearPath();
                this.setVelocity(velocity.x, velocity.y);
                this.facing = facingFromVector(velocity.x, velocity.y, this.facing);
                this.look = facing8FromVector(velocity.x, velocity.y, this.look);
                this.anims.timeScale = 1;
                this.anims.play(rollKey(this.facing), true);
                return;
            }
            // The roll is over: carry on as usual from here.
            this.dashing = null;
        }

        if (this.isLocked)
        {
            this.setVelocity(0, 0);
            return;
        }

        if (keyboardDirection.lengthSq() > 0)
        {
            this.clearPath();
            this.drive(keyboardDirection);
            return;
        }

        // Arcade physics steps at a fixed 60 fps, so one step moves speed/60 px.
        const arriveRadius = Math.max(2, this.pace / 60);

        while (this.path.length > 0)
        {
            const next = this.path[0];
            if (PMath.Distance.Between(this.x, this.y, next.x, next.y) > arriveRadius) { break; }
            this.path.shift();
        }

        if (this.path.length === 0)
        {
            this.drive(this.heading.set(0, 0));
            return;
        }

        const target = this.path[0];
        this.drive(this.heading.set(target.x - this.x, target.y - this.y).normalize());
    }

    /** Pixels per second right now: agility quickens it, sneaking and strafing slow it. */
    private get pace (): number
    {
        return this.speed * stats.walkFactor * (this.sneaking ? SNEAK.speed : 1) * (this.lockedTarget ? LOCK_ON.strafeSpeed : 1);
    }

    private faceLocked ()
    {
        if (!this.lockedTarget) { return; }
        const dx = this.lockedTarget.x - this.x;
        const dy = this.lockedTarget.y - this.y;
        this.facing = facingFromVector(dx, dy, this.facing);
        this.look = facing8FromVector(dx, dy, this.look);
    }

    /** Apply a normalized direction vector. */
    private drive (direction: PMath.Vector2)
    {
        const speed = this.pace;
        this.setVelocity(direction.x * speed, direction.y * speed);

        if (direction.lengthSq() > 0)
        {
            if (this.lockedTarget) { this.faceLocked(); }
            else
            {
                this.facing = facingFromVector(direction.x, direction.y, this.facing);
                this.look = facing8FromVector(direction.x, direction.y, this.look);
            }
            this.anims.play(walkKey(this.look), true);
            this.anims.timeScale = speed / PLAYER_SPEED; // keep the feet in step
        }
        else
        {
            if (this.lockedTarget) { this.faceLocked(); }
            this.stand();
        }
    }
}
