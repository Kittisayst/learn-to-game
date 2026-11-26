// Today's weather and tomorrow's, which is decided a day ahead so it can be forecast. Pure: no Phaser.

export type Sky = 'sunny' | 'rain';

/** Chance that any day after the first is a rainy one. */
export const RAIN_CHANCE = 0.2;

export interface Weather
{
    today: Sky;
    tomorrow: Sky;
}

const roll = (random: () => number): Sky => (random() < RAIN_CHANCE ? 'rain' : 'sunny');

let current: Weather = { today: 'sunny', tomorrow: 'sunny' };

export const weather = {
    get today (): Sky { return current.today; },
    get tomorrow (): Sky { return current.tomorrow; },
    get isRaining (): boolean { return current.today === 'rain'; },

    /** A new day. */
    advance (random: () => number = Math.random)
    {
        current = { today: current.tomorrow, tomorrow: roll(random) };
    },

    /** Debug: change today. */
    set (today: Sky)
    {
        current = { ...current, today };
    },

    snapshot (): Weather
    {
        return { ...current };
    },

    restore (saved: Weather)
    {
        current = { ...saved };
    },

    /** A new game: the first day is always fine. */
    reset (random: () => number = Math.random)
    {
        current = { today: 'sunny', tomorrow: roll(random) };
    },
};
