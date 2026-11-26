import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { isAbout, SPECIES } from '../src/game/critters/species.ts';
import { clock } from '../src/game/state/clock.ts';
import { soil } from '../src/game/state/soil.ts';
import { RAIN_CHANCE, weather } from '../src/game/state/weather.ts';
import { newGame, seeded } from './helpers.ts';

describe('weather', () =>
{
    beforeEach(newGame);

    test('the first day is always fine', () =>
    {
        for (let i = 0; i < 50; i++)
        {
            weather.reset(() => 0);
            assert.equal(weather.today, 'sunny');
        }
    });

    test('tomorrow as forecast becomes today', () =>
    {
        weather.restore({ today: 'sunny', tomorrow: 'rain' });
        weather.advance(() => 0.9);
        assert.equal(weather.today, 'rain');
        assert.equal(weather.tomorrow, 'sunny');
    });

    test('it rains about one day in five', () =>
    {
        const random = seeded(5);
        let rainy = 0;
        for (let i = 0; i < 5000; i++)
        {
            weather.advance(random);
            if (weather.isRaining) { rainy++; }
        }
        assert.ok(Math.abs(rainy / 5000 - RAIN_CHANCE) < 0.02, `${rainy} of 5000`);
    });

    test('a rainy morning waters the tilled soil, and the crop grows on it', () =>
    {
        soil.till('farm', 1, 1);
        soil.plant('farm', 1, 1, 'turnip');
        weather.restore({ today: 'sunny', tomorrow: 'rain' });

        clock.nextDay();
        assert.equal(soil.at('farm', 1, 1)?.state, 'watered');
        assert.equal(soil.at('farm', 1, 1)?.crop?.days, 0);

        weather.restore({ today: 'rain', tomorrow: 'sunny' });
        clock.nextDay();
        assert.equal(soil.at('farm', 1, 1)?.crop?.days, 1);
        assert.equal(soil.at('farm', 1, 1)?.state, 'tilled', 'and it dries again when fine');
    });

    test('birds and butterflies keep out of the rain', () =>
    {
        assert.deepEqual(SPECIES.filter(s => s.fairWeather).map(s => s.id), ['bird', 'butterfly']);
        assert.equal(isAbout(SPECIES[0], 10 * 60, true), false);
        assert.equal(isAbout(SPECIES[0], 10 * 60, false), true);
    });
});
