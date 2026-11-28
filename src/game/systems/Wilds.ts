// What a wild place does to whoever walks through it: poison grass, and bees that mind being passed.
// Numbers are in items/hazards.ts. Poison isn't saved: leaving the map or sleeping ends it.
import { Math as PMath, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, TILE_SIZE } from '../config';
import { debugStore } from '../debug/debugStore';
import type { Player } from '../entities/Player';
import { BEE_SMOKE, BEE_STING, HIVE_TERRITORY, POISON } from '../items/hazards';
import { clock } from '../state/clock';
import { health } from '../state/health';
import { hives } from '../state/hives';
import { hotbar } from '../state/hotbar';
import type { Level } from '../world/Level';
import { swarm } from './Effects';

/** A hive that has just stung waits this long before it does again (ms). */
const BEES_REST = 6000;

export class Wilds
{
    /** Ticks of poison still to come, and how long until the next. */
    private poison = 0;
    private next = 0;
    private wasInGrass = false;
    private beesAfter = 0;

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly player: Player,
        private readonly sting: (damage: number) => void,
        private readonly faint: () => void
    ) {}

    update (delta: number)
    {
        this.walkIn();
        this.suffer(delta);
        this.bees(delta);
    }

    /** Immediately clears any active poison (e.g. from drinking an Antidote). */
    curePoison (): boolean
    {
        if (this.poison <= 0) { return false; }
        this.poison = 0;
        this.next = 0;
        this.player.clearTint();
        return true;
    }

    /** Stepping into poison grass poisons, once per time you wade in. */
    private walkIn ()
    {
        const { x, y } = this.level.worldToTile(this.player.x, this.player.y);
        const inGrass = this.level.poisonAt(x, y);
        if (inGrass && !this.wasInGrass && this.poison === 0 && !debugStore.getState().godMode)
        {
            this.poison = POISON.ticks;
            this.next = POISON.ms / POISON.ticks;
            sfx.play('hiss', 0.5);
            EventBus.emit(GameEvent.Toast, 'Poison grass! You feel sick');
        }
        this.wasInGrass = inGrass;
    }

    private suffer (delta: number)
    {
        if (this.poison === 0) { return; }

        this.next -= delta;
        if (this.next > 0) { return; }
        this.next += POISON.ms / POISON.ticks;
        this.poison--;

        EventBus.emit(GameEvent.Hurt, health.lose(POISON.damage / POISON.ticks));
        this.player.setTint(0xc79be0);
        this.scene.time.delayedCall(250, () => this.player.clearTint());
        if (health.fainted)
        {
            this.poison = 0;
            this.faint();
        }
    }

    private bees (delta: number)
    {
        this.beesAfter -= delta;
        if (!this.level.angryBees || this.beesAfter > 0 || hotbar.selectedItem()?.id === BEE_SMOKE) { return; }

        for (const { x, y } of this.level.hiveSpots)
        {
            const at = this.level.tileCenter(x, y);
            if (!this.level.hiveAt(x, y) || !hives.isRipe(this.level.name, x, y, clock.day) || hives.isSmoked(this.level.name, x, y)
                || PMath.Distance.Between(this.player.x, this.player.y, at.x, at.y) > HIVE_TERRITORY * TILE_SIZE) { continue; }

            this.beesAfter = BEES_REST;
            sfx.play('buzz');
            swarm(this.scene, { x: at.x + 5, y: at.y - 24 }, () => this.player);
            this.sting(BEE_STING);
            EventBus.emit(GameEvent.Toast, 'The bees chase you off! A torch keeps them calm');
            return;
        }
    }
}
