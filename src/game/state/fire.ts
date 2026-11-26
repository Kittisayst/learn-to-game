// How long a campfire burns. A placed campfire stores the game time at which it goes out (state/placed.ts).
// Pure: no Phaser.
import { clock } from './clock.ts';

/** One piece of wood keeps a fire going this long, in game minutes. */
export const BURN_MINUTES = 12 * 60;

/** Minutes of the game gone by since day 1 began, so that a fire can burn on through the night. */
export const gameTime = (day: number = clock.day, minutes: number = clock.minutes): number => (day - 1) * 24 * 60 + minutes;

export const isBurning = (until: number | undefined, now: number = gameTime()): boolean => (until ?? 0) > now;

/** Another log fits while no more than one log's worth is left, so a fire holds a day at most. */
export const canStoke = (until: number | undefined, now: number = gameTime()): boolean => (until ?? 0) - now <= BURN_MINUTES;

/** When the fire goes out once a log is added. */
export const stoked = (until: number | undefined, now: number = gameTime()): number => Math.max(until ?? 0, now) + BURN_MINUTES;
