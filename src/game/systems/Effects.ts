// Short visual feedback for actions: tool swings, pouring, particles, item pop-ups.
// Purely cosmetic: nothing here changes game state. Everything cleans itself up.
import { Math as PMath, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { Facing } from './Targeting';

/** Swing timeline as fractions of the whole use time. */
const WINDUP = 0.35;
const STRIKE = 0.2;
/** When the tool lands: apply the effect, play the impact. */
export const IMPACT_AT = WINDUP + STRIKE;

const FX_DEPTH = 11; // just over the player (10), under roofs and tree tops

interface Swing
{
    /** Hand position relative to the player. */
    hand: [number, number];
    /** Where the tool points, in degrees (0 = right, 90 = down): raised, then at impact. */
    raised: number;
    hit: number;
}

const SWINGS: Record<Facing, Swing> = {
    right: { hand: [3, -5], raised: -120, hit: 20 },
    left: { hand: [-3, -5], raised: -60, hit: -200 },
    down: { hand: [4, -5], raised: -100, hit: 95 },
    up: { hand: [-4, -8], raised: -20, hit: -105 },
};

export interface ToolPose
{
    /** Player position. */
    x: number;
    y: number;
    facing: Facing;
    /** Item id = icon frame. */
    itemId: string;
    duration: number;
}

/** Swing the held tool's icon in an arc toward the side the player faces. */
export function swingTool (scene: Scene, pose: ToolPose)
{
    const { hand, raised, hit } = SWINGS[pose.facing];
    const mirrored = pose.facing === 'left';

    // The icons are drawn with the grip bottom-left and the head up-right (-45 degrees).
    const drawnAt = mirrored ? -135 : -45;
    const rotation = (degrees: number) => PMath.DegToRad(degrees - drawnAt);

    const tool = scene.add.image(pose.x + hand[0], pose.y + hand[1], TextureKey.Items, pose.itemId)
        .setOrigin(mirrored ? 0.85 : 0.15, 0.85)
        .setFlipX(mirrored)
        .setScale(0.8)
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH) // behind the player when facing away
        .setRotation(rotation((raised + hit) / 2));

    scene.tweens.chain({
        targets: tool,
        tweens: [
            { rotation: rotation(raised), duration: pose.duration * WINDUP, ease: 'Sine.easeOut' },
            { rotation: rotation(hit), duration: pose.duration * STRIKE, ease: 'Quad.easeIn' },
            { alpha: 0.6, duration: pose.duration * (1 - IMPACT_AT) },
        ],
        onComplete: () => tool.destroy(),
    });
}

/** Jab a long weapon straight out the way the player faces, and draw it back. */
export function thrust (scene: Scene, pose: ToolPose)
{
    const way = { right: 0, down: 90, left: 180, up: -90 }[pose.facing];
    const ahead = { x: Math.cos(PMath.DegToRad(way)), y: Math.sin(PMath.DegToRad(way)) };

    // The icon points up-right (-45 degrees).
    const spear = scene.add.image(pose.x + ahead.x * 3, pose.y - 6 + ahead.y * 3, TextureKey.Items, pose.itemId)
        .setRotation(PMath.DegToRad(way + 45))
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH);

    scene.tweens.chain({
        targets: spear,
        tweens: [
            { x: pose.x - ahead.x * 2, y: pose.y - 6 - ahead.y * 2, duration: pose.duration * WINDUP },
            { x: pose.x + ahead.x * 15, y: pose.y - 6 + ahead.y * 15, duration: pose.duration * STRIKE, ease: 'Quad.easeIn' },
            { x: pose.x + ahead.x * 6, y: pose.y - 6 + ahead.y * 6, alpha: 0.6, duration: pose.duration * (1 - IMPACT_AT) },
        ],
        onComplete: () => spear.destroy(),
    });
}

/** Tip the watering can toward the target; `wet` adds the drops. */
export function pourWater (scene: Scene, pose: ToolPose, target: { x: number; y: number }, wet: boolean)
{
    const side = pose.facing === 'right' ? 1 : -1; // the icon's spout points left
    const x = pose.x + (pose.facing === 'right' ? 6 : pose.facing === 'left' ? -6 : 0);
    const y = pose.y - (pose.facing === 'up' ? 12 : 6);

    const can = scene.add.image(x, y, TextureKey.Items, pose.itemId)
        .setFlipX(side === 1)
        .setScale(0.8)
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH);

    scene.tweens.chain({
        targets: can,
        tweens: [
            { rotation: 0.6 * side, duration: pose.duration * WINDUP, ease: 'Sine.easeOut' },
            { rotation: 0.6 * side, duration: pose.duration * (1 - WINDUP) },
        ],
        onComplete: () => can.destroy(),
    });

    if (!wet) { return; }

    for (let i = 0; i < 10; i++)
    {
        scene.time.delayedCall(pose.duration * (WINDUP + 0.4 * (i / 10)), () => fling(
            scene,
            { x: x + 5 * side, y },
            { x: target.x + PMath.Between(-5, 5), y: target.y + PMath.Between(-4, 4) },
            i % 3 === 0 ? 0xbfe2ff : 0x5aa2e0,
            160
        ));
    }
}

/** A few seeds arcing from the player's hand onto the tile. */
export function tossSeeds (scene: Scene, from: { x: number; y: number }, to: { x: number; y: number }, color: number)
{
    for (let i = 0; i < 4; i++)
    {
        fling(scene, { x: from.x, y: from.y - 8 }, { x: to.x + PMath.Between(-5, 5), y: to.y + PMath.Between(-4, 4) }, color, 150);
    }
}

/** A swarm out of a hive that buzzes about whoever disturbed it, then goes. */
export function swarm (scene: Scene, from: { x: number; y: number }, to: () => { x: number; y: number })
{
    for (let i = 0; i < 9; i++)
    {
        const bee = scene.add.rectangle(from.x, from.y, 1.5, 1.5, i % 2 ? 0xffd23e : 0x2a1c26).setDepth(31);

        scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1100 + i * 60,
            onUpdate: tween =>
            {
                const t = tween.getValue() ?? 1;
                const at = to();
                const near = Math.min(1, t * 3); // out of the hive quickly, then circling
                const turn = t * 22 + i * 2.1;
                bee.setPosition(
                    PMath.Linear(from.x, at.x, near) + Math.cos(turn) * (4 + i % 4),
                    PMath.Linear(from.y, at.y - 10, near) + Math.sin(turn * 1.3) * (3 + i % 3)
                ).setAlpha(t < 0.8 ? 1 : (1 - t) * 5);
            },
            onComplete: () => bee.destroy(),
        });
    }
}

/** Bits flying up from a point and falling back. */
export function burst (scene: Scene, x: number, y: number, colors: number[], count = 8)
{
    for (let i = 0; i < count; i++)
    {
        const landing = { x: x + PMath.Between(-9, 9), y: y + PMath.Between(-2, 6) };
        fling(scene, { x, y }, landing, colors[i % colors.length], PMath.Between(180, 300), 2);
    }
}

/** The item's icon hops up from a point and fades. */
export function popItem (scene: Scene, x: number, y: number, itemId: string)
{
    const icon = scene.add.image(x, y, TextureKey.Items, itemId).setScale(0.4).setDepth(31);

    scene.tweens.chain({
        targets: icon,
        tweens: [
            { y: y - 16, scale: 0.85, duration: 220, ease: 'Back.easeOut' },
            { y: y - 20, alpha: 0, duration: 220, delay: 220 },
        ],
        onComplete: () => icon.destroy(),
    });
}

/** A felled tree tipping over (the standing one is already gone). `side` is -1 (left) or 1 (right). */
export function fallTree (scene: Scene, x: number, y: number, kind: string, side: number)
{
    // Pivot at the foot of the trunk.
    const tree = scene.add.image(x, y + TILE_SIZE / 2, TextureKey.Trees, kind).setOrigin(0.5, 1).setDepth(31);

    scene.tweens.chain({
        targets: tree,
        tweens: [
            { rotation: (Math.PI / 2) * side, duration: 650, ease: 'Quad.easeIn' },
            { alpha: 0, duration: 300 },
        ],
        onComplete: () => tree.destroy(),
    });
}

/** One square particle on a little arc from `from` to `to`. */
function fling (
    scene: Scene,
    from: { x: number; y: number },
    to: { x: number; y: number },
    color: number,
    duration: number,
    size = 1.5
)
{
    const bit = scene.add.rectangle(from.x, from.y, size, size, color).setDepth(FX_DEPTH);

    scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        onUpdate: tween =>
        {
            const t = tween.getValue() ?? 1;
            bit.setPosition(PMath.Linear(from.x, to.x, t), PMath.Linear(from.y, to.y, t) - 7 * 4 * t * (1 - t));
        },
        onComplete: () => bit.destroy(),
    });
}
