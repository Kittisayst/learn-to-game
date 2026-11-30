import { GameObjects, Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { sfx } from '../audio/sfx';
import { GameEvent, GAME_WIDTH, SceneKey, TextureKey } from '../config';
import { claimHeartEvent, pendingHeartEvent, type HeartEventDef } from '../dialogue/heartEvents';
import { dialogueFor, line } from '../dialogue/library';
import { Conversation } from '../dialogue/runner';
import { worldFor } from '../dialogue/world';
import { isOpen, NPC_SHOP, OPENING, type ShopId } from '../items/shops';
import { getNpc } from '../npcs/npcs';
import { clock } from '../state/clock';
import { greenhouse, GREENHOUSE_COST } from '../state/greenhouse';
import { house, HOUSE_UPGRADE_COST } from '../state/house';
import { MAX_FRIENDSHIP, social } from '../state/social';
import type { Game } from './Game';

const BOX = { x: 60, y: 318, width: GAME_WIDTH - 120, height: 208 };
const TEXT_X = BOX.x + 150;
const TYPE_MS = 18; // per character
const TEXT_STYLE = { fontFamily: 'Arial', color: '#ffffff' };

export interface DialogueData
{
    npc: string;
}

/** The conversation box, drawn over the paused Game scene. Click / Space / E to continue, ESC to leave. */
export class Dialogue extends Scene
{
    private npc = '';
    private talk: Conversation;
    private body: GameObjects.Text;
    private hearts: GameObjects.Text;
    private more: GameObjects.Text;
    private options: GameObjects.Text[] = [];
    private full = '';
    private shown = 0;
    private typing = 0;
    private heartEvent: HeartEventDef | null = null;
    private heartIndex = 0;
    private houseBtn: GameObjects.Text | null = null;
    private greenhouseBtn: GameObjects.Text | null = null;

    constructor ()
    {
        super(SceneKey.Dialogue);
    }

    init (data: DialogueData)
    {
        this.npc = data.npc;
        this.options = [];
        this.heartEvent = null;
        this.heartIndex = 0;
        this.houseBtn = null;
        this.greenhouseBtn = null;
    }

    create ()
    {
        const graph = dialogueFor(this.npc);
        if (!graph) { this.close(); return; }

        this.heartEvent = pendingHeartEvent(this.npc);
        const isHeart = !!this.heartEvent;

        const npcDef = getNpc(this.npc);
        const g = this.add.graphics();
        g.fillStyle(isHeart ? 0x6b3a12 : 0x522a11, 1).fillRoundedRect(BOX.x - 5, BOX.y - 5, BOX.width + 10, BOX.height + 10, 10);
        g.fillStyle(isHeart ? 0xffe066 : 0xc9823c, 1).fillRoundedRect(BOX.x - 3, BOX.y - 3, BOX.width + 6, BOX.height + 6, 8);
        g.fillStyle(0x211916, 0.97).fillRoundedRect(BOX.x, BOX.y, BOX.width, BOX.height, 6);
        this.add.image(BOX.x + 72, BOX.y + 98, TextureKey.Npcs, `${this.npc}_down`).setScale(5);
        this.add.text(TEXT_X, BOX.y + 12, npcDef?.name ?? this.npc, { ...TEXT_STYLE, fontSize: 20, color: '#f6cb67' });
        if (this.heartEvent)
        {
            this.add.text(TEXT_X, BOX.y + 35, `♥ HEART EVENT (${this.heartEvent.hearts}♥)  ·  ${this.heartEvent.title}`, {
                ...TEXT_STYLE, fontSize: 13, fontStyle: 'bold', color: '#ff9ec2',
            });
        }
        else if (npcDef?.title)
        {
            this.add.text(TEXT_X, BOX.y + 35, npcDef.title, { ...TEXT_STYLE, fontSize: 12, color: '#c8b094' });
        }
        this.hearts = this.add.text(BOX.x + BOX.width - 16, BOX.y + 16, '', { ...TEXT_STYLE, fontSize: 18, color: '#ff7a9c' })
            .setOrigin(1, 0);

        // If this villager runs a specialty shop, offer a quick [S] Open Shop button right in dialogue!
        const shopId = NPC_SHOP[this.npc];
        if (shopId && !this.heartEvent)
        {
            const open = isOpen(clock.minutes);
            const label = open ? '[S] Open Shop' : `Closed (${OPENING.from / 60}:00-${OPENING.to / 60}:00)`;
            const btn = this.add.text(BOX.x + BOX.width - 135, BOX.y + 14, label, {
                ...TEXT_STYLE,
                fontSize: 13,
                fontStyle: 'bold',
                color: open ? '#3b1e08' : '#b8a898',
                backgroundColor: open ? '#f6cb67' : '#3a2c24',
                padding: { x: 10, y: 4 },
            }).setOrigin(1, 0);
            if (open)
            {
                btn.setInteractive({ useHandCursor: true })
                    .on('pointerover', () => btn.setBackgroundColor('#ffe594'))
                    .on('pointerout', () => btn.setBackgroundColor('#f6cb67'))
                    .on('pointerdown', () => this.openNpcShop(shopId));
            }
        }

        // Noy asks about the lessons read at the library.
        if (this.npc === 'noy' && !this.heartEvent)
        {
            this.add.text(BOX.x + BOX.width - 16, BOX.y + 42, '[T] Take a quiz', {
                ...TEXT_STYLE,
                fontSize: 13,
                fontStyle: 'bold',
                color: '#3b1e08',
                backgroundColor: '#f6cb67',
                padding: { x: 10, y: 4 },
            }).setOrigin(1, 0)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.takeQuiz());
        }

        // Boun (Carpenter) offers Farmhouse Lv 2 expansion & Farm Greenhouse repair!
        if (this.npc === 'boun' && !this.heartEvent)
        {
            const done = house.upgraded;
            const label = done
                ? '✓ House Lv 2'
                : `[U] Upgrade House (${HOUSE_UPGRADE_COST.money}g, 40 Wood, 15 Stone)`;
            this.houseBtn = this.add.text(BOX.x + BOX.width - 16, BOX.y + 42, label, {
                ...TEXT_STYLE,
                fontSize: 12,
                fontStyle: 'bold',
                color: done ? '#a8ff9e' : '#ffffff',
                backgroundColor: done ? '#285936' : '#3c6e8f',
                padding: { x: 9, y: 3 },
            }).setOrigin(1, 0);
            if (!done)
            {
                this.houseBtn.setInteractive({ useHandCursor: true })
                    .on('pointerover', () => this.houseBtn?.setBackgroundColor('#528db5'))
                    .on('pointerout', () => this.houseBtn?.setBackgroundColor('#3c6e8f'))
                    .on('pointerdown', () => this.upgradeHouse());
            }

            const ghDone = greenhouse.unlocked;
            const ghLabel = ghDone
                ? '✓ Greenhouse Open'
                : `[G] Repair Greenhouse (${GREENHOUSE_COST.money}g, 30 Wood, 20 Stone)`;
            this.greenhouseBtn = this.add.text(BOX.x + BOX.width - 16, BOX.y + 66, ghLabel, {
                ...TEXT_STYLE,
                fontSize: 12,
                fontStyle: 'bold',
                color: ghDone ? '#a8ff9e' : '#ffffff',
                backgroundColor: ghDone ? '#285936' : '#3d7c52',
                padding: { x: 9, y: 3 },
            }).setOrigin(1, 0);
            if (!ghDone)
            {
                this.greenhouseBtn.setInteractive({ useHandCursor: true })
                    .on('pointerover', () => this.greenhouseBtn?.setBackgroundColor('#52a16c'))
                    .on('pointerout', () => this.greenhouseBtn?.setBackgroundColor('#3d7c52'))
                    .on('pointerdown', () => this.repairGreenhouse());
            }
        }

        this.body = this.add.text(TEXT_X, BOX.y + 68, '', {
            ...TEXT_STYLE, fontSize: 17, wordWrap: { width: BOX.width - 170 }
        });
        this.more = this.add.text(BOX.x + BOX.width - 16, BOX.y + BOX.height - 12, '▼', { ...TEXT_STYLE, fontSize: 14 })
            .setOrigin(1, 1);

        this.input.on('pointerdown', (_pointer: unknown, over: unknown[]) =>
        {
            if (over.length === 0) { this.advance(); } // clicks on an option are handled by the option
        });
        this.input.keyboard?.on('keydown', (event: KeyboardEvent) =>
        {
            if (event.repeat) { return; }

            if (event.key === 'Escape') { this.close(); return; }
            if (event.key.toLowerCase() === 't' && this.npc === 'noy' && !this.heartEvent) { this.takeQuiz(); return; }
            if (event.key.toLowerCase() === 's' && !this.heartEvent)
            {
                const shopId = NPC_SHOP[this.npc];
                if (shopId && isOpen(clock.minutes)) { this.openNpcShop(shopId); return; }
            }
            if (event.key.toLowerCase() === 'u' && this.npc === 'boun' && !this.heartEvent && !house.upgraded)
            {
                this.upgradeHouse();
                return;
            }
            if (event.key.toLowerCase() === 'g' && this.npc === 'boun' && !this.heartEvent && !greenhouse.unlocked)
            {
                this.repairGreenhouse();
                return;
            }
            if (event.key === ' ' || event.key === 'Enter' || event.key.toLowerCase() === 'e') { this.advance(); return; }

            const index = Number(event.key) - 1;
            if (!this.heartEvent && this.shown >= this.full.length && this.options[index]) { this.choose(index); }
        });

        this.talk = new Conversation(graph, worldFor(this.npc));
        this.present();
    }

    update (_time: number, delta: number)
    {
        if (this.shown >= this.full.length) { return; }

        this.typing += delta;
        while (this.typing >= TYPE_MS && this.shown < this.full.length)
        {
            this.typing -= TYPE_MS;
            this.shown++;
            if (this.shown % 4 === 0) { sfx.play('blip'); }
        }
        this.body.setText(this.full.slice(0, this.shown));
        if (this.shown >= this.full.length) { this.finishLine(); }
    }

    /** Show the conversation's current line (or active Heart Event line), or leave if done. */
    private present ()
    {
        this.options.forEach(o => o.destroy());
        this.options = [];
        this.more.setVisible(false);

        const points = Math.round(social.friendship(this.npc) / 2);
        this.hearts.setText('♥'.repeat(points) + '♡'.repeat(MAX_FRIENDSHIP / 2 - points));

        if (this.heartEvent)
        {
            if (this.heartIndex >= this.heartEvent.lines.length)
            {
                const reward = claimHeartEvent(this.heartEvent);
                sfx.play('levelup');
                const who = getNpc(this.npc)?.name ?? this.npc;
                EventBus.emit(GameEvent.Toast, `♥ ${who}: ${this.heartEvent.title}${reward ? ` (${reward})` : ''}`);
                this.close();
                return;
            }
            this.full = this.heartEvent.lines[this.heartIndex];
            this.shown = 0;
            this.typing = 0;
            this.body.setText('');
            return;
        }

        const view = this.talk.view;
        if (!view) { this.close(); return; }

        this.full = line(view.textId);
        this.shown = 0;
        this.typing = 0;
        this.body.setText('');
    }

    /** The line is fully typed: offer the choices, or a "continue" mark. */
    private finishLine ()
    {
        if (this.heartEvent)
        {
            this.more.setVisible(true);
            return;
        }
        const view = this.talk.view;
        if (!view) { return; }

        this.more.setVisible(view.options.length === 0);

        this.options = view.options.map((option, i) =>
        {
            const label = `${i + 1}. ${line(option.text, { item: option.item ?? '' })}`;
            const text = this.add.text(TEXT_X, BOX.y + BOX.height - 14 - (view.options.length - i) * 28, label, {
                ...TEXT_STYLE, fontSize: 17, backgroundColor: '#2c3147', padding: { x: 10, y: 3 }
            }).setInteractive({ useHandCursor: true });

            text.on('pointerover', () => text.setColor('#4dd0ff'));
            text.on('pointerout', () => text.setColor('#ffffff'));
            text.on('pointerdown', () => this.choose(i));
            return text;
        });
    }

    /** First press finishes the typing; the next one moves on (choices need picking). */
    private advance ()
    {
        if (this.shown < this.full.length)
        {
            this.shown = this.full.length;
            this.body.setText(this.full);
            this.finishLine();
            return;
        }

        if (this.heartEvent)
        {
            this.heartIndex += 1;
            this.present();
            return;
        }

        if (this.talk.view?.options.length === 0)
        {
            this.talk.advance();
            this.present();
        }
    }

    private upgradeHouse ()
    {
        const res = house.upgrade();
        sfx.play(res.ok ? 'levelup' : 'deny');
        if (res.ok) { sfx.play('chop', 0.6); }
        EventBus.emit(GameEvent.Toast, res.message);
        if (res.ok && this.houseBtn)
        {
            this.houseBtn.setText('✓ House Lv 2').setColor('#a8ff9e').setBackgroundColor('#285936').disableInteractive();
        }
    }

    private repairGreenhouse ()
    {
        const res = greenhouse.unlock();
        sfx.play(res.ok ? 'levelup' : 'deny');
        if (res.ok) { sfx.play('chop', 0.6); }
        EventBus.emit(GameEvent.Toast, res.message);
        if (res.ok && this.greenhouseBtn)
        {
            this.greenhouseBtn.setText('✓ Greenhouse Open').setColor('#a8ff9e').setBackgroundColor('#285936').disableInteractive();
        }
    }

    private choose (index: number)
    {
        sfx.play('select');
        this.talk.choose(index);
        this.present();
    }

    private takeQuiz ()
    {
        sfx.play('select');
        this.scene.stop();
        (this.scene.get(SceneKey.Game) as Game).openLearning('quiz');
    }

    private openNpcShop (shop: ShopId)
    {
        sfx.play('shop');
        this.scene.stop();
        this.scene.launch(SceneKey.Shop, { shop });
    }

    private close ()
    {
        this.scene.resume(SceneKey.Game);
        (this.scene.get(SceneKey.Game) as Game).save();
        this.scene.stop();
    }
}
