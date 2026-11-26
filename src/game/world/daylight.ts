// How the day looks: the colour laid over the world at each time, and when lamps and windows are lit.
// Pure (no Phaser). Times are minutes since midnight and may run past 24:00.

export interface Sky
{
    r: number;
    g: number;
    b: number;
    /** How strongly the colour covers the world, 0..1. */
    a: number;
}

/** [hour, red, green, blue, alpha], in time order. Between two rows the colour blends. */
const KEYS: [number, number, number, number, number][] = [
    [6, 255, 170, 130, 0.2],   // dawn
    [7.5, 255, 214, 170, 0],
    [16, 255, 190, 110, 0],
    [17.5, 255, 140, 60, 0.2], // golden hour
    [19, 120, 60, 110, 0.4],   // dusk
    [20.5, 16, 24, 74, 0.62],  // night
    [24, 8, 12, 48, 0.7],
    [26, 6, 8, 36, 0.72],
];

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export function skyAt (minutes: number): Sky
{
    const hour = Math.max(KEYS[0][0], Math.min(KEYS[KEYS.length - 1][0], minutes / 60));
    const next = KEYS.findIndex(key => key[0] >= hour);
    const [h1, r1, g1, b1, a1] = KEYS[Math.max(0, next - 1)];
    const [h2, r2, g2, b2, a2] = KEYS[next];
    const t = h2 === h1 ? 0 : Math.max(0, (hour - h1) / (h2 - h1));

    return { r: mix(r1, r2, t), g: mix(g1, g2, t), b: mix(b1, b2, t), a: mix(a1, a2, t) };
}

/** The same hour under rain cloud: greyer and darker. */
export function overcast ({ r, g, b, a }: Sky): Sky
{
    const cloud = 0.26;
    const share = cloud / (a + cloud);
    return { r: mix(r, 54, share), g: mix(g, 66, share), b: mix(b, 98, share), a: Math.min(0.78, a + cloud) };
}

/** How much lamps and windows show: nothing in daylight, full once it is dark. */
export function glowAt (minutes: number): number
{
    return Math.max(0, Math.min(1, (minutes / 60 - 17) / 2.5));
}

/** Who has a light burning: shops go dark when they close, neighbours at midnight. */
export type LightKind = 'always' | 'home' | 'shop';

export function isLit (kind: LightKind, minutes: number): boolean
{
    return kind === 'always' || minutes < (kind === 'shop' ? 20 : 24) * 60;
}

export const isNight = (minutes: number): boolean => minutes >= 19 * 60;
