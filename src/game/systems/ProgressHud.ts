// Floating HUD numbers ("+XP", "-HP", "Dodge!") and the Level-Up celebration banner.
// The top-left Level / HP / XP / EN status gauge is rendered event-driven in scenes/UI.ts.
import { Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH } from '../config';
import { growth } from '../state/growth';
import { progress } from '../state/progress';

const STYLE = { fontFamily: 'Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3 };

export class ProgressHud
{
    /** Experience gained since the last frame: many small gains show as one number. */
    private gained = 0;
    private levelled = false;

    /** `above`: where on the screen the player's head is. */
    constructor (private readonly scene: Scene, private readonly above: () => { x: number; y: number })
    {
        const unsubscribeGains = growth.subscribe(({ xp, levels }) =>
        {
            this.gained += xp;
            this.levelled ||= levels > 0;
        });
        scene.events.once('shutdown', () => unsubscribeGains());
    }

    update ()
    {
        if (this.gained > 0) { this.float(`+${this.gained} XP`); }
        if (this.levelled) { this.celebrate(); }
        this.gained = 0;
        this.levelled = false;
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
