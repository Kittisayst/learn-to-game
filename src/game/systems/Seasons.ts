// Seasonal outdoor atmosphere: subtle colour wash and drifting petals, pollen, autumn leaves, or snow.
import { GameObjects, Scene } from 'phaser';
import { clock } from '../state/clock';
import { seasonFor } from '../state/seasons';
import type { Level } from '../world/Level';

/** Just under Rain (34) and Lighting (35) so seasonal particles dim naturally at dusk. */
const DEPTH = 33.5;
const COUNT = 38;

interface Mote
{
    x: number;
    y: number;
    speedY: number;
    sway: number;
    phase: number;
    size: number;
    colorIndex: number;
}

export class Seasons
{
    private readonly gfx: GameObjects.Graphics;
    private readonly motes: Mote[];
    private elapsed = 0;

    constructor (private readonly scene: Scene, private readonly level: Level)
    {
        this.gfx = scene.add.graphics().setDepth(DEPTH);
        this.motes = Array.from({ length: COUNT }, (_, i) => ({
            x: Math.random(),
            y: Math.random(),
            speedY: 14 + Math.random() * 18,
            sway: 10 + Math.random() * 14,
            phase: Math.random() * Math.PI * 2,
            size: 1.5 + (i % 3) * 0.6,
            colorIndex: i,
        }));
    }

    update (delta: number)
    {
        const g = this.gfx;
        g.clear();
        if (!this.level.outdoors || this.level.dark) { return; }

        const view = this.scene.cameras.main.worldView;
        if (!view.width || !view.height) { return; }

        const season = seasonFor(clock.day);
        const seconds = Math.min(delta, 50) / 1000;
        this.elapsed += seconds;

        // Subtle seasonal colour wash across the viewport.
        g.fillStyle(season.wash.color, season.wash.alpha);
        g.fillRect(view.x - 4, view.y - 4, view.width + 8, view.height + 8);

        const count = season.id === 'winter' ? COUNT : season.id === 'autumn' ? 28 : 18;
        const speedMul = season.id === 'winter' ? 1.15 : season.id === 'autumn' ? 1.0 : 0.6;

        for (let i = 0; i < count; i++)
        {
            const m = this.motes[i];
            m.y += (m.speedY * speedMul * seconds) / view.height;
            m.x += (Math.sin(this.elapsed * 1.4 + m.phase) * m.sway * seconds) / view.width;
            if (m.y > 1) { m.y -= 1; m.x = Math.random(); }
            if (m.x < 0) { m.x += 1; }
            if (m.x > 1) { m.x -= 1; }

            const px = view.x + m.x * view.width;
            const py = view.y + m.y * view.height;
            const colour = season.particles[m.colorIndex % season.particles.length];
            const alpha = season.id === 'summer'
                ? 0.35 + 0.3 * Math.sin(this.elapsed * 2.5 + m.phase)
                : 0.78;
            g.fillStyle(colour, alpha);

            if (season.id === 'autumn')
            {
                g.fillRect(px, py, m.size + 0.8, m.size);
            }
            else
            {
                g.fillCircle(px, py, m.size * 0.55);
            }
        }
    }
}
