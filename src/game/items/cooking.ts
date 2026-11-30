// What a campfire can cook. Pure data (no Phaser); made with `craft` from recipes.ts.
// A dish must give more energy and fetch more money than its ingredients eaten or sold raw (checked by tests).
import type { Recipe } from './recipes.ts';

export const COOKING: Recipe[] = [
    { item: 'grilled_fish', makes: 1, needs: { carp: 1 } },
    { item: 'fried_egg', makes: 1, needs: { egg: 1 } },
    { item: 'baked_potato', makes: 1, needs: { potato: 1 } },
    { item: 'tomato_omelette', makes: 1, needs: { egg: 1, tomato: 1 } },
    { item: 'fish_soup', makes: 1, needs: { perch: 1, tomato: 1 } },
    { item: 'grilled_catfish', makes: 1, needs: { catfish: 1, turnip: 1 } },
    { item: 'vegetable_stew', makes: 1, needs: { turnip: 1, potato: 1, tomato: 1 } },
    { item: 'pumpkin_custard', makes: 1, needs: { pumpkin: 1, large_egg: 1 } },
    { item: 'grilled_boar', makes: 1, needs: { boar_meat: 1 } },
    { item: 'boar_stew', makes: 1, needs: { boar_meat: 1, potato: 1, tomato: 1 } },
    { item: 'seafood_platter', makes: 1, needs: { snapper: 1, tuna: 1 } },
    { item: 'lobster_bisque', makes: 1, needs: { lobster: 1, milk: 1 } },
    { item: 'golden_cheese_tart', makes: 1, needs: { cheese: 1, egg: 1, honey: 1 } },
    { item: 'royal_feast', makes: 1, needs: { boar_meat: 1, lobster: 1, cheese: 1 } },
    { item: 'orchard_pie', makes: 1, needs: { apple: 1, orange: 1 } },
];
