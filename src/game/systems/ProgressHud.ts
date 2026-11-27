// The HUD's share of growing: the level badge and experience bar, "+XP" over the player and the level-up banner.
// Runs in the UI scene, whose camera is the screen's.
import { GameObjects, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH } from '../config';
import { growth } from '../state/growth';
import { progress } from '../state/progress';

const STYLE = { fontFamily: 'Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3 };
const X = 12;
const Y = 54;
const BAR = { x: X + 60, y: Y + 9, width: 170, height: 16 };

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
        this.level = scene.add.text(X + 26, Y + 17, '', { ...STYLE, fontSize: 16, color: '#e8c547' }).setOrigin(0.5);
        this.amount = scene.add.text(BAR.x + BAR.width / 2, BAR.y + BAR.height / 2, '', { ...STYLE, fontSize: 12 }).setOrigin(0.5);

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
        g.fillStyle(0x14161f, 0.85).fillRoundedRect(X, Y, 52, 34, 8);
        g.lineStyle(2, 0xe8c547).strokeRoundedRect(X, Y, 52, 34, 8);
        g.fillStyle(0x14161f, 0.85).fillRoundedRect(BAR.x, BAR.y, BAR.width, BAR.height, 4);
        g.lineStyle(1, 0x3a4058).strokeRoundedRect(BAR.x, BAR.y, BAR.width, BAR.height, 4);
        g.fillStyle(0x56b4e9).fillRect(BAR.x + 3, BAR.y + 3, (BAR.width - 6) * part, BAR.height - 6);

        this.level.setText(`Lv ${progress.level}`);
        this.amount.setText(next === null ? 'XP max' : `XP ${progress.into} / ${next}`);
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
        const banner = this.scene.add.text(GAME_WIDTH / 2, 130, `LEVEL ${progress.level}!\n+1 stat point (P)`, {
            ...STYLE, fontSize: 26, color: '#ffe066', align: 'center', strokeThickness: 5,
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
