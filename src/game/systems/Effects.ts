// Short visual feedback for actions: tool swings, pouring, particles, item pop-ups.
// Purely cosmetic: nothing here changes game state. Everything cleans itself up.
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { Facing } from './Targeting';

/** Swing timeline as fractions of the whole use time. */
const WINDUP = 0.35;
const STRIKE = 0.2;
/** When the tool lands: apply the effect, play the impact. */
export const IMPACT_AT = WINDUP + STRIKE;

const FX_DEPTH = 11; // just over the player (10), under roofs and tree tops
const PARTICLE_POOL_MAX = 64;

const hitStopState = new WeakMap<Scene, { token: number; timer: number | null; hooked: boolean }>();
const particlePools = new WeakMap<Scene, GameObjects.Rectangle[]>();

/**
 * Brief impact freeze (real-time) so hits feel weighty. Overlapping hits extend cleanly via token,
 * and scene shutdown always cancels the pending timeout and restores physics/tweens.
 */
export function hitStop (scene: Scene, durationMs = 48)
{
    let state = hitStopState.get(scene);
    if (!state)
    {
        state = { token: 0, timer: null, hooked: false };
        hitStopState.set(scene, state);
    }
    const next = ++state.token;
    if (state.timer !== null)
    {
        window.clearTimeout(state.timer);
        state.timer = null;
    }

    const restore = () =>
    {
        if (!scene.sys?.isActive()) { return; }
        scene.physics?.world?.resume();
        scene.tweens?.resumeAll();
    };

    if (!state.hooked)
    {
        state.hooked = true;
        scene.events.once('shutdown', () =>
        {
            if (state!.timer !== null)
            {
                window.clearTimeout(state!.timer);
                state!.timer = null;
            }
            state!.token = 0;
            state!.hooked = false;
            scene.physics?.world?.resume();
            scene.tweens?.resumeAll();
        });
    }

    scene.physics?.world?.pause();
    scene.tweens?.pauseAll();
    state.timer = window.setTimeout(() =>
    {
        state!.timer = null;
        if (state!.token === next) { restore(); }
    }, durationMs);
}

interface Swing
{
    /** Hand position relative to the player. */
    hand: [number, number];
    /** Where the tool points, in degrees (0 = right, 90 = down): raised, then at impact. */
    raised: number;
    hit: number;
}

const SWINGS: Record<Facing, Swing> = {
    right: { hand: [4, -7], raised: -120, hit: 20 },
    left: { hand: [-4, -7], raised: -60, hit: -200 },
    down: { hand: [5, -7], raised: -100, hit: 95 },
    up: { hand: [-5, -10], raised: -20, hit: -105 },
};

export interface ToolPose
{
    /** Player position. */
    x: number;
    y: number;
    facing: Facing;
    /** Item id = icon frame. */
    itemId: string;
    duration: number;
}

/** Swing the held tool's icon in an arc toward the side the player faces. `reverse` swings backhand (combo step 2). */
export function swingTool (scene: Scene, pose: ToolPose, reverse = false)
{
    const { hand, raised, hit } = SWINGS[pose.facing];
    const start = reverse ? hit : raised;
    const end = reverse ? raised : hit;
    const mirrored = pose.facing === 'left';
    const leftDrawn = pose.itemId === 'scythe';
    const flipX = leftDrawn ? !mirrored : mirrored;

    // Normal tool icons have the grip bottom-left and head up-right (-45°); left-drawn icons (scythe) are mirrored.
    const drawnAt = mirrored ? -135 : -45;
    const rotation = (degrees: number) => PMath.DegToRad(degrees - drawnAt);

    const tool = scene.add.image(pose.x + hand[0], pose.y + hand[1], TextureKey.Items, pose.itemId)
        .setOrigin(mirrored ? 0.85 : 0.15, 0.85)
        .setFlipX(flipX)
        .setScale(0.8)
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH) // behind the player when facing away
        .setRotation(rotation((start + end) / 2));

    scene.tweens.chain({
        targets: tool,
        tweens: [
            { rotation: rotation(start), duration: pose.duration * WINDUP, ease: 'Sine.easeOut' },
            { rotation: rotation(end), duration: pose.duration * STRIKE, ease: 'Quad.easeIn' },
            { alpha: 0.6, duration: pose.duration * (1 - IMPACT_AT) },
        ],
        onComplete: () => tool.destroy(),
    });
}

export interface StrikeVfxOptions
{
    reverse?: boolean;
    heavy?: boolean;
    crit?: boolean;
}

/** Crescent slash arc drawn across the weapon's swing path at impact. */
export function slashArc (scene: Scene, pose: ToolPose, options: StrikeVfxOptions = {})
{
    const { reverse = false, heavy = false, crit = false } = options;
    const baseDeg = { right: 0, down: 90, left: 180, up: -90 }[pose.facing];
    const baseRad = PMath.DegToRad(baseDeg);
    const ahead = { x: Math.cos(baseRad), y: Math.sin(baseRad) };

    const cx = pose.x + ahead.x * 4;
    const cy = pose.y - 6 + ahead.y * 4;
    const radius = heavy || crit ? 18 : 15;
    const halfSpan = PMath.DegToRad((heavy || crit ? 135 : 105) / 2);
    const outer = crit ? 0xffe066 : heavy ? 0xffb347 : 0x9ad1ff;
    const inner = crit ? 0xffffff : heavy ? 0xfff3c4 : 0xf4f8ff;

    const g = scene.add.graphics({ x: cx, y: cy })
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH + 0.1)
        .setScale(0.75)
        .setAlpha(0.95);

    g.lineStyle(heavy || crit ? 4 : 3, outer, 0.85);
    g.beginPath();
    g.arc(0, 0, radius, baseRad - halfSpan, baseRad + halfSpan, false);
    g.strokePath();

    g.lineStyle(1.5, inner, 0.95);
    g.beginPath();
    g.arc(0, 0, radius - 1.5, baseRad - halfSpan * 0.85, baseRad + halfSpan * 0.85, false);
    g.strokePath();

    const sweep = (reverse ? -1 : 1) * 0.28;
    g.setRotation(-sweep * 0.5);

    scene.tweens.add({
        targets: g,
        scale: 1.15,
        alpha: 0,
        rotation: sweep * 0.5,
        duration: heavy || crit ? 180 : 140,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
    });
}

/** Tapered piercing streak along a spear thrust at impact. */
export function thrustTrail (scene: Scene, pose: ToolPose, options: StrikeVfxOptions = {})
{
    const { heavy = false, crit = false } = options;
    const baseDeg = { right: 0, down: 90, left: 180, up: -90 }[pose.facing];
    const baseRad = PMath.DegToRad(baseDeg);
    const ahead = { x: Math.cos(baseRad), y: Math.sin(baseRad) };

    const length = heavy || crit ? 26 : 21;
    const halfW = heavy || crit ? 3 : 2;
    const outer = crit ? 0xffe066 : heavy ? 0xffb347 : 0x9ad1ff;
    const inner = crit ? 0xffffff : heavy ? 0xfff3c4 : 0xf4f8ff;

    const g = scene.add.graphics({ x: pose.x + ahead.x * 4, y: pose.y - 6 + ahead.y * 4 })
        .setRotation(baseRad)
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH + 0.1)
        .setScale(0.7, 1)
        .setAlpha(0.95);

    g.fillStyle(outer, 0.85);
    g.fillTriangle(0, -halfW, 0, halfW, length, 0);
    g.fillStyle(inner, 0.95);
    g.fillTriangle(2, -halfW * 0.45, 2, halfW * 0.45, length - 2, 0);

    scene.tweens.add({
        targets: g,
        scaleX: 1.15,
        alpha: 0,
        duration: heavy || crit ? 170 : 130,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
    });
}

export interface BowPose
{
    x: number;
    y: number;
    /** Aim angle in radians (0 = right, PI/2 = down). */
    angle: number;
    duration: number;
    crit?: boolean;
}

/**
 * Animated bow draw & release held in front of the player along `angle`:
 * pulls the string and nocked arrow back, fires `onRelease` at full draw, then recoils and fades.
 */
export function drawBow (scene: Scene, pose: BowPose, onRelease: () => void)
{
    const drawMs = Math.round(pose.duration * 0.42);
    const holdMs = Math.max(40, pose.duration - drawMs);
    const cos = Math.cos(pose.angle);
    const sin = Math.sin(pose.angle);
    const facingUp = sin < -0.5;
    const depth = facingUp ? FX_DEPTH - 2 : FX_DEPTH + 0.1;

    const bx = pose.x + cos * 8;
    const by = pose.y - 7 + sin * 8;

    // The bow icon's limbs curve toward up-left (-135 deg) with the string facing down-right (+45 deg);
    // rotating by angle + 135 deg points the bow's belly forward along `angle`.
    const bow = scene.add.image(bx, by, TextureKey.Items, 'bow')
        .setScale(0.85)
        .setDepth(depth)
        .setRotation(pose.angle + PMath.DegToRad(135));

    // Nocked arrow pulled back during draw, hidden on release (when the real arrow flies).
    const arrow = scene.add.image(bx, by, TextureKey.Items, 'arrow')
        .setScale(0.75)
        .setDepth(depth + 0.05)
        .setRotation(pose.angle + Math.PI / 4);
    if (pose.crit) { arrow.setTint(0xffe066); }

    // Drawn bowstring (V-shape bent back toward the archer's hand).
    const stringGfx = scene.add.graphics().setDepth(depth - 0.02);
    const perpX = -sin;
    const perpY = cos;
    const tipDist = 5.5;

    const paintString = (pull: number, alpha = 0.9) =>
    {
        stringGfx.clear();
        const topX = bx + perpX * tipDist - cos * 1.5;
        const topY = by + perpY * tipDist - sin * 1.5;
        const botX = bx - perpX * tipDist - cos * 1.5;
        const botY = by - perpY * tipDist - sin * 1.5;
        const midX = bx - cos * (2 + pull * 5.5);
        const midY = by - sin * (2 + pull * 5.5);

        stringGfx.lineStyle(1, pose.crit ? 0xffe066 : 0xf4ead2, alpha);
        stringGfx.beginPath();
        stringGfx.moveTo(topX, topY);
        stringGfx.lineTo(midX, midY);
        stringGfx.lineTo(botX, botY);
        stringGfx.strokePath();
    };

    paintString(0);

    // Phase 1: draw back
    scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: drawMs,
        ease: 'Quad.easeOut',
        onUpdate: tween =>
        {
            const t = tween.getValue() ?? 1;
            bow.setScale(0.85 - 0.08 * t, 0.85 + 0.08 * t);
            arrow.setPosition(bx - cos * (t * 4.5), by - sin * (t * 4.5));
            paintString(t);
        },
        onComplete: () =>
        {
            arrow.destroy();
            paintString(0, 0.7);
            onRelease();

            // Tiny release wind flash at the bow tip
            burst(scene, bx + cos * 3, by + sin * 3, pose.crit ? [0xffe066, 0xffffff] : [0xf4f8ff, 0xdcdce4], 3);

            // Phase 2: recoil & follow-through
            scene.tweens.add({
                targets: bow,
                scaleX: 0.92,
                scaleY: 0.78,
                alpha: 0.4,
                duration: holdMs,
                ease: 'Sine.easeOut',
                onComplete: () =>
                {
                    bow.destroy();
                    stringGfx.destroy();
                },
            });
        },
    });
}

/** Jab a long weapon straight out the way the player faces, and draw it back. */
export function thrust (scene: Scene, pose: ToolPose)
{
    const way = { right: 0, down: 90, left: 180, up: -90 }[pose.facing];
    const ahead = { x: Math.cos(PMath.DegToRad(way)), y: Math.sin(PMath.DegToRad(way)) };

    // The icon points up-right (-45 degrees).
    const spear = scene.add.image(pose.x + ahead.x * 3, pose.y - 6 + ahead.y * 3, TextureKey.Items, pose.itemId)
        .setRotation(PMath.DegToRad(way + 45))
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH);

    scene.tweens.chain({
        targets: spear,
        tweens: [
            { x: pose.x - ahead.x * 2, y: pose.y - 6 - ahead.y * 2, duration: pose.duration * WINDUP },
            { x: pose.x + ahead.x * 15, y: pose.y - 6 + ahead.y * 15, duration: pose.duration * STRIKE, ease: 'Quad.easeIn' },
            { x: pose.x + ahead.x * 6, y: pose.y - 6 + ahead.y * 6, alpha: 0.6, duration: pose.duration * (1 - IMPACT_AT) },
        ],
        onComplete: () => spear.destroy(),
    });
}

/** Tip the watering can toward the target; `wet` adds the drops. */
export function pourWater (scene: Scene, pose: ToolPose, target: { x: number; y: number }, wet: boolean)
{
    const side = pose.facing === 'right' ? 1 : -1; // the icon's spout points left
    const x = pose.x + (pose.facing === 'right' ? 6 : pose.facing === 'left' ? -6 : 0);
    const y = pose.y - (pose.facing === 'up' ? 12 : 6);

    const can = scene.add.image(x, y, TextureKey.Items, pose.itemId)
        .setFlipX(side === 1)
        .setScale(0.8)
        .setDepth(pose.facing === 'up' ? FX_DEPTH - 2 : FX_DEPTH);

    scene.tweens.chain({
        targets: can,
        tweens: [
            { rotation: 0.6 * side, duration: pose.duration * WINDUP, ease: 'Sine.easeOut' },
            { rotation: 0.6 * side, duration: pose.duration * (1 - WINDUP) },
        ],
        onComplete: () => can.destroy(),
    });

    if (!wet) { return; }

    for (let i = 0; i < 10; i++)
    {
        scene.time.delayedCall(pose.duration * (WINDUP + 0.4 * (i / 10)), () => fling(
            scene,
            { x: x + 5 * side, y },
            { x: target.x + PMath.Between(-5, 5), y: target.y + PMath.Between(-4, 4) },
            i % 3 === 0 ? 0xbfe2ff : 0x5aa2e0,
            160
        ));
    }
}

/** A few seeds arcing from the player's hand onto the tile. */
export function tossSeeds (scene: Scene, from: { x: number; y: number }, to: { x: number; y: number }, color: number)
{
    for (let i = 0; i < 4; i++)
    {
        fling(scene, { x: from.x, y: from.y - 8 }, { x: to.x + PMath.Between(-5, 5), y: to.y + PMath.Between(-4, 4) }, color, 150);
    }
}

/** A swarm out of a hive that buzzes about whoever disturbed it, then goes. */
export function swarm (scene: Scene, from: { x: number; y: number }, to: () => { x: number; y: number })
{
    for (let i = 0; i < 9; i++)
    {
        const bee = scene.add.rectangle(from.x, from.y, 1.5, 1.5, i % 2 ? 0xffd23e : 0x2a1c26).setDepth(31);

        scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1100 + i * 60,
            onUpdate: tween =>
            {
                const t = tween.getValue() ?? 1;
                const at = to();
                const near = Math.min(1, t * 3); // out of the hive quickly, then circling
                const turn = t * 22 + i * 2.1;
                bee.setPosition(
                    PMath.Linear(from.x, at.x, near) + Math.cos(turn) * (4 + i % 4),
                    PMath.Linear(from.y, at.y - 10, near) + Math.sin(turn * 1.3) * (3 + i % 3)
                ).setAlpha(t < 0.8 ? 1 : (1 - t) * 5);
            },
            onComplete: () => bee.destroy(),
        });
    }
}

/** Bits flying up from a point and falling back. */
export function burst (scene: Scene, x: number, y: number, colors: number[], count = 8)
{
    for (let i = 0; i < count; i++)
    {
        const landing = { x: x + PMath.Between(-9, 9), y: y + PMath.Between(-2, 6) };
        fling(scene, { x, y }, landing, colors[i % colors.length], PMath.Between(180, 300), 2);
    }
}

/** The item's icon hops up from a point and fades. */
export function popItem (scene: Scene, x: number, y: number, itemId: string)
{
    const icon = scene.add.image(x, y, TextureKey.Items, itemId).setScale(0.4).setDepth(31);

    scene.tweens.chain({
        targets: icon,
        tweens: [
            { y: y - 16, scale: 0.85, duration: 220, ease: 'Back.easeOut' },
            { y: y - 20, alpha: 0, duration: 220, delay: 220 },
        ],
        onComplete: () => icon.destroy(),
    });
}

/** A felled tree tipping over (the standing one is already gone). `side` is -1 (left) or 1 (right). */
export function fallTree (scene: Scene, x: number, y: number, kind: string, side: number)
{
    // Pivot at the foot of the trunk.
    const tree = scene.add.image(x, y + TILE_SIZE / 2, TextureKey.Trees, kind).setOrigin(0.5, 1).setDepth(31);

    scene.tweens.chain({
        targets: tree,
        tweens: [
            { rotation: (Math.PI / 2) * side, duration: 650, ease: 'Quad.easeIn' },
            { alpha: 0, duration: 300 },
        ],
        onComplete: () => tree.destroy(),
    });
}

/** Back-and-forth wood-sawing animation across a sawhorse log with rhythmic sawdust bursts. */
export function sawWood (
    scene: Scene,
    actor: { x: number; y: number },
    log: { x: number; y: number },
    facing: Facing
)
{
    const depth = facing === 'up' ? FX_DEPTH + 0.15 : FX_DEPTH + 0.25;
    const saw = scene.add.graphics({ x: log.x, y: log.y - 7 }).setDepth(depth);

    // Draw a crisp pixel hand-saw: wooden handle + steel blade with teeth.
    saw.fillStyle(0x8d5f3a, 1);
    saw.fillRect(-9, -3, 4, 5);
    saw.fillStyle(0xc5935f, 1);
    saw.fillRect(-8, -2, 2, 3);
    saw.fillStyle(0xc8d2de, 1);
    saw.fillRect(-5, -2, 13, 3);
    saw.fillStyle(0xf4f8ff, 1);
    saw.fillRect(-5, -2, 13, 1);
    saw.fillStyle(0x6e7887, 1);
    for (let tx = -4; tx <= 6; tx += 2) { saw.fillRect(tx, 1, 1, 1); }

    const dx = facing === 'left' || facing === 'right' ? 0 : 1;
    const dy = facing === 'left' || facing === 'right' ? 1 : 0;
    if (facing === 'left' || facing === 'right') { saw.setRotation(Math.PI / 2); }
    else { saw.setRotation(0.28); }

    const startX = (actor.x + log.x) / 2 - dx * 3;
    const startY = (actor.y - 6 + log.y - 6) / 2 - dy * 3;
    saw.setPosition(startX, startY);

    let lastStroke = -1;
    scene.tweens.addCounter({
        from: 0,
        to: 3,
        duration: 840,
        ease: 'Linear',
        onUpdate: tween =>
        {
            const v = tween.getValue() ?? 0;
            const wave = Math.sin(v * Math.PI * 2);
            saw.setPosition(startX + (dx * 4.5 + 1.5) * wave, startY + (dy * 4 + 2) * wave);

            const stroke = Math.floor(v * 2);
            if (stroke !== lastStroke)
            {
                lastStroke = stroke;
                burst(scene, log.x, log.y - 5, [0xf2d096, 0xd8a862, 0xf8e5c2], 4);
            }
        },
        onComplete: () => saw.destroy(),
    });
}

/** Rhythmic knife-slicing & hide-scraping animation at the hunter's butcher block / tanning rack. */
export function butcherWork (
    scene: Scene,
    actor: { x: number; y: number },
    block: { x: number; y: number },
    facing: Facing
)
{
    const depth = facing === 'up' ? FX_DEPTH + 0.15 : FX_DEPTH + 0.25;
    const knife = scene.add.graphics({ x: block.x, y: block.y - 8 }).setDepth(depth);

    // Draw a crisp hunter's skinning knife: dark wood grip + curved gleaming steel blade.
    knife.fillStyle(0x5a3825, 1);
    knife.fillRect(-6, -1, 4, 2);
    knife.fillStyle(0xe2e8f0, 1);
    knife.fillRect(-2, -2, 7, 3);
    knife.fillStyle(0xffffff, 1);
    knife.fillRect(-1, -2, 6, 1);
    knife.fillStyle(0x8c96a6, 1);
    knife.fillRect(5, -1, 2, 1);

    const cx = (actor.x + block.x * 2) / 3;
    const cy = (actor.y - 5 + (block.y - 7) * 2) / 3;
    knife.setPosition(cx, cy);

    let lastSlice = -1;
    scene.tweens.addCounter({
        from: 0,
        to: 3,
        duration: 780,
        ease: 'Linear',
        onUpdate: tween =>
        {
            const v = tween.getValue() ?? 0;
            const phase = v % 1;
            const sweep = Math.sin(phase * Math.PI);
            const dir = facing === 'left' ? -1 : 1;
            knife.setPosition(cx + dir * (sweep * 4 - 2), cy - 3 + phase * 5);
            knife.setRotation(dir * (-0.55 + phase * 1.1));

            const slice = Math.floor(v);
            if (slice !== lastSlice)
            {
                lastSlice = slice;
                // Glint + meat/hide trimmings
                burst(scene, block.x, block.y - 6, [0xd9432f, 0xc5935f, 0xf4ead2], 4);
            }
        },
        onComplete: () => knife.destroy(),
    });
}

/** Blacksmith hammering red-hot metal on an anvil: raised forging hammer, crisp impacts & molten sparks. */
export function forgeAnvil (
    scene: Scene,
    actor: { x: number; y: number },
    anvil: { x: number; y: number },
    facing: Facing
)
{
    const depth = facing === 'up' ? FX_DEPTH + 0.15 : FX_DEPTH + 0.25;
    const pivotX = (actor.x + anvil.x) / 2 + (facing === 'left' ? -2 : 3);
    const pivotY = (actor.y - 4 + anvil.y - 6) / 2;

    // Glowing molten bar pulsing on the anvil face during forging
    const glow = scene.add.ellipse(anvil.x, anvil.y - 9, 9, 4, 0xff7b29, 0.78)
        .setDepth(depth - 0.05);

    // Blacksmith forging hammer: wooden grip + heavy forged-iron head (pivoted at bottom of handle)
    const hammer = scene.add.graphics({ x: pivotX, y: pivotY }).setDepth(depth);
    hammer.fillStyle(0x7a4c2a, 1);
    hammer.fillRect(-1, -11, 2, 11);
    hammer.fillStyle(0xb07d4d, 1);
    hammer.fillRect(0, -10, 1, 9);
    // Heavy dark iron head with steel glint
    hammer.fillStyle(0x3a3f4a, 1);
    hammer.fillRect(-5, -14, 10, 5);
    hammer.fillStyle(0x6e7887, 1);
    hammer.fillRect(-4, -13, 8, 2);
    hammer.fillStyle(0xdbe4f0, 1);
    hammer.fillRect(-4, -14, 7, 1);

    const dir = facing === 'left' ? -1 : 1;
    const raised = dir * -0.95;
    const strike = dir * 0.45;
    hammer.setRotation(raised);

    // 2 rhythmic hammer strikes per cycle
    let hits = 0;
    const doStrike = () =>
    {
        if (!hammer.active) { return; }
        scene.tweens.chain({
            targets: hammer,
            tweens: [
                { rotation: raised, duration: 150, ease: 'Sine.easeOut' },
                {
                    rotation: strike,
                    duration: 95,
                    ease: 'Quad.easeIn',
                    onComplete: () =>
                    {
                        if (!glow.active) { return; }
                        // Bright molten flash + hot spark shower from the anvil face!
                        glow.setFillStyle(0xfff1a8, 0.98).setScale(1.35);
                        scene.tweens.add({
                            targets: glow,
                            scale: 1,
                            alpha: 0.72,
                            duration: 180,
                            onComplete: () => glow.active && glow.setFillStyle(0xff7b29, 0.75),
                        });
                        burst(scene, anvil.x, anvil.y - 10, [0xffffff, 0xffe066, 0xff9a3c, 0xe63946], 10);
                    },
                },
                { rotation: raised * 0.45, duration: 130, ease: 'Sine.easeOut' },
            ],
            onComplete: () =>
            {
                hits++;
                if (hits < 2) { doStrike(); }
                else
                {
                    hammer.destroy();
                    scene.tweens.add({
                        targets: glow,
                        alpha: 0,
                        duration: 240,
                        onComplete: () => glow.destroy(),
                    });
                }
            },
        });
    };

    doStrike();
}

function acquireParticle (scene: Scene, x: number, y: number, size: number, color: number): GameObjects.Rectangle
{
    let pool = particlePools.get(scene);
    if (!pool)
    {
        pool = [];
        particlePools.set(scene, pool);
        scene.events.once('shutdown', () => { pool!.length = 0; });
    }
    const reused = pool.pop();
    if (reused && reused.scene === scene)
    {
        return reused
            .setPosition(x, y)
            .setSize(size, size)
            .setFillStyle(color, 1)
            .setAlpha(1)
            .setActive(true)
            .setVisible(true);
    }
    return scene.add.rectangle(x, y, size, size, color).setDepth(FX_DEPTH);
}

function releaseParticle (scene: Scene, bit: GameObjects.Rectangle)
{
    if (!scene.sys?.isActive()) { bit.destroy(); return; }
    const pool = particlePools.get(scene);
    if (pool && pool.length < PARTICLE_POOL_MAX)
    {
        bit.setActive(false).setVisible(false);
        pool.push(bit);
    }
    else
    {
        bit.destroy();
    }
}

/** One pooled square particle on a little arc from `from` to `to`. */
function fling (
    scene: Scene,
    from: { x: number; y: number },
    to: { x: number; y: number },
    color: number,
    duration: number,
    size = 1.5
)
{
    if (!scene.sys?.isActive()) { return; }
    const bit = acquireParticle(scene, from.x, from.y, size, color);

    scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        onUpdate: tween =>
        {
            const t = tween.getValue() ?? 1;
            bit.setPosition(PMath.Linear(from.x, to.x, t), PMath.Linear(from.y, to.y, t) - 7 * 4 * t * (1 - t));
        },
        onComplete: () => releaseParticle(scene, bit),
    });
}
