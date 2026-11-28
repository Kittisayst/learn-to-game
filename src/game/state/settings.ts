// Player accessibility & feel preferences. Pure (no Phaser) so rules and tests can read it.

const KEY = 'top-down-farm.settings';

interface StoredSettings
{
    reduceMotion?: boolean;
}

function load (): StoredSettings
{
    try
    {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
        return raw ? (JSON.parse(raw) as StoredSettings) : {};
    }
    catch
    {
        return {};
    }
}

let reduceMotion = load().reduceMotion === true;

function save ()
{
    try
    {
        if (typeof localStorage !== 'undefined')
        {
            localStorage.setItem(KEY, JSON.stringify({ reduceMotion }));
        }
    }
    catch
    {
        // Ignore storage errors (private mode, quota, etc.).
    }
}

export const settings = {
    get reduceMotion (): boolean { return reduceMotion; },

    setReduceMotion (value: boolean)
    {
        reduceMotion = value;
        save();
    },

    toggleReduceMotion (): boolean
    {
        this.setReduceMotion(!reduceMotion);
        return reduceMotion;
    },
};
