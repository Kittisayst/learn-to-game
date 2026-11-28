// Alchemy cauldron recipes and potion effects. Pure data (no Phaser) so Node can test them.
import type { BuffKind } from '../state/buffs.ts';
import type { Recipe } from './recipes.ts';

export interface PotionEffect
{
    /** Instant HP restored. */
    heal?: number;
    /** Instant energy restored. */
    energy?: number;
    /** Restores both HP and energy to 100%. */
    full?: boolean;
    /** Immediately cures active poison. */
    curePoison?: boolean;
    /** Timed combat/exploration buff. */
    buff?: { kind: BuffKind; ms: number; label: string; color: string };
}

export const POTIONS: Record<string, PotionEffect> = {
    health_potion:    { heal: 60 },
    stamina_tonic:    { energy: 80 },
    antidote:         { curePoison: true, heal: 20 },
    swiftness_elixir: { buff: { kind: 'swift',    ms: 90_000, label: 'Swift',    color: '#74d6ff' } },
    ironbark_draught: { buff: { kind: 'ironbark', ms: 90_000, label: 'Ironbark', color: '#e6a855' } },
    greater_elixir:   { full: true, curePoison: true },
};

export const isPotion = (id: string): boolean => id in POTIONS;

export const ALCHEMY: Recipe[] = [
    { item: 'health_potion',    makes: 1, needs: { wild_herb: 2, wild_berry: 2 },                     about: 'Restores 60 HP immediately.' },
    { item: 'stamina_tonic',    makes: 1, needs: { wild_berry: 2, bird_egg: 1, honey: 1 },            about: 'Restores 80 Energy immediately.' },
    { item: 'antidote',         makes: 1, needs: { wild_herb: 2, slime_gel: 1 },                      about: 'Cures poison and restores 20 HP.' },
    { item: 'swiftness_elixir', makes: 1, needs: { bird_egg: 1, bat_wing: 1, wild_herb: 1 },          about: '+35% movement speed for 90s.' },
    { item: 'ironbark_draught', makes: 1, needs: { glow_mushroom: 2, red_mushroom: 1, slime_gel: 1 }, about: '+4 Defense for 90s.' },
    { item: 'greater_elixir',   makes: 1, needs: { moonflower: 1, glow_mushroom: 1, honey: 1 },       about: 'Full HP, full Energy & cures poison.' },
];
