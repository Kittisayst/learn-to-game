import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { getItem } from '../src/game/items/items.ts';
import { fruitTrees, FRUIT_REGROW_DAYS } from '../src/game/state/fruitTrees.ts';
import { greenhouse, GREENHOUSE_COST } from '../src/game/state/greenhouse.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { social } from '../src/game/state/social.ts';
import { soil } from '../src/game/state/soil.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { resolveAction, type FarmTile } from '../src/game/systems/Farming.ts';

function blankTile (over: Partial<FarmTile> = {}): FarmTile
{
    return {
        ground: 'grass',
        objects: null,
        tillable: false,
        soil: null,
        crop: null,
        placed: null,
        canPlace: false,
        ownBed: false,
        npc: null,
        resource: null,
        hen: false,
        coop: false,
        service: null,
        water: false,
        ...over,
    };
}

describe('Greenhouse, Fruit Trees & Signposts', () =>
{
    beforeEach(() =>
    {
        social.reset();
        hotbar.reset();
        wallet.reset();
        soil.reset();
    });

    it('gates Greenhouse repair on gold + wood + stone and unlocks indoors', () =>
    {
        assert.equal(greenhouse.unlocked, false);
        assert.equal(greenhouse.unlock().ok, false);

        wallet.earn(GREENHOUSE_COST.money);
        hotbar.add('wood', 30);
        hotbar.add('stone', 20);
        const beforeGold = wallet.money;

        const res = greenhouse.unlock();
        assert.equal(res.ok, true);
        assert.equal(greenhouse.unlocked, true);
        assert.equal(wallet.money, beforeGold - GREENHOUSE_COST.money);
        assert.equal(hotbar.count('wood'), 0);
        assert.equal(hotbar.count('stone'), 0);
        assert.equal(greenhouse.unlock().ok, false);

        assert.equal(soil.isProtected('greenhouse'), true);
        assert.equal(soil.isProtected('farm'), false);
    });

    it('harvests Apple and Orange trees and regrows fruit after 3 days', () =>
    {
        const appleTree = fruitTrees.onMap('farm').find(t => t.kind === 'apple')!;
        const orangeTree = fruitTrees.onMap('farm').find(t => t.kind === 'orange')!;
        assert.ok(appleTree && orangeTree);

        assert.equal(fruitTrees.isRipe('farm', appleTree.x, appleTree.y, 1), true);
        assert.equal(fruitTrees.pick('farm', appleTree.x, appleTree.y, 1), 'apple');
        assert.equal(fruitTrees.isRipe('farm', appleTree.x, appleTree.y, 1), false);
        assert.equal(fruitTrees.daysLeft('farm', appleTree.x, appleTree.y, 2), FRUIT_REGROW_DAYS - 1);
        assert.equal(fruitTrees.isRipe('farm', appleTree.x, appleTree.y, 1 + FRUIT_REGROW_DAYS), true);
        assert.equal(fruitTrees.pick('farm', orangeTree.x, orangeTree.y, 1), 'orange');

        assert.ok(getItem('apple')?.energy);
        assert.ok(getItem('orange')?.energy);
    });

    it('resolves interactive directional signposts and fruit tree actions', () =>
    {
        const signOut = resolveAction(undefined, blankTile({ signText: '↑ Farm | ↓ Beach' }));
        assert.equal(signOut.effect, 'read');
        assert.equal(signOut.message, '↑ Farm | ↓ Beach');

        const ripeOut = resolveAction(undefined, blankTile({ fruitTree: { kind: 'apple', ripe: true, daysLeft: 0 } }));
        assert.equal(ripeOut.effect, 'fruit');

        const bareOut = resolveAction(undefined, blankTile({ fruitTree: { kind: 'orange', ripe: false, daysLeft: 2 } }));
        assert.equal(bareOut.effect, null);
        assert.match(bareOut.message, /Orange Tree: regrows in 2 days/);
    });
});
