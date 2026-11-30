// Placed village & farm defenses: Arrow Watchtower auto-turrets (7-tile range) and Spike Barricade thorn damage.
import { GameObjects, Scene } from 'phaser';
import { sfx } from '../audio/sfx';
import { TextureKey, TILE_SIZE } from '../config';
import { buffs } from '../state/buffs';
import { placed } from '../state/placed';
import { skills } from '../state/skills';
import type { Level } from '../world/Level';
import type { Beasts } from './Beasts';
import { burst } from './Effects';
import { createProjectile, stepProjectile, type Projectile } from './Projectiles';

export const WATCHTOWER_RANGE_PX = 7 * TILE_SIZE;
export const WATCHTOWER_DAMAGE = 20;
export const WATCHTOWER_COOLDOWN_MS = 1100;
export const BARRICADE_THORN_DAMAGE = 12;
export const BARRICADE_THORN_RANGE_PX = 18;
export const BARRICADE_COOLDOWN_MS = 900;

export class Defenses
{
    private readonly towerCooldowns = new Map<string, number>();
    private readonly spikeCooldowns = new Map<string, number>();
    private readonly arrows: { body: Projectile; sprite: GameObjects.Image }[] = [];
    private readonly arrowPool: GameObjects.Image[] = [];

    constructor (
        private readonly scene: Scene,
        private readonly level: Level,
        private readonly beasts: Beasts
    )
    {
        scene.events.once('shutdown', () =>
        {
            this.arrows.forEach(a => a.sprite.destroy());
            this.arrows.length = 0;
            this.arrowPool.forEach(s => s.destroy());
            this.arrowPool.length = 0;
        });
    }

    update (delta: number)
    {
        const ms = Math.min(delta, 50);
        this.updateArrows(ms);

        const items = placed.all(this.level.name);
        if (items.length === 0) { return; }

        // Only target real living enemies (skip combat training dummies)
        const enemies = this.beasts.living().filter(b => b.def.damage > 0);
        if (enemies.length === 0) { return; }

        for (const thing of items)
        {
            const key = `${thing.x},${thing.y}`;
            const center = this.level.tileCenter(thing.x, thing.y);

            if (thing.item === 'watchtower')
            {
                const cd = Math.max(0, (this.towerCooldowns.get(key) ?? 0) - ms);
                this.towerCooldowns.set(key, cd);
                if (cd > 0) { continue; }

                let best = enemies[0];
                let bestD = Math.hypot(best.mind.x - center.x, best.mind.y - center.y);
                for (let i = 1; i < enemies.length; i++)
                {
                    const d = Math.hypot(enemies[i].mind.x - center.x, enemies[i].mind.y - center.y);
                    if (d < bestD) { best = enemies[i]; bestD = d; }
                }
                if (bestD > WATCHTOWER_RANGE_PX) { continue; }

                this.towerCooldowns.set(key, Math.round(WATCHTOWER_COOLDOWN_MS * skills.watchtowerCooldownFactor));
                this.fireArrow(center.x, center.y - 46, best.mind.x, best.mind.y - 6);
            }
            else if (thing.item === 'spike_barricade')
            {
                const cd = Math.max(0, (this.spikeCooldowns.get(key) ?? 0) - ms);
                this.spikeCooldowns.set(key, cd);
                if (cd > 0) { continue; }

                const near = enemies.find(e => Math.hypot(e.mind.x - center.x, e.mind.y - center.y) <= BARRICADE_THORN_RANGE_PX);
                if (!near) { continue; }

                this.spikeCooldowns.set(key, BARRICADE_COOLDOWN_MS);
                sfx.play('thud', 0.6);
                burst(this.scene, near.mind.x, near.mind.y - 6, [0xff7a6b, 0xd08850, 0xffffff], 6);
                this.beasts.strikeByGuard(near.id, Math.round(BARRICADE_THORN_DAMAGE * skills.barricadeDamageFactor), center);
            }
        }
    }

    private fireArrow (fromX: number, fromY: number, toX: number, toY: number)
    {
        sfx.play('swing', 0.7);
        const dmg = Math.round(WATCHTOWER_DAMAGE * buffs.towerDamageFactor);
        const body = createProjectile({ x: fromX, y: fromY }, { x: toX - fromX, y: toY - fromY }, dmg, false);
        const reused = this.arrowPool.pop();
        const sprite = (reused ?? this.scene.add.image(body.x, body.y, TextureKey.Items, 'arrow').setScale(0.75).setDepth(12))
            .setPosition(body.x, body.y)
            .setRotation(Math.atan2(body.vy, body.vx) + Math.PI / 4)
            .setActive(true)
            .setVisible(true);
        this.arrows.push({ body, sprite });
    }

    private updateArrows (ms: number)
    {
        if (this.arrows.length === 0) { return; }
        const targets = this.beasts.living()
            .filter(b => b.def.damage > 0)
            .map(prey => ({ id: prey.id, x: prey.mind.x, y: prey.mind.y - 4, prey }));
        // Watchtower arrows fly cleanly over low barriers & fences, stopping only at map edges
        const blocked = (x: number, y: number) =>
        {
            const t = this.level.worldToTile(x, y);
            return t.x < 0 || t.y < 0 || t.x >= this.level.cols || t.y >= this.level.rows;
        };

        for (let i = this.arrows.length - 1; i >= 0; i--)
        {
            const arrow = this.arrows[i];
            const out = stepProjectile(arrow.body, ms, blocked, targets);
            arrow.sprite.setPosition(arrow.body.x, arrow.body.y);
            if (out.kind === 'flying') { continue; }

            if (out.kind === 'hit')
            {
                sfx.play('thud', 0.7);
                this.beasts.strikeByGuard(out.target.prey.id, arrow.body.damage, { x: arrow.body.x, y: arrow.body.y });
            }
            if (this.arrowPool.length < 24)
            {
                arrow.sprite.setActive(false).setVisible(false);
                this.arrowPool.push(arrow.sprite);
            }
            else { arrow.sprite.destroy(); }
            this.arrows.splice(i, 1);
        }
    }
}
