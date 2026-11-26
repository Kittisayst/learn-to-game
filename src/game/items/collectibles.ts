// What the collection book wants: each thing, and where to look for it. Pure data (no Phaser).

export interface Collectible
{
    item: string;
    /** Shown until the first one is caught. */
    hint: string;
}

export const COLLECTIBLES: Collectible[] = [
    { item: 'butterfly', hint: 'Net it at the flowers, 08:00-17:00' },
    { item: 'firefly', hint: 'Net it by the water after 19:00' },
    { item: 'cricket', hint: 'Net it in tall grass after 18:00' },
    { item: 'carp', hint: 'Fish for it at any time' },
    { item: 'perch', hint: 'Fish for it at any time' },
    { item: 'catfish', hint: 'Fish for it from 17:00' },
];

/** Paid once, for catching one of everything. */
export const COLLECTION_REWARD = 1000;
