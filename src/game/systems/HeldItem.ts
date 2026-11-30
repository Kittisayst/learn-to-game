// Shows the selected item in the player's hand. Positions are in entities/held.ts; cosmetic only.
import { GameObjects, Scene } from 'phaser';
import { TextureKey } from '../config';
import { heldPose } from '../entities/held';
import { actorDepth, type Player } from '../entities/Player';
import { hotbar } from '../state/hotbar';

/** Just in front of or behind the player, still among whoever else stands nearby. */
const LAYER = 0.000001;
/** Frames of a held torch in torch.png, and how long each shows. */
const TORCH_FRAMES = [0, 1];
const FLICKER_MS = 160;

export class HeldItem
{
    private readonly icon: GameObjects.Image;

    /** `busy`: something else has the hands (the fishing rod, a fade). */
    constructor (private readonly scene: Scene, private readonly player: Player, private readonly busy: () => boolean)
    {
        this.icon = scene.add.image(0, 0, TextureKey.Items).setVisible(false);

        // After physics has moved the player, like the shadow, so it never trails a frame behind.
        const follow = () => this.follow();
        scene.events.on('postupdate', follow);
        scene.events.once('shutdown', () => scene.events.off('postupdate', follow));
    }

    private follow ()
    {
        const item = hotbar.selectedItem();
        // Locked means a swing, a meal or the like, which draws its own.
        const shown = !!item && !this.player.isLocked && !this.busy();
        this.icon.setVisible(shown);
        if (!item || !shown) { return; }

        const { x, y, look } = this.player;
        const frameName = String(this.player.frame.name);
        // Stride frames 0 and 2 dip the torso 1px in the 24x28 hero atlas.
        const stepping = frameName.startsWith('walk_') && (frameName.endsWith('_0') || frameName.endsWith('_2'));
        const pose = heldPose(item, look, stepping);

        // The torch has its own sheet, for the flame.
        if (item.id === 'torch')
        {
            const beat = Math.floor(this.scene.time.now / FLICKER_MS);
            this.icon.setTexture(TextureKey.Torch, TORCH_FRAMES[beat % TORCH_FRAMES.length]);
        }
        else { this.icon.setTexture(TextureKey.Items, item.id); }

        this.icon
            .setScale(pose.scale)
            .setPosition(x + pose.x, y + pose.y)
            .setFlipX(pose.flip)
            .setRotation(pose.angle)
            .setDepth(actorDepth(y) + (pose.behind ? -LAYER : LAYER));
    }
}
