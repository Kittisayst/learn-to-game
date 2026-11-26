// What can come out of the water. Pure data plus the draw (no Phaser).

export interface FishDef
{
    /** Item id you get. */
    item: string;
    /** Relative chance of being the one that bites. */
    weight: number;
    /** 0 (drifts) to 1 (darts about): speeds it up and narrows the catch zone. */
    difficulty: number;
    /** Only bites from this time of day (minutes since midnight). */
    from?: number;
}

export const FISH: FishDef[] = [
    { item: 'carp', weight: 5, difficulty: 0.2 },
    { item: 'perch', weight: 3, difficulty: 0.5 },
    { item: 'catfish', weight: 3, difficulty: 0.7, from: 17 * 60 },
    { item: 'old_boot', weight: 1, difficulty: 0 },
];

/** Which one bites at this time. */
export function pickFish (minutes: number, random: () => number = Math.random): FishDef
{
    const biting = FISH.filter(fish => minutes >= (fish.from ?? 0));
    let roll = random() * biting.reduce((sum, fish) => sum + fish.weight, 0);

    return biting.find(fish => (roll -= fish.weight) < 0) ?? biting[biting.length - 1];
}
