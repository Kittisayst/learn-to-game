// Artisan machine recipes: Cheese Press (Milk -> Cheese) & Spinning Loom (Wool -> Cloth). Pure: no Phaser.
import type { Recipe } from './recipes.ts';

export const CHEESE_RECIPES: Recipe[] = [
    { item: 'cheese', makes: 1, needs: { milk: 1 }, about: 'Rich golden farmstead cheese (+65 EN, sells 240g).' },
];

export const LOOM_RECIPES: Recipe[] = [
    { item: 'cloth', makes: 1, needs: { wool: 1 }, about: 'Soft woven bolt of cloth (sells 320g).' },
];
