import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH, GameEvent, HOTBAR_KEYS, HOTBAR_SIZE, SceneKey, TextureKey, TILE_SIZE } from '../config';
import { buffs } from '../state/buffs';
import { clock } from '../state/clock';
import { energy } from '../state/energy';
import { healFrom, health } from '../state/health';
import { hotbar } from '../state/hotbar';
import { BAR_X, BAR_Y, GAP, SLOT, slotIndexAt } from '../state/hotbarLayout';
import { upgrades } from '../state/upgrades';
import { wallet } from '../state/wallet';
import { weather } from '../state/weather';
import { isNight } from '../world/daylight';
import type { Game } from './Game';
import { progress } from '../state/progress';
import { ProgressHud } from '../systems/ProgressHud';

const TEXT_STYLE = { fontFamily: 'Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3 };

/** HUD overlay. Runs in parallel with the Game scene and has its own camera. */
export class UI extends Scene
{
    private info: GameObjects.Text;
    private growthHud: ProgressHud;
    private slotGraphics: GameObjects.Graphics;
    private icons: GameObjects.Image[] = [];
    private counts: GameObjects.Text[] = [];
    private calendar: GameObjects.Text;
    private money: GameObjects.Text;
    private forecast: GameObjects.Text;
    private buffLabel: GameObjects.Text;
    private sunMoon: GameObjects.Graphics;
    private energyBar: GameObjects.Graphics;
    private energyText: GameObjects.Text;
    private healthText: GameObjects.Text;
    private itemName: GameObjects.Text;
    private selected = hotbar.selected;
    private toast: GameObjects.Text;
    private bossBar: GameObjects.Graphics;
    private bossLabel: GameObjects.Text;
    private bossHpText: GameObjects.Text;

    constructor ()
    {
        super(SceneKey.UI);
    }

    create ()
    {
        this.add.text(12, 10, 'Click: walk  Right-click: use  E: use  Q/Tab: lock  Space: dodge  F: eat  Shift: sneak  I: bag  C: craft  J: book  P: stats  ESC: pause', {
            ...TEXT_STYLE, fontSize: 14
        });

        this.info = this.add.text(12, 32, '', {
            fontFamily: 'monospace', fontSize: 14, color: '#9ad1ff',
            stroke: '#000000', strokeThickness: 3
        });

        this.calendar = this.add.text(GAME_WIDTH - 12, 32, '', { ...TEXT_STYLE, fontSize: 20, color: '#ffe066' })
            .setOrigin(1, 0);
        this.sunMoon = this.add.graphics();
        this.forecast = this.add.text(GAME_WIDTH - 12, 84, '', { ...TEXT_STYLE, fontSize: 14, color: '#bcd4ff' })
            .setOrigin(1, 0);
        this.buffLabel = this.add.text(GAME_WIDTH - 12, 104, '', { ...TEXT_STYLE, fontSize: 13, color: '#74d6ff' })
            .setOrigin(1, 0);
        this.energyBar = this.add.graphics();
        this.energyText = this.add.text(GAME_WIDTH - 24, GAME_HEIGHT - 150, '', { ...TEXT_STYLE, fontSize: 13 }).setOrigin(0.5, 1);
        this.healthText = this.add.text(GAME_WIDTH - 50, GAME_HEIGHT - 150, '', { ...TEXT_STYLE, fontSize: 13 }).setOrigin(0.5, 1);
        for (const [x, label] of [[GAME_WIDTH - 50, 'HP'], [GAME_WIDTH - 24, 'EN']] as const)
        {
            this.add.text(x, GAME_HEIGHT - 168, label, { ...TEXT_STYLE, fontSize: 11 }).setOrigin(0.5, 1);
        }
        this.money = this.add.text(GAME_WIDTH - 12, 58, '', { ...TEXT_STYLE, fontSize: 18 })
            .setOrigin(1, 0);

        this.selected = hotbar.selected;
        this.createHotbar();

        this.toast = this.add.text(GAME_WIDTH / 2, BAR_Y - 40, '', { ...TEXT_STYLE, fontSize: 16 })
            .setOrigin(0.5)
            .setAlpha(0);

        this.bossBar = this.add.graphics();
        this.bossLabel = this.add.text(GAME_WIDTH / 2, 46, '', { ...TEXT_STYLE, fontSize: 15, color: '#ffe066' })
            .setOrigin(0.5, 1)
            .setVisible(false);
        this.bossHpText = this.add.text(GAME_WIDTH / 2, 57, '', { ...TEXT_STYLE, fontSize: 12 })
            .setOrigin(0.5, 0.5)
            .setVisible(false);

        const onBoss = (info: { name: string; hp: number; max: number } | null) =>
        {
            this.bossBar.clear();
            if (!info)
            {
                this.bossLabel.setVisible(false);
                this.bossHpText.setVisible(false);
                return;
            }
            const w = 360;
            const h = 16;
            const x = (GAME_WIDTH - w) / 2;
            const y = 49;
            const pct = Math.max(0, Math.min(1, info.hp / info.max));
            this.bossBar.fillStyle(0x14161f, 0.9).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
            this.bossBar.lineStyle(2, 0xffe066, 0.95).strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
            this.bossBar.fillStyle(0x4a1620, 1).fillRect(x, y, w, h);
            this.bossBar.fillStyle(0xd9432f, 1).fillRect(x, y, Math.round(w * pct), h);
            this.bossBar.fillStyle(0xff8a7a, 0.45).fillRect(x, y, Math.round(w * pct), 4);
            this.bossLabel.setText(`★  ${info.name.toUpperCase()}  ★`).setVisible(true);
            this.bossHpText.setText(`${info.hp} / ${info.max}`).setVisible(true);
        };
        EventBus.on(GameEvent.Boss, onBoss);

        const onToast = (text: string) =>
        {
            this.tweens.killTweensOf(this.toast);
            this.toast.setText(text).setAlpha(1);
            this.tweens.add({ targets: this.toast, alpha: 0, delay: 900, duration: 400 });
        };

        // Click a slot to select it (the Game scene ignores clicks on the bar).
        this.input.on(Input.Events.POINTER_DOWN, (pointer: Input.Pointer) =>
        {
            const slot = slotIndexAt(pointer.x, pointer.y);
            if (slot >= 0) { hotbar.select(slot); }
        });

        const unsubscribe = hotbar.subscribe(() =>
        {
            if (hotbar.selected !== this.selected) { sfx.play('select'); }
            this.selected = hotbar.selected;
            this.refreshHotbar();
        });
        const unsubscribeUpgrades = upgrades.subscribe(() => this.refreshHotbar());
        const unsubscribeEnergy = energy.subscribe(() => this.drawBars());
        const unsubscribeHealth = health.subscribe(() => this.drawBars());
        const onHurt = (lost: number) => this.growthHud.float(`-${lost} HP`, '#ff7a6b');
        EventBus.on(GameEvent.Hurt, onHurt);
        const onStruck = (x: number, y: number, damage: number, tag?: 'crit' | 'finisher') =>
        {
            const text = tag === 'crit' ? `${damage} CRIT!` : tag === 'finisher' ? `${damage}!` : `${damage}`;
            const color = tag === 'crit' ? '#ffe066' : tag === 'finisher' ? '#ffb347' : '#ffffff';
            this.growthHud.float(text, color, this.onScreen(x, y));
        };
        EventBus.on(GameEvent.Struck, onStruck);
        const onDodged = () => this.growthHud.float('Dodge!', '#9ad1ff');
        EventBus.on(GameEvent.Dodged, onDodged);
        // A higher limit moves the bar even when the energy itself doesn't change.
        const unsubscribeProgress = progress.subscribe(() => this.drawBars());
        this.growthHud = new ProgressHud(this, () => this.overPlayer());
        this.drawBars();
        EventBus.on(GameEvent.Toast, onToast);

        this.events.once('shutdown', () =>
        {
            unsubscribe();
            unsubscribeUpgrades();
            unsubscribeEnergy();
            unsubscribeHealth();
            EventBus.off(GameEvent.Hurt, onHurt);
            EventBus.off(GameEvent.Struck, onStruck);
            EventBus.off(GameEvent.Dodged, onDodged);
            EventBus.off(GameEvent.Boss, onBoss);
            unsubscribeProgress();
            EventBus.off(GameEvent.Toast, onToast);
        });
    }

    update ()
    {
        const game = this.scene.get(SceneKey.Game) as Game;
        const { x, y } = game.player;
        this.growthHud.update();

        this.calendar.setText(`Day ${clock.day}   ${clock.timeLabel()}`);
        this.drawSunMoon(GAME_WIDTH - 26 - this.calendar.width, 44);
        this.money.setText(`${wallet.money}g`);
        // From six in the evening, what to expect tomorrow.
        this.forecast.setText(clock.minutes < 18 * 60 ? '' : `Tomorrow: ${weather.tomorrow === 'rain' ? 'rain' : 'sunny'}`);
        const activeBuffs = buffs.list();
        this.buffLabel.setText(activeBuffs.map(b => `${b.kind === 'swift' ? 'Swift' : 'Ironbark'} ${Math.ceil(b.remainingMs / 1000)}s`).join('   '));

        this.info.setText(
            `FPS ${Math.round(this.game.loop.actualFps)}  ` +
            `pos ${Math.round(x)},${Math.round(y)}  ` +
            `tile ${Math.floor(x / TILE_SIZE)},${Math.floor(y / TILE_SIZE)}`
        );
    }

    /** Where on the screen the player's head is. */
    private overPlayer (): { x: number; y: number }
    {
        const game = this.scene.get(SceneKey.Game) as Game;
        return this.onScreen(game.player.x, game.player.y - 24);
    }

    /** Where on the screen a point of the world is drawn. */
    private onScreen (x: number, y: number): { x: number; y: number }
    {
        const camera = (this.scene.get(SceneKey.Game) as Game).cameras.main;
        return { x: (x - camera.worldView.x) * camera.zoom, y: (y - camera.worldView.y) * camera.zoom };
    }

    /** Health and energy in the bottom right corner, bars filled from the bottom. */
    private drawBars ()
    {
        const top = GAME_HEIGHT - 146;
        const height = 130;
        const g = this.energyBar.clear();

        const bar = (x: number, part: number, colour: number) =>
        {
            g.fillStyle(0x14161f, 0.85).fillRoundedRect(x, top, 20, height + 8, 5);
            g.lineStyle(1, 0x3a4058).strokeRoundedRect(x, top, 20, height + 8, 5);
            g.fillStyle(colour).fillRect(x + 4, top + 4 + height * (1 - part), 12, height * part);
        };
        const rested = energy.value / energy.max;
        bar(GAME_WIDTH - 34, rested, rested > 0.5 ? 0x7cbc58 : rested > 0.2 ? 0xf2c94c : 0xd9432f);
        bar(GAME_WIDTH - 60, health.value / health.max, 0xd9432f);

        this.energyText.setText(`${energy.value}`);
        this.healthText.setText(`${health.value}`);
    }

    /** A sun by day, a crescent moon once it is night, beside the clock. */
    private drawSunMoon (x: number, y: number)
    {
        const g = this.sunMoon.clear();
        if (weather.isRaining)
        {
            // a cloud with drops
            g.fillStyle(0x000000).fillCircle(x - 5, y, 7).fillCircle(x + 2, y - 3, 8).fillCircle(x + 8, y + 1, 6);
            g.fillStyle(0xc9d2e6).fillCircle(x - 5, y, 5).fillCircle(x + 2, y - 3, 6).fillCircle(x + 8, y + 1, 4);
            g.fillRect(x - 5, y - 1, 14, 6);
            g.fillStyle(0x5aa2e0).fillRect(x - 5, y + 8, 2, 4).fillRect(x + 1, y + 9, 2, 4).fillRect(x + 7, y + 8, 2, 4);
            return;
        }
        if (isNight(clock.minutes))
        {
            g.fillStyle(0x000000).fillCircle(x, y, 10);
            g.fillStyle(0xdfe6ff).fillCircle(x, y, 8);
            g.fillStyle(0x000000).fillCircle(x + 4, y - 3, 7);
            return;
        }
        g.fillStyle(0x000000).fillCircle(x, y, 9);
        g.fillStyle(clock.minutes < 17 * 60 ? 0xffe066 : 0xff9a4a).fillCircle(x, y, 7);
    }

    private createHotbar ()
    {
        this.slotGraphics = this.add.graphics();
        this.icons = [];
        this.counts = [];

        for (let i = 0; i < HOTBAR_SIZE; i++)
        {
            const x = BAR_X + i * (SLOT + GAP);

            // 16px art at 2x; hidden while the slot is empty.
            this.icons.push(this.add.image(x + SLOT / 2, BAR_Y + SLOT / 2, TextureKey.Items).setScale(2).setVisible(false));
            this.add.text(x + 4, BAR_Y + 2, HOTBAR_KEYS[i], { ...TEXT_STYLE, fontSize: 11, strokeThickness: 2 });
            this.counts.push(
                this.add.text(x + SLOT - 3, BAR_Y + SLOT - 1, '', { ...TEXT_STYLE, fontSize: 13 })
                    .setOrigin(1, 1)
            );
        }

        this.itemName = this.add.text(GAME_WIDTH / 2, BAR_Y - 14, '', { ...TEXT_STYLE, fontSize: 14 })
            .setOrigin(0.5);

        this.refreshHotbar();
    }

    private refreshHotbar ()
    {
        const g = this.slotGraphics;
        g.clear();

        for (let i = 0; i < HOTBAR_SIZE; i++)
        {
            const x = BAR_X + i * (SLOT + GAP);
            const item = hotbar.itemAt(i);
            const selected = i === hotbar.selected;

            g.fillStyle(0x14161f, 0.8);
            g.fillRoundedRect(x, BAR_Y, SLOT, SLOT, 6);

            g.lineStyle(selected ? 3 : 1, selected ? 0xffe066 : 0x3a4058, 1);
            g.strokeRoundedRect(x, BAR_Y, SLOT, SLOT, 6);

            const level = item ? upgrades.level(item.id) : 0;
            if (level > 0)
            {
                g.fillStyle(level === 1 ? 0xd08850 : level === 2 ? 0xbec7d4 : 0xf2c94c, 1);
                g.fillRect(x + SLOT - 11, BAR_Y + 4, 7, 7);
            }

            this.icons[i].setVisible(!!item);
            if (item) { this.icons[i].setFrame(item.id); }
            this.counts[i].setText(item && item.kind !== 'tool' ? String(hotbar.slots[i]?.count) : '');
        }

        const held = hotbar.selectedItem();
        const food = held?.energy ? `  (F: +${held.energy} energy, +${healFrom(held.energy)} health)` : '';
        this.itemName.setText(held ? `${held.name}${food}` : '');
    }
}
