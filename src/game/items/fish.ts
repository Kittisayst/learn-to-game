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

export const OCEAN_FISH: FishDef[] = [
    { item: 'snapper', weight: 5, difficulty: 0.35 },
    { item: 'tuna', weight: 3, difficulty: 0.6 },
    { item: 'lobster', weight: 2, difficulty: 0.72 },
    { item: 'old_boot', weight: 1, difficulty: 0 },
];

/** All fish species across ponds and the ocean pier. */
export const ALL_FISH: FishDef[] = [...FISH, ...OCEAN_FISH.filter(f => f.item !== 'old_boot')];

/** Which one bites at this time (ocean pier maps draw from OCEAN_FISH). */
export function pickFish (minutes: number, random: () => number = Math.random, map?: string): FishDef
{
    const pool = map === 'beach' ? OCEAN_FISH : FISH;
    const biting = pool.filter(fish => minutes >= (fish.from ?? 0));
    let roll = random() * biting.reduce((sum, fish) => sum + fish.weight, 0);

    return biting.find(fish => (roll -= fish.weight) < 0) ?? biting[biting.length - 1];
}
