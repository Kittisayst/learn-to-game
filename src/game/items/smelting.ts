// Furnace smelting recipes. Pure data (no Phaser) so Node can test them.
import type { Recipe } from './recipes.ts';

export const SMELTING: Recipe[] = [
    { item: 'copper_bar', makes: 1, needs: { copper_ore: 5, coal: 1 }, about: 'Refined copper ingot.' },
    { item: 'iron_bar',   makes: 1, needs: { iron_ore: 5,   coal: 1 }, about: 'Strong forged iron bar.' },
    { item: 'gold_bar',    makes: 1, needs: { gold_ore: 5,    coal: 1 }, about: 'Gleaming bar of pure gold.' },
    { item: 'iridium_bar', makes: 1, needs: { iridium_ore: 5, coal: 2 }, about: 'Ultra-dense violet abyssal metal.' },
    { item: 'coal',        makes: 1, needs: { wood: 8 },                 about: 'Charcoal burned from wood.' },
];
