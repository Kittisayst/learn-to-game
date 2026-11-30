// Sound effects with WebAudio. No Phaser. Nearly all are synthesized: a few short layers (oscillator tones or
// filtered noise) described as data. A few are recordings (RECORDED); their origin is noted in docs/credits.md.

type Layer =
    | { kind: 'tone'; wave: OscillatorType; from: number; to?: number; at?: number; dur: number; gain: number }
    | { kind: 'noise'; filter: BiquadFilterType; from: number; to?: number; q?: number; at?: number; dur: number; gain: number };

interface SoundDef
{
    layers: Layer[];
    /** Random pitch per play, so repeats don't sound mechanical. Off for little melodies. */
    vary?: boolean;
}

const tone = (wave: OscillatorType, from: number, dur: number, gain: number, extra: { to?: number; at?: number } = {}): Layer =>
    ({ kind: 'tone', wave, from, dur, gain, ...extra });
const noise = (filter: BiquadFilterType, from: number, dur: number, gain: number, extra: { to?: number; at?: number; q?: number } = {}): Layer =>
    ({ kind: 'noise', filter, from, dur, gain, ...extra });

export const SOUNDS = {
    select: { vary: true, layers: [tone('square', 880, 0.04, 0.05)] },
    step: { vary: true, layers: [noise('lowpass', 450, 0.05, 0.3)] },
    swing: { vary: true, layers: [noise('bandpass', 600, 0.12, 0.6, { to: 1800, q: 1 })] },
    dodge: { vary: true, layers: [noise('bandpass', 500, 0.18, 0.5, { to: 2400, q: 0.9 }), noise('lowpass', 700, 0.08, 0.25, { at: 0.02 })] },
    dodged: { layers: [tone('triangle', 880, 0.08, 0.14, { to: 1175 }), tone('triangle', 1319, 0.14, 0.14, { at: 0.06 })] },
    till: { vary: true, layers: [tone('sine', 140, 0.12, 0.4, { to: 60 }), noise('lowpass', 900, 0.14, 0.3)] },
    water: { vary: true, layers: [noise('bandpass', 1800, 0.35, 0.3, { to: 900, q: 0.8 }), noise('highpass', 3000, 0.25, 0.08, { at: 0.05 })] },
    break: { vary: true, layers: [tone('triangle', 320, 0.1, 0.28, { to: 90 }), noise('highpass', 1500, 0.08, 0.25)] },
    chop: { vary: true, layers: [tone('triangle', 220, 0.09, 0.35, { to: 110 }), noise('bandpass', 1200, 0.06, 0.45, { q: 1 })] },
    cut: { vary: true, layers: [noise('highpass', 2500, 0.12, 0.2), noise('bandpass', 3000, 0.14, 0.3, { to: 1500, q: 1 })] },
    fell: { vary: true, layers: [noise('lowpass', 900, 0.6, 0.45, { to: 150 }), tone('sine', 90, 0.35, 0.35, { to: 40, at: 0.4 })] },
    blip: { vary: true, layers: [tone('triangle', 420, 0.035, 0.07)] },
    // stands in for the recording until it has loaded
    rustle: { vary: true, layers: [noise('bandpass', 1100, 0.2, 0.165, { to: 650, q: 0.6 }), noise('bandpass', 1900, 0.15, 0.14, { to: 1000, q: 0.7, at: 0.035 }), noise('lowpass', 600, 0.1, 0.1)] },
    plant: { vary: true, layers: [tone('sine', 420, 0.06, 0.22, { to: 520 }), tone('sine', 560, 0.06, 0.18, { to: 700, at: 0.07 })] },
    harvest: { layers: [tone('triangle', 520, 0.09, 0.25, { to: 780 }), tone('triangle', 780, 0.14, 0.22, { to: 1170, at: 0.08 })] },
    ship: { vary: true, layers: [noise('lowpass', 500, 0.12, 0.4), tone('sine', 110, 0.18, 0.35, { to: 70 })] },
    coin: { layers: [tone('square', 988, 0.07, 0.1), tone('square', 1319, 0.22, 0.1, { at: 0.07 })] },
    deny: { layers: [tone('square', 160, 0.09, 0.08), tone('square', 130, 0.12, 0.08, { at: 0.1 })] },
    shop: { layers: [tone('sine', 1046, 0.35, 0.16), tone('sine', 1568, 0.4, 0.12, { at: 0.06 })] },
    door: { vary: true, layers: [noise('lowpass', 700, 0.25, 0.55, { to: 200 })] },
    cluck: { vary: true, layers: [tone('square', 620, 0.05, 0.08, { to: 420 }), tone('square', 760, 0.07, 0.09, { to: 380, at: 0.09 })] },
    cast: { vary: true, layers: [noise('bandpass', 900, 0.25, 0.35, { to: 2600, q: 1.2 })] },
    splash: { vary: true, layers: [noise('bandpass', 1400, 0.22, 0.45, { to: 600, q: 0.8 }), tone('sine', 300, 0.1, 0.15, { to: 150 })] },
    bite: { layers: [tone('square', 1175, 0.08, 0.14), tone('square', 1568, 0.14, 0.14, { at: 0.09 })] },
    chirp: { vary: true, layers: [tone('sine', 2600, 0.07, 0.045, { to: 3400 }), tone('sine', 3000, 0.09, 0.035, { to: 2300, at: 0.11 })] },
    cricket: { vary: true, layers: [tone('square', 4200, 0.03, 0.012), tone('square', 4200, 0.03, 0.012, { at: 0.06 }), tone('square', 4200, 0.03, 0.012, { at: 0.12 })] },
    flap: { vary: true, layers: [noise('bandpass', 900, 0.05, 0.4, { q: 1.2 }), noise('bandpass', 1200, 0.05, 0.3, { q: 1.2, at: 0.08 }), noise('bandpass', 1500, 0.05, 0.2, { q: 1.2, at: 0.16 })] },
    squeak: { vary: true, layers: [tone('triangle', 5200, 0.05, 0.05, { to: 6400 }), tone('triangle', 6000, 0.06, 0.04, { to: 4800, at: 0.07 })] },
    eat: { vary: true, layers: [noise('lowpass', 1400, 0.07, 0.4), noise('lowpass', 1100, 0.07, 0.35, { at: 0.12 }), tone('sine', 320, 0.12, 0.14, { to: 520, at: 0.22 })] },
    ignite: { vary: true, layers: [noise('lowpass', 500, 0.45, 0.4, { to: 2200 }), noise('highpass', 2800, 0.05, 0.15, { at: 0.2 }), noise('highpass', 3500, 0.04, 0.12, { at: 0.33 })] },
    sizzle: { vary: true, layers: [noise('highpass', 3200, 0.5, 0.14), noise('bandpass', 1800, 0.35, 0.2, { to: 900, q: 0.8 }), noise('highpass', 4500, 0.05, 0.15, { at: 0.18 })] },
    levelup: { layers: [tone('triangle', 523, 0.12, 0.2), tone('triangle', 659, 0.12, 0.2, { at: 0.09 }), tone('triangle', 784, 0.12, 0.2, { at: 0.18 }), tone('triangle', 1047, 0.4, 0.22, { at: 0.27 }), tone('sine', 2093, 0.3, 0.07, { at: 0.3 })] },
    hurt: { vary: true, layers: [tone('square', 220, 0.14, 0.14, { to: 90 }), noise('lowpass', 900, 0.1, 0.3)] },
    buzz: { vary: true, layers: [tone('sawtooth', 210, 0.35, 0.07, { to: 260 }), tone('sawtooth', 247, 0.4, 0.05, { to: 190, at: 0.05 })] },
    thud: { vary: true, layers: [tone('triangle', 180, 0.1, 0.35, { to: 70 }), noise('lowpass', 1400, 0.08, 0.35)] },
    hiss: { vary: true, layers: [noise('highpass', 4000, 0.3, 0.16), noise('bandpass', 6000, 0.25, 0.12, { q: 2, at: 0.05 })] },
    growl: { vary: true, layers: [tone('sawtooth', 110, 0.35, 0.12, { to: 70 }), noise('lowpass', 500, 0.3, 0.25)] },
    horn: { layers: [tone('sawtooth', 146, 0.55, 0.14, { to: 138 }), tone('triangle', 220, 0.55, 0.1, { to: 207 }), tone('sawtooth', 146, 0.7, 0.16, { at: 0.45, to: 110 })] },
    clang: { vary: true, layers: [tone('square', 920, 0.06, 0.09, { to: 520 }), noise('highpass', 2600, 0.09, 0.22)] },
    bark: { vary: true, layers: [tone('sawtooth', 320, 0.09, 0.14, { to: 180 }), noise('bandpass', 900, 0.08, 0.25, { q: 1.1 }), tone('sawtooth', 360, 0.08, 0.12, { at: 0.11, to: 200 })] },
    meow: { vary: true, layers: [tone('triangle', 680, 0.14, 0.13, { to: 980 }), tone('triangle', 980, 0.2, 0.11, { at: 0.12, to: 520 })] },
    screech: { vary: true, layers: [tone('sawtooth', 2200, 0.22, 0.09, { to: 1350 }), noise('bandpass', 2800, 0.2, 0.16, { to: 1500, q: 1.5 })] },
    powerup_charge: { layers: [tone('triangle', 220, 0.16, 0.15, { to: 660 }), noise('bandpass', 600, 0.16, 0.18, { to: 2200, q: 1.4 })] },
    powerup_burst: { layers: [tone('sine', 120, 0.28, 0.32, { to: 42 }), tone('triangle', 523, 0.22, 0.16, { to: 784 }), tone('sine', 1047, 0.32, 0.12, { at: 0.03 }), noise('bandpass', 1600, 0.22, 0.28, { to: 420, q: 0.8 })] },
    aura_pulse: { vary: true, layers: [tone('sine', 660, 0.14, 0.11, { to: 990 }), tone('triangle', 330, 0.18, 0.09, { to: 220 }), noise('highpass', 2400, 0.12, 0.09)] },
    newday: { layers: [tone('triangle', 523, 0.25, 0.2), tone('triangle', 659, 0.25, 0.2, { at: 0.18 }), tone('triangle', 784, 0.5, 0.2, { at: 0.36 })] },
} satisfies Record<string, SoundDef>;

export type SoundName = keyof typeof SOUNDS;

/** Sounds played from a file, each at `volume` times the level in the file. */
const RECORDED: Partial<Record<SoundName, { url: string; volume: number }>> = {
    rustle: { url: 'assets/audio/grass-step.wav', volume: 0.5 },
};
const recordings = new Map<SoundName, AudioBuffer>();

function loadRecordings (ctx: BaseAudioContext)
{
    for (const [name, { url }] of Object.entries(RECORDED) as [SoundName, { url: string }][])
    {
        fetch(url)
            .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`${response.status} ${url}`))))
            .then(data => ctx.decodeAudioData(data))
            .then(buffer => recordings.set(name, buffer))
            .catch(error => console.warn(`Could not load the "${name}" sound`, error));
    }
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise, shared by all noise layers of a context. */
function noiseBuffer (ctx: BaseAudioContext): AudioBuffer
{
    let buffer = noiseBuffers.get(ctx);
    if (!buffer)
    {
        buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) { data[i] = Math.random() * 2 - 1; }
        noiseBuffers.set(ctx, buffer);
    }
    return buffer;
}

/** Schedule a sound on any context (an OfflineAudioContext works too, for measuring). */
export function renderSound (ctx: BaseAudioContext, out: AudioNode, name: SoundName, when: number, pitch = 1)
{
    for (const layer of (SOUNDS[name] as SoundDef).layers)
    {
        const start = when + (layer.at ?? 0);
        const end = start + layer.dur;

        const envelope = ctx.createGain();
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(layer.gain, start + 0.005);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        envelope.connect(out);

        const sweep = (param: AudioParam) =>
        {
            param.setValueAtTime(layer.from * pitch, start);
            if (layer.to) { param.exponentialRampToValueAtTime(layer.to * pitch, end); }
        };

        let source: AudioScheduledSourceNode;
        if (layer.kind === 'tone')
        {
            const oscillator = ctx.createOscillator();
            oscillator.type = layer.wave;
            sweep(oscillator.frequency);
            oscillator.connect(envelope);
            source = oscillator;
        }
        else
        {
            const player = ctx.createBufferSource();
            player.buffer = noiseBuffer(ctx);
            const filter = ctx.createBiquadFilter();
            filter.type = layer.filter;
            filter.Q.value = layer.q ?? 0.7;
            sweep(filter.frequency);
            player.connect(filter).connect(envelope);
            source = player;
        }

        source.start(start);
        source.stop(end + 0.02);
    }
}

// ---------- live playback and the player's volume setting ----------

const SETTINGS_KEY = 'top-down-farm.audio';
/** The same sound again sooner than this is dropped (stops stacking). */
const MIN_GAP_MS = 40;

let volume = 0.8; // 0..1 as shown to the player
let muted = false;

try
{
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    if (typeof stored.volume === 'number') { volume = Math.min(1, Math.max(0, stored.volume)); }
    muted = stored.muted === true;
}
catch { /* no storage or bad data: keep the defaults */ }

let context: AudioContext | null = null;
let master: GainNode | null = null;
const lastPlayed = new Map<SoundName, number>();

/** Squared, so the slider feels even to the ear. */
const gain = () => (muted ? 0 : volume * volume);

function applySettings ()
{
    if (master) { master.gain.value = gain(); }

    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume, muted })); }
    catch { /* not saved; fine */ }
}

/** The running rain noise, while there is any. */
let shower: { source: AudioBufferSourceNode; level: GainNode } | null = null;

// A hidden tab stops the game loop but not a looping sound; the next frame starts it again.
if (typeof document !== 'undefined')
{
    document.addEventListener('visibilitychange', () => { if (document.hidden) { sfx.rain(0); } });
}

export const sfx = {
    /** Keep the sound of rain going at `loudness` 0..1; 0 stops it. Safe to call every frame. */
    rain (loudness: number)
    {
        try
        {
            if (loudness <= 0 || gain() === 0)
            {
                shower?.source.stop();
                shower = null;
                return;
            }
            // Only once the page has made sound (so the browser allows it).
            if (!context || !master) { return; }

            if (!shower)
            {
                const source = context.createBufferSource();
                source.buffer = noiseBuffer(context);
                source.loop = true;
                const filter = context.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 2400;
                const level = context.createGain();
                source.connect(filter).connect(level).connect(master);
                source.start();
                shower = { source, level };
            }
            shower.level.gain.value = 0.12 * loudness;
        }
        catch (error)
        {
            console.warn('Could not play rain', error);
        }
    },

    get volume (): number { return volume; },
    get muted (): boolean { return muted; },

    setVolume (value: number)
    {
        volume = Math.round(Math.min(1, Math.max(0, value)) * 10) / 10;
        muted = false;
        applySettings();
    },

    toggleMute ()
    {
        muted = !muted;
        applySettings();
    },

    /** Play a sound now, or `delay` seconds from now, at `loudness` 0..1. Never throws: sound is optional. */
    play (name: SoundName, delay = 0, loudness = 1)
    {
        if (gain() === 0 || loudness <= 0 || typeof AudioContext === 'undefined') { return; }

        const now = performance.now();
        if (delay === 0 && now - (lastPlayed.get(name) ?? -Infinity) < MIN_GAP_MS) { return; }
        lastPlayed.set(name, now);

        try
        {
            // Created on first use, which is after a click or key press, so browsers allow it.
            if (!context)
            {
                context = new AudioContext();
                master = context.createGain();
                master.gain.value = gain();
                master.connect(context.destination);
                loadRecordings(context);
            }
            if (context.state === 'suspended') { void context.resume(); }

            const semitones = (SOUNDS[name] as SoundDef).vary ? Math.random() * 2 - 1 : 0;
            let out: AudioNode = master!;
            if (loudness < 1)
            {
                const quieter = context.createGain();
                quieter.gain.value = loudness;
                quieter.connect(master!);
                out = quieter;
            }
            const pitch = 2 ** (semitones / 12);
            const recording = recordings.get(name);
            if (recording)
            {
                const source = context.createBufferSource();
                source.buffer = recording;
                source.playbackRate.value = pitch;
                const level = context.createGain();
                level.gain.value = RECORDED[name]!.volume;
                source.connect(level).connect(out);
                source.start(context.currentTime + delay);
            }
            else { renderSound(context, out, name, context.currentTime + delay, pitch); }
        }
        catch (error)
        {
            console.warn(`Could not play "${name}"`, error);
        }
    },
};
