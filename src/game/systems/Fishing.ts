// Fishing: cast, wait for a bite, answer it, then play the reeling game (systems/Reel.ts).
// While a line is out the player stands still; moving, switching item or opening a menu reels in.
import { GameObjects, Input, Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TextureKey } from '../config';
import type { Player } from '../entities/Player';
import { FISH, OCEAN_FISH, pickFish, type FishDef } from '../items/fish';
import { getItem } from '../items/items';
import { XP } from '../items/xp';
import { growth } from '../state/growth';
import { clock } from '../state/clock';
import { collection } from '../state/collection';
import { energy } from '../state/energy';
import { hotbar } from '../state/hotbar';
import { pets } from '../state/pets';
import { upgrades } from '../state/upgrades';
import { weather } from '../state/weather';
import type { Level } from '../world/Level';
import { EXHAUSTED } from './ActionSystem';
import { burst, popItem } from './Effects';
import { createReel, isOnFish, stepReel, type ReelState } from './Reel';
import { facingFromVector, type Facing } from './Targeting';

const FLIGHT_MS = 350;
/** How long the player has to answer a bite. */
const BITE_MS = 1000;
const WAIT_MS = [1500, 5000] as const;
const SPLASH = [0x74b2e0, 0xe2f3ff, 0x3f7fbd];

/** Where the rod is held and where its tip is, from the player's position. */
const ROD: Record<Facing, { hand: [number, number]; tip: [number, number] }> = {
    right: { hand: [3, -5], tip: [13, -17] },
    left: { hand: [-3, -5], tip: [-13, -17] },
    down: { hand: [4, -5], tip: [10, -1] },
    up: { hand: [-4, -8], tip: [-7, -24] },
};

type Phase = 'idle' | 'waiting' | 'bite' | 'reeling';

export class Fishing
{
    private phase: Phase = 'idle';
    private timer = 0;
    private age = 0;
    private target = new PMath.Vector2();
    private reel: ReelState | null = null;
    private fish: FishDef = FISH[0];

    private readonly line: GameObjects.Graphics;
    private readonly bar: GameObjects.Graphics;
    private fishIcon: GameObjects.Image | null = null;
    private readonly holdKeys: Input.Keyboard.Key[];

    constructor (private readonly scene: Scene, private readonly level: Level, private readonly player: Player)
    {
        this.line = scene.add.graphics().setDepth(31);
        this.bar = scene.add.graphics().setDepth(40);

        // `false`: don't swallow these keys from the rest of the page.
        this.holdKeys = scene.input.keyboard
            ? [Input.Keyboard.KeyCodes.E, Input.Keyboard.KeyCodes.SPACE].map(code => scene.input.keyboard!.addKey(code, false))
            : [];
        scene.input.keyboard?.on('keydown-SPACE', (event: KeyboardEvent) =>
        {
            if (!event.repeat) { this.press(); }
        });
    }

    get active (): boolean
    {
        return this.phase !== 'idle';
    }

    /** True while moving should reel in rather than be ignored. */
    get isWaiting (): boolean
    {
        return this.phase === 'waiting';
    }

    /** Cast onto a water tile. */
    start (tx: number, ty: number)
    {
        if (this.active) { return; }

        const pool = this.level.name === 'beach' ? OCEAN_FISH : FISH;
        if (!pool.every(fish => hotbar.canAdd(fish.item)))
        {
            sfx.play('deny');
            this.toast('Inventory full');
            return;
        }

        if (energy.exhausted)
        {
            sfx.play('deny');
            this.toast(EXHAUSTED);
            return;
        }
        energy.spend('fishing_rod');

        this.target = this.level.tileCenter(tx, ty);
        this.player.clearPath();
        this.player.setVelocity(0, 0);
        this.player.setFacing(facingFromVector(this.target.x - this.player.x, this.target.y - this.player.y, this.player.facing));
        this.player.playAction('fish', 600);

        this.phase = 'waiting';
        this.age = 0;
        // Fish bite sooner in the rain.
        this.timer = FLIGHT_MS + PMath.Between(...WAIT_MS) * (weather.isRaining ? 0.5 : 1);
        sfx.play('cast');
        this.scene.time.delayedCall(FLIGHT_MS, () =>
        {
            if (this.phase !== 'waiting') { return; }
            sfx.play('splash');
            burst(this.scene, this.target.x, this.target.y, SPLASH, 5);
        });
    }

    /** The action button (a click, E or space) while a line is out. */
    press ()
    {
        if (this.phase === 'waiting' && this.age > FLIGHT_MS)
        {
            this.cancel();
            this.toast('Reeled in');
        }
        else if (this.phase === 'bite')
        {
            this.fish = pickFish(clock.minutes, Math.random, this.level.name);
            this.phase = 'reeling';
            const bonus = 0.05 * upgrades.level('fishing_rod') + (pets.nimbleStalkActive ? 0.08 : 0);
            this.reel = createReel(this.fish.difficulty, bonus);
            this.fishIcon = this.scene.add.image(0, 0, TextureKey.Items, 'carp').setScale(0.55).setDepth(41);
            sfx.play('splash');
        }
    }

    cancel ()
    {
        this.phase = 'idle';
        this.reel = null;
        this.line.clear();
        this.bar.clear();
        this.fishIcon?.destroy();
        this.fishIcon = null;
    }

    update (delta: number)
    {
        if (!this.active) { return; }
        if (hotbar.selectedItem()?.id !== 'fishing_rod') { this.cancel(); return; }

        this.age += delta;

        if (this.phase === 'waiting')
        {
            this.timer -= delta;
            if (this.timer <= 0)
            {
                this.phase = 'bite';
                this.timer = BITE_MS;
                sfx.play('bite');
                burst(this.scene, this.target.x, this.target.y, SPLASH, 8);
            }
        }
        else if (this.phase === 'bite')
        {
            this.timer -= delta;
            if (this.timer <= 0) { this.finish(false); return; }
        }
        else if (this.reel)
        {
            const holding = this.scene.input.activePointer.isDown || this.holdKeys.some(key => key.isDown);
            // A long frame (a hidden tab) must not decide the catch by itself.
            const result = stepReel(this.reel, holding, Math.min(delta, 50) / 1000);
            if (result) { this.finish(result === 'caught'); return; }
        }

        this.draw();
    }

    private finish (caught: boolean)
    {
        this.cancel();

        if (!caught || !hotbar.add(this.fish.item))
        {
            sfx.play('deny');
            this.toast('It got away...');
            return;
        }

        sfx.play('harvest');
        burst(this.scene, this.target.x, this.target.y, SPLASH, 10);
        popItem(this.scene, this.player.x, this.player.y - 18, this.fish.item);
        growth.gain(XP.fish[this.fish.item] ?? 0);
        const news = collection.record(this.fish.item, clock.day);
        this.toast(`Caught: ${getItem(this.fish.item)!.name}!${news ? `  ${news}` : ''}`);
    }

    private draw ()
    {
        const { x, y } = this.player;
        const rod = ROD[this.player.facing];
        const tip = new PMath.Vector2(x + rod.tip[0], y + rod.tip[1]);

        // The bobber arcs out, floats, and jerks under on a bite.
        const flight = Math.min(1, this.age / FLIGHT_MS);
        const dip = this.phase === 'waiting' ? Math.sin(this.age / 300) * 0.6 : 2 + Math.sin(this.age / 50);
        const bobX = PMath.Linear(tip.x, this.target.x, flight);
        const bobY = PMath.Linear(tip.y, this.target.y, flight) - 16 * flight * (1 - flight) + (flight === 1 ? dip : 0);

        const g = this.line;
        g.clear();
        g.lineStyle(1.5, 0x8d5f3a).lineBetween(x + rod.hand[0], y + rod.hand[1], tip.x, tip.y);
        g.lineStyle(0.5, 0xf4ead2, 0.9).lineBetween(tip.x, tip.y, bobX, bobY);
        g.fillStyle(0x2a1c26).fillRect(bobX - 2, bobY - 2, 4, 4);
        g.fillStyle(0xd9432f).fillRect(bobX - 1, bobY - 1, 2, 1);
        g.fillStyle(0xffffff).fillRect(bobX - 1, bobY, 2, 1);

        if (this.phase === 'bite')
        {
            const top = y - 32 - Math.abs(Math.sin(this.age / 90)) * 2;
            g.fillStyle(0x2a1c26).fillRect(x - 2, top - 1, 5, 8).fillRect(x - 2, top + 8, 5, 4);
            g.fillStyle(0xf2c94c).fillRect(x - 1, top, 3, 6).fillRect(x - 1, top + 9, 3, 2);
        }

        this.drawReel();
    }

    /** The column beside the player: catch zone, fish, and how much line is in. */
    private drawReel ()
    {
        const g = this.bar;
        g.clear();
        const reel = this.reel;
        if (!reel) { return; }

        const height = 56;
        const view = this.scene.cameras.main.worldView;
        const right = this.player.x + 30 < view.right;
        const left = right ? this.player.x + 12 : this.player.x - 28;
        const top = Math.max(view.y + 4, this.player.y - 44);

        g.fillStyle(0x2a1c26).fillRect(left - 2, top - 2, 18, height + 4);
        g.fillStyle(0x346ba6).fillRect(left, top, 9, height);
        const zoneTop = top + (1 - reel.zone - reel.size) * height;
        g.fillStyle(isOnFish(reel) ? 0x7cbc58 : 0xb9d38a, 0.95).fillRect(left, zoneTop, 9, reel.size * height);

        g.fillStyle(0x4a3330).fillRect(left + 11, top, 3, height);
        g.fillStyle(reel.progress > 0.5 ? 0x7cbc58 : reel.progress > 0.25 ? 0xf2c94c : 0xd9432f)
            .fillRect(left + 11, top + (1 - reel.progress) * height, 3, reel.progress * height);

        this.fishIcon?.setPosition(left + 4.5, top + (1 - reel.fish) * height);
    }

    private toast (message: string)
    {
        EventBus.emit(GameEvent.Toast, message);
    }
}
