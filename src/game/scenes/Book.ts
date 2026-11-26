import { TintModes } from 'phaser';
import { SceneKey, TextureKey } from '../config';
import { COLLECTIBLES, COLLECTION_REWARD } from '../items/collectibles';
import { getItem } from '../items/items';
import { collection } from '../state/collection';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 660;
const CARD = { width: 306, height: 92, gap: 12 };

/** The collection book (J): a card for each thing there is to catch. */
export class Book extends Overlay
{
    constructor ()
    {
        super(SceneKey.Book);
    }

    create ()
    {
        const rows = Math.ceil(COLLECTIBLES.length / 2);
        const height = 120 + rows * (CARD.height + CARD.gap);
        const { left, top } = this.panel('COLLECTION', WIDTH, height);

        this.add.text(left + WIDTH - 60, top + 18, `${collection.found} / ${COLLECTIBLES.length}`, { ...OVERLAY_TEXT, fontSize: 18 })
            .setOrigin(1, 0);

        COLLECTIBLES.forEach(({ item, hint }, i) =>
        {
            const x = left + 18 + (i % 2) * (CARD.width + CARD.gap);
            const y = top + 58 + Math.floor(i / 2) * (CARD.height + CARD.gap);
            const entry = collection.entry(item);

            this.add.rectangle(x, y, CARD.width, CARD.height, entry ? 0x232738 : 0x1a1d29).setOrigin(0)
                .setStrokeStyle(1, entry ? 0x8a6d1f : 0x3a4058);

            const icon = this.add.image(x + 42, y + CARD.height / 2, TextureKey.Items, item).setScale(4);
            if (!entry) { icon.setTint(0x05060a).setTintMode(TintModes.FILL); } // only its shape

            this.add.text(x + 84, y + 14, entry ? getItem(item)!.name : '???', {
                ...OVERLAY_TEXT, fontSize: 18, color: entry ? '#ffffff' : '#6c7290'
            });
            const detail = entry ? `Caught: ${entry.count}\nFirst on day ${entry.firstDay}` : hint;
            this.add.text(x + 84, y + 42, detail, {
                ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8', wordWrap: { width: CARD.width - 94 }
            });
        });

        const reward = collection.isComplete
            ? 'Complete! The reward has been paid.'
            : `Catch one of each for ${COLLECTION_REWARD}g`;
        this.add.text(left + WIDTH / 2, top + height - 38, reward, {
            ...OVERLAY_TEXT, fontSize: 15, color: collection.isComplete ? '#7dff7d' : '#ffe066'
        }).setOrigin(0.5);
        this.add.text(left + WIDTH / 2, top + height - 16, 'ESC / J: close', { ...OVERLAY_TEXT, fontSize: 13, color: '#9aa0b8' })
            .setOrigin(0.5);

        this.closeOnKey('j');
    }
}
