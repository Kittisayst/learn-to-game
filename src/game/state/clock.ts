// In-game calendar and time of day. Pure: no Phaser. The Game scene feeds it real time via `advance`,
// so it stops while the game is paused.
import { DAY_END_MINUTES, DAY_START_MINUTES, MS_PER_TEN_MINUTES } from '../config.ts';
import { tendMaliFarmOvernight } from '../npcs/npcFarm.ts';
import { animals } from './animals.ts';
import { economy } from './economy.ts';
import { livestock } from './livestock.ts';
import { nature } from './nature.ts';
import { pets } from './pets.ts';
import { placed } from './placed.ts';
import { soil } from './soil.ts';
import { weather } from './weather.ts';
import { wallet, type Sales } from './wallet.ts';

let day = 1;
let minutes = DAY_START_MINUTES; // since midnight; can pass 24:00
let accumulator = 0;

export const clock = {
    get day (): number { return day; },
    get minutes (): number { return minutes; },
    /** Including the part of the current ten-minute step, for things that change smoothly. */
    get exactMinutes (): number { return Math.min(DAY_END_MINUTES, minutes + (accumulator / MS_PER_TEN_MINUTES) * 10); },

    /** True once it is too late to stay up. */
    get isDayOver (): boolean { return minutes >= DAY_END_MINUTES; },

    /** Let `ms` of real time pass. Time moves in 10-minute steps, like Stardew. */
    advance (ms: number)
    {
        if (this.isDayOver) { return; }

        accumulator += ms;
        while (accumulator >= MS_PER_TEN_MINUTES && minutes < DAY_END_MINUTES)
        {
            accumulator -= MS_PER_TEN_MINUTES;
            minutes += 10;
        }
    },

    /** Debug: jump forward, stopping at the end of the day. */
    skip (gameMinutes: number)
    {
        minutes = Math.min(minutes + gameMinutes, DAY_END_MINUTES);
    },

    /** Go to the next morning: crops grow, soil dries, hens lay, trees and rocks return, shipped goods are paid for. */
    nextDay (): Sales
    {
        day++;
        minutes = DAY_START_MINUTES;
        accumulator = 0;
        tendMaliFarmOvernight(day);
        soil.newDay();
        weather.advance();
        if (weather.isRaining) { soil.waterAll(); } // after drying, so the crops grow tonight
        animals.newDay();
        livestock.newDay();
        pets.newDay();
        economy.newDay();
        nature.newDay(day, (map, x, y) => soil.at(map, x, y) !== null || placed.at(map, x, y) !== null);
        placed.water(); // after drying, so the crops grow tonight
        return wallet.settle();
    },

    /** Set the calendar (loading a save). */
    restore (savedDay: number, savedMinutes: number)
    {
        day = savedDay;
        minutes = savedMinutes;
        accumulator = 0;
    },

    reset ()
    {
        this.restore(1, DAY_START_MINUTES);
    },

    /** "06:00", "13:40", "01:50" (after midnight). */
    timeLabel (): string
    {
        const hh = Math.floor(minutes / 60) % 24;
        const mm = minutes % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    },
};
