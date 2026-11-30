// Where the thing in hand is drawn, for each side the player faces. Pure (no Phaser) so Node can test it.
import type { ItemKind } from '../items/items';
import type { Facing8 } from '../systems/Targeting';

/** Item icons are 16px. Tools are held a little smaller; everything else smaller still, to hide less of the body. */
const TOOL_SCALE = 0.75;
/** Two screen pixels per icon pixel at the usual zoom. */
const GOODS_SCALE = 2 / 3;

export interface HeldPose
{
    /** Centre of the icon, from the player's position. */
    x: number;
    y: number;
    scale: number;
    /** Mirror the icon so that its business end points away from the body. */
    flip: boolean;
    /** Rotation in radians (0 for standard tools; ±45° to hold the diagonal bow upright). */
    angle: number;
    /** Drawn behind the player. */
    behind: boolean;
}

/** At the hero's gloved hand (waist height inside the 24x28 sprite, ANCHOR_Y=24). */
const HANDS: Record<Facing8, { x: number; y: number; behind: boolean }> = {
    down: { x: 8, y: -7, behind: false },
    left: { x: -7, y: -7, behind: false },
    right: { x: 7, y: -7, behind: false },
    up: { x: -8, y: -8, behind: true },
    down_left: { x: -8, y: -7, behind: false },
    down_right: { x: 8, y: -7, behind: false },
    up_left: { x: -8, y: -8, behind: true },
    up_right: { x: 8, y: -8, behind: true },
};

/** Icons drawn pointing left; the others point right. */
const POINTS_LEFT: readonly string[] = ['watering_can', 'scythe', 'bow'];

/** Held up and at full size, so the flame clears the shoulder. */
const RAISED: readonly string[] = ['torch', 'lantern'];
const LIFT = 5;
/** Diagonal tools/weapons have their grip at the bottom-left corner (+4px below icon centre). */
const TOOL_GRIP_LIFT = 3;

/** `stepping`: on a walking frame in which the body dips 1px. */
export function heldPose (item: { id: string; kind: ItemKind }, facing: Facing8, stepping: boolean): HeldPose
{
    const hand = HANDS[facing];
    const outward = Math.sign(hand.x);
    const points = POINTS_LEFT.includes(item.id) ? -1 : 1;
    const tool = item.kind === 'tool';
    const raised = RAISED.includes(item.id);
    const isBow = item.id === 'bow';

    // The bow icon is drawn diagonally (-135°), so rotating ±45° stands it upright in the hero's hand.
    const angle = isBow ? outward * (Math.PI / 4) : 0;
    const xOffset = isBow ? -outward * 2 : (tool ? 0 : outward);
    const yLift = raised ? LIFT : (tool && !isBow) ? TOOL_GRIP_LIFT : 0;

    return {
        x: hand.x + xOffset,
        y: hand.y + (stepping ? 1 : 0) - yLift,
        scale: tool || raised ? TOOL_SCALE : GOODS_SCALE,
        flip: points !== outward,
        angle,
        behind: hand.behind,
    };
}
