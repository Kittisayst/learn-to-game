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
    /** Drawn behind the player. */
    behind: boolean;
}

/** At the waist, on the side of the screen that hand is on. */
const HANDS: Record<Facing8, { x: number; y: number; behind: boolean }> = {
    down: { x: 7, y: -3, behind: false },
    left: { x: -8, y: -3, behind: false },
    right: { x: 8, y: -3, behind: false },
    up: { x: -7, y: -4, behind: true },
    down_left: { x: -7, y: -3, behind: false },
    down_right: { x: 7, y: -3, behind: false },
    up_left: { x: -7, y: -4, behind: true },
    up_right: { x: 7, y: -4, behind: true },
};

/** Icons drawn pointing left; the others point right. */
const POINTS_LEFT: readonly string[] = ['watering_can'];

/** Held up and at full size, so the flame clears the shoulder. */
const RAISED: readonly string[] = ['torch', 'lantern'];
const LIFT = 5;

/** `stepping`: on a walking frame in which the body dips 1px. */
export function heldPose (item: { id: string; kind: ItemKind }, facing: Facing8, stepping: boolean): HeldPose
{
    const hand = HANDS[facing];
    const outward = Math.sign(hand.x);
    const points = POINTS_LEFT.includes(item.id) ? -1 : 1;
    const tool = item.kind === 'tool';
    const raised = RAISED.includes(item.id);

    return {
        // Goods are held a touch further out than a tool's handle.
        x: hand.x + (tool ? 0 : outward),
        y: hand.y + (stepping ? 1 : 0) - (raised ? LIFT : 0),
        scale: tool || raised ? TOOL_SCALE : GOODS_SCALE,
        flip: points !== outward,
        behind: hand.behind,
    };
}
