// Combat Skill Tree registry & Skill-Gated Item Matrix. Pure data (no Phaser) so Node tests can verify it.

export type SkillBranchId = 'blade' | 'ranger' | 'artificer';

export type SkillId =
    | 'sword_mastery'
    | 'whirlwind_slash'
    | 'iridium_edge'
    | 'crimson_vanguard'
    | 'marksman_basics'
    | 'twin_volley'
    | 'shadow_step'
    | 'deadeye_focus'
    | 'warden_craft'
    | 'aegis_pulse'
    | 'siege_architect'
    | 'arcane_alchemist';

export type ActiveSkillId = 'whirlwind_slash' | 'twin_volley' | 'aegis_pulse';

export type BuffSkillId = 'focus_aura' | 'crimson_berserk' | 'tempest_focus' | 'solar_aegis';

export interface BuffSkillDef
{
    id: BuffSkillId;
    name: string;
    shortLabel: string;
    branch: SkillBranchId | 'base';
    /** Skill node required to unlock this buff; null = unlocked from Level 1. */
    requiresSkill: SkillId | null;
    icon: string;
    color: number;
    accentColor: number;
    hex: string;
    durationMs: number;
    cooldownMs: number;
    energyCost: number;
    summary: string;
}

export const BUFF_SKILLS: Record<BuffSkillId, BuffSkillDef> = {
    focus_aura: {
        id: 'focus_aura',
        name: 'Inner Focus',
        shortLabel: 'Focus',
        branch: 'base',
        requiresSkill: null,
        icon: 'honey',
        color: 0xf6cb67,
        accentColor: 0xfff4c2,
        hex: '#ffe484',
        durationMs: 6000,
        cooldownMs: 18000,
        energyCost: 10,
        summary: '+15% ATK · +12% Move Speed · Golden Spirit Pulse',
    },
    crimson_berserk: {
        id: 'crimson_berserk',
        name: 'Crimson Berserk',
        shortLabel: 'Berserk',
        branch: 'blade',
        requiresSkill: 'iridium_edge',
        icon: 'iridium_sword',
        color: 0xe63928,
        accentColor: 0xff9a52,
        hex: '#ff7a6b',
        durationMs: 10000,
        cooldownMs: 24000,
        energyCost: 14,
        summary: 'Fire Shockwave + +40% ATK · +25% Swing Speed · +20% Move Speed',
    },
    tempest_focus: {
        id: 'tempest_focus',
        name: 'Tempest Focus',
        shortLabel: 'Tempest',
        branch: 'ranger',
        requiresSkill: 'shadow_step',
        icon: 'ocean_striders',
        color: 0x3ec96b,
        accentColor: 0x8ef5d0,
        hex: '#8ce06c',
        durationMs: 10000,
        cooldownMs: 22000,
        energyCost: 12,
        summary: 'Gale Burst (+25 EN) + +35% Crit · +25% ATK SPD · +30% Move · -50% Dodge CD',
    },
    solar_aegis: {
        id: 'solar_aegis',
        name: 'Solar Aegis',
        shortLabel: 'Aegis',
        branch: 'artificer',
        requiresSkill: 'siege_architect',
        icon: 'iridium_band',
        color: 0x4ca6ff,
        accentColor: 0xffe484,
        hex: '#74c8ff',
        durationMs: 12000,
        cooldownMs: 26000,
        energyCost: 14,
        summary: 'Radiant Dome (+20% HP) + +12 DEF · Pulsing AoE Shock · +35% Tower DMG',
    },
};

export interface BranchDef
{
    id: SkillBranchId;
    name: string;
    subtitle: string;
    color: number;
    hex: string;
    icon: string;
}

export interface ActiveSkillMeta
{
    id: ActiveSkillId;
    label: string;
    cooldownMs: number;
    energyCost: number;
}

export interface SkillNodeDef
{
    id: SkillId;
    branch: SkillBranchId;
    tier: 1 | 2 | 3 | 4;
    name: string;
    cost: number;
    requires: SkillId | null;
    icon: string;
    summary: string;
    detail: string;
    /** Item ids unlocked for gameplay use/equip/placement by this node. */
    unlocksItems?: readonly string[];
    /** Unlocks Gold-tier (Lv 3) tool upgrades at Thong's Blacksmith. */
    unlocksGoldTools?: boolean;
    /** If set, grants an equippable Active Combat Skill bound to [V]. */
    active?: ActiveSkillMeta;
    /** If set, grants an equippable Power Buff / Aura Skill bound to [B]. */
    buffSkill?: BuffSkillId;
}

export const BRANCHES: Record<SkillBranchId, BranchDef> = {
    blade: {
        id: 'blade',
        name: 'Blade & Vanguard',
        subtitle: 'Swords · Cleave · Sustain',
        color: 0xd9432f,
        hex: '#ff7a6b',
        icon: 'iron_sword',
    },
    ranger: {
        id: 'ranger',
        name: 'Ranger & Spearman',
        subtitle: 'Bow · Mobility · Crit',
        color: 0x4ca854,
        hex: '#8ce06c',
        icon: 'bow',
    },
    artificer: {
        id: 'artificer',
        name: 'Artificer & Warden',
        subtitle: 'Defense · Turrets · Tools',
        color: 0x3c82c8,
        hex: '#74c8ff',
        icon: 'watchtower',
    },
};

export const BRANCH_ORDER: readonly SkillBranchId[] = ['blade', 'ranger', 'artificer'];

export const SKILL_NODES: readonly SkillNodeDef[] = [
    // ---------- BLADE & VANGUARD ----------
    {
        id: 'sword_mastery',
        branch: 'blade',
        tier: 1,
        name: 'Blade Initiate',
        cost: 1,
        requires: null,
        icon: 'sword',
        summary: 'Unlocks Sword & Iron Sword · +12% Swing Speed',
        detail: 'Unlocks Sword and Iron Sword for combat. Swings 12% faster with +4px wider reach.',
        unlocksItems: ['sword', 'iron_sword'],
    },
    {
        id: 'whirlwind_slash',
        branch: 'blade',
        tier: 2,
        name: 'Whirlwind Cleave',
        cost: 1,
        requires: 'sword_mastery',
        icon: 'iron_sword',
        summary: 'Active [V]: 360° Spin Slash (1.6x DMG)',
        detail: 'Unlocks Active Skill [V]: unleash a 360° blade spin hitting all nearby enemies for 1.6x damage + knockback (8s CD).',
        active: { id: 'whirlwind_slash', label: 'Whirlwind', cooldownMs: 8000, energyCost: 12 },
    },
    {
        id: 'iridium_edge',
        branch: 'blade',
        tier: 3,
        name: 'Master Forged Blade',
        cost: 2,
        requires: 'whirlwind_slash',
        icon: 'iridium_sword',
        summary: 'Unlocks Iridium Sword, Greaves & [B] Crimson Berserk',
        detail: 'Unlocks Iridium Sword, Iron Greaves, 3-Hit Combo Wave, and [B] Crimson Berserk (+40% ATK, +25% ATK SPD, Fire Shockwave).',
        unlocksItems: ['iridium_sword', 'iron_greaves'],
        buffSkill: 'crimson_berserk',
    },
    {
        id: 'crimson_vanguard',
        branch: 'blade',
        tier: 4,
        name: 'Bloodsteel Executioner',
        cost: 2,
        requires: 'iridium_edge',
        icon: 'goblin_banner',
        summary: 'Keystone: Crit/Kill +8 HP, -2.5s [V] CD & +2.5s Berserk',
        detail: 'Crit or kill heals +8 HP and cuts [V] CD by 2.5s. Kills during [B] Crimson Berserk extend its aura by +2.5s (up to +5s).',
    },

    // ---------- RANGER & SPEARMAN ----------
    {
        id: 'marksman_basics',
        branch: 'ranger',
        tier: 1,
        name: "Hunter's Aim",
        cost: 1,
        requires: null,
        icon: 'bow',
        summary: 'Unlocks Bow · +20% Arrow Speed · -25% Energy',
        detail: 'Unlocks the Bow for ranged combat. Arrows fly 20% faster and cost 25% less energy to shoot.',
        unlocksItems: ['bow'],
    },
    {
        id: 'twin_volley',
        branch: 'ranger',
        tier: 2,
        name: 'Twin Volley',
        cost: 1,
        requires: 'marksman_basics',
        icon: 'arrow',
        summary: 'Active [V]: 3-Arrow Fan Spread (1 Arrow)',
        detail: 'Unlocks Active Skill [V]: fire a 3-arrow fan spread (-15°/0°/+15°) consuming only 1 arrow (7s CD).',
        active: { id: 'twin_volley', label: 'Volley', cooldownMs: 7000, energyCost: 10 },
    },
    {
        id: 'shadow_step',
        branch: 'ranger',
        tier: 3,
        name: 'Phantom Strider',
        cost: 2,
        requires: 'twin_volley',
        icon: 'ocean_striders',
        summary: 'Unlocks Striders, Pearl Ring & [B] Tempest Focus',
        detail: 'Unlocks Ocean Striders, Pearl Luck Ring, piercing Perfect Dodge shots, and [B] Tempest Focus (+35% Crit, +30% Move, Wind Bolt).',
        unlocksItems: ['ocean_striders', 'lucky_pearl_ring'],
        buffSkill: 'tempest_focus',
    },
    {
        id: 'deadeye_focus',
        branch: 'ranger',
        tier: 4,
        name: 'Eagle Deadeye',
        cost: 2,
        requires: 'shadow_step',
        icon: 'diamond',
        summary: 'Keystone: +25% Crit, 35% Free Arrow & Tempest -2s [V]',
        detail: '+25% Crit with Bow & Spear, 35% chance to keep arrows, and Crits during [B] Tempest Focus reduce [V] cooldown by 2s.',
    },

    // ---------- ARTIFICER & WARDEN ----------
    {
        id: 'warden_craft',
        branch: 'artificer',
        tier: 1,
        name: 'Field Engineer',
        cost: 1,
        requires: null,
        icon: 'spike_barricade',
        summary: 'Unlocks Spike Barricade & Quality Sprinkler · +4 DEF',
        detail: 'Unlocks placing Spike Barricades and Quality Sprinklers. Grants +4 permanent Defense.',
        unlocksItems: ['spike_barricade', 'quality_sprinkler'],
    },
    {
        id: 'aegis_pulse',
        branch: 'artificer',
        tier: 2,
        name: 'Aegis Pulse',
        cost: 1,
        requires: 'warden_craft',
        icon: 'ironbark_draught',
        summary: 'Active [V]: Knockback Shield Ring + +6 DEF (5s)',
        detail: 'Unlocks Active Skill [V]: emit a protective shockwave shoving all foes back and granting Ironbark Shield for 5s (10s CD).',
        active: { id: 'aegis_pulse', label: 'Aegis', cooldownMs: 10000, energyCost: 12 },
    },
    {
        id: 'siege_architect',
        branch: 'artificer',
        tier: 3,
        name: 'Master Artificer',
        cost: 2,
        requires: 'aegis_pulse',
        icon: 'watchtower',
        summary: 'Unlocks Tower, Iridium Band, Gold Tools & [B] Solar Aegis',
        detail: 'Unlocks Watchtower, Iridium Band, Gold Tools (Lv 3), faster Towers/Spikes, and [B] Solar Aegis (+12 DEF, Radiant Shock Aura).',
        unlocksItems: ['watchtower', 'iridium_band'],
        unlocksGoldTools: true,
        buffSkill: 'solar_aegis',
    },
    {
        id: 'arcane_alchemist',
        branch: 'artificer',
        tier: 4,
        name: 'Grand Alchemist',
        cost: 2,
        requires: 'siege_architect',
        icon: 'greater_elixir',
        summary: 'Keystone: Potions +, -1 Swing & Solar Aegis Regen',
        detail: 'Potions +35% power/+50% dur, -1 gather swing, and [B] Solar Aegis restores +5 HP/s while curing Poison on cast.',
    },
];

export const SKILL_BY_ID: Record<SkillId, SkillNodeDef> = Object.fromEntries(
    SKILL_NODES.map(n => [n.id, n])
) as Record<SkillId, SkillNodeDef>;

/** Map from itemId -> SkillId required to use/equip/place that item. */
export const ITEM_SKILL_GATE: Record<string, SkillId> = {};
for (const node of SKILL_NODES)
{
    for (const itemId of node.unlocksItems ?? [])
    {
        ITEM_SKILL_GATE[itemId] = node.id;
    }
}

/** Skill required to forge Gold-tier (level 3) tool upgrades at Thong's Blacksmith. */
export const GOLD_TOOL_SKILL_ID: SkillId = 'siege_architect';

export function nodesInBranch (branch: SkillBranchId): SkillNodeDef[]
{
    return SKILL_NODES.filter(n => n.branch === branch).sort((a, b) => a.tier - b.tier);
}
