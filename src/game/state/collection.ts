// The collection book: what has been caught, how often and since when. Only catching counts (the net and the
// rod record here); buying or finding in a chest does not. Pure: no Phaser.
import { COLLECTIBLES, COLLECTION_REWARD } from '../items/collectibles.ts';
import { wallet } from './wallet.ts';

export interface Entry
{
    count: number;
    firstDay: number;
}

export interface Book
{
    entries: Record<string, Entry>;
    /** The reward for completing it has been paid. */
    rewarded: boolean;
}

let book: Book = { entries: {}, rewarded: false };

const copy = (from: Book): Book => ({
    entries: Object.fromEntries(Object.entries(from.entries).map(([item, entry]) => [item, { ...entry }])),
    rewarded: from.rewarded,
});

export const collection = {
    entry (item: string): Readonly<Entry> | undefined
    {
        return book.entries[item];
    },

    /** How many of the book's kinds have been caught. */
    get found (): number
    {
        return COLLECTIBLES.filter(c => book.entries[c.item]).length;
    },

    get isComplete (): boolean
    {
        return this.found === COLLECTIBLES.length;
    },

    /**
     * Note a catch. Returns what to tell the player on top of the catch itself, if anything: a first, or the
     * book being finished (which pays the reward).
     */
    record (item: string, today: number): string | undefined
    {
        if (!COLLECTIBLES.some(c => c.item === item)) { return undefined; }

        const entry = book.entries[item];
        if (entry)
        {
            entry.count++;
            return undefined;
        }

        book.entries[item] = { count: 1, firstDay: today };
        if (this.isComplete && !book.rewarded)
        {
            book.rewarded = true;
            wallet.earn(COLLECTION_REWARD);
            return `Collection complete! +${COLLECTION_REWARD}g`;
        }
        return 'New in your book (J)';
    },

    snapshot (): Book
    {
        return copy(book);
    },

    restore (saved: Book)
    {
        book = copy(saved);
    },

    reset ()
    {
        this.restore({ entries: {}, rewarded: false });
    },
};
