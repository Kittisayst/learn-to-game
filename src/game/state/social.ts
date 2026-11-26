// What the villagers remember: story flags and friendship. Pure: no Phaser.

export interface Friend
{
    /** 0..MAX_FRIENDSHIP. */
    points: number;
    /** Last day a chat counted, and last day a gift was given. */
    talkDay: number;
    giftDay: number;
}

export const MAX_FRIENDSHIP = 10;

const flags = new Set<string>();
let friends: Record<string, Friend> = {};

function friend (npc: string): Friend
{
    return friends[npc] ??= { points: 0, talkDay: 0, giftDay: 0 };
}

export const social = {
    hasFlag (flag: string): boolean { return flags.has(flag); },
    setFlag (flag: string) { flags.add(flag); },

    friendship (npc: string): number { return friends[npc]?.points ?? 0; },

    addFriendship (npc: string, points: number)
    {
        const f = friend(npc);
        f.points = Math.max(0, Math.min(MAX_FRIENDSHIP, f.points + points));
    },

    /** The first chat of a day is worth a point. */
    chat (npc: string, day: number)
    {
        const f = friend(npc);
        if (f.talkDay === day) { return; }

        f.talkDay = day;
        this.addFriendship(npc, 1);
    },

    canGift (npc: string, day: number): boolean { return friends[npc]?.giftDay !== day; },

    gift (npc: string, day: number, loved: boolean)
    {
        friend(npc).giftDay = day;
        this.addFriendship(npc, loved ? 3 : 1);
    },

    snapshot (): { flags: string[]; friends: Record<string, Friend> }
    {
        return { flags: [...flags], friends: Object.fromEntries(Object.entries(friends).map(([id, f]) => [id, { ...f }])) };
    },

    restore (savedFlags: readonly string[], savedFriends: Record<string, Friend>)
    {
        flags.clear();
        savedFlags.forEach(flag => flags.add(flag));
        friends = Object.fromEntries(Object.entries(savedFriends).map(([id, f]) => [id, { ...f }]));
    },

    reset () { this.restore([], {}); },
};
