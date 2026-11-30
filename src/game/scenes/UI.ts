import { GameObjects, Input, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { DAY_END_MINUTES, DAY_START_MINUTES, GAME_WIDTH, GameEvent, HOTBAR_KEYS, HOTBAR_SIZE, SceneKey, TextureKey, TILE_SIZE } from '../config';
import { debugStore } from '../debug/debugStore';
import { standFrame } from '../entities/playerSprite';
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
    private levelText: GameObjects.Text;
    private healthText: GameObjects.Text;
    private xpText: GameObjects.Text;
    private energyText: GameObjects.Text;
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
    private combatSkillHit: GameObjects.Zone;
    private combatSkillHover = false;
    private lastCombatSkillState = '';
    private buffSkillGfx: GameObjects.Graphics;
    private buffSkillIcon: GameObjects.Image;
    private buffSkillKey: GameObjects.Text;
    private buffSkillTimer: GameObjects.Text;
    private buffSkillHit: GameObjects.Zone;
    private buffSkillHover = false;
    private lastBuffSkillState = '';
    private skillBadgeGfx: GameObjects.Graphics;
    private skillBadgeText: GameObjects.Text;
    private lastSpBadge = -1;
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
        this.lastBuffSkillState = '';
        this.lastSpBadge = -1;
        this.lastDialKey = '';
        this.lastCalendar = '';
        this.lastTime = '';
        this.lastMoney = -1;
        this.lastForecast = '';
        this.lastBuffs = '';

        // Debug telemetry (hidden unless a debug visual toggle is enabled in F2 panel).
        this.info = this.add.text(12, 84, '', {
            fontFamily: 'monospace', fontSize: 12, color: '#9ad1ff',
            stroke: '#000000', strokeThickness: 3,
        }).setVisible(false);

        this.createStatusCluster();
        this.createBuffSkillButton();
        this.createCombatSkillButton();
        this.createPetSkillButton();
        this.createClockPanel();
        this.createQuickButtons();

        this.forecast = this.add.text(GAME_WIDTH - 14, 152, '', { ...TEXT_STYLE, fontSize: 12, color: '#cfe0ff' })
            .setOrigin(1, 0);
        this.buffLabel = this.add.text(GAME_WIDTH - 14, 170, '', { ...TEXT_STYLE, fontSize: 12, color: '#74d6ff' })
            .setOrigin(1, 0);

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
            this.lastBuffSkillState = '';
            this.refreshCombatSkillButton();
            this.refreshBuffSkillButton();
            this.refreshSkillBadge();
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
        const unsubscribeProgress = progress.subscribe(() =>
        {
            this.drawBars();
            this.refreshSkillBadge();
        });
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

    /** Clickable bottom-right [B] Power-Release Buff Aura button (hidden until unlocked in the Skill Tree). */
    private createBuffSkillButton ()
    {
        const x = GAME_WIDTH - 72;
        const y = 408;
        const size = 56;
        const cx = x + size / 2;
        const cy = y + size / 2;

        this.buffSkillGfx = this.add.graphics();
        this.buffSkillIcon = this.add.image(cx, cy - 3, TextureKey.Items, 'honey').setScale(1.9);
        this.buffSkillKey = this.add.text(x + 4, y + 3, 'B', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe57f',
            backgroundColor: '#3a1f0d', padding: { x: 4, y: 1 },
        });
        this.buffSkillTimer = this.add.text(cx, y + size - 7, '', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffffff',
            stroke: '#241206', strokeThickness: 3,
        }).setOrigin(0.5);

        this.buffSkillHit = this.add.zone(cx, cy, size + 6, size + 6).setInteractive({ useHandCursor: true });
        this.buffSkillHit.on('pointerover', () => { this.buffSkillHover = true; });
        this.buffSkillHit.on('pointerout', () => { this.buffSkillHover = false; });
        this.buffSkillHit.on('pointerdown', () =>
        {
            const game = this.scene.get(SceneKey.Game) as Game;
            if (this.scene.isPaused(SceneKey.Game) || !skills.activeBuffSkillDef) { return; }
            game.activatePowerBuff();
        });
        this.refreshBuffSkillButton();
    }

    private refreshBuffSkillButton ()
    {
        const def = skills.activeBuffSkillDef;
        const hasV = !!skills.activeSkillDef;
        const active = buffs.activePowerBuff;
        const activeMs = def && active && active.kind === def.id ? active.remainingMs : 0;
        const cdMs = skills.buffCooldownRemainingMs;
        const stateKey = `${def?.id ?? 'locked'}|${hasV ? 1 : 0}|${this.buffSkillHover ? 1 : 0}|${Math.ceil(activeMs / 250)}|${Math.ceil(cdMs / 250)}`;
        if (stateKey === this.lastBuffSkillState) { return; }
        this.lastBuffSkillState = stateKey;

        const g = this.buffSkillGfx.clear();
        if (!def)
        {
            this.buffSkillIcon.setVisible(false);
            this.buffSkillKey.setVisible(false);
            this.buffSkillTimer.setVisible(false);
            this.buffSkillHit.disableInteractive();
            return;
        }

        const x = GAME_WIDTH - 72;
        const y = hasV ? 408 : 472;
        const size = 56;
        const cx = x + size / 2;
        const cy = y + size / 2;

        this.buffSkillIcon.setPosition(cx, cy - 3).setVisible(true);
        this.buffSkillKey.setPosition(x + 4, y + 3).setText('B').setVisible(true);
        this.buffSkillTimer.setPosition(cx, y + size - 7).setVisible(true);
        this.buffSkillHit.setPosition(cx, cy).setInteractive({ useHandCursor: true });

        const ready = activeMs <= 0 && cdMs <= 0;
        const borderCol = activeMs > 0
            ? 0xffdf59
            : ready && this.buffSkillHover
            ? 0xffe57f
            : ready
            ? 0xd68c45
            : 0x7a563b;
        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 3, y - 3, size + 6, size + 6, 10);
        g.fillStyle(borderCol, 1).fillRoundedRect(x - 1, y - 1, size + 2, size + 2, 8);

        const bgCol = activeMs > 0
            ? 0x614414
            : def.branch === 'blade'
            ? 0x6b1d1b
            : def.branch === 'ranger'
            ? 0x1e5c34
            : def.branch === 'artificer'
            ? 0x1c4775
            : 0x543c1a;
        g.fillStyle(bgCol, 1).fillRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);

        this.buffSkillIcon.setFrame(def.icon).setScale(1.9).setAlpha(cdMs > 0 && activeMs <= 0 ? 0.52 : 1);

        if (activeMs > 0 && active)
        {
            const pct = Math.min(1, activeMs / Math.max(1, active.durationMs));
            g.lineStyle(2.5, 0xfff099, 0.95).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            g.fillStyle(def.color, 0.26).fillRect(x + 3, y + size - 5, Math.round((size - 6) * pct), 3);
            this.buffSkillTimer.setText(`★ ${Math.ceil(activeMs / 1000)}s`).setColor('#ffe066');
        }
        else if (cdMs > 0)
        {
            const pct = Math.min(1, cdMs / def.cooldownMs);
            const h = Math.round((size - 4) * pct);
            g.fillStyle(0x0f1118, 0.62).fillRect(x + 2, y + 2 + (size - 4 - h), size - 4, h);
            this.buffSkillTimer.setText(`${Math.ceil(cdMs / 1000)}s`).setColor('#d0d6e0');
        }
        else
        {
            g.lineStyle(1.5, def.accentColor, this.buffSkillHover ? 0.95 : 0.65).strokeRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);
            this.buffSkillTimer.setText(def.shortLabel.toUpperCase()).setColor('#ffe484');
        }
    }

    /** Clickable bottom-right [V] Combat Active Skill button (hidden until unlocked; no duplicate [K] shortcut). */
    private createCombatSkillButton ()
    {
        const x = GAME_WIDTH - 72;
        const y = 472;
        const size = 56;
        const cx = x + size / 2;
        const cy = y + size / 2;

        this.combatSkillGfx = this.add.graphics();
        this.combatSkillIcon = this.add.image(cx, cy - 3, TextureKey.Items, 'sword').setScale(2);
        this.combatSkillKey = this.add.text(x + 4, y + 3, 'V', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe57f',
            backgroundColor: '#3a1f0d', padding: { x: 4, y: 1 },
        });
        this.combatSkillTimer = this.add.text(cx, y + size - 7, '', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffffff',
            stroke: '#241206', strokeThickness: 3,
        }).setOrigin(0.5);

        this.combatSkillHit = this.add.zone(cx, cy, size + 6, size + 6).setInteractive({ useHandCursor: true });
        this.combatSkillHit.on('pointerover', () => { this.combatSkillHover = true; });
        this.combatSkillHit.on('pointerout', () => { this.combatSkillHover = false; });
        this.combatSkillHit.on('pointerdown', () =>
        {
            const game = this.scene.get(SceneKey.Game) as Game;
            if (this.scene.isPaused(SceneKey.Game) || !skills.activeSkillDef) { return; }
            game.activateCombatSkill();
        });
        this.refreshCombatSkillButton();
    }

    private refreshCombatSkillButton ()
    {
        const def = skills.activeSkillDef;
        const cdMs = skills.cooldownRemainingMs;
        const stateKey = `${def?.id ?? 'none'}|${this.combatSkillHover ? 1 : 0}|${Math.ceil(cdMs / 250)}`;
        if (stateKey === this.lastCombatSkillState) { return; }
        this.lastCombatSkillState = stateKey;

        const g = this.combatSkillGfx.clear();
        if (!def)
        {
            this.combatSkillIcon.setVisible(false);
            this.combatSkillKey.setVisible(false);
            this.combatSkillTimer.setVisible(false);
            this.combatSkillHit.disableInteractive();
            return;
        }

        const x = GAME_WIDTH - 72;
        const y = 472;
        const size = 56;
        this.combatSkillIcon.setVisible(true);
        this.combatSkillKey.setText('V').setVisible(true);
        this.combatSkillTimer.setVisible(true);
        this.combatSkillHit.setInteractive({ useHandCursor: true });

        const ready = cdMs <= 0;
        const borderCol = ready && this.combatSkillHover
            ? 0xffe57f
            : ready
            ? 0xd68c45
            : 0x7a563b;

        g.fillStyle(WOOD_DARK, 1).fillRoundedRect(x - 3, y - 3, size + 6, size + 6, 10);
        g.fillStyle(borderCol, 1).fillRoundedRect(x - 1, y - 1, size + 2, size + 2, 8);

        const bgCol = def.branch === 'blade'
            ? 0x6b221c
            : def.branch === 'ranger'
            ? 0x225c2e
            : 0x224c78;
        g.fillStyle(bgCol, 1).fillRoundedRect(x + 2, y + 2, size - 4, size - 4, 6);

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

    /** Clickable bottom-left [R] Companion Skill action button on the far left of the HUD. */
    private createPetSkillButton ()
    {
        const x = 16;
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

        const x = 16;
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

        // Crisp SP badge on the top-right [K] Skills button whenever unspent Skill Points exist
        this.skillBadgeGfx = this.add.graphics();
        this.skillBadgeText = this.add.text(GAME_WIDTH - 117, 121, '', {
            fontFamily: 'Arial', fontSize: 9, fontStyle: 'bold', color: '#fff8d6',
        }).setOrigin(0.5);
        this.refreshSkillBadge();
    }

    private refreshSkillBadge ()
    {
        const sp = skills.availablePoints;
        if (sp === this.lastSpBadge) { return; }
        this.lastSpBadge = sp;

        const g = this.skillBadgeGfx.clear();
        if (sp <= 0)
        {
            this.skillBadgeText.setVisible(false);
            return;
        }
        const bx = GAME_WIDTH - 117;
        const by = 121;
        g.fillStyle(0x3a1808, 1).fillCircle(bx, by, 7.5);
        g.fillStyle(0xd9432f, 1).fillCircle(bx, by, 6.2);
        g.lineStyle(1, 0xffe066, 0.95).strokeCircle(bx, by, 6.5);
        this.skillBadgeText.setText(sp > 9 ? '9+' : String(sp)).setVisible(true);
    }

    update ()
    {
        const game = this.scene.get(SceneKey.Game) as Game;
        const { x, y } = game.player;
        this.growthHud.update();
        this.refreshBuffSkillButton();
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
        const buffNames: Record<string, string> = {
            swift: 'Swift',
            ironbark: 'Ironbark',
            focus_aura: 'Focus',
            crimson_berserk: 'Berserk',
            tempest_focus: 'Tempest',
            solar_aegis: 'Solar Aegis',
        };
        const buffText = activeBuffs.length === 0
            ? ''
            : activeBuffs.map(b => `${buffNames[b.kind] ?? b.kind} ${Math.ceil(b.remainingMs / 1000)}s`).join('  ');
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

    /**
     * Unified top-left Character Status Cluster (anchored to top-left safe area, event-driven):
     * Riveted copper-brass portrait/level medallion connected to 3 segmented horizontal glass tubes
     * (Red = HP, Blue = XP / Level, Green = Energy). Clicking the medallion opens Character Stats [P].
     */
    private createStatusCluster ()
    {
        const cx = 42;
        const cy = 40;
        const barX = 82;
        const barW = 144;
        const barH = 14;
        const rows = [14, 33, 52];

        const frame = this.add.graphics();
        const OUTLINE = 0x261509;
        const BRASS_DARK = 0x994e14;
        const BRASS_MID = 0xd67d28;
        const BRASS_HI = 0xf7be59;
        const SLATE = 0x454347;
        const SLATE_DARK = 0x302e32;

        // 1. Connecting dark ribbed pipes & brass collars behind the bars
        for (const y of rows)
        {
            const midY = y + barH / 2;
            // Ribbed connector pipe linking circular medallion to left brass collar
            frame.fillStyle(OUTLINE, 1).fillRect(62, y, 18, barH);
            frame.fillStyle(SLATE, 1).fillRect(62, y + 2, 18, barH - 4);
            frame.fillStyle(0x636068, 1).fillRect(62, y + 3, 18, 2);
            for (let rx = 65; rx <= 75; rx += 4)
            {
                frame.fillStyle(OUTLINE, 0.7).fillRect(rx, y + 2, 1, barH - 4);
            }

            // Tube outer dark steel casing
            frame.fillStyle(OUTLINE, 1).fillRect(barX - 2, y - 1, barW + 4, barH + 2);

            // Right connector stub before colored end-cap
            frame.fillStyle(OUTLINE, 1).fillRect(barX + barW + 2, y, 14, barH);
            frame.fillStyle(SLATE, 1).fillRect(barX + barW + 2, y + 2, 12, barH - 4);

            // Left & right brass collars around the glass tube
            for (const colX of [barX - 7, barX + barW + 1, barX + barW + 12])
            {
                frame.fillStyle(OUTLINE, 1).fillRoundedRect(colX - 1, y - 2, 8, barH + 4, 2);
                frame.fillStyle(BRASS_DARK, 1).fillRect(colX, y - 1, 6, barH + 2);
                frame.fillStyle(BRASS_MID, 1).fillRect(colX + 1, y, 4, barH);
                frame.fillStyle(BRASS_HI, 1).fillRect(colX + 1, y + 1, 4, 3);
            }

            // Rightmost colored bulb end-cap outline
            frame.fillStyle(OUTLINE, 1).fillCircle(barX + barW + 20, midY, 6.5);
        }

        // Colored glass bulb end-caps (Red HP, Blue XP, Green Energy)
        const caps = [
            { y: rows[0] + barH / 2, col: 0xc92c3c, hi: 0xff808c },
            { y: rows[1] + barH / 2, col: 0x2f75ba, hi: 0x82d0ff },
            { y: rows[2] + barH / 2, col: 0x52b52c, hi: 0xb4f288 },
        ];
        for (const cap of caps)
        {
            frame.fillStyle(cap.col, 1).fillCircle(barX + barW + 20, cap.y, 4.8);
            frame.fillStyle(cap.hi, 0.9).fillCircle(barX + barW + 21, cap.y - 1.5, 1.8);
        }

        // 2. Left Circular Riveted Copper-Brass Medallion
        frame.fillStyle(OUTLINE, 1).fillCircle(cx, cy, 30);
        frame.fillStyle(BRASS_DARK, 1).fillCircle(cx, cy, 28);
        frame.fillStyle(BRASS_MID, 1).fillCircle(cx, cy, 26.5);
        frame.lineStyle(2, BRASS_HI, 0.85).strokeCircle(cx, cy, 25);

        // Dark recessed interior plate with horizontal metallic grooves (matching reference style)
        frame.fillStyle(OUTLINE, 1).fillCircle(cx, cy, 21);
        frame.fillStyle(SLATE, 1).fillCircle(cx, cy, 19.5);
        frame.fillStyle(SLATE_DARK, 0.55).fillRect(cx - 17, cy - 6, 34, 2);
        frame.fillStyle(SLATE_DARK, 0.55).fillRect(cx - 18, cy + 4, 36, 2);
        frame.lineStyle(1.5, 0x211e24, 0.85).strokeCircle(cx, cy, 19.5);

        // 4 Corner brass screw rivets around the medallion ring
        for (const [dx, dy] of [[-17, -17], [17, -17], [-17, 17], [17, 17]] as const)
        {
            const rx = cx + dx;
            const ry = cy + dy;
            frame.fillStyle(OUTLINE, 1).fillCircle(rx, ry, 6.2);
            frame.fillStyle(BRASS_MID, 1).fillCircle(rx, ry, 5);
            frame.fillStyle(BRASS_HI, 0.9).fillCircle(rx - 1, ry - 1, 2);
            frame.fillStyle(OUTLINE, 1).fillCircle(rx, ry, 3.2);
            frame.fillStyle(SLATE, 1).fillCircle(rx, ry, 2.2);
            frame.lineStyle(1, OUTLINE, 1).lineBetween(rx - 1.5, ry + 1.5, rx + 1.5, ry - 1.5);
        }

        // Character pixel portrait centered inside the medallion
        this.add.image(cx, cy - 1, TextureKey.Player, standFrame('down')).setScale(1.32);

        // Compact wooden/gold Level pill tucked cleanly at bottom of the medallion
        frame.fillStyle(OUTLINE, 1).fillRoundedRect(cx - 21, cy + 17, 42, 16, 5);
        frame.fillStyle(BRASS_MID, 1).fillRoundedRect(cx - 19, cy + 18, 38, 14, 4);
        frame.fillStyle(0x3b1f0c, 1).fillRoundedRect(cx - 17, cy + 20, 34, 10, 3);
        this.levelText = this.add.text(cx, cy + 25, 'Lv 1', {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffe57f',
        }).setOrigin(0.5);

        // Clickable medallion -> opens Character Stats [P]
        const hit = this.add.zone(cx, cy, 62, 66).setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () =>
        {
            const game = this.scene.get(SceneKey.Game) as Game;
            if (this.scene.isPaused(SceneKey.Game)) { return; }
            sfx.play('select');
            game.scene.pause();
            this.scene.launch(SceneKey.Character);
        });

        // Dynamic bar fills graphics & high-contrast centered value labels
        this.energyBar = this.add.graphics();
        const labelStyle = {
            fontFamily: 'Arial', fontSize: 10, fontStyle: 'bold', color: '#ffffff',
            stroke: '#1a0e06', strokeThickness: 2.5,
        };
        const tx = barX + barW / 2;
        this.healthText = this.add.text(tx, rows[0] + barH / 2, '', labelStyle).setOrigin(0.5);
        this.xpText = this.add.text(tx, rows[1] + barH / 2, '', labelStyle).setOrigin(0.5);
        this.energyText = this.add.text(tx, rows[2] + barH / 2, '', labelStyle).setOrigin(0.5);
    }

    /** Event-driven redraw of the 3 segmented glass bars (HP / XP / Energy) and Level badge. */
    private drawBars ()
    {
        const barX = 82;
        const barW = 144;
        const barH = 14;
        const segments = 12;
        const segW = barW / segments;
        const rows = [14, 33, 52];
        const g = this.energyBar.clear();

        const drawSegmentedTube = (y: number, part: number, topCol: number, botCol: number, hiCol: number) =>
        {
            const pct = Math.max(0, Math.min(1, part));
            const fillW = Math.round(barW * pct);

            // Empty dark glass interior
            g.fillStyle(0x2d2b30, 1).fillRect(barX, y + 1, barW, barH - 2);
            g.fillStyle(0x434048, 0.7).fillRect(barX, y + 1, barW, 5);

            // Filled liquid with upper highlight + lower depth shade
            if (fillW > 0)
            {
                g.fillStyle(botCol, 1).fillRect(barX, y + 1, fillW, barH - 2);
                g.fillStyle(topCol, 1).fillRect(barX, y + 1, fillW, Math.floor((barH - 2) * 0.58));
                g.fillStyle(hiCol, 0.55).fillRect(barX, y + 2, fillW, 2);
            }

            // Crisp 12-segment vertical glass dividers (matching the riveted segmented gauge look)
            g.lineStyle(1, 0x1e130c, 0.72);
            for (let s = 1; s < segments; s++)
            {
                const sx = Math.round(barX + s * segW);
                g.lineBetween(sx, y + 1, sx, y + barH - 1);
            }
        };

        // Row 1: Red Health (HP)
        drawSegmentedTube(rows[0], health.value / Math.max(1, health.max), 0xe64353, 0x991c2b, 0xff9ea8);

        // Row 2: Blue XP / Level Progress
        const nextXp = progress.next;
        const xpPart = nextXp === null ? 1 : progress.into / Math.max(1, nextXp);
        drawSegmentedTube(rows[1], xpPart, 0x3fa8d8, 0x24568a, 0x99e0ff);

        // Row 3: Green Energy (shifts amber/red when low)
        const rested = energy.value / Math.max(1, energy.max);
        const [enTop, enBot, enHi] = rested > 0.45
            ? [0x76d63c, 0x3b8a22, 0xc2ff99]
            : rested > 0.2
            ? [0xf2c94c, 0xa87c18, 0xfff0a6]
            : [0xe64b3c, 0x99241b, 0xffa69e];
        drawSegmentedTube(rows[2], rested, enTop, enBot, enHi);

        this.levelText.setText(`Lv ${progress.level}`);
        this.healthText.setText(`HP ${health.value}/${health.max}`);
        this.xpText.setText(nextXp === null ? 'XP MAX' : `XP ${progress.into}/${nextXp}`);
        this.energyText.setText(`EN ${energy.value}/${energy.max}`);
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
