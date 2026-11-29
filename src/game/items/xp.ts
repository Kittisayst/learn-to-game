// Experience for each kind of work (documented in docs/game/, which a test keeps in step). Pure data.
// Tilling, putting things down, buying and crafting give none: they could be repeated for nothing.

export const XP = {
    /** Per tile watered that was dry. */
    water: 1,
    /** By crop. */
    harvest: { turnip: 8, potato: 10, tomato: 12, pumpkin: 25 } as Record<string, number>,
    /** By the tile gathered (items/resources.ts). */
    gather: {
        tree_trunk: 12, rock: 5, rock_big: 12, bush: 2, bush_big: 6, tall_grass: 1, poison_grass: 1,
        copper_node: 10, coal_node: 8, iron_node: 15, gold_node: 22, iridium_node: 35,
        geode_node: 12, quartz_node: 10, gem_node: 24, diamond_node: 40,
    } as Record<string, number>,
    /** By fish; an old boot teaches nothing. */
    fish: { carp: 8, perch: 14, catfish: 22, snapper: 18, tuna: 26, lobster: 34 } as Record<string, number>,
    /** Per creature netted. */
    catch: 10,
    /** Per dish cooked. */
    cook: 10,
    /** Per bar smelted at a furnace. */
    smelt: 8,
    /** Per egg collected. */
    egg: 3,
    /** Per honey taken from a hive. */
    honey: 5,
};
