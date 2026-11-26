import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { canAfford, craft, RECIPES, type Recipe } from '../items/recipes';
import { hotbar } from '../state/hotbar';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 640;
const ROW = 62;

/** Crafting screen (C). Click Craft, or press the recipe's number. */
export class Crafting extends Overlay
{
    private rows: { recipe: Recipe; needs: GameObjects.Text[]; button: GameObjects.Text }[] = [];
    private message: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Crafting);
    }

    create ()
    {
        const height = 130 + RECIPES.length * ROW;
        const { left, top } = this.panel('CRAFTING', WIDTH, height);

        this.rows = RECIPES.map((recipe, i) =>
        {
            const item = getItem(recipe.item)!;
            const y = top + 58 + i * ROW;
            const makes = recipe.makes > 1 ? ` ×${recipe.makes}` : '';

            this.add.image(left + 40, y + 24, TextureKey.Items, item.id).setScale(2);
            this.add.text(left + 70, y + 4, `${i + 1}. ${item.name}${makes}`, { ...OVERLAY_TEXT, fontSize: 17 });
            this.add.text(left + 70, y + 27, recipe.about, { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' });

            const needs = Object.keys(recipe.needs).map((_, n) =>
                this.add.text(left + 400, y + 4 + n * 17, '', { ...OVERLAY_TEXT, fontSize: 13 }));

            return { recipe, needs, button: this.button(left + WIDTH - 56, y + 24, 'Craft', () => this.craftOne(recipe)) };
        });

        this.message = this.add.text(GAME_WIDTH / 2, top + height - 46, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, top + height - 20, `1-${RECIPES.length}: craft    ESC / C: close`, {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8'
        }).setOrigin(0.5);

        this.closeOnKey('c');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            const recipe = RECIPES[Number(event.key) - 1];
            if (recipe && !event.repeat) { this.craftOne(recipe); }
        });

        this.refresh();
    }

    private craftOne (recipe: Recipe)
    {
        const result = craft(recipe);
        sfx.play(result.ok ? 'chop' : 'deny');
        this.message.setText(result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        for (const row of this.rows)
        {
            Object.entries(row.recipe.needs).forEach(([id, count], n) =>
            {
                const have = hotbar.count(id);
                row.needs[n].setText(`${getItem(id)!.name}  ${have}/${count}`).setColor(have >= count ? '#7dff7d' : '#ff8a8a');
            });
            row.button.setAlpha(canAfford(row.recipe) ? 1 : 0.45);
        }
    }
}
