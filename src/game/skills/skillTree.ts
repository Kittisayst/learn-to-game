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
        summary: 'Unlocks Iridium Sword & Iron Greaves · Combo Wave',
        detail: 'Unlocks Iridium Sword & Iron Greaves. Your 3-Hit Combo Finisher fires a piercing blade shockwave (+28px).',
        unlocksItems: ['iridium_sword', 'iron_greaves'],
    },
    {
        id: 'crimson_vanguard',
        branch: 'blade',
        tier: 4,
        name: 'Bloodsteel Executioner',
        cost: 2,
        requires: 'iridium_edge',
        icon: 'goblin_banner',
        summary: 'Keystone: Crit/Kill heals +8 HP & -2.5s [V] CD',
        detail: 'Landing a Critical Hit or defeating a foe restores +8 HP and reduces your Active Combat Skill [V] cooldown by 2.5s.',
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
        summary: 'Unlocks Ocean Striders & Pearl Ring · Pierce Roll',
        detail: 'Unlocks Ocean Striders & Pearl Luck Ring. Dodge rolls go 25% farther, and Perfect Dodge counter shots pierce foes.',
        unlocksItems: ['ocean_striders', 'lucky_pearl_ring'],
    },
    {
        id: 'deadeye_focus',
        branch: 'ranger',
        tier: 4,
        name: 'Eagle Deadeye',
        cost: 2,
        requires: 'shadow_step',
        icon: 'diamond',
        summary: 'Keystone: +25% Ranged/Spear Crit · 35% Free Arrow',
        detail: 'Grants +25% Critical Hit chance with Bow and Spear attacks, plus a 35% chance to preserve your arrow on shot.',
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
        summary: 'Unlocks Watchtower, Iridium Band & Gold Tools',
        detail: 'Unlocks Arrow Watchtower, Iridium Band & Gold Tool upgrades (Lv 3). Watchtowers fire 30% faster; Spikes deal +50% DMG.',
        unlocksItems: ['watchtower', 'iridium_band'],
        unlocksGoldTools: true,
    },
    {
        id: 'arcane_alchemist',
        branch: 'artificer',
        tier: 4,
        name: 'Grand Alchemist',
        cost: 2,
        requires: 'siege_architect',
        icon: 'greater_elixir',
        summary: 'Keystone: Potions +35% Power/+50% Dur · -1 Swing',
        detail: 'Potions restore +35% more HP/EN and buffs last +50% longer. Chopping trees & mining rocks takes 1 fewer swing.',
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
