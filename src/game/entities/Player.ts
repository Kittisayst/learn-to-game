import { Math as PMath, Physics, Scene } from 'phaser';
import { PLAYER_SPEED, TextureKey } from '../config';
import { FACING_ANGLES, facingFromVector, type Facing } from '../systems/Targeting';

export class Player extends Physics.Arcade.Sprite
{
    /** Pixels per second. Public so debug tools can tweak it. */
    speed = PLAYER_SPEED;

    /** Remaining waypoints (world px) for click-to-move. Empty = not following a path. */
    readonly path: PMath.Vector2[] = [];

    /** Side the player is facing (4 directions). Tools act on the tile in front. */
    facing: Facing = 'down';

    private readonly heading = new PMath.Vector2();
    private lockedUntil = 0;

    constructor (scene: Scene, x: number, y: number)
    {
        super(scene, x, y, TextureKey.Player);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setDepth(10);
        this.setCollideWorldBounds(true);

        // Slightly smaller than the 12px sprite so corners feel forgiving.
        const body = this.body as Physics.Arcade.Body;
        body.setSize(10, 10);
        body.setOffset(1, 1);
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

    /** True while a tool swing holds the player in place. */
    get isLocked (): boolean
    {
        return this.scene.time.now < this.lockedUntil;
    }

    /** Stop and ignore input for `ms` (tool swing). Cancels any path. */
    lock (ms: number)
    {
        this.lockedUntil = this.scene.time.now + ms;
        this.clearPath();
        this.setVelocity(0, 0);
    }

    /** Turn to face a side right away (no smooth turn). */
    setFacing (facing: Facing)
    {
        this.facing = facing;
        this.rotation = FACING_ANGLES[facing];
    }

    /**
     * Call once per frame. Keyboard input wins and cancels any path;
     * otherwise the player walks along its current path.
     */
    updateMovement (keyboardDirection: PMath.Vector2)
    {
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
        const arriveRadius = Math.max(2, this.speed / 60);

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

    /** Apply a normalized direction vector. */
    private drive (direction: PMath.Vector2)
    {
        this.setVelocity(direction.x * this.speed, direction.y * this.speed);

        if (direction.lengthSq() > 0)
        {
            this.facing = facingFromVector(direction.x, direction.y, this.facing);

            // Turn smoothly toward the movement direction.
            this.rotation = PMath.Angle.RotateTo(this.rotation, direction.angle(), 0.25);
        }
    }
}
