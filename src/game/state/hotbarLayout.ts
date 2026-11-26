import { GAME_HEIGHT, GAME_WIDTH, HOTBAR_SIZE } from '../config';

// Screen layout of the hotbar HUD (game pixels, 960x540). Shared by the HUD (drawing, clicks)
// and the Game scene (so clicks on the bar don't also walk the player).
export const SLOT = 48;
export const GAP = 4;
export const BAR_WIDTH = HOTBAR_SIZE * SLOT + (HOTBAR_SIZE - 1) * GAP;
export const BAR_X = (GAME_WIDTH - BAR_WIDTH) / 2;
export const BAR_Y = GAME_HEIGHT - SLOT - 12;

/** True if the point is anywhere on the bar (including the gaps between slots). */
export function isOverHotbar (x: number, y: number): boolean
{
    return x >= BAR_X && x <= BAR_X + BAR_WIDTH && y >= BAR_Y && y <= BAR_Y + SLOT;
}

/** Slot index under the point, or -1 (outside the bar or in a gap). */
export function slotIndexAt (x: number, y: number): number
{
    if (!isOverHotbar(x, y)) { return -1; }

    const offset = x - BAR_X;
    const index = Math.floor(offset / (SLOT + GAP));
    return offset - index * (SLOT + GAP) <= SLOT ? index : -1;
}
