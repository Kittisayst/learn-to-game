// The reeling-in game: a fish darts up and down a column; hold to raise your catch zone and keep the fish
// inside it until the line is in. Pure (no Phaser) so it can be tested under Node.
// Positions run from 0 (bottom of the column) to 1 (top).

/** Catch zone movement, per second. */
const PULL = 2.6;
const SINK = 2.2;
const TOP_SPEED = 0.9;
/** Progress per second with the fish inside the zone, and outside it. */
const GAIN = 0.34;
const LOSS = 0.2;
const START_PROGRESS = 0.35;

export interface ReelState
{
    difficulty: number;
    /** Height of the catch zone, and where its bottom is. */
    size: number;
    zone: number;
    speed: number;
    fish: number;
    target: number;
    /** Seconds until the fish picks somewhere new to go. */
    wait: number;
    /** 0 = the fish is gone, 1 = landed. */
    progress: number;
}

export type ReelResult = 'caught' | 'lost' | null;

/** `bonus` widens the catch zone (a better rod). */
export function createReel (difficulty: number, bonus = 0): ReelState
{
    const size = 0.34 - 0.12 * difficulty + bonus;
    return { difficulty, size, zone: 0, speed: 0, fish: size / 2, target: 0.5, wait: 0.6, progress: START_PROGRESS };
}

export const isOnFish = (state: ReelState): boolean => state.fish >= state.zone && state.fish <= state.zone + state.size;

/** Advance by `seconds`. */
export function stepReel (state: ReelState, holding: boolean, seconds: number, random: () => number = Math.random): ReelResult
{
    state.speed += (holding ? PULL : -SINK) * seconds;
    state.speed = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, state.speed));
    state.zone += state.speed * seconds;

    const top = 1 - state.size;
    if (state.zone <= 0) { state.zone = 0; state.speed = Math.max(0, state.speed); }
    if (state.zone >= top) { state.zone = top; state.speed = Math.min(0, state.speed); }

    state.wait -= seconds;
    if (state.wait <= 0)
    {
        state.target = random();
        state.wait = 0.5 + random() * (1.6 - state.difficulty);
    }
    const reach = (0.16 + 0.55 * state.difficulty) * seconds;
    state.fish += Math.max(-reach, Math.min(reach, state.target - state.fish));

    state.progress += (isOnFish(state) ? GAIN : -LOSS) * seconds;
    if (state.progress >= 1) { state.progress = 1; return 'caught'; }
    if (state.progress <= 0) { state.progress = 0; return 'lost'; }
    return null;
}
