import { Math as PMath, Scene, Types } from 'phaser';

/**
 * Reads keyboard state and exposes it as a movement vector.
 * Game code asks for `direction`, never for raw keys, so adding gamepad or
 * touch input later only touches this file.
 */
export class InputController
{
    private readonly cursors: Types.Input.Keyboard.CursorKeys;
    private readonly wasd: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;
    private readonly vector = new PMath.Vector2();

    constructor (scene: Scene)
    {
        const keyboard = scene.input.keyboard;
        if (!keyboard) { throw new Error('Keyboard plugin is not available'); }

        this.cursors = keyboard.createCursorKeys();
        this.wasd = keyboard.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' }) as InputController['wasd'];
    }

    /** Normalized movement vector (length 0 or 1), so diagonals aren't faster. */
    get direction (): PMath.Vector2
    {
        const x = Number(this.cursors.right.isDown || this.wasd.right.isDown)
            - Number(this.cursors.left.isDown || this.wasd.left.isDown);
        const y = Number(this.cursors.down.isDown || this.wasd.down.isDown)
            - Number(this.cursors.up.isDown || this.wasd.up.isDown);

        return this.vector.set(x, y).normalize();
    }
}
