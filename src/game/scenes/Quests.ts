import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { clock } from '../state/clock';
import { hotbar } from '../state/hotbar';
import { quests, type DailyQuest } from '../state/quests';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 640;
const ROW = 78;

/** Village notice board: 3 daily requests for gold and XP. Click Deliver or press 1-3. */
export class Quests extends Overlay
{
    private rows: { quest: DailyQuest; need: GameObjects.Text; button: GameObjects.Text }[] = [];
    private message: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.Quests);
    }

    create ()
    {
        const list = quests.today(clock.day);
        const height = 140 + list.length * ROW;
        const { left, top } = this.panel(`NOTICE BOARD  —  DAY ${clock.day}`, WIDTH, height);

        this.rows = list.map((quest, i) =>
        {
            const item = getItem(quest.item)!;
            const y = top + 62 + i * ROW;

            this.add.image(left + 40, y + 28, TextureKey.Items, item.id).setScale(2);
            this.add.text(left + 72, y + 4, `${i + 1}. ${quest.title}`, { ...OVERLAY_TEXT, fontSize: 17 });
            this.add.text(left + 72, y + 27, `Posted by ${quest.poster}    ·    Reward: +${quest.gold}g, +${quest.xp} XP`, {
                ...OVERLAY_TEXT, fontSize: 13, color: '#ffe066',
            });
            const need = this.add.text(left + 72, y + 46, '', { ...OVERLAY_TEXT, fontSize: 13 });
            const button = this.button(left + WIDTH - 64, y + 28, 'Deliver', () => this.deliver(quest));

            return { quest, need, button };
        });

        this.message = this.add.text(GAME_WIDTH / 2, top + height - 46, '', { ...OVERLAY_TEXT, fontSize: 15 }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, top + height - 20, `1-${list.length}: deliver    ESC / E: close`, {
            ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8',
        }).setOrigin(0.5);

        this.closeOnKey('e');
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }
            const row = this.rows[Number(event.key) - 1];
            if (row) { this.deliver(row.quest); }
        });

        this.refresh();
    }

    private deliver (quest: DailyQuest)
    {
        const res = quests.turnIn(clock.day, quest);
        sfx.play(res.ok ? 'coin' : 'deny');
        this.message.setText(res.message).setColor(res.ok ? '#7dff7d' : '#ff6b6b');
        this.refresh();
    }

    private refresh ()
    {
        for (const { quest, need, button } of this.rows)
        {
            const done = quests.isDone(clock.day, quest.id);
            const have = hotbar.count(quest.item);
            const itemName = getItem(quest.item)!.name;

            if (done)
            {
                need.setText(`${itemName}: Delivered ✓`).setColor('#7dff7d');
                button.setText('Done').setAlpha(0.45);
            }
            else
            {
                need.setText(`Requires: ${itemName}  ${have}/${quest.count}`)
                    .setColor(have >= quest.count ? '#7dff7d' : '#ff8a8a');
                button.setText('Deliver').setAlpha(have >= quest.count ? 1 : 0.45);
            }
        }
    }
}
