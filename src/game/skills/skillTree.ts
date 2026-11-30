// Unified DAG Skill & Tech Tree registry (25 interconnected nodes, 7 cols x 8 rows)
// covering 100% of craftable recipes, stations, weapons, gear, potions, dishes, and tool tiers.
// Pure data (no Phaser) so Node tests verify DAG acyclicity & 100% recipe coverage.

export type SkillBranchId = 'blade' | 'ranger' | 'artificer';

export type NodeShape = 'square' | 'circle' | 'octagon';

export type SkillId =
    // Row 0 (Roots)
    | 'woodcraft_camp'
    | 'sword_mastery'
    | 'wilds_ranch'
    // Row 1
    | 'stone_builder'
    | 'copper_smelting'
    | 'marksman_basics'
    | 'farm_kitchen'
    // Row 2
    | 'explorer_gear'
    | 'whirlwind_slash'
    | 'twin_volley'
    | 'artisan_craft'
    // Row 3
    | 'warden_craft'
    | 'iron_forging'
    | 'inner_focus'
    | 'alchemy_basics'
    // Row 4
    | 'aegis_pulse'
    | 'armor_smith'
    | 'elixir_gourmet'
    // Row 5 (Power Buffs [B])
    | 'siege_architect'
    | 'iridium_edge'
    | 'shadow_step'
    // Row 6 (Endgame Forging & Jewelry)
    | 'iridium_smelting'
    | 'arcane_jeweler'
    // Row 7 (Apex Keystones)
    | 'arcane_alchemist'
    | 'crimson_vanguard'
    | 'deadeye_focus';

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
        requiresSkill: 'inner_focus',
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
    /** Grid column (0..6) and row (0..7) in the DAG Talent Web. */
    col: number;
    row: number;
    shape: NodeShape;
    tier: number;
    name: string;
    cost: number;
    /** OR-gate parent prerequisites (empty = root node). Unlocking ANY parent enables this node. */
    requires: readonly SkillId[];
    icon: string;
    summary: string;
    detail: string;
    /** Item & recipe ids unlocked for crafting, equipping, placing, and combat use by this node. */
    unlocksItems?: readonly string[];
    /** Tool upgrade tier unlocked at Thong's Blacksmith (1 = Copper, 2 = Iron, 3 = Gold). */
    unlocksToolTier?: 1 | 2 | 3;
    /** If set, grants an equippable Active Combat Skill bound to [V]. */
    active?: ActiveSkillMeta;
    /** If set, grants an equippable Power Buff / Aura Skill bound to [B]. */
    buffSkill?: BuffSkillId;
}

export const BRANCHES: Record<SkillBranchId, BranchDef> = {
    artificer: {
        id: 'artificer',
        name: 'Craft & Warden',
        subtitle: 'Stations · Forge · Defense',
        color: 0x3c82c8,
        hex: '#74c8ff',
        icon: 'watchtower',
    },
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
        name: 'Ranger & Wilds',
        subtitle: 'Bow · Ranch · Alchemy',
        color: 0x4ca854,
        hex: '#8ce06c',
        icon: 'bow',
    },
};

export const BRANCH_ORDER: readonly SkillBranchId[] = ['artificer', 'blade', 'ranger'];

export const SKILL_NODES: readonly SkillNodeDef[] = [
    // ================= ROW 0: 3 ROOTS =================
    {
        id: 'woodcraft_camp',
        branch: 'artificer',
        col: 1,
        row: 0,
        shape: 'square',
        tier: 1,
        name: 'Woodcraft & Camp',
        cost: 1,
        requires: [],
        icon: 'campfire',
        summary: 'Campfire, Torch, Chest, Wood Fence & Gate',
        detail: 'Unlocks essential homestead crafting: Campfire, Torch, Storage Chest, Wood Fence, and Gate.',
        unlocksItems: ['campfire', 'torch', 'chest', 'fence', 'gate'],
    },
    {
        id: 'sword_mastery',
        branch: 'blade',
        col: 3,
        row: 0,
        shape: 'square',
        tier: 1,
        name: 'Blade & Spear Basics',
        cost: 1,
        requires: [],
        icon: 'sword',
        summary: 'Spear, Sword · +12% Swing Speed · +4px Reach',
        detail: 'Unlocks crafting & wielding Wooden Spear and Sword. Swords swing 12% faster with +4px reach.',
        unlocksItems: ['spear', 'sword'],
    },
    {
        id: 'wilds_ranch',
        branch: 'ranger',
        col: 5,
        row: 0,
        shape: 'square',
        tier: 1,
        name: 'Wilds & Ranching',
        cost: 1,
        requires: [],
        icon: 'net',
        summary: 'Net, Feed, Hay & Campfire Basics Cooking',
        detail: 'Unlocks Critter Net, Chicken Feed, Hay, and 4 Campfire Basic dishes (Grilled Fish, Fried Egg, Baked Potato, Grilled Boar).',
        unlocksItems: ['net', 'chicken_feed', 'hay', 'grilled_fish', 'fried_egg', 'baked_potato', 'grilled_boar'],
    },

    // ================= ROW 1 =================
    {
        id: 'stone_builder',
        branch: 'artificer',
        col: 0,
        row: 1,
        shape: 'circle',
        tier: 2,
        name: 'Stone & Workshop',
        cost: 1,
        requires: ['woodcraft_camp'],
        icon: 'workbench',
        summary: 'Workbench, Lamp, Stone Path & Stone Fence',
        detail: 'Unlocks Workbench (crafts from linked chests), Lamp, Stone Path, and Stone Fence.',
        unlocksItems: ['workbench', 'lamp', 'stone_path', 'stone_fence'],
    },
    {
        id: 'copper_smelting',
        branch: 'artificer',
        col: 2,
        row: 1,
        shape: 'square',
        tier: 2,
        name: 'Copper Metallurgy',
        cost: 1,
        requires: ['woodcraft_camp', 'sword_mastery'],
        icon: 'furnace',
        summary: 'Furnace, Coal, Copper Bar & Copper Tools (Lv 1)',
        detail: 'Unlocks crafting Furnace, smelting Charcoal & Copper Bars, and forging Copper Tool Upgrades (Lv 1) at the Blacksmith.',
        unlocksItems: ['furnace', 'coal', 'copper_bar'],
        unlocksToolTier: 1,
    },
    {
        id: 'marksman_basics',
        branch: 'ranger',
        col: 4,
        row: 1,
        shape: 'circle',
        tier: 2,
        name: "Hunter's Aim",
        cost: 1,
        requires: ['sword_mastery', 'wilds_ranch'],
        icon: 'bow',
        summary: 'Bow, Arrows · +20% Arrow Speed · -25% Energy',
        detail: 'Unlocks crafting & shooting the Bow and Arrows. Arrows fly 20% faster and cost 25% less energy.',
        unlocksItems: ['bow', 'arrow'],
    },
    {
        id: 'farm_kitchen',
        branch: 'ranger',
        col: 6,
        row: 1,
        shape: 'circle',
        tier: 2,
        name: 'Irrigation & Kitchen',
        cost: 1,
        requires: ['wilds_ranch'],
        icon: 'sprinkler',
        summary: 'Sprinkler & 6 Homestyle Cooked Dishes',
        detail: 'Unlocks Sprinkler and 6 Homestyle Dishes (Tomato Omelette, Fish Soup, Grilled Catfish, Vegetable Stew, Boar Stew, Orchard Pie).',
        unlocksItems: ['sprinkler', 'tomato_omelette', 'fish_soup', 'grilled_catfish', 'vegetable_stew', 'boar_stew', 'orchard_pie'],
    },

    // ================= ROW 2 =================
    {
        id: 'explorer_gear',
        branch: 'artificer',
        col: 1,
        row: 2,
        shape: 'circle',
        tier: 3,
        name: 'Explorer Gear',
        cost: 1,
        requires: ['stone_builder', 'copper_smelting'],
        icon: 'lantern',
        summary: 'Lantern, Leather Boots & Glow Ring',
        detail: 'Unlocks crafting Lantern and equipping Leather Boots (+3 DEF, +8% SPD) & Glow Ring (+2 DEF, Light).',
        unlocksItems: ['lantern', 'leather_boots', 'glow_ring'],
    },
    {
        id: 'whirlwind_slash',
        branch: 'blade',
        col: 3,
        row: 2,
        shape: 'square',
        tier: 3,
        name: 'Whirlwind Cleave',
        cost: 1,
        requires: ['sword_mastery', 'copper_smelting'],
        icon: 'iron_sword',
        summary: 'Active [V]: 360° Spin Slash (1.6x DMG)',
        detail: 'Unlocks Active Skill [V]: unleash a 360° spin slash hitting all nearby foes for 1.6x damage + knockback (8s CD).',
        active: { id: 'whirlwind_slash', label: 'Whirlwind', cooldownMs: 8000, energyCost: 12 },
    },
    {
        id: 'twin_volley',
        branch: 'ranger',
        col: 4,
        row: 2,
        shape: 'square',
        tier: 3,
        name: 'Twin Volley',
        cost: 1,
        requires: ['marksman_basics'],
        icon: 'arrow',
        summary: 'Active [V]: 3-Arrow Fan Spread (1 Arrow)',
        detail: 'Unlocks Active Skill [V]: fire a 3-arrow fan spread (-15°/0°/+15°) consuming only 1 arrow (7s CD).',
        active: { id: 'twin_volley', label: 'Volley', cooldownMs: 7000, energyCost: 10 },
    },
    {
        id: 'artisan_craft',
        branch: 'ranger',
        col: 6,
        row: 2,
        shape: 'circle',
        tier: 3,
        name: 'Artisan Rancher',
        cost: 1,
        requires: ['farm_kitchen'],
        icon: 'cheese_press',
        summary: 'Cheese Press, Artisan Cheese, Loom & Fine Cloth',
        detail: 'Unlocks crafting & operating the Cheese Press (Cheese) and Spinning Loom (Fine Cloth).',
        unlocksItems: ['cheese_press', 'cheese', 'loom', 'cloth'],
    },

    // ================= ROW 3 =================
    {
        id: 'warden_craft',
        branch: 'artificer',
        col: 0,
        row: 3,
        shape: 'square',
        tier: 4,
        name: 'Field Engineer',
        cost: 1,
        requires: ['stone_builder', 'explorer_gear'],
        icon: 'spike_barricade',
        summary: 'Spike Barricade, Quality Sprinkler · +4 DEF',
        detail: 'Unlocks Spike Barricades and 8-tile Quality Sprinklers. Grants +4 permanent Defense.',
        unlocksItems: ['spike_barricade', 'quality_sprinkler'],
    },
    {
        id: 'iron_forging',
        branch: 'blade',
        col: 2,
        row: 3,
        shape: 'square',
        tier: 4,
        name: 'Iron Forging',
        cost: 1,
        requires: ['copper_smelting', 'explorer_gear', 'whirlwind_slash'],
        icon: 'iron_bar',
        summary: 'Iron Bar, Iron Sword, Hard/Iron Fences & Iron Tools',
        detail: 'Unlocks smelting Iron Bars, crafting Iron Sword, Hardwood & Iron Fences, and Iron Tool Upgrades (Lv 2).',
        unlocksItems: ['iron_bar', 'iron_sword', 'hard_fence', 'iron_fence'],
        unlocksToolTier: 2,
    },
    {
        id: 'inner_focus',
        branch: 'blade',
        col: 3,
        row: 3,
        shape: 'octagon',
        tier: 4,
        name: 'Inner Focus',
        cost: 1,
        requires: ['explorer_gear', 'whirlwind_slash', 'twin_volley'],
        icon: 'honey',
        summary: 'Awaken Buff [B] Inner Focus: +15% ATK · +12% Move Speed',
        detail: 'Awakens Power Release [B]: unleash a golden spirit pulse granting +15% Attack and +12% Move Speed for 6s (18s CD).',
        buffSkill: 'focus_aura',
    },
    {
        id: 'alchemy_basics',
        branch: 'ranger',
        col: 5,
        row: 3,
        shape: 'square',
        tier: 4,
        name: 'Alchemy Basics',
        cost: 1,
        requires: ['farm_kitchen', 'artisan_craft', 'twin_volley'],
        icon: 'cauldron',
        summary: 'Alchemy Cauldron, Health, Stamina & Antidote Potions',
        detail: 'Unlocks crafting the Alchemy Cauldron and brewing Health Potions, Stamina Tonics, and Antidotes.',
        unlocksItems: ['cauldron', 'health_potion', 'stamina_tonic', 'antidote'],
    },

    // ================= ROW 4 =================
    {
        id: 'aegis_pulse',
        branch: 'artificer',
        col: 1,
        row: 4,
        shape: 'square',
        tier: 5,
        name: 'Aegis Pulse',
        cost: 1,
        requires: ['warden_craft', 'iron_forging'],
        icon: 'glow_ring',
        summary: 'Active [V]: Knockback Shield Ring + Ironbark (5s)',
        detail: 'Unlocks Active Skill [V]: emit a protective shockwave shoving all foes back and granting Ironbark Shield for 5s (10s CD).',
        active: { id: 'aegis_pulse', label: 'Aegis', cooldownMs: 10000, energyCost: 12 },
    },
    {
        id: 'armor_smith',
        branch: 'blade',
        col: 3,
        row: 4,
        shape: 'circle',
        tier: 5,
        name: 'Heavy Armorsmith',
        cost: 1,
        requires: ['iron_forging', 'inner_focus'],
        icon: 'iron_greaves',
        summary: 'Iron Greaves · +4 Permanent Defense',
        detail: 'Unlocks crafting & wearing Iron Greaves (+7 DEF, +5% SPD) and grants +4 permanent Defense.',
        unlocksItems: ['iron_greaves'],
    },
    {
        id: 'elixir_gourmet',
        branch: 'ranger',
        col: 5,
        row: 4,
        shape: 'circle',
        tier: 5,
        name: 'Elixirs & Gourmet',
        cost: 1,
        requires: ['alchemy_basics', 'artisan_craft'],
        icon: 'royal_feast',
        summary: 'Swiftness/Ironbark Elixirs & 5 Gourmet Feasts',
        detail: 'Unlocks brewing Swiftness & Ironbark Elixirs plus 5 Gourmet Feasts (Pumpkin Custard, Seafood Platter, Lobster Bisque, Cheese Tart, Royal Feast).',
        unlocksItems: [
            'swiftness_elixir',
            'ironbark_draught',
            'pumpkin_custard',
            'seafood_platter',
            'lobster_bisque',
            'golden_cheese_tart',
            'royal_feast',
        ],
    },

    // ================= ROW 5: 3 OCTAGONAL POWER BUFFS [B] =================
    {
        id: 'siege_architect',
        branch: 'artificer',
        col: 1,
        row: 5,
        shape: 'octagon',
        tier: 6,
        name: 'Solar Artificer',
        cost: 1,
        requires: ['aegis_pulse', 'armor_smith'],
        icon: 'watchtower',
        summary: 'Buff [B] Solar Aegis · Watchtower, Gold Bar & Gold Tools',
        detail: 'Unlocks Watchtower, smelting Gold Bars, Gold Tool Upgrades (Lv 3), +30% Tower fire rate, +50% Spike DMG, and [B] Solar Aegis (+12 DEF, Radiant Shock Aura).',
        unlocksItems: ['watchtower', 'gold_bar'],
        unlocksToolTier: 3,
        buffSkill: 'solar_aegis',
    },
    {
        id: 'iridium_edge',
        branch: 'blade',
        col: 3,
        row: 5,
        shape: 'octagon',
        tier: 6,
        name: 'Crimson Berserker',
        cost: 1,
        requires: ['iron_forging', 'armor_smith'],
        icon: 'iridium_sword',
        summary: 'Buff [B] Crimson Berserk · 3-Hit Combo Shockwave',
        detail: 'Your 3-Hit Sword Finisher fires a piercing shockwave (+28px) and unlocks [B] Crimson Berserk (+40% ATK, +25% Swing Speed, Fire Shockwave).',
        buffSkill: 'crimson_berserk',
    },
    {
        id: 'shadow_step',
        branch: 'ranger',
        col: 5,
        row: 5,
        shape: 'octagon',
        tier: 6,
        name: 'Tempest Strider',
        cost: 1,
        requires: ['twin_volley', 'elixir_gourmet'],
        icon: 'ocean_striders',
        summary: 'Buff [B] Tempest Focus · Ocean Striders & Pearl Ring',
        detail: 'Unlocks Ocean Striders, Pearl Luck Ring, +25% dodge distance, piercing counter arrows, and [B] Tempest Focus (+35% Crit, Wind Bolt).',
        unlocksItems: ['ocean_striders', 'lucky_pearl_ring'],
        buffSkill: 'tempest_focus',
    },

    // ================= ROW 6: ENDGAME METALLURGY & JEWELRY =================
    {
        id: 'iridium_smelting',
        branch: 'blade',
        col: 2,
        row: 6,
        shape: 'circle',
        tier: 7,
        name: 'Iridium Forging',
        cost: 1,
        requires: ['siege_architect', 'iridium_edge'],
        icon: 'iridium_bar',
        summary: 'Iridium Bar & Legendary Iridium Sword (52 DMG)',
        detail: 'Unlocks smelting abyssal Iridium Bars and forging the legendary Iridium Sword.',
        unlocksItems: ['iridium_bar', 'iridium_sword'],
    },
    {
        id: 'arcane_jeweler',
        branch: 'artificer',
        col: 4,
        row: 6,
        shape: 'circle',
        tier: 7,
        name: 'Arcane Masterwork',
        cost: 1,
        requires: ['iridium_edge', 'shadow_step'],
        icon: 'iridium_band',
        summary: 'Iridium Band Ring & Greater Elixir',
        detail: 'Unlocks crafting the Iridium Band (+20% ATK, +10% Luck, Glow) and brewing Greater Elixir (Full HP/EN + Cure).',
        unlocksItems: ['iridium_band', 'greater_elixir'],
    },

    // ================= ROW 7: 3 APEX KEYSTONES =================
    {
        id: 'arcane_alchemist',
        branch: 'artificer',
        col: 1,
        row: 7,
        shape: 'octagon',
        tier: 8,
        name: 'Grand Alchemist',
        cost: 2,
        requires: ['siege_architect', 'iridium_smelting'],
        icon: 'greater_elixir',
        summary: 'Keystone: Potions +35%/+50% · -1 Swing · Solar Regen',
        detail: 'Potions restore +35% more HP/EN and last +50% longer, gathering takes 1 fewer swing, and [B] Solar Aegis grants +5 HP/s & cures Poison.',
    },
    {
        id: 'crimson_vanguard',
        branch: 'blade',
        col: 3,
        row: 7,
        shape: 'octagon',
        tier: 8,
        name: 'Bloodsteel Executioner',
        cost: 2,
        requires: ['iridium_smelting', 'arcane_jeweler'],
        icon: 'goblin_banner',
        summary: 'Keystone: Crit/Kill +8 HP, -2.5s [V] & +2.5s Berserk',
        detail: 'Crit or kill heals +8 HP and cuts [V] CD by 2.5s. Kills during [B] Crimson Berserk extend its aura by +2.5s (up to +5s).',
    },
    {
        id: 'deadeye_focus',
        branch: 'ranger',
        col: 5,
        row: 7,
        shape: 'octagon',
        tier: 8,
        name: 'Eagle Deadeye',
        cost: 2,
        requires: ['arcane_jeweler', 'shadow_step'],
        icon: 'diamond',
        summary: 'Keystone: +25% Crit, 35% Free Arrow & Tempest -2s [V]',
        detail: '+25% Crit with Bow & Spear, 35% chance to keep arrows, and Crits during [B] Tempest Focus reduce [V] cooldown by 2s.',
    },
];

export const SKILL_BY_ID: Record<SkillId, SkillNodeDef> = Object.fromEntries(
    SKILL_NODES.map(n => [n.id, n])
) as Record<SkillId, SkillNodeDef>;

/** Map from itemId -> SkillId required to craft, use, equip, or place that item. */
export const ITEM_SKILL_GATE: Record<string, SkillId> = {};
for (const node of SKILL_NODES)
{
    for (const itemId of node.unlocksItems ?? [])
    {
        ITEM_SKILL_GATE[itemId] = node.id;
    }
}

/** Skill required to forge each Tool Upgrade Tier (1 = Copper, 2 = Iron, 3 = Gold) at Thong's Blacksmith. */
export const TOOL_TIER_SKILL_ID: Record<1 | 2 | 3, SkillId> = {
    1: 'copper_smelting',
    2: 'iron_forging',
    3: 'siege_architect',
};

/** Backwards-compatible alias for Gold-tier tool skill. */
export const GOLD_TOOL_SKILL_ID: SkillId = TOOL_TIER_SKILL_ID[3];

export function nodesInBranch (branch: SkillBranchId): SkillNodeDef[]
{
    return SKILL_NODES.filter(n => n.branch === branch).sort((a, b) => a.row - b.row || a.col - b.col);
}

/** Collect every ancestor prerequisite node of `id` in the DAG (used to illuminate unlock paths on hover). */
export function upstreamNodes (id: SkillId): Set<SkillId>
{
    const visited = new Set<SkillId>();
    const stack: SkillId[] = [...SKILL_BY_ID[id].requires];
    while (stack.length > 0)
    {
        const cur = stack.pop()!;
        if (visited.has(cur)) { continue; }
        visited.add(cur);
        for (const p of SKILL_BY_ID[cur].requires)
        {
            if (!visited.has(p)) { stack.push(p); }
        }
    }
    return visited;
}
