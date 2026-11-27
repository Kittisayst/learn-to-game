// Which beasts have been killed today, so that leaving a map and coming back doesn't raise them again.
// All are back the next morning. Pure: no Phaser.

export interface Hunt
{
    /** The day these were killed. */
    day: number;
    /** "map:species:number". */
    dead: string[];
}

let hunt: Hunt = { day: 0, dead: [] };

export const hunting = {
    isDead (id: string, today: number): boolean
    {
        return hunt.day === today && hunt.dead.includes(id);
    },

    kill (id: string, today: number)
    {
        if (hunt.day !== today) { hunt = { day: today, dead: [] }; }
        hunt.dead.push(id);
    },

    snapshot (): Hunt
    {
        return { day: hunt.day, dead: [...hunt.dead] };
    },

    restore (saved: Hunt)
    {
        hunt = { day: saved.day, dead: [...saved.dead] };
    },

    reset ()
    {
        this.restore({ day: 0, dead: [] });
    },
};
