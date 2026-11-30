// Companion Pets overlay: adopt your first companion for free (additional pets 450g),
// switch active pet or rest at home, inspect RPG stats, and upgrade Lv 1 -> Lv 5 with gold & treats.
import { GameObjects } from 'phaser';
import { sfx } from '../audio/sfx';
import { GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { getItem } from '../items/items';
import { hotbar } from '../state/hotbar';
import { PET_ADOPT_COST, PET_LIST, PET_MAX_LEVEL, pets, type PetDef, type PetId } from '../state/pets';
import { wallet } from '../state/wallet';
import { Overlay, OVERLAY_TEXT } from './Overlay';

const WIDTH = 780;
const HEIGHT = 432;

export class Pets extends Overlay
{
    private panelLeft = 0;
    private panelTop = 0;
    private body?: GameObjects.Container;
    private feedbackText?: GameObjects.Text;
    private unsub?: () => void;

    constructor ()
    {
        super(SceneKey.Pets);
    }

    create ()
    {
        const { left, top } = this.panel('COMPANION PETS', WIDTH, HEIGHT, { tabs: true });
        this.panelLeft = left;
        this.panelTop = top;

        this.feedbackText = this.add.text(
            GAME_WIDTH / 2,
            top + HEIGHT - 22,
            'First pet is FREE! Press [R] outside to use your companion’s Active Skill  •  ESC to close',
            { ...OVERLAY_TEXT, fontSize: 12, color: '#e6c59c' }
        ).setOrigin(0.5);

        this.renderCards();
        this.unsub = pets.subscribe(() => this.renderCards());
        this.events.once('shutdown', () =>
        {
            this.unsub?.();
            this.unsub = undefined;
        });

        this.closeOnKey('');
    }

    private renderCards ()
    {
        this.body?.destroy(true);
        const container = this.add.container(0, 0);
        this.body = container;

        const { panelLeft: left, panelTop: top } = this;

        // Top gold pill
        const goldLabel = this.add.text(left + WIDTH - 54, top + 18, `${wallet.money}g`, {
            ...OVERLAY_TEXT, fontSize: 15, fontStyle: 'bold', color: '#ffe066',
        }).setOrigin(1, 0);
        container.add(goldLabel);

        const cardGap = 14;
        const padX = 20;
        const cardW = Math.floor((WIDTH - padX * 2 - cardGap * 2) / 3);
        const cardH = HEIGHT - 96;
        const cardY = top + 54;

        PET_LIST.forEach((def, idx) =>
        {
            const x = left + padX + idx * (cardW + cardGap);
            this.drawPetCard(container, def, x, cardY, cardW, cardH);
        });
    }

    private drawPetCard (container: GameObjects.Container, def: PetDef, x: number, y: number, w: number, h: number)
    {
        const owned = pets.isOwned(def.id);
        const active = pets.activeId === def.id;
        const level = pets.levelOf(def.id);
        const stats = pets.statsOf(def.id);
        const hp = pets.hpOf(def.id);
        const respawnMs = pets.respawnRemainingMs(def.id);
        const req = pets.nextUpgrade(def.id);

        const g = this.add.graphics();
        // Card border (golden glow if active)
        g.fillStyle(active ? 0xf6cb67 : 0x8b5526, 1).fillRoundedRect(x, y, w, h, 8);
        g.fillStyle(active ? 0x3b2a1e : 0x2b211c, 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, 6);

        // Portrait header box
        const pW = w - 24;
        const pH = 74;
        g.fillStyle(0x522a11, 1).fillRoundedRect(x + 12, y + 12, pW, pH, 6);
        g.fillStyle(def.id === 'bird' ? 0x5ca6e6 : 0x62a856, 1).fillRoundedRect(x + 14, y + 14, pW - 4, pH - 4, 4);
        g.fillStyle(def.id === 'bird' ? 0x9cd2ff : 0x4c8d42, 0.5).fillRect(x + 14, y + 48, pW - 4, 34);
        container.add(g);

        // Pet sprite preview (sleeping if resting/respawning)
        const frame = respawnMs > 0 ? `${def.id}_sleep` : `${def.id}_a`;
        const preview = this.add.image(x + w / 2, y + 50, TextureKey.Pets, frame).setScale(2.2);
        container.add(preview);

        // Status pill top-right of portrait
        const pillText = active
            ? (respawnMs > 0 ? `BED ${Math.ceil(respawnMs / 1000)}s` : 'ACTIVE')
            : owned
            ? `Lv ${level}/${PET_MAX_LEVEL}`
            : (pets.owned.length === 0 ? 'FREE' : `${PET_ADOPT_COST}g`);
        const pillColor = active
            ? (respawnMs > 0 ? '#7a3b2e' : '#2d7a3e')
            : owned
            ? '#5c3b1e'
            : '#2c5c8a';
        const pill = this.add.text(x + w - 18, y + 18, pillText, {
            fontFamily: 'Arial', fontSize: 11, fontStyle: 'bold', color: '#fff8e7',
            backgroundColor: pillColor, padding: { x: 6, y: 2 },
        }).setOrigin(1, 0);
        container.add(pill);

        // Name & role
        container.add(this.add.text(x + w / 2, y + 94, def.name, {
            ...OVERLAY_TEXT, fontSize: 16, fontStyle: 'bold', color: active ? '#ffe066' : '#fff6e8',
        }).setOrigin(0.5, 0));

        container.add(this.add.text(x + w / 2, y + 114, owned ? `Lv ${level} • ${def.role}` : def.role, {
            ...OVERLAY_TEXT, fontSize: 11, color: '#d4b48c',
        }).setOrigin(0.5, 0));

        // Stats row
        const statLine = `HP ${owned ? `${hp}/${stats.maxHp}` : stats.maxHp}   ATK ${stats.attack}   SPD ${stats.speed}`;
        container.add(this.add.text(x + w / 2, y + 134, statLine, {
            ...OVERLAY_TEXT, fontSize: 11, fontStyle: 'bold', color: '#b7f0b1',
        }).setOrigin(0.5, 0));

        // Active Skill box
        const skG = this.add.graphics();
        skG.fillStyle(0x1b1411, 0.92).fillRoundedRect(x + 12, y + 154, w - 24, 82, 5);
        skG.lineStyle(1, 0x7c4f2b, 0.7).strokeRoundedRect(x + 12, y + 154, w - 24, 82, 5);
        container.add(skG);

        const durSec = (stats.skillDurationMs / 1000).toFixed(1).replace(/\.0$/, '');
        const cdSec = Math.round(stats.skillCooldownMs / 1000);
        container.add(this.add.text(x + 18, y + 160, `[R] ${def.skillName} (${durSec}s / ${cdSec}s CD)`, {
            ...OVERLAY_TEXT, fontSize: 11, fontStyle: 'bold', color: '#f6cb67',
        }));

        container.add(this.add.text(x + 18, y + 177, def.skillDesc, {
            ...OVERLAY_TEXT, fontSize: 11, color: '#e6d6c3', wordWrap: { width: w - 36 },
        }));

        container.add(this.add.text(x + 18, y + 212, `★ ${def.passiveDesc}`, {
            ...OVERLAY_TEXT, fontSize: 10, color: '#9ed8ff', wordWrap: { width: w - 36 },
        }));

        // Buttons area
        const btnCenterX = x + w / 2;
        if (!owned)
        {
            const free = pets.owned.length === 0;
            const canAfford = free || wallet.money >= PET_ADOPT_COST;
            const label = free ? 'Adopt Companion (FREE)' : `Adopt (${PET_ADOPT_COST}g)`;
            this.makeCardButton(container, btnCenterX, y + h - 46, w - 32, label, canAfford ? '#2e7d32' : '#4a3d36', () =>
            {
                const res = pets.adopt(def.id);
                this.showFeedback(res.ok, res.message, def.id);
            });
            return;
        }

        // Owned: Follow / Rest button
        const toggleLabel = active ? 'Active ✓  (Click to Rest)' : 'Follow Me';
        const toggleBg = active ? '#6a4b29' : '#2e6f9e';
        this.makeCardButton(container, btnCenterX, y + h - 66, w - 32, toggleLabel, toggleBg, () =>
        {
            const res = pets.select(active ? null : def.id);
            this.showFeedback(res.ok, res.message, active ? undefined : def.id);
        });

        // Upgrade button (Lv 1 -> Lv 5)
        if (!req)
        {
            this.makeCardButton(container, btnCenterX, y + h - 28, w - 32, 'MAX LEVEL ★', '#4d3a1f', () =>
            {
                this.showFeedback(true, `${def.name} is already at Max Level (Lv ${PET_MAX_LEVEL})!`);
            });
        }
        else
        {
            const treatName = getItem(req.treat)?.name ?? req.treat;
            const haveTreats = hotbar.count(req.treat);
            const canUp = wallet.money >= req.money && haveTreats >= req.treats;
            const upLabel = `Lv ${req.level}: ${req.money}g + ${req.treats} ${treatName} (${haveTreats})`;
            this.makeCardButton(container, btnCenterX, y + h - 28, w - 32, upLabel, canUp ? '#9e5a16' : '#4a3d36', () =>
            {
                const res = pets.upgrade(def.id);
                if (res.ok) { sfx.play('levelup'); }
                this.showFeedback(res.ok, res.message);
            }, 11);
        }
    }

    private makeCardButton (
        container: GameObjects.Container,
        cx: number,
        cy: number,
        width: number,
        label: string,
        bgColor: string,
        onClick: () => void,
        fontSize = 12
    )
    {
        const btn = this.add.text(cx, cy, label, {
            ...OVERLAY_TEXT,
            fontSize,
            fontStyle: 'bold',
            backgroundColor: bgColor,
            fixedWidth: width,
            align: 'center',
            padding: { x: 6, y: 6 },
        })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        btn.on('pointerover', () => btn.setColor('#ffe066'));
        btn.on('pointerout', () => btn.setColor('#fff6e8'));
        btn.on('pointerdown', onClick);
        container.add(btn);
    }

    private showFeedback (ok: boolean, message: string, petSoundId?: PetId)
    {
        if (ok)
        {
            if (petSoundId)
            {
                sfx.play(petSoundId === 'dog' ? 'bark' : petSoundId === 'cat' ? 'meow' : 'screech');
            }
            else
            {
                sfx.play('select');
            }
        }
        else
        {
            sfx.play('deny');
        }
        this.feedbackText?.setText(message).setColor(ok ? '#b7f0b1' : '#ff9a8a');
    }
}
