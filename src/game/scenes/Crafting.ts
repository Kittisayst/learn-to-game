import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { ALCHEMY } from '../items/alchemy';
import { CHEESE_RECIPES, LOOM_RECIPES } from '../items/artisan';
import { COOKING } from '../items/cooking';
import { getItem } from '../items/items';
import { canAfford, countMaterial, craft, nearbyChests, RECIPES, type Recipe } from '../items/recipes';
import { SMELTING } from '../items/smelting';
import { XP } from '../items/xp';
import type { Container } from '../state/containers';
import { growth } from '../state/growth';
import { skills } from '../state/skills';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 640;
const ROW = 62;
/** Recipes shown at once. */
const PAGE = 6;

export interface CraftingData
{
    cooking?: boolean;
    furnace?: boolean;
    cauldron?: boolean;
    cheesePress?: boolean;
    loom?: boolean;
    /** Set when opened from a placed workbench: pulls materials from adjacent chests too. */
    workbench?: { map: string; x: number; y: number };
}

/**
 * Crafting screen (C), workbench (pulls from nearby chests), campfire cooking (`cooking`),
 * furnace smelting (`furnace`), alchemy cauldron (`cauldron`), cheese press (`cheesePress`), and loom (`loom`).
 * Click the button, or press the recipe's number.
 */
export class Crafting extends Overlay
{
    private rows: { recipe: Recipe; icon: GameObjects.Image; needs: GameObjects.Text[]; button: GameObjects.Text }[] = [];
    private message: GameObjects.Text;
    private page = 0;
    private cooking = false;
    private furnace = false;
    private cauldron = false;
    private cheesePress = false;
    private loom = false;
    private workbench = false;
    private extras: Container[] = [];
    private list: GameObjects.Container;
    private help: GameObjects.Text;
    private left = 0;
    private top = 0;

    constructor ()
    {
        super(SceneKey.Crafting);
    }

    init (data?: CraftingData)
    {
        this.cooking = data?.cooking === true;
        this.furnace = data?.furnace === true;
        this.cauldron = data?.cauldron === true;
        this.cheesePress = data?.cheesePress === true;
        this.loom = data?.loom === true;
        this.workbench = !!data?.workbench;
        this.extras = data?.workbench ? nearbyChests(data.workbench.map, data.workbench.x, data.workbench.y) : [];
    }

    create ()
    {
        const height = 130 + PAGE * ROW;
        const station = this.cooking || this.furnace || this.cauldron || this.cheesePress || this.loom || this.workbench;
        const heading = this.cooking ? 'COOKING'
            : this.furnace ? 'FURNACE'
            : this.cauldron ? 'ALCHEMY'
            : this.cheesePress ? 'CHEESE PRESS'
            : this.loom ? 'SPINNING LOOM'
            : this.workbench ? 'WORKBENCH'
            : 'CRAFTING';
        const { left, top } = this.panel(heading, WIDTH, height, { tabs: !station });
        this.left = left;
        this.top = top;

        if (this.workbench)
        {
            const n = this.extras.length;
            const note = n > 0
                ? `${n} nearby ${n === 1 ? 'chest' : 'chests'} linked`
                : 'Place chests beside it to share materials';
            this.add.text(left + 175, top + 20, note, { ...OVERLAY_TEXT, fontSize: 13, color: n > 0 ? '#7dff7d' : '#9aa0b8' });
        }

        this.button(left + WIDTH - 110, top + 28, '<', () => this.show(this.page - 1));
        this.button(left + WIDTH - 72, top + 28, '>', () => this.show(this.page + 1));
        this.list = this.add.container();
        this.message = this.add.text(GAME_WIDTH / 2, top + height - 46, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.help = this.add.text(GAME_WIDTH / 2, top + height - 20, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' })
            .setOrigin(0.5);

        this.closeOnKey(station ? 'e' : 'c');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            {
                this.show(this.page + (event.key === 'ArrowLeft' ? -1 : 1));
                return;
            }
            const row = this.rows[Number(event.key) - 1];
            if (row) { this.craftOne(row.recipe); }
        });

        this.show(0);
    }

    private show (page: number)
    {
        const recipes = this.cooking ? COOKING
            : this.furnace ? SMELTING
            : this.cauldron ? ALCHEMY
            : this.cheesePress ? CHEESE_RECIPES
            : this.loom ? LOOM_RECIPES
            : RECIPES;
        const pages = Math.ceil(recipes.length / PAGE);
        this.page = (page + pages) % pages;
        this.list.removeAll(true);
        this.message.setText('');

        const { left, top } = this;
        const actionLabel = this.cooking ? 'Cook' : this.furnace ? 'Smelt' : 'Craft';
        this.rows = recipes.slice(this.page * PAGE, (this.page + 1) * PAGE).map((recipe, i) =>
        {
            const item = getItem(recipe.item)!;
            const y = top + 58 + i * ROW;
            const makes = recipe.makes > 1 ? ` ×${recipe.makes}` : '';
            const req = skills.requiredSkillFor(item.id);
            const locked = !!req && !skills.has(req.id);

            const icon = this.add.image(left + 40, y + 24, TextureKey.Items, item.id).setScale(2);
            const name = this.add.text(left + 70, y + 4, `${i + 1}. ${item.name}${makes}${locked ? '  🔒' : ''}`, {
                ...OVERLAY_TEXT, fontSize: 17, color: locked ? '#b8b2a6' : '#fff6e8',
            });
            const baseLine = this.cooking
                ? `+${item.energy} energy    sells ${item.sellPrice}g`
                : this.furnace
                    ? `${recipe.about ?? ''}    sells ${item.sellPrice}g`
                    : `${recipe.about ?? ''}`;
            const line = locked ? `🔒 Req Skill: ${req.name} ([K])` : baseLine;
            const about = this.add.text(left + 70, y + 27, line, {
                ...OVERLAY_TEXT, fontSize: 13, color: locked ? '#ff9e8a' : '#9aa0b8',
            });
            const needs = Object.keys(recipe.needs).map((_, n) =>
                this.add.text(left + 400, y + 4 + n * 17, '', { ...OVERLAY_TEXT, fontSize: 13 }));
            const button = this.button(left + WIDTH - 56, y + 24, locked ? 'Locked' : actionLabel, () => this.craftOne(recipe));
            this.list.add([icon, name, about, ...needs, button]);

            return { recipe, icon, needs, button };
        });

        const [verb, key] = this.cooking ? ['cook', 'E'] : this.furnace ? ['smelt', 'E'] : this.workbench ? ['craft', 'E'] : ['craft', 'C'];
        this.help.setText(`1-${this.rows.length}: ${verb}    Arrows: page ${this.page + 1}/${pages}    K: skills    ESC / ${key}: close`);
        this.refresh();
    }

    private craftOne (recipe: Recipe)
    {
        const gate = skills.gateReason(recipe.item);
        if (gate)
        {
            sfx.play('deny');
            this.message.setText(gate).setColor('#ff6b6b');
            return;
        }
        const result = craft(recipe, this.extras);
        if (result.ok && this.cooking) { growth.gain(XP.cook); }
        if (result.ok && this.furnace) { growth.gain(XP.smelt); }
        sfx.play(!result.ok ? 'deny' : this.cooking || this.furnace ? 'sizzle' : 'chop');
        const done = this.cooking
            ? `Cooked ${getItem(recipe.item)!.name}!`
            : this.furnace
                ? `Smelted ${getItem(recipe.item)!.name}!`
                : result.message;
        this.message.setText(result.ok ? done : result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        for (const row of this.rows)
        {
            const locked = !skills.canUseItem(row.recipe.item);
            row.icon.setAlpha(locked ? 0.45 : 1);
            if (locked) { row.icon.setTint(0x888b99); }
            else { row.icon.clearTint(); }
            Object.entries(row.recipe.needs).forEach(([id, count], n) =>
            {
                const have = countMaterial(id, this.extras);
                row.needs[n].setText(`${getItem(id)!.name}  ${have}/${count}`).setColor(have >= count ? '#7dff7d' : '#ff8a8a');
            });
            row.button.setAlpha(!locked && canAfford(row.recipe, this.extras) ? 1 : 0.35);
        }
    }
}
