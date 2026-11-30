import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { DAY_END_MINUTES, DAY_START_MINUTES, GAME_HEIGHT, GAME_WIDTH, GameEvent, HOTBAR_KEYS, HOTBAR_SIZE, SceneKey, TextureKey, TILE_SIZE } from '../config';
import { debugStore } from '../debug/debugStore';
import type { RaidHudState } from '../guards/raid';
import { buffs } from '../state/buffs';
import { clock } from '../state/clock';
import { energy } from '../state/energy';
import { health } from '../state/health';
import { hotbar } from '../state/hotbar';
import { BAR_WIDTH, BAR_X, BAR_Y, GAP, SLOT, slotIndexAt } from '../state/hotbarLayout';
import { pets } from '../state/pets';
import { progress } from '../state/progress';
import { seasonFor, seasonLabel } from '../state/seasons';
import { skills } from '../state/skills';
import { upgrades } from '../state/upgrades';
import { wallet } from '../state/wallet';
import { weather } from '../state/weather';
import { ProgressHud } from '../systems/ProgressHud';
import { isNight } from '../world/daylight';
import type { Game } from './Game';

const TEXT_STYLE = { fontFamily: 'Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3 };
const WOOD_DARK = 0x5a2f12;
const WOOD_MID = 0xd68c45;
const WOOD_LIGHT = 0xebaf68;
const PARCHMENT = 0xf7d8a6;
const PARCHMENT_BORDER = 0xb97b42;

/** Stardew-inspired HUD overlay. Runs in parallel with the Game scene on its own screen camera. */
export class UI extends Scene
{
    private info: GameObjects.Text;
    private growthHud: ProgressHud;
    private slotGraphics: GameObjects.Graphics;
    private icons: GameObjects.Image[] = [];
    private counts: GameObjects.Text[] = [];
    private locks: GameObjects.Text[] = [];
    private dialGfx: GameObjects.Graphics;
    private calendar: GameObjects.Text;
    private timeText: GameObjects.Text;
    private money: GameObjects.Text;
    private forecast: GameObjects.Text;
    private buffLabel: GameObjects.Text;
    private energyBar: GameObjects.Graphics;
    private energyText: GameObjects.Text;
    private healthText: GameObjects.Text;
    private itemName: GameObjects.Text;
    private selected = hotbar.selected;
    private toast: GameObjects.Text;
    private bossBar: GameObjects.Graphics;
    private bossLabel: GameObjects.Text;
    private bossHpText: GameObjects.Text;
    private raidBar: GameObjects.Graphics;
    private raidText: GameObjects.Text;
    private bossVisible = false;
    private lastRaid: RaidHudState | null = null;
    private petSkillGfx: GameObjects.Graphics;
    private petSkillIcon: GameObjects.Image;
    private petSkillKey: GameObjects.Text;
    private petSkillTimer: GameObjects.Text;
    private petSkillHover = false;
    private lastPetSkillState = '';
    private combatSkillGfx: GameObjects.Graphics;
    private combatSkillIcon: GameObjects.Image;
    private combatSkillKey: GameObjects.Text;
    private combatSkillTimer: GameObjects.Text;
    private combatSkillHover = false;
    private lastCombatSkillState = '';
    private lastDialKey = '';
    private lastCalendar = '';
    private lastTime = '';
    private lastMoney = -1;
    private lastForecast = '';
    private lastBuffs = '';

    constructor ()
    {
        super(SceneKey.UI);
    }

    create ()
    {
        this.lastPetSkillState = '';
        this.lastCombatSkillState = '';
        this.lastDialKey = '';
        this.lastCalendar = '';
        this.lastTime = '';
        this.lastMoney = -1;
        this.lastForecast = '';
        this.lastBuffs = '';

        // Debug telemetry (hidden unless a debug visual toggle is enabled in F2 panel).
        this.info = this.add.text(12, 54, '', {
            fontFamily: 'monospace', fontSize: 12, color: '#9ad1ff',
            stroke: '#000000', strokeThickness: 3,
        }).setVisible(false);

        this.createCombatSkillButton();
        this.createPetSkillButton();
        this.createClockPanel();
        this.createQuickButtons();

        this.forecast = this.add.text(GAME_WIDTH - 14, 152, '', { ...TEXT_STYLE, fontSize: 12, color: '#cfe0ff' })
            .setOrigin(1, 0);
        this.buffLabel = this.add.text(GAME_WIDTH - 14, 170, '', { ...TEXT_STYLE, fontSize: 12, color: '#74d6ff' })
            .setOrigin(1, 0);

        this.energyBar = this.add.graphics();
        this.healthText = this.add.text(GAME_WIDTH - 56, GAME_HEIGHT - 16, '', { ...TEXT_STYLE, fontSize: 11, strokeThickness: 2 }).setOrigin(0.5, 1);
        this.energyText = this.add.text(GAME_WIDTH - 24, GAME_HEIGHT - 16, '', { ...TEXT_STYLE, fontSize: 11, strokeThickness: 2 }).setOrigin(0.5, 1);
        for (const [x, label, col] of [[GAME_WIDTH - 56, 'H', '#ff6b6b'], [GAME_WIDTH - 24, 'E', '#8ce06c']] as const)
        {
            this.add.text(x, GAME_HEIGHT - 163, label, {
                fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: col, stroke: '#3a1b08', strokeThickness: 3,
            }).setOrigin(0.5);
        }

        this.selected = hotbar.selected;
        this.createHotbar();

        this.toast = this.add.text(GAME_WIDTH / 2, BAR_Y - 40, '', { ...TEXT_STYLE, fontSize: 15 })
            .setOrigin(0.5)
            .setAlpha(0);

        this.bossBar = this.add.graphics();
        this.bossLabel = this.add.text(GAME_WIDTH / 2, 28, '', { ...TEXT_STYLE, fontSize: 15, color: '#ffe066' })
            .setOrigin(0.5, 1)
            .setVisible(false);
        this.bossHpText = this.add.text(GAME_WIDTH / 2, 39, '', { ...TEXT_STYLE, fontSize: 12 })
            .setOrigin(0.5, 0.5)
            .setVisible(false);

        this.raidBar = this.add.graphics();
        this.raidText = this.add.text(GAME_WIDTH / 2, 24, '', { ...TEXT_STYLE, fontSize: 13, color: '#ffe484' })
            .setOrigin(0.5, 0.5)
            .setVisible(false);

        const drawRaid = () =>
        {
            this.raidBar.clear();
            const info = this.lastRaid;
            if (!info || info.status === 'idle')
            {
                this.raidText.setVisible(false);
                return;
            }
            const y = this.bossVisible ? 68 : 24;
            let text = '';
            let fill = 0x5c1824;
            let border = 0xff6b6b;
            let color = '#ffd6d6';
            if (info.status === 'warning')
            {
                text = '⚠  BLOOD NIGHT  ·  Goblin Raid Tonight at 19:00';
                fill = 0x4d2a16;
                border = 0xf2c94c;
                color = '#ffe9a3';
            }
            else if (info.status === 'active')
            {
                text = `⚔  GOBLIN RAID  ·  Wave ${info.wave}/${info.totalWaves}  ·  ${info.remaining} Left`;
                fill = 0x6b1420;
                border = 0xff7a6b;
                color = '#ffffff';
            }
            else
            {
                text = '🏆  VILLAGE DEFENDED!  Goblin Raid Repelled';
                fill = 0x265934;
                border = 0xffe066;
                color = '#ffe9a3';
            }
            this.raidText.setText(text).setColor(color).setPosition(GAME_WIDTH / 2, y).setVisible(true);
            const w = Math.max(260, this.raidText.width + 28);
            const h = 24;
            const x = (GAME_WIDTH - w) / 2;
            this.raidBar.fillStyle(fill, 0.92).fillRoundedRect(x, y - h / 2, w, h, 6);
            this.raidBar.lineStyle(2, border, 0.95).strokeRoundedRect(x, y - h / 2, w, h, 6);
        };

        const onBoss = (info: { name: string; hp: number; max: number } | null) =>
        {
            this.bossBar.clear();
            this.bossVisible = !!info;
            if (!info)
            {
                this.bossLabel.setVisible(false);
                this.bossHpText.setVisible(false);
                drawRaid();
                return;
            }
            const w = 360;
            const h = 16;
            const x = (GAME_WIDTH - w) / 2;
            const y = 31;
            const pct = Math.max(0, Math.min(1, info.hp / info.max));
            this.bossBar.fillStyle(WOOD_DARK, 0.95).fillRoundedRect(x - 4, y - 4, w + 8, h + 8, 6);
            this.bossBar.lineStyle(2, 0xffe066, 0.95).strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 6);
            this.bossBar.fillStyle(0x4a1620, 1).fillRect(x, y, w, h);
            this.bossBar.fillStyle(0xd9432f, 1).fillRect(x, y, Math.round(w * pct), h);
            this.bossBar.fillStyle(0xff8a7a, 0.45).fillRect(x, y, Math.round(w * pct), 4);
            this.bossLabel.setText(`★  ${info.name.toUpperCase()}  ★`).setVisible(true);
            this.bossHpText.setText(`${info.hp} / ${info.max}`).setVisible(true);
            drawRaid();
        };
        const onRaid = (info: RaidHudState | null) =>
        {
            this.lastRaid = info;
            drawRaid();
        };
        EventBus.on(GameEvent.Boss, onBoss);
        EventBus.on(GameEvent.Raid, onRaid);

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
        const unsubscribeSkills = skills.subscribe(() =>
        {
            this.refreshHotbar();
            this.lastCombatSkillState = '';
            this.refreshCombatSkillButton();
        });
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
        const unsubscribeProgress = progress.subscribe(() => this.drawBars());
        this.growthHud = new ProgressHud(this, () => this.overPlayer());
        this.drawBars();
        EventBus.on(GameEvent.Toast, onToast);

        this.events.once('shutdown', () =>
        {
            unsubscribe();
            unsubscribeUpgrades();
            unsubscribeSkills();
            unsubscribeEnergy();
            unsubscribeHealth();
            EventBus.off(GameEvent.Hurt, onHurt);
            EventBus.off(GameEvent.Struck, onStruck);
            EventBus.off(GameEvent.Dodged, onDodged);
            EventBus.off(GameEvent.Boss, onBoss);
            EventBus.off(GameEvent.Raid, onRaid);
            unsubscribeProgress();
            EventBus.off(GameEvent.Toast, onToast);
        });
    }

    /** Clickable bottom-right [V] Combat Active Skill button (or [K] Skill Tree shortcut when none unlocked yet). */
    private createCombatSkillButton ()
    {
        const x = 816;
        const y = 408;
        const size = 56;
        const cx = x + size / 2;
        const cy = y + size / 2;

        this.combatSkillGfx = this.add.graphics();
        this.combatSkillIcon = this.add.image(cx, cy - 3, TextureKey.Items, 'sword').setScale(2);
        this.combatSkillKey = this.add.text(x + 4, y + 3, 'K', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe57f',
            backgroundColor: '#3a1f0d', padding: { x: 4, y: 1 },
        });
        this.combatSkillTimer = this.add.text(cx, y + size - 7, '', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffffff',
            stroke: '#241206', strokeThickness: 3,
        }).setOrigin(0.5);

        const hit = this.add.zone(cx, cy, size + 6, size + 6).setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => { this.combatSkillHover = true; });
        hit.on('pointerout', () => { this.combatSkillHover = false; });
        hit.on('pointerdown', () =>
        {
            const game = this.scene.get(SceneKey.Game) as Game;
            if (this.scene.isPaused(SceneKey.Game)) { return; }
            if (!skills.activeSkillDef)
            {
                sfx.play('select');
                game.scene.pause();
                this.scene.launch(SceneKey.Skills);
                return;
            }
            game.activateCombatSkill();
        });
        this.refreshCombatSkillButton();
    }

    private refreshCombatSkillButton ()
    {
        const def = skills.activeSkillDef;
        const sp = skills.availablePoints;
        const cdMs = skills.cooldownRemainingMs;
        const stateKey = `${def?.id ?? 'none'}|${sp}|${this.combatSkillHover ? 1 : 0}|${Math.ceil(cdMs / 250)}`;
        if (stateKey === this.lastCombatSkillState) { return; }
        this.lastCombatSkillState = stateKey;

        const x = 816;
        const y = 408;
        const size = 56;
        const g = this.combatSkillGfx.clear();

        const ready = !!def && cdMs <= 0;
        const borderCol = !def && sp > 0
            ? 0xffe066
            : ready && this.combatSkillHover
            ? 0xffe57f
            : ready
            ? 0xd68c45
            : 0x7a563b;

        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 3, y - 3, size + 6, size + 6, 10);
        g.fillStyle(borderCol, 1).fillRoundedRect(x - 1, y - 1, size + 2, size + 2, 8);

        const bgCol = !def
            ? (sp > 0 ? 0x523b16 : 0x3b2a1e)
            : def.branch === 'blade'
            ? 0x6b221c
            : def.branch === 'ranger'
            ? 0x225c2e
            : 0x224c78;
        g.fillStyle(bgCol, 1).fillRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);

        if (!def)
        {
            this.combatSkillIcon.setFrame('sword').setScale(1.85).setAlpha(sp > 0 ? 1 : 0.65);
            this.combatSkillKey.setText('K');
            this.combatSkillTimer.setText(sp > 0 ? `+${sp} SP` : 'SKILLS').setColor(sp > 0 ? '#ffe066' : '#d6c2a8');
            if (sp > 0)
            {
                g.lineStyle(1.5, 0xffe066, this.combatSkillHover ? 1 : 0.75).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            }
            return;
        }

        this.combatSkillKey.setText('V');
        this.combatSkillIcon.setFrame(def.icon).setScale(2).setAlpha(cdMs > 0 ? 0.52 : 1);

        if (cdMs > 0 && def.active)
        {
            const pct = Math.min(1, cdMs / def.active.cooldownMs);
            const h = Math.round((size - 4) * pct);
            g.fillStyle(0x0f1118, 0.62).fillRect(x + 2, y + 2 + (size - 4 - h), size - 4, h);
            this.combatSkillTimer.setText(`${Math.ceil(cdMs / 1000)}s`).setColor('#d0d6e0');
        }
        else
        {
            g.lineStyle(1.5, 0x9ef0b0, this.combatSkillHover ? 0.95 : 0.65).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            this.combatSkillTimer.setText('READY').setColor('#9ef0b0');
        }
    }

    /** Clickable bottom-right [R] Companion Skill action button beside the hotbar and H/E bars. */
    private createPetSkillButton ()
    {
        const x = 816;
        const y = 472;
        const size = 56;
        const cx = x + size / 2;
        const cy = y + size / 2;

        this.petSkillGfx = this.add.graphics();
        this.petSkillIcon = this.add.image(cx, cy - 3, TextureKey.Pets, 'dog_a').setScale(1.85);
        this.petSkillKey = this.add.text(x + 4, y + 3, 'R', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe57f',
            backgroundColor: '#3a1f0d', padding: { x: 4, y: 1 },
        });
        this.petSkillTimer = this.add.text(cx, y + size - 7, '', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffffff',
            stroke: '#241206', strokeThickness: 3,
        }).setOrigin(0.5);

        const hit = this.add.zone(cx, cy, size + 6, size + 6).setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => { this.petSkillHover = true; });
        hit.on('pointerout', () => { this.petSkillHover = false; });
        hit.on('pointerdown', () =>
        {
            const game = this.scene.get(SceneKey.Game) as Game;
            if (this.scene.isPaused(SceneKey.Game)) { return; }
            if (!pets.activeId)
            {
                sfx.play('select');
                game.scene.pause();
                this.scene.launch(SceneKey.Pets);
                return;
            }
            game.pet.activateSkill();
        });
        this.refreshPetSkillButton();
    }

    private refreshPetSkillButton ()
    {
        const id = pets.activeId;
        const respawnMs = id ? pets.respawnRemainingMs(id) : 0;
        const activeMs = id ? pets.skillActiveRemainingMs(id) : 0;
        const cdMs = id ? pets.skillCooldownRemainingMs(id) : 0;
        const stateKey = `${id ?? 'none'}|${pets.owned.length}|${this.petSkillHover ? 1 : 0}|${Math.ceil(respawnMs / 250)}|${Math.ceil(activeMs / 250)}|${Math.ceil(cdMs / 250)}`;
        if (stateKey === this.lastPetSkillState) { return; }
        this.lastPetSkillState = stateKey;

        const x = 816;
        const y = 472;
        const size = 56;
        const g = this.petSkillGfx.clear();

        const stats = id ? pets.statsOf(id) : null;
        const ready = !!id && respawnMs <= 0 && activeMs <= 0 && cdMs <= 0;

        // Outer wooden/gold bevel frame
        const borderCol = activeMs > 0
            ? 0xffdf59
            : ready && this.petSkillHover
            ? 0xffe57f
            : ready
            ? 0xd68c45
            : 0x7a563b;
        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 3, y - 3, size + 6, size + 6, 10);
        g.fillStyle(borderCol, 1).fillRoundedRect(x - 1, y - 1, size + 2, size + 2, 8);

        // Inner medallion backdrop
        const bgCol = !id
            ? 0x4b3424
            : respawnMs > 0
            ? 0x3b2626
            : activeMs > 0
            ? 0x5c4116
            : id === 'bird'
            ? 0x2c5c8a
            : id === 'cat'
            ? 0x255e55
            : 0x3c6b36;
        g.fillStyle(bgCol, 1).fillRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);

        if (!id)
        {
            const ownedAny = pets.owned.length > 0;
            this.petSkillIcon
                .setTexture(ownedAny ? TextureKey.Pets : TextureKey.Furniture, ownedAny ? `${pets.owned[0]}_sleep` : 'pet_bed')
                .setScale(ownedAny ? 1.5 : 1.45)
                .setAlpha(0.85);
            this.petSkillKey.setText('PET');
            this.petSkillTimer.setText(ownedAny ? 'CALL' : 'FREE').setColor('#ffe57f');
            return;
        }

        this.petSkillKey.setText('R');
        this.petSkillIcon
            .setTexture(TextureKey.Pets, respawnMs > 0 ? `${id}_sleep` : `${id}_a`)
            .setScale(1.45)
            .setAlpha(respawnMs > 0 || (cdMs > 0 && activeMs <= 0) ? 0.55 : 1);

        // Cooldown curtain overlay
        if (respawnMs > 0)
        {
            const pct = Math.min(1, respawnMs / 60_000);
            const h = Math.round((size - 4) * pct);
            g.fillStyle(0x160c0c, 0.58).fillRect(x + 2, y + 2 + (size - 4 - h), size - 4, h);
            this.petSkillTimer.setText(`🛏 ${Math.ceil(respawnMs / 1000)}s`).setColor('#ff9a8a');
        }
        else if (activeMs > 0 && stats)
        {
            const pct = Math.min(1, activeMs / stats.skillDurationMs);
            g.lineStyle(2.5, 0xfff099, 0.95).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            g.fillStyle(0xffdf59, 0.22).fillRect(x + 3, y + size - 5, Math.round((size - 6) * pct), 3);
            this.petSkillTimer.setText(`★ ${Math.ceil(activeMs / 1000)}s`).setColor('#ffe066');
        }
        else if (cdMs > 0 && stats)
        {
            const pct = Math.min(1, cdMs / stats.skillCooldownMs);
            const h = Math.round((size - 4) * pct);
            g.fillStyle(0x0f1118, 0.62).fillRect(x + 2, y + 2 + (size - 4 - h), size - 4, h);
            this.petSkillTimer.setText(`${Math.ceil(cdMs / 1000)}s`).setColor('#d0d6e0');
        }
        else
        {
            g.lineStyle(1.5, 0x9ef0b0, this.petSkillHover ? 0.95 : 0.65).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            this.petSkillTimer.setText('READY').setColor('#9ef0b0');
        }
    }

    /** Iconic Stardew-style wooden top-right Clock, Season/Weather & Gold panel. */
    private createClockPanel ()
    {
        const x = GAME_WIDTH - 200;
        const y = 10;
        const g = this.add.graphics();

        // Main upper wooden box (Date + Weather/Season + Time)
        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x + 28, y, 160, 74, 8);
        g.fillStyle(WOOD_MID, 1).fillRoundedRect(x + 30, y + 2, 156, 70, 6);
        g.fillStyle(WOOD_LIGHT, 1).fillRoundedRect(x + 32, y + 4, 152, 4, 2);

        // Date parchment box
        g.fillStyle(PARCHMENT_BORDER, 1).fillRoundedRect(x + 42, y + 7, 138, 22, 4);
        g.fillStyle(PARCHMENT, 1).fillRoundedRect(x + 44, y + 9, 134, 18, 3);

        // Time parchment box
        g.fillStyle(PARCHMENT_BORDER, 1).fillRoundedRect(x + 42, y + 46, 138, 21, 4);
        g.fillStyle(PARCHMENT, 1).fillRoundedRect(x + 44, y + 48, 134, 17, 3);

        // Hanging gold bar below
        g.fillStyle(WOOD_DARK, 1).fillRect(x + 56, y + 72, 6, 8).fillRect(x + 162, y + 72, 6, 8);
        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x + 22, y + 78, 166, 30, 8);
        g.fillStyle(WOOD_MID, 1).fillRoundedRect(x + 24, y + 80, 162, 26, 6);
        g.fillStyle(PARCHMENT_BORDER, 1).fillRoundedRect(x + 46, y + 84, 134, 18, 4);
        g.fillStyle(PARCHMENT, 1).fillRoundedRect(x + 48, y + 86, 130, 14, 3);

        // Gold 'G' coin badge on the left of gold bar
        this.add.text(x + 34, y + 93, 'G', {
            fontFamily: 'Arial', fontSize: 14, fontStyle: 'bold', color: '#ffe57f', stroke: '#5a2f12', strokeThickness: 3,
        }).setOrigin(0.5);

        this.dialGfx = this.add.graphics();

        this.calendar = this.add.text(x + 111, y + 18, '', {
            fontFamily: 'Arial', fontSize: 13, fontStyle: 'bold', color: '#4a220c',
        }).setOrigin(0.5);

        this.timeText = this.add.text(x + 111, y + 56, '', {
            fontFamily: 'Arial', fontSize: 13, fontStyle: 'bold', color: '#4a220c',
        }).setOrigin(0.5);

        this.money = this.add.text(x + 174, y + 93, '', {
            fontFamily: 'Arial', fontSize: 14, fontStyle: 'bold', color: '#7a1f16',
        }).setOrigin(1, 0.5);
    }

    /** Small Stardew-style wooden icon buttons under the Gold box: Skills (K), Bag (I), Map (M), Keys (?). */
    private createQuickButtons ()
    {
        const buttons: { label: string; scene: string; x: number }[] = [
            { label: 'K', scene: SceneKey.Skills,    x: GAME_WIDTH - 130 },
            { label: 'I', scene: SceneKey.Inventory, x: GAME_WIDTH - 96 },
            { label: 'M', scene: SceneKey.Map,       x: GAME_WIDTH - 62 },
            { label: '?', scene: SceneKey.Controls,  x: GAME_WIDTH - 28 },
        ];
        const y = 132;
        const g = this.add.graphics();

        for (const btn of buttons)
        {
            g.fillStyle(WOOD_DARK, 1).fillRoundedRect(btn.x - 14, y - 12, 28, 24, 6);
            g.fillStyle(WOOD_MID, 1).fillRoundedRect(btn.x - 12, y - 10, 24, 20, 4);
            g.fillStyle(PARCHMENT, 1).fillRoundedRect(btn.x - 10, y - 8, 20, 16, 3);

            const txt = this.add.text(btn.x, y, btn.label, {
                fontFamily: 'Arial', fontSize: 13, fontStyle: 'bold', color: '#5a2f12',
            }).setOrigin(0.5);

            const hit = this.add.zone(btn.x, y, 28, 24).setInteractive({ useHandCursor: true });
            hit.on('pointerover', () => txt.setColor('#b83224'));
            hit.on('pointerout', () => txt.setColor('#5a2f12'));
            hit.on('pointerdown', () =>
            {
                const game = this.scene.get(SceneKey.Game) as Game;
                if (this.scene.isPaused(SceneKey.Game)) { return; }
                sfx.play('select');
                game.scene.pause();
                this.scene.launch(btn.scene);
            });
        }
    }

    update ()
    {
        const game = this.scene.get(SceneKey.Game) as Game;
        const { x, y } = game.player;
        this.growthHud.update();
        this.refreshCombatSkillButton();
        this.refreshPetSkillButton();

        const season = seasonFor(clock.day);
        const calText = seasonLabel(clock.day);
        if (calText !== this.lastCalendar) { this.lastCalendar = calText; this.calendar.setText(calText); }

        const timeLabel = clock.timeLabel();
        if (timeLabel !== this.lastTime) { this.lastTime = timeLabel; this.timeText.setText(timeLabel); }

        if (wallet.money !== this.lastMoney) { this.lastMoney = wallet.money; this.money.setText(`${wallet.money}`); }

        const dialStep = Math.floor(clock.exactMinutes / 2);
        const dialKey = `${season.id}|${weather.isRaining ? 1 : 0}|${isNight(clock.minutes) ? 1 : 0}|${dialStep}`;
        if (dialKey !== this.lastDialKey)
        {
            this.lastDialKey = dialKey;
            this.drawClockDial(GAME_WIDTH - 170, 47, season.id);
        }

        const nextSeason = seasonFor(clock.day + 1);
        const wetWord = nextSeason.id === 'winter' ? 'snow' : 'rain';
        const forecastText = clock.minutes < 18 * 60 ? '' : `Tomorrow: ${weather.tomorrow === 'rain' ? wetWord : 'sunny'}`;
        if (forecastText !== this.lastForecast) { this.lastForecast = forecastText; this.forecast.setText(forecastText); }

        const activeBuffs = buffs.list();
        const buffText = activeBuffs.length === 0
            ? ''
            : activeBuffs.map(b => `${b.kind === 'swift' ? 'Swift' : 'Ironbark'} ${Math.ceil(b.remainingMs / 1000)}s`).join('  ');
        if (buffText !== this.lastBuffs) { this.lastBuffs = buffText; this.buffLabel.setText(buffText); }

        const dbg = debugStore.getState();
        const showDebug = dbg.showGrid || dbg.showCollision || dbg.showPhysics;
        this.info.setVisible(showDebug);
        if (showDebug)
        {
            this.info.setText(
                `FPS ${Math.round(this.game.loop.actualFps)}  ` +
                `pos ${Math.round(x)},${Math.round(y)}  ` +
                `tile ${Math.floor(x / TILE_SIZE)},${Math.floor(y / TILE_SIZE)}`
            );
        }
    }

    /** Left circular day/night dial + rotating clock hand + weather/season emblems inside the clock box. */
    private drawClockDial (cx: number, cy: number, seasonId: string)
    {
        const g = this.dialGfx.clear();

        // Outer wooden ring of the dial
        g.fillStyle(WOOD_DARK, 1).fillCircle(cx, cy, 28);
        g.fillStyle(WOOD_MID, 1).fillCircle(cx, cy, 25);
        // Sky face (daylight blue top, dusk/night indigo bottom)
        const night = isNight(clock.minutes);
        g.fillStyle(night ? 0x26335c : 0x7ec8f2, 1).fillCircle(cx, cy, 21);
        g.fillStyle(night ? 0x161d38 : 0x4ca3e0, 0.65).fillCircle(cx, cy + 4, 15);

        // Sun or Moon emblem on the dial face
        if (weather.isRaining)
        {
            g.fillStyle(0xd8e3f2, 1).fillCircle(cx - 5, cy - 3, 6).fillCircle(cx + 2, cy - 5, 7).fillCircle(cx + 7, cy - 2, 5);
            g.fillStyle(seasonId === 'winter' ? 0xffffff : 0x5aa2e0, 1)
                .fillCircle(cx - 4, cy + 6, 1.5).fillCircle(cx + 1, cy + 8, 1.5).fillCircle(cx + 6, cy + 6, 1.5);
        }
        else if (night)
        {
            g.fillStyle(0xeaf0ff, 1).fillCircle(cx - 2, cy - 4, 7);
            g.fillStyle(0x26335c, 1).fillCircle(cx + 2, cy - 6, 6);
        }
        else
        {
            g.fillStyle(0xffe066, 1).fillCircle(cx, cy - 4, 7);
        }

        // Rotating golden clock hand (6:00 -> 26:00 sweeps from -120° to +120°)
        const pct = Math.max(0, Math.min(1, (clock.exactMinutes - DAY_START_MINUTES) / (DAY_END_MINUTES - DAY_START_MINUTES)));
        const angle = (-Math.PI * 0.75) + pct * (Math.PI * 1.5);
        g.lineStyle(3, 0x5a2f12, 1).lineBetween(cx, cy, cx + Math.cos(angle) * 16, cy + Math.sin(angle) * 16);
        g.lineStyle(2, 0xffe066, 1).lineBetween(cx, cy, cx + Math.cos(angle) * 15, cy + Math.sin(angle) * 15);
        g.fillStyle(0xffe066, 1).fillCircle(cx, cy, 3.5);

        // Two small square icon frames between Date and Time (Weather + Season color)
        const boxX = GAME_WIDTH - 150;
        const boxY = 41;
        g.fillStyle(PARCHMENT_BORDER, 1).fillRoundedRect(boxX, boxY, 54, 13, 3);
        g.fillStyle(PARCHMENT, 1).fillRoundedRect(boxX + 1, boxY + 1, 52, 11, 2);
        const weatherCol = weather.isRaining ? (seasonId === 'winter' ? 0x9ad8ff : 0x4a90d9) : 0xf2c94c;
        g.fillStyle(weatherCol, 1).fillCircle(boxX + 14, boxY + 6.5, 4);

        const seasonCol = seasonId === 'spring' ? 0x6ec96b : seasonId === 'summer' ? 0xf2c94c : seasonId === 'autumn' ? 0xe07a32 : 0x8fd3ff;
        g.fillStyle(PARCHMENT_BORDER, 1).fillRoundedRect(boxX + 66, boxY, 54, 13, 3);
        g.fillStyle(PARCHMENT, 1).fillRoundedRect(boxX + 67, boxY + 1, 52, 11, 2);
        g.fillStyle(seasonCol, 1).fillCircle(boxX + 93, boxY + 6.5, 4);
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

    /** Stardew-style wooden Health (H) and Energy (E) vertical tubes in the bottom-right corner. */
    private drawBars ()
    {
        const top = GAME_HEIGHT - 152;
        const height = 118;
        const g = this.energyBar.clear();

        const bar = (cx: number, part: number, colour: number, shine: number) =>
        {
            const x = cx - 12;
            // Wooden cap for H / E letter
            g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 1, top - 22, 26, 22, 5);
            g.fillStyle(WOOD_MID, 1).fillRoundedRect(x + 1, top - 20, 22, 18, 4);
            g.fillStyle(PARCHMENT, 1).fillRoundedRect(x + 3, top - 18, 18, 14, 3);

            // Wooden vertical tube
            g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 1, top - 2, 26, height + 10, 6);
            g.fillStyle(WOOD_MID, 1).fillRoundedRect(x + 1, top, 22, height + 6, 5);
            g.fillStyle(0x2a1a10, 1).fillRoundedRect(x + 4, top + 3, 16, height, 3);

            const fillH = Math.round(height * Math.max(0, Math.min(1, part)));
            if (fillH > 0)
            {
                const fy = top + 3 + (height - fillH);
                g.fillStyle(colour, 1).fillRect(x + 5, fy, 14, fillH);
                g.fillStyle(shine, 0.45).fillRect(x + 6, fy, 4, fillH);
            }
        };

        const rested = energy.value / energy.max;
        const enCol = rested > 0.5 ? 0x69c94a : rested > 0.2 ? 0xf2c94c : 0xd9432f;
        const enShine = rested > 0.5 ? 0xb4f299 : rested > 0.2 ? 0xfff0a6 : 0xff9a8a;
        bar(GAME_WIDTH - 56, health.value / health.max, 0xd9432f, 0xff9a8a);
        bar(GAME_WIDTH - 24, rested, enCol, enShine);

        this.healthText.setText(`${health.value}`);
        this.energyText.setText(`${energy.value}`);
    }

    private createHotbar ()
    {
        this.slotGraphics = this.add.graphics();
        this.icons = [];
        this.counts = [];
        this.locks = [];

        for (let i = 0; i < HOTBAR_SIZE; i++)
        {
            const x = BAR_X + i * (SLOT + GAP);

            // 16px art at 2x; hidden while the slot is empty.
            this.icons.push(this.add.image(x + SLOT / 2, BAR_Y + SLOT / 2, TextureKey.Items).setScale(2).setVisible(false));
            this.add.text(x + 4, BAR_Y + 2, HOTBAR_KEYS[i], {
                fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#6b3b19',
            });
            this.counts.push(
                this.add.text(x + SLOT - 3, BAR_Y + SLOT - 1, '', { ...TEXT_STYLE, fontSize: 12, strokeThickness: 3 })
                    .setOrigin(1, 1)
            );
            this.locks.push(
                this.add.text(x + SLOT - 2, BAR_Y + 1, '🔒', { fontFamily: 'Arial', fontSize: 10 })
                    .setOrigin(1, 0)
                    .setVisible(false)
            );
        }

        this.itemName = this.add.text(GAME_WIDTH / 2, BAR_Y - 18, '', { ...TEXT_STYLE, fontSize: 14 })
            .setOrigin(0.5);

        this.refreshHotbar();
    }

    private refreshHotbar ()
    {
        const g = this.slotGraphics;
        g.clear();

        // Outer Stardew wooden plank frame wrapping all 12 slots
        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(BAR_X - 8, BAR_Y - 7, BAR_WIDTH + 16, SLOT + 14, 9);
        g.fillStyle(WOOD_MID, 1).fillRoundedRect(BAR_X - 5, BAR_Y - 4, BAR_WIDTH + 10, SLOT + 8, 7);
        g.fillStyle(WOOD_LIGHT, 0.8).fillRect(BAR_X - 3, BAR_Y - 3, BAR_WIDTH + 6, 3);

        for (let i = 0; i < HOTBAR_SIZE; i++)
        {
            const x = BAR_X + i * (SLOT + GAP);
            const item = hotbar.itemAt(i);
            const selected = i === hotbar.selected;

            // Warm parchment slot cell
            g.fillStyle(PARCHMENT, 1).fillRoundedRect(x, BAR_Y, SLOT, SLOT, 4);
            g.lineStyle(1.5, PARCHMENT_BORDER, 1).strokeRoundedRect(x, BAR_Y, SLOT, SLOT, 4);

            // Iconic Stardew bright red border on the selected slot
            if (selected)
            {
                g.lineStyle(3, 0xd93829, 1).strokeRoundedRect(x - 1, BAR_Y - 1, SLOT + 2, SLOT + 2, 5);
            }

            const level = item ? upgrades.level(item.id) : 0;
            if (level > 0)
            {
                g.fillStyle(level === 1 ? 0xd08850 : level === 2 ? 0xbec7d4 : 0xf2c94c, 1);
                g.fillRect(x + SLOT - 11, BAR_Y + 4, 7, 7);
            }

            const locked = !!item && !skills.canUseItem(item.id);
            this.icons[i].setVisible(!!item).setAlpha(locked ? 0.55 : 1);
            if (item) { this.icons[i].setFrame(item.id); }
            this.counts[i].setText(item && item.kind !== 'tool' ? String(hotbar.slots[i]?.count) : '');
            this.locks[i].setVisible(locked);
        }

        const held = hotbar.selectedItem();
        const req = held ? skills.requiredSkillFor(held.id) : null;
        if (held && req && !skills.has(req.id))
        {
            this.itemName.setText(`${held.name}  ·  🔒 Requires Skill: ${req.name} ([K])`).setColor('#ff9e8a');
        }
        else
        {
            this.itemName.setText(held ? held.name : '').setColor('#ffffff');
        }
    }
}
