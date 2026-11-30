// The dodge roll on screen: the key, the move, the see-through body and its afterimages. When it is allowed and
// what it does to the player's velocity are in systems/Dodge.ts (pure, tested); this only drives them.
import type { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TextureKey } from '../config';
import type { Player } from '../entities/Player';
import { buffs } from '../state/buffs';
import { skills } from '../state/skills';
import * as roll from './Dodge';
import { burst } from './Effects';

/** Gap between afterimages (ms), and how see-through the body is while it cannot be hurt. */
const GHOST_MS = 45;
const SAFE_ALPHA = 0.55;
const DUST = [0xc8aa78, 0xb09164, 0xd9bf8f];

export interface DodgeHooks
{
    /** The way to go: where the movement keys point, else where the player faces. Not zero. */
    direction: () => { x: number; y: number };
    /** Can the player roll at all right now (no fade, bed or fishing line)? */
    allowed: () => boolean;
    /** Drop whatever was in progress (a queued walk, a swing, a net). */
    interrupt: () => void;
    /** Called once per roll when its safe stretch swallows an incoming blow. */
    onDodged?: () => void;
}

export class Dodging
{
    private readonly state = roll.createDodge();
    private lastGhost = 0;
    private rolling = false;
    /** The roll that already showed "Dodge!", so one roll shows it once. */
    private noted = -1;

    constructor (private readonly scene: Scene, private readonly player: Player, private readonly hooks: DodgeHooks)
    {
        // Made before Fishing, whose own Space handler runs after this one: a press that reels the line in is not a roll.
        scene.input.keyboard?.on('keydown-SPACE', (event: KeyboardEvent) =>
        {
            if (event.repeat || event.target instanceof HTMLInputElement || !this.hooks.allowed()) { return; }

            // A focused debug-panel button would be pressed again on key-up.
            if (document.activeElement instanceof HTMLButtonElement) { document.activeElement.blur(); }
            roll.press(this.state, this.scene.time.now);
        });
    }

    /** Cannot be hurt right now. */
    get safe (): boolean
    {
        return roll.isSafe(this.state, this.scene.time.now);
    }

    /** A blow has come: true if the roll's safe stretch swallows it (once per roll, it says so). */
    avoids (): boolean
    {
        if (!this.safe) { return false; }

        if (this.noted !== this.state.startedAt)
        {
            this.noted = this.state.startedAt;
            sfx.play('dodged');
            this.hooks.onDodged?.();
            EventBus.emit(GameEvent.Dodged);
        }
        return true;
    }

    /** End a roll now (knocked, or leaving the scene); a waiting press is forgotten too. */
    cancel ()
    {
        roll.cancel(this.state, this.scene.time.now);
        this.player.stopDash();
        this.finish();
    }

    /** Every frame, before the player moves. */
    update ()
    {
        const now = this.scene.time.now;

        if (this.rolling && !roll.isRolling(this.state, now)) { this.finish(); }

        if (!this.rolling && Number.isFinite(this.state.pressedAt))
        {
            // Mid-swing or mid-wait the press is kept until it can start, or goes stale.
            if (!this.hooks.allowed()) { roll.takeBuffered(this.state, now); }
            else if (roll.canStart(this.state, now, buffs.dodgeCooldownFactor) && !this.player.isLocked) { this.begin(now); }
            else if (now - this.state.pressedAt > roll.DODGE.buffer) { roll.takeBuffered(this.state, now); }
        }

        if (this.rolling) { this.show(now); }
    }

    private begin (now: number)
    {
        if (!roll.takeBuffered(this.state, now)) { return; }
        if (!roll.start(this.state, now, this.hooks.direction())) { return; }

        this.hooks.interrupt();
        this.rolling = true;
        this.lastGhost = now - GHOST_MS;
        this.player.dashWith(() =>
        {
            const v = roll.velocity(this.state, this.scene.time.now);
            if (!v) { return null; }
            const f = skills.dodgeSpeedFactor;
            return f === 1 ? v : { x: v.x * f, y: v.y * f };
        });
        sfx.play('dodge');
        burst(this.scene, this.player.x, this.player.y, DUST, 6);
    }

    /** See-through while safe, with a trail of blue afterimages. */
    private show (now: number)
    {
        this.player.setAlpha(roll.isSafe(this.state, now) ? SAFE_ALPHA : 1);

        if (now - this.lastGhost < GHOST_MS) { return; }
        this.lastGhost = now;

        const ghost = this.scene.add.image(this.player.x, this.player.y, TextureKey.Player, this.player.frame.name)
            .setOrigin(this.player.originX, this.player.originY)
            .setTint(0x9ad1ff)
            .setAlpha(0.45)
            .setDepth(this.player.depth - 0.00001);
        this.scene.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
    }

    private finish ()
    {
        this.rolling = false;
        this.player.setAlpha(1);
    }
}
