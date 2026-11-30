// Companion Pet state store: 3 adoptable pets (Dog, Cat, Bird), RPG stat upgrades (Lv 1-5),
// pressable Active Skill ([R]) with cooldowns, HP, and 60s Home Pet Bed respawn cooldown. Pure: no Phaser.
// Persisted in `social` flags (`pet:active:<id>`, `pet:owned:<id>`, `pet:lv:<id>:<n>`) so SaveData stays compatible.
import { getItem } from '../items/items.ts';
import { hotbar } from './hotbar.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export type PetId = 'dog' | 'cat' | 'bird';

export interface PetDef
{
    id: PetId;
    name: string;
    role: string;
    skillName: string;
    skillDesc: string;
    passiveDesc: string;
    /** Favorite food/treat used alongside gold to upgrade this pet's level. */
    treat: string;
    baseHp: number;
    hpPerLevel: number;
    baseAttack: number;
    attackPerLevel: number;
    baseSpeed: number;
    speedPerLevel: number;
    baseSkillDurationMs: number;
    baseSkillCooldownMs: number;
    critChance: number;
    /** Bird flies over fences, rocks, and water without getting stuck. */
    flies: boolean;
}

export const PET_MAX_LEVEL = 5;
export const PET_ADOPT_COST = 450; // First pet is free; additional pets cost 450g each
export const PET_RESPAWN_MS = 60_000; // 60 seconds resting on the Home Pet Bed (or instant on sleep)

export const PET_UPGRADE_TABLE: readonly { level: number; money: number; treats: number }[] = [
    { level: 2, money: 300,  treats: 2 },
    { level: 3, money: 700,  treats: 4 },
    { level: 4, money: 1400, treats: 6 },
    { level: 5, money: 2500, treats: 10 },
];

export const PET_DEFS: Record<PetId, PetDef> = {
    dog: {
        id: 'dog',
        name: 'Valley Hound',
        role: 'Forage Tracker & Fighter',
        skillName: 'Scent Tracker',
        skillDesc: 'Reveals all wild forageables & ripe berry bushes with golden pings',
        passiveDesc: 'High HP & strong bite in combat',
        treat: 'boar_meat',
        baseHp: 90, hpPerLevel: 30,
        baseAttack: 14, attackPerLevel: 6,
        baseSpeed: 96, speedPerLevel: 5,
        baseSkillDurationMs: 12_000,
        baseSkillCooldownMs: 24_000,
        critChance: 0.08,
        flies: false,
    },
    cat: {
        id: 'cat',
        name: 'Nimble Cat',
        role: 'Critter & Fishing Helper',
        skillName: 'Nimble Stalk',
        skillDesc: 'Critters stay calm, +50% net reach & +20% wider fishing catch bar',
        passiveDesc: 'Fast movement & 20% critical strike',
        treat: 'carp',
        baseHp: 70, hpPerLevel: 24,
        baseAttack: 12, attackPerLevel: 5,
        baseSpeed: 108, speedPerLevel: 6,
        baseSkillDurationMs: 14_000,
        baseSkillCooldownMs: 24_000,
        critChance: 0.20,
        flies: false,
    },
    bird: {
        id: 'bird',
        name: 'Valley Falcon',
        role: 'Sky Scout & Far Vision',
        skillName: 'Eagle Eye',
        skillDesc: 'Zooms view out to see far, +110px cave/night vision & spots threats',
        passiveDesc: 'Flies over walls/water without getting stuck',
        treat: 'wild_berry',
        baseHp: 60, hpPerLevel: 21,
        baseAttack: 11, attackPerLevel: 5,
        baseSpeed: 118, speedPerLevel: 7,
        baseSkillDurationMs: 12_000,
        baseSkillCooldownMs: 24_000,
        critChance: 0.12,
        flies: true,
    },
};

export const PET_LIST: readonly PetDef[] = [PET_DEFS.dog, PET_DEFS.cat, PET_DEFS.bird];

export interface DerivedPetStats
{
    level: number;
    maxHp: number;
    attack: number;
    speed: number;
    skillDurationMs: number;
    skillCooldownMs: number;
    critChance: number;
    flies: boolean;
}

export function petStats (id: PetId, level: number): DerivedPetStats
{
    const def = PET_DEFS[id];
    const lv = Math.max(1, Math.min(PET_MAX_LEVEL, level));
    const steps = lv - 1;
    return {
        level: lv,
        maxHp: def.baseHp + steps * def.hpPerLevel,
        attack: def.baseAttack + steps * def.attackPerLevel,
        speed: def.baseSpeed + steps * def.speedPerLevel,
        skillDurationMs: def.baseSkillDurationMs + steps * 1500,
        skillCooldownMs: Math.max(12_000, def.baseSkillCooldownMs - steps * 2000),
        critChance: def.critChance,
        flies: def.flies,
    };
}

// Runtime live timers (survive map warps during a day; refreshed cleanly on newDay or respawn)
interface RuntimePet
{
    hp: number;
    respawnMs: number;
    skillActiveMs: number;
    skillCooldownMs: number;
}

const runtime: Record<PetId, RuntimePet> = {
    dog:  { hp: PET_DEFS.dog.baseHp,  respawnMs: 0, skillActiveMs: 0, skillCooldownMs: 0 },
    cat:  { hp: PET_DEFS.cat.baseHp,  respawnMs: 0, skillActiveMs: 0, skillCooldownMs: 0 },
    bird: { hp: PET_DEFS.bird.baseHp, respawnMs: 0, skillActiveMs: 0, skillCooldownMs: 0 },
};

type Listener = () => void;
const listeners = new Set<Listener>();
function emit () { listeners.forEach(l => l()); }

function readOwned (): PetId[]
{
    const out: PetId[] = [];
    for (const id of ['dog', 'cat', 'bird'] as const)
    {
        if (social.hasFlag(`pet:owned:${id}`)) { out.push(id); }
    }
    return out;
}

function readActive (): PetId | null
{
    for (const id of ['dog', 'cat', 'bird'] as const)
    {
        if (social.hasFlag(`pet:active:${id}`) && social.hasFlag(`pet:owned:${id}`)) { return id; }
    }
    return null;
}

function readLevel (id: PetId): number
{
    let best = 1;
    const prefix = `pet:lv:${id}:`;
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(prefix)) { continue; }
        const n = Number(flag.slice(prefix.length));
        if (Number.isInteger(n) && n >= 1 && n <= PET_MAX_LEVEL && n > best) { best = n; }
    }
    return best;
}

function setFlagReplaced (prefix: string, nextFlag: string | null)
{
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !f.startsWith(prefix));
    if (nextFlag) { next.push(nextFlag); }
    social.restore(next, snap.friends);
}

export const pets = {
    get owned (): PetId[] { return readOwned(); },
    get activeId (): PetId | null { return readActive(); },

    isOwned (id: PetId): boolean { return social.hasFlag(`pet:owned:${id}`); },
    levelOf (id: PetId): number { return readLevel(id); },
    statsOf (id: PetId): DerivedPetStats { return petStats(id, readLevel(id)); },

    /** Next upgrade requirement for `id`, or null if already Lv 5. */
    nextUpgrade (id: PetId): { level: number; money: number; treat: string; treats: number } | null
    {
        const lv = readLevel(id);
        const row = PET_UPGRADE_TABLE.find(r => r.level === lv + 1);
        if (!row) { return null; }
        return { level: row.level, money: row.money, treat: PET_DEFS[id].treat, treats: row.treats };
    },

    /** Adopt a pet. First companion is free; additional pets cost 450g. Automatically selects it as active. */
    adopt (id: PetId): { ok: boolean; message: string }
    {
        if (this.isOwned(id)) { return { ok: false, message: `You already adopted ${PET_DEFS[id].name}` }; }
        const free = readOwned().length === 0;
        const cost = free ? 0 : PET_ADOPT_COST;
        if (wallet.money < cost) { return { ok: false, message: `Need ${cost}g to adopt ${PET_DEFS[id].name}` }; }

        if (cost > 0) { wallet.earn(-cost); }
        social.setFlag(`pet:owned:${id}`);
        setFlagReplaced('pet:active:', `pet:active:${id}`);
        const st = this.statsOf(id);
        runtime[id] = { hp: st.maxHp, respawnMs: 0, skillActiveMs: 0, skillCooldownMs: 0 };
        emit();
        return { ok: true, message: `Adopted ${PET_DEFS[id].name}! Press [R] to use ${PET_DEFS[id].skillName}.` };
    },

    /** Switch which owned pet follows you (or pass null to let them rest at home). */
    select (id: PetId | null): { ok: boolean; message: string }
    {
        if (id === null)
        {
            setFlagReplaced('pet:active:', null);
            emit();
            return { ok: true, message: 'Companion resting at home' };
        }
        if (!this.isOwned(id)) { return { ok: false, message: `Adopt ${PET_DEFS[id].name} first` }; }
        setFlagReplaced('pet:active:', `pet:active:${id}`);
        const st = this.statsOf(id);
        if (runtime[id].hp > st.maxHp || (runtime[id].hp === 0 && runtime[id].respawnMs <= 0))
        {
            runtime[id].hp = st.maxHp;
        }
        emit();
        return { ok: true, message: `${PET_DEFS[id].name} is now following you!` };
    },

    /** Upgrade an owned pet's level (Lv 1 -> Lv 5) using gold and its favorite treat. */
    upgrade (id: PetId): { ok: boolean; message: string }
    {
        if (!this.isOwned(id)) { return { ok: false, message: `Adopt ${PET_DEFS[id].name} first` }; }
        const req = this.nextUpgrade(id);
        if (!req) { return { ok: false, message: `${PET_DEFS[id].name} is already Max Level!` }; }
        if (wallet.money < req.money) { return { ok: false, message: `Need ${req.money}g` }; }
        if (hotbar.count(req.treat) < req.treats)
        {
            return { ok: false, message: `Need ${req.treats} ${getItem(req.treat)?.name ?? req.treat}` };
        }

        const oldMax = this.statsOf(id).maxHp;
        wallet.earn(-req.money);
        hotbar.remove(req.treat, req.treats);
        setFlagReplaced(`pet:lv:${id}:`, `pet:lv:${id}:${req.level}`);
        const newStats = this.statsOf(id);
        // Preserve HP + gained max HP bonus (RPG rule: never lose HP on upgrade, don't revive a downed pet for free)
        if (runtime[id].respawnMs <= 0)
        {
            runtime[id].hp = Math.min(newStats.maxHp, runtime[id].hp + (newStats.maxHp - oldMax));
        }
        emit();
        return { ok: true, message: `${PET_DEFS[id].name} reached Lv ${req.level}! (${newStats.maxHp} HP, ${newStats.attack} ATK)` };
    },

    hpOf (id: PetId): number
    {
        const st = this.statsOf(id);
        if (runtime[id].respawnMs > 0) { return 0; }
        return Math.min(st.maxHp, Math.max(0, runtime[id].hp));
    },

    respawnRemainingMs (id: PetId): number { return Math.max(0, runtime[id].respawnMs); },
    skillActiveRemainingMs (id: PetId): number { return Math.max(0, runtime[id].skillActiveMs); },
    skillCooldownRemainingMs (id: PetId): number { return Math.max(0, runtime[id].skillCooldownMs); },

    /** True if the active companion is alive and ready to follow outside. */
    get isActiveAlive (): boolean
    {
        const id = readActive();
        return !!id && runtime[id].respawnMs <= 0 && runtime[id].hp > 0;
    },

    /** True while the active companion is recovering on its Home Pet Bed. */
    get isRespawning (): boolean
    {
        const id = readActive();
        return !!id && runtime[id].respawnMs > 0;
    },

    /** Damage the active companion. If HP reaches 0, sends it to the Home Pet Bed with a 60s respawn cooldown. */
    hurt (damage: number): { downed: boolean; remainingHp: number }
    {
        const id = readActive();
        if (!id || runtime[id].respawnMs > 0) { return { downed: false, remainingHp: 0 }; }
        const st = this.statsOf(id);
        runtime[id].hp = Math.max(0, Math.min(st.maxHp, runtime[id].hp) - damage);
        if (runtime[id].hp <= 0)
        {
            runtime[id].respawnMs = PET_RESPAWN_MS;
            runtime[id].skillActiveMs = 0;
            emit();
            return { downed: true, remainingHp: 0 };
        }
        emit();
        return { downed: false, remainingHp: runtime[id].hp };
    },

    /** Activate the current companion's pressable [R] Active Skill. */
    triggerSkill (): { ok: boolean; id?: PetId; message: string }
    {
        const id = readActive();
        if (!id) { return { ok: false, message: 'No companion pet yet — visit the Pet Bed inside your house!' }; }
        const rt = runtime[id];
        if (rt.respawnMs > 0)
        {
            return { ok: false, message: `${PET_DEFS[id].name} is resting at home (${Math.ceil(rt.respawnMs / 1000)}s left)` };
        }
        if (rt.skillCooldownMs > 0)
        {
            return { ok: false, message: `${PET_DEFS[id].skillName} cooling down (${Math.ceil(rt.skillCooldownMs / 1000)}s)` };
        }
        const st = this.statsOf(id);
        rt.skillActiveMs = st.skillDurationMs;
        rt.skillCooldownMs = st.skillCooldownMs;
        emit();
        return { ok: true, id, message: `${PET_DEFS[id].name} used ${PET_DEFS[id].skillName}!` };
    },

    /** Tick skill timers and home respawn cooldowns. Returns the pet id if it just respawned! */
    tick (ms: number): PetId | null
    {
        let respawned: PetId | null = null;
        let changed = false;
        for (const id of ['dog', 'cat', 'bird'] as const)
        {
            const rt = runtime[id];
            if (rt.skillActiveMs > 0)
            {
                rt.skillActiveMs = Math.max(0, rt.skillActiveMs - ms);
                changed = true;
            }
            if (rt.skillCooldownMs > 0)
            {
                rt.skillCooldownMs = Math.max(0, rt.skillCooldownMs - ms);
                changed = true;
            }
            if (rt.respawnMs > 0)
            {
                rt.respawnMs = Math.max(0, rt.respawnMs - ms);
                changed = true;
                if (rt.respawnMs === 0)
                {
                    rt.hp = this.statsOf(id).maxHp;
                    if (id === readActive()) { respawned = id; }
                }
            }
        }
        if (changed) { emit(); }
        return respawned;
    },

    /** Active skill queries used by Forage, Critters, Fishing, Lighting, and Game camera. */
    isSkillActive (id: PetId): boolean
    {
        return readActive() === id && runtime[id].skillActiveMs > 0 && runtime[id].respawnMs <= 0;
    },
    get forageRadarActive (): boolean { return this.isSkillActive('dog') || this.isSkillActive('bird'); },
    get nimbleStalkActive (): boolean { return this.isSkillActive('cat'); },
    get eagleEyeActive (): boolean { return this.isSkillActive('bird'); },

    /** Overnight rest heals all pets and clears any pending respawn cooldown. */
    newDay ()
    {
        for (const id of ['dog', 'cat', 'bird'] as const)
        {
            runtime[id].hp = this.statsOf(id).maxHp;
            runtime[id].respawnMs = 0;
            runtime[id].skillActiveMs = 0;
            runtime[id].skillCooldownMs = 0;
        }
        emit();
    },

    reset ()
    {
        const snap = social.snapshot();
        social.restore(snap.flags.filter(f => !f.startsWith('pet:')), snap.friends);
        for (const id of ['dog', 'cat', 'bird'] as const)
        {
            runtime[id] = { hp: PET_DEFS[id].baseHp, respawnMs: 0, skillActiveMs: 0, skillCooldownMs: 0 };
        }
        emit();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
