import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
    createPetBody,
    followAnchor,
    PET_ATTACK_COOLDOWN_MS,
    PET_LEASH_TELEPORT_PX,
    PET_STUCK_TELEPORT_MS,
    PET_WAKE_DIST_PX,
    recallPet,
    setAssistTarget,
    stepPet,
} from '../src/game/pets/petBrain.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import {
    PET_ADOPT_COST,
    PET_MAX_LEVEL,
    PET_RESPAWN_MS,
    pets,
    petStats,
} from '../src/game/state/pets.ts';
import { social } from '../src/game/state/social.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { resolveAction, type FarmTile } from '../src/game/systems/Farming.ts';

function resetStores ()
{
    social.reset();
    wallet.reset();
    hotbar.reset();
    pets.reset();
}

describe('Companion Pets state & RPG upgrades', () =>
{
    beforeEach(resetStores);

    it('adopts the first companion for free and charges 450g for additional pets', () =>
    {
        wallet.earn(-wallet.money); // 0g
        const first = pets.adopt('dog');
        assert.equal(first.ok, true);
        assert.deepEqual(pets.owned, ['dog']);
        assert.equal(pets.activeId, 'dog');
        assert.equal(pets.isActiveAlive, true);

        // Second pet requires 450g
        const secondFail = pets.adopt('cat');
        assert.equal(secondFail.ok, false);

        wallet.earn(PET_ADOPT_COST);
        const secondOk = pets.adopt('cat');
        assert.equal(secondOk.ok, true);
        assert.deepEqual(pets.owned, ['dog', 'cat']);
        assert.equal(pets.activeId, 'cat');
        assert.equal(wallet.money, 0);
    });

    it('scales RPG stats cleanly from Lv 1 to Lv 5 and consumes gold + treats on upgrade', () =>
    {
        pets.adopt('dog');
        const lv1 = pets.statsOf('dog');
        assert.equal(lv1.level, 1);
        assert.equal(lv1.maxHp, 90);
        assert.equal(lv1.attack, 14);

        // Missing treats -> fails
        wallet.earn(500);
        assert.equal(pets.upgrade('dog').ok, false);

        // Provide treats & upgrade to Lv 2
        hotbar.add('boar_meat', 2);
        const up = pets.upgrade('dog');
        assert.equal(up.ok, true);
        assert.equal(pets.levelOf('dog'), 2);
        assert.equal(hotbar.count('boar_meat'), 0);
        const lv2 = pets.statsOf('dog');
        assert.equal(lv2.maxHp, 120);
        assert.equal(lv2.attack, 20);
        assert.ok(lv2.skillDurationMs > lv1.skillDurationMs);
        assert.ok(lv2.skillCooldownMs < lv1.skillCooldownMs);

        // Check Lv 5 curve cap
        const lv5 = petStats('bird', PET_MAX_LEVEL);
        assert.equal(lv5.level, 5);
        assert.equal(lv5.flies, true);
        assert.ok(lv5.maxHp > petStats('bird', 1).maxHp);
    });

    it('triggers Active Skills ([R]), enforces cooldowns, and exposes skill query flags', () =>
    {
        pets.adopt('dog');
        assert.equal(pets.forageRadarActive, false);

        const used = pets.triggerSkill();
        assert.equal(used.ok, true);
        assert.equal(pets.forageRadarActive, true);
        assert.equal(pets.nimbleStalkActive, false);
        assert.equal(pets.eagleEyeActive, false);

        // Cannot re-trigger while cooling down
        assert.equal(pets.triggerSkill().ok, false);

        // After duration passes, active turns off while cooldown still ticks
        pets.tick(pets.statsOf('dog').skillDurationMs + 10);
        assert.equal(pets.forageRadarActive, false);
        assert.ok(pets.skillCooldownRemainingMs('dog') > 0);

        // Switch to Cat and trigger Nimble Stalk
        wallet.earn(PET_ADOPT_COST * 2);
        pets.adopt('cat');
        assert.equal(pets.triggerSkill().ok, true);
        assert.equal(pets.nimbleStalkActive, true);

        // Switch to Bird and trigger Eagle Eye (also activates forageRadarActive)
        pets.adopt('bird');
        assert.equal(pets.triggerSkill().ok, true);
        assert.equal(pets.eagleEyeActive, true);
        assert.equal(pets.forageRadarActive, true);
    });

    it('sends a defeated companion to the Home Pet Bed for 60s and revives after cooldown or overnight sleep', () =>
    {
        pets.adopt('dog');
        const maxHp = pets.statsOf('dog').maxHp;
        const hit1 = pets.hurt(30);
        assert.equal(hit1.downed, false);
        assert.equal(pets.hpOf('dog'), maxHp - 30);

        // Fatal blow -> Home Pet Bed respawn cooldown (60s)
        const fatal = pets.hurt(999);
        assert.equal(fatal.downed, true);
        assert.equal(pets.isActiveAlive, false);
        assert.equal(pets.isRespawning, true);
        assert.equal(pets.respawnRemainingMs('dog'), PET_RESPAWN_MS);
        assert.equal(pets.triggerSkill().ok, false);

        // Tick 59s -> still recovering
        assert.equal(pets.tick(PET_RESPAWN_MS - 1000), null);
        assert.equal(pets.isRespawning, true);

        // Final 1s -> respawns with full HP!
        assert.equal(pets.tick(1000), 'dog');
        assert.equal(pets.isActiveAlive, true);
        assert.equal(pets.isRespawning, false);
        assert.equal(pets.hpOf('dog'), maxHp);

        // Overnight sleep also revives immediately
        pets.hurt(999);
        assert.equal(pets.isRespawning, true);
        pets.newDay();
        assert.equal(pets.isActiveAlive, true);
        assert.equal(pets.hpOf('dog'), maxHp);
    });
});

describe('Companion Pet Brain (follow, leash teleport & player-triggered assist combat)', () =>
{
    it('waits for player to walk ahead first, then trails behind and leash-teleports if far or stuck', () =>
    {
        const body = createPetBody({ x: 100, y: 100 });

        // Player steps slightly ahead (< PET_WAKE_DIST_PX): pet waits calmly first
        stepPet(body, {
            player: { x: 100 + PET_WAKE_DIST_PX - 6, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [],
            blocked: () => false,
        }, 250);
        assert.equal(body.x, 100);
        assert.equal(body.moving, false);

        // Player walks further ahead (> PET_WAKE_DIST_PX): pet begins trailing behind
        const player = { x: 160, y: 100 };
        stepPet(body, {
            player,
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [],
            blocked: () => false,
        }, 250);
        assert.ok(body.x > 100);
        assert.equal(body.mode, 'follow');
        assert.equal(body.moving, true);

        // Far ahead -> immediate leash teleport
        const farPlayer = { x: body.x + PET_LEASH_TELEPORT_PX + 40, y: 100 };
        const tp = stepPet(body, {
            player: farPlayer,
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [],
            blocked: () => false,
        }, 16);
        assert.equal(tp.teleported, true);
        const expectedAnchor = followAnchor(farPlayer, 'right');
        assert.equal(body.x, expectedAnchor.x);

        // Stuck behind wall for 2 seconds -> graceful teleport
        const stuckBody = createPetBody({ x: 50, y: 50 });
        const stuckRes = stepPet(stuckBody, {
            player: { x: 100, y: 50 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [],
            blocked: () => true,
        }, PET_STUCK_TELEPORT_MS);
        assert.equal(stuckRes.teleported, true);
    });

    it('only attacks enemies after player-triggered assist command and respects attack cooldown', () =>
    {
        const body = createPetBody({ x: 100, y: 100 });
        const enemy = { id: 'slime:1', x: 112, y: 100 };

        // Without assist command, pet stays in follow mode even near an enemy
        const passive = stepPet(body, {
            player: { x: 100, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [enemy],
            blocked: () => false,
        }, 100);
        assert.equal(passive.struckId, null);
        assert.equal(body.mode, 'follow');

        // Player attacks enemy -> pet chases into reach and strikes
        setAssistTarget(body, enemy.id);
        let strike1 = stepPet(body, {
            player: { x: 100, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [enemy],
            blocked: () => false,
        }, 100);
        if (!strike1.struckId)
        {
            strike1 = stepPet(body, {
                player: { x: 100, y: 100 },
                playerFacing: 'right',
                speed: 100,
                flies: false,
                targets: [enemy],
                blocked: () => false,
            }, 100);
        }
        assert.equal(strike1.struckId, enemy.id);
        assert.equal(body.mode, 'assist_attack');

        // Cooldown prevents instant double hit
        const duringCd = stepPet(body, {
            player: { x: 100, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [enemy],
            blocked: () => false,
        }, 100);
        assert.equal(duringCd.struckId, null);

        // After cooldown -> strikes again
        const strike2 = stepPet(body, {
            player: { x: 100, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [enemy],
            blocked: () => false,
        }, PET_ATTACK_COOLDOWN_MS);
        assert.equal(strike2.struckId, enemy.id);
    });

    it('recalls the pet straight back to the player on [R], breaking off combat or waiting', () =>
    {
        const body = createPetBody({ x: 160, y: 100 });
        const enemy = { id: 'slime:1', x: 170, y: 100 };
        setAssistTarget(body, enemy.id);

        // Press [R] -> cancels combat target and sprints back toward player at (100, 100)
        recallPet(body);
        assert.equal(body.targetId, null);
        assert.equal(body.recalled, true);

        const step = stepPet(body, {
            player: { x: 100, y: 100 },
            playerFacing: 'right',
            speed: 100,
            flies: false,
            targets: [enemy],
            blocked: () => false,
        }, 250);
        assert.equal(step.struckId, null);
        assert.ok(body.x < 160);
        assert.equal(body.mode, 'follow');
    });

    it('resolves Pet Bed interaction in Farming rules', () =>
    {
        const tile: FarmTile = {
            ground: 'wood_floor',
            objects: null,
            tillable: false,
            soil: null,
            crop: null,
            placed: null,
            canPlace: false,
            ownBed: true,
            npc: null,
            resource: null,
            hen: false,
            coop: false,
            service: null,
            petBed: true,
            water: false,
        };
        const out = resolveAction(undefined, tile);
        assert.equal(out.effect, 'pet_bed');
    });
});
