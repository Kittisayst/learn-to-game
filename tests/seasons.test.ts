// Four-season calendar and seasonal forage weights.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DAYS_PER_SEASON, seasonalForageBonus, seasonFor, seasonLabel } from '../src/game/state/seasons.ts';

describe('four seasons', () =>
{
    test('cycles Spring -> Summer -> Autumn -> Winter every 14 days and increments year', () =>
    {
        assert.equal(DAYS_PER_SEASON, 14);
        assert.deepEqual({ id: seasonFor(1).id, d: seasonFor(1).dayOfSeason, y: seasonFor(1).year }, { id: 'spring', d: 1, y: 1 });
        assert.deepEqual({ id: seasonFor(14).id, d: seasonFor(14).dayOfSeason, y: seasonFor(14).year }, { id: 'spring', d: 14, y: 1 });
        assert.deepEqual({ id: seasonFor(15).id, d: seasonFor(15).dayOfSeason, y: seasonFor(15).year }, { id: 'summer', d: 1, y: 1 });
        assert.deepEqual({ id: seasonFor(29).id, d: seasonFor(29).dayOfSeason, y: seasonFor(29).year }, { id: 'autumn', d: 1, y: 1 });
        assert.deepEqual({ id: seasonFor(43).id, d: seasonFor(43).dayOfSeason, y: seasonFor(43).year }, { id: 'winter', d: 1, y: 1 });
        assert.deepEqual({ id: seasonFor(57).id, d: seasonFor(57).dayOfSeason, y: seasonFor(57).year }, { id: 'spring', d: 1, y: 2 });
        assert.equal(seasonLabel(1), 'Spring 1');
        assert.equal(seasonLabel(57), 'Spring 1 (Y2)');
    });

    test('each season boosts its signature wild forageables', () =>
    {
        assert.ok(seasonalForageBonus('spring', 'wild_herb') > 0);
        assert.ok(seasonalForageBonus('summer', 'wild_berry') > 0);
        assert.ok(seasonalForageBonus('autumn', 'red_mushroom') > 0);
        assert.ok(seasonalForageBonus('winter', 'moonflower') > 0);
        assert.equal(seasonalForageBonus('spring', 'moonflower'), 0);
    });
});
