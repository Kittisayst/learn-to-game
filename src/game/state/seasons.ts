// Four-season calendar and seasonal metadata. Pure: no Phaser.
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASONS: readonly SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
export const DAYS_PER_SEASON = 14;

export interface SeasonInfo
{
    id: SeasonId;
    name: string;
    dayOfSeason: number;
    year: number;
    /** HUD text colour. */
    color: string;
    /** Subtle outdoor atmosphere tint overlay (0xRRGGBB and alpha). */
    wash: { color: number; alpha: number };
    /** Particle colours drifting across outdoor maps. */
    particles: readonly number[];
}

const META: Record<SeasonId, Omit<SeasonInfo, 'id' | 'dayOfSeason' | 'year'>> = {
    spring: {
        name: 'Spring',
        color: '#98e68a',
        wash: { color: 0xffe8f0, alpha: 0.03 },
        particles: [0xffc8dd, 0xfff0f5, 0xffd6e7],
    },
    summer: {
        name: 'Summer',
        color: '#ffe066',
        wash: { color: 0xffe082, alpha: 0.06 },
        particles: [0xfff2a6, 0xffe066],
    },
    autumn: {
        name: 'Autumn',
        color: '#f2994a',
        wash: { color: 0xd9742b, alpha: 0.12 },
        particles: [0xe05a2b, 0xf2a33a, 0xc93b2b, 0xd4882a],
    },
    winter: {
        name: 'Winter',
        color: '#a8dcff',
        wash: { color: 0xb8dcff, alpha: 0.16 },
        particles: [0xffffff, 0xdbf0ff, 0xc4e4ff],
    },
};

export function seasonFor (day: number): SeasonInfo
{
    const zeroBased = Math.max(0, Math.floor(day) - 1);
    const totalSeasons = Math.floor(zeroBased / DAYS_PER_SEASON);
    const id = SEASONS[totalSeasons % SEASONS.length];
    const dayOfSeason = (zeroBased % DAYS_PER_SEASON) + 1;
    const year = Math.floor(totalSeasons / SEASONS.length) + 1;
    return { id, dayOfSeason, year, ...META[id] };
}

/** e.g. "Spring 1" in Year 1, "Autumn 4 (Y2)" in Year 2+. */
export function seasonLabel (day: number): string
{
    const s = seasonFor(day);
    return s.year > 1 ? `${s.name} ${s.dayOfSeason} (Y${s.year})` : `${s.name} ${s.dayOfSeason}`;
}

/** Extra forage spawn weight granted to items favoured by the current season. */
export function seasonalForageBonus (season: SeasonId, item: string): number
{
    if (season === 'spring' && item === 'wild_herb') { return 3; }
    if (season === 'summer' && item === 'wild_berry') { return 3; }
    if (season === 'autumn' && item === 'red_mushroom') { return 4; }
    if (season === 'winter' && (item === 'moonflower' || item === 'glow_mushroom')) { return 3; }
    return 0;
}
