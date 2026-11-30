// The HUD's share of growing: compact warm Stardew-style wooden level badge & XP bar in top-left,
// "+XP" floating text over the player, and the level-up banner.
import { GameObjects, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH } from '../config';
import { growth } from '../state/growth';
import { progress } from '../state/progress';

const STYLE = { fontFamily: 'Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3 };
const X = 12;
const Y = 12;
const BAR = { x: X + 56, y: Y + 8, width: 136, height: 16 };

export class ProgressHud
{
    private readonly graphics: GameObjects.Graphics;
    private readonly level: GameObjects.Text;
    private readonly amount: GameObjects.Text;
    /** Experience gained since the last frame: many small gains show as one number. */
    private gained = 0;
    private levelled = false;

    /** `above`: where on the screen the player's head is. */
    constructor (private readonly scene: Scene, private readonly above: () => { x: number; y: number })
    {
        this.graphics = scene.add.graphics();
        this.level = scene.add.text(X + 25, Y + 16, '', { fontFamily: 'Arial', fontSize: 14, fontStyle: 'bold', color: '#4a220c' }).setOrigin(0.5);
        this.amount = scene.add.text(BAR.x + BAR.width / 2, BAR.y + BAR.height / 2, '', { ...STYLE, fontSize: 11, strokeThickness: 2 }).setOrigin(0.5);

        const unsubscribe = progress.subscribe(() => this.draw());
        const unsubscribeGains = growth.subscribe(({ xp, levels }) =>
        {
            this.gained += xp;
            this.levelled ||= levels > 0;
        });
        scene.events.once('shutdown', () => { unsubscribe(); unsubscribeGains(); });
        this.draw();
    }

    update ()
    {
        if (this.gained > 0) { this.float(`+${this.gained} XP`); }
        if (this.levelled) { this.celebrate(); }
        this.gained = 0;
        this.levelled = false;
    }

    private draw ()
    {
        const next = progress.next;
        const part = next === null ? 1 : progress.into / next;

        const g = this.graphics.clear();
        // Warm wooden Lv badge
        g.fillStyle(0x5a2f12, 1).fillRoundedRect(X - 2, Y - 2, 54, 36, 8);
        g.fillStyle(0xd99248, 1).fillRoundedRect(X, Y, 50, 32, 6);
        g.fillStyle(0xf8d8a2, 1).fillRoundedRect(X + 3, Y + 3, 44, 26, 4);

        // Warm wooden XP tube
        g.fillStyle(0x5a2f12, 1).fillRoundedRect(BAR.x - 2, BAR.y - 2, BAR.width + 4, BAR.height + 4, 6);
        g.fillStyle(0x3a2010, 0.92).fillRoundedRect(BAR.x, BAR.y, BAR.width, BAR.height, 4);
        if (part > 0)
        {
            g.fillStyle(0x56b4e9, 1).fillRoundedRect(BAR.x + 2, BAR.y + 2, Math.max(4, (BAR.width - 4) * part), BAR.height - 4, 3);
            g.fillStyle(0xa6e1ff, 0.5).fillRect(BAR.x + 3, BAR.y + 3, Math.max(2, (BAR.width - 6) * part), 3);
        }

        this.level.setText(`Lv ${progress.level}`);
        this.amount.setText(next === null ? 'MAX' : `${progress.into} / ${next}`);
    }

    /** A number rising from the player's head, or from `at`. */
    float (text: string, color = '#a0dcff', at = this.above())
    {
        const { x, y } = at;
        const label = this.scene.add.text(x, y, text, { ...STYLE, fontSize: 15, color }).setOrigin(0.5);
        this.scene.tweens.add({ targets: label, y: y - 26, alpha: 0, duration: 1100, ease: 'Sine.easeIn', onComplete: () => label.destroy() });
    }

    private celebrate ()
    {
        sfx.play('levelup');
        const banner = this.scene.add.text(GAME_WIDTH / 2, 130, `LEVEL ${progress.level}!\n+1 Stat (P)  ·  +1 Skill Point (K)`, {
            ...STYLE, fontSize: 24, color: '#ffe066', align: 'center', strokeThickness: 5,
        }).setOrigin(0.5).setScale(0.4);

        this.scene.tweens.chain({
            targets: banner,
            tweens: [
                { scale: 1, duration: 260, ease: 'Back.easeOut' },
                { alpha: 0, y: 105, duration: 500, delay: 1800 },
            ],
            onComplete: () => banner.destroy(),
        });
    }
}
