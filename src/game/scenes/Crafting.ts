import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { COOKING } from '../items/cooking';
import { getItem } from '../items/items';
import { canAfford, craft, RECIPES, type Recipe } from '../items/recipes';
import { XP } from '../items/xp';
import { growth } from '../state/growth';
import { hotbar } from '../state/hotbar';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 640;
const ROW = 62;
/** Recipes shown at once. */
const PAGE = 6;

/**
 * Crafting screen (C), and the cooking screen of a campfire (`cooking`): the same list with other recipes.
 * Click the button, or press the recipe's number.
 */
export class Crafting extends Overlay
{
    private rows: { recipe: Recipe; needs: GameObjects.Text[]; button: GameObjects.Text }[] = [];
    private message: GameObjects.Text;
    private page = 0;
    private cooking = false;
    private list: GameObjects.Container;
    private help: GameObjects.Text;
    private left = 0;
    private top = 0;

    constructor ()
    {
        super(SceneKey.Crafting);
    }

    init (data?: { cooking?: boolean })
    {
        this.cooking = data?.cooking === true;
    }

    create ()
    {
        const height = 130 + PAGE * ROW;
        const { left, top } = this.panel(this.cooking ? 'COOKING' : 'CRAFTING', WIDTH, height);
        this.left = left;
        this.top = top;

        this.button(left + WIDTH - 110, top + 28, '<', () => this.show(this.page - 1));
        this.button(left + WIDTH - 72, top + 28, '>', () => this.show(this.page + 1));
        this.list = this.add.container();
        this.message = this.add.text(GAME_WIDTH / 2, top + height - 46, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.help = this.add.text(GAME_WIDTH / 2, top + height - 20, '', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' })
            .setOrigin(0.5);

        this.closeOnKey(this.cooking ? 'e' : 'c');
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
        const recipes = this.cooking ? COOKING : RECIPES;
        const pages = Math.ceil(recipes.length / PAGE);
        this.page = (page + pages) % pages;
        this.list.removeAll(true);
        this.message.setText('');

        const { left, top } = this;
        this.rows = recipes.slice(this.page * PAGE, (this.page + 1) * PAGE).map((recipe, i) =>
        {
            const item = getItem(recipe.item)!;
            const y = top + 58 + i * ROW;
            const makes = recipe.makes > 1 ? ` ×${recipe.makes}` : '';

            const icon = this.add.image(left + 40, y + 24, TextureKey.Items, item.id).setScale(2);
            const name = this.add.text(left + 70, y + 4, `${i + 1}. ${item.name}${makes}`, { ...OVERLAY_TEXT, fontSize: 17 });
            const line = this.cooking ? `+${item.energy} energy    sells ${item.sellPrice}g` : recipe.about ?? '';
            const about = this.add.text(left + 70, y + 27, line, { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' });
            const needs = Object.keys(recipe.needs).map((_, n) =>
                this.add.text(left + 400, y + 4 + n * 17, '', { ...OVERLAY_TEXT, fontSize: 13 }));
            const button = this.button(left + WIDTH - 56, y + 24, this.cooking ? 'Cook' : 'Craft', () => this.craftOne(recipe));
            this.list.add([icon, name, about, ...needs, button]);

            return { recipe, needs, button };
        });

        const [verb, key] = this.cooking ? ['cook', 'E'] : ['craft', 'C'];
        this.help.setText(`1-${this.rows.length}: ${verb}    Arrows: page ${this.page + 1}/${pages}    ESC / ${key}: close`);
        this.refresh();
    }

    private craftOne (recipe: Recipe)
    {
        const result = craft(recipe);
        if (result.ok && this.cooking) { growth.gain(XP.cook); }
        sfx.play(!result.ok ? 'deny' : this.cooking ? 'sizzle' : 'chop');
        const done = this.cooking ? `Cooked ${getItem(recipe.item)!.name}!` : result.message;
        this.message.setText(result.ok ? done : result.message).setColor(result.ok ? '#7dff7d' : '#ff6b6b');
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
