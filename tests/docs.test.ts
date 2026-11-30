// The reference tables in docs/game/ must say what the code does. A table is read from the line after its
// `<!-- table: name -->` marker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { BEASTS, type BeastId } from '../src/game/beasts/species.ts';
import { RAID_INTERVAL_DAYS, RAID_REWARD_GOLD, RAID_REWARD_XP, RAID_START_MINUTES, RAID_WAVES } from '../src/game/guards/raid.ts';
import { SPECIES } from '../src/game/critters/species.ts';
import { CROPS } from '../src/game/items/crops.ts';
import { FISH } from '../src/game/items/fish.ts';
import { BEE_STING, HIVE_DAYS, HIVE_RETURN_DAYS, SMOKE_TILES } from '../src/game/items/hazards.ts';
import { getItem, ITEMS, type ItemDef } from '../src/game/items/items.ts';
import { RESOURCES } from '../src/game/items/resources.ts';
import { WEAPONS } from '../src/game/items/weapons.ts';
import { XP } from '../src/game/items/xp.ts';
import { parseIndex, parseLesson } from '../src/game/learning/lesson.ts';
import { REWARDS } from '../src/game/learning/rules.ts';
import forest from '../src/game/maps/forest.json' with { type: 'json' };
import mine from '../src/game/maps/mine.json' with { type: 'json' };
import mineDeep from '../src/game/maps/mine_deep.json' with { type: 'json' };
import mineAbyss from '../src/game/maps/mine_abyss.json' with { type: 'json' };
import { NPCS } from '../src/game/npcs/npcs.ts';
import { BUFF_SKILLS, SKILL_NODES } from '../src/game/skills/skillTree.ts';
import { BERRY_REGROW_DAYS, SUMMER_BERRY_REGROW_DAYS } from '../src/game/state/berries.ts';
import { DAILY_HOT_RATE, SEASON_HOT_RATE, SEASON_SALE_RATE } from '../src/game/state/economy.ts';
import { TOOL_COST } from '../src/game/state/energy.ts';
import { GEAR } from '../src/game/state/equipment.ts';
import { FRUIT_HARVEST_YIELD, FRUIT_REGROW_DAYS } from '../src/game/state/fruitTrees.ts';
import { GREENHOUSE_COST } from '../src/game/state/greenhouse.ts';
import { GUARD_TIERS } from '../src/game/state/guardUpgrades.ts';
import { HOUSE_UPGRADE_COST } from '../src/game/state/house.ts';
import { MAX_BARN_ANIMALS, MAX_HAY, SHEEP_WOOL_DAYS } from '../src/game/state/livestock.ts';
import { PET_ADOPT_COST, PET_LIST, PET_MAX_LEVEL, PET_RESPAWN_MS, PET_UPGRADE_TABLE, petStats } from '../src/game/state/pets.ts';
import { DAILY_QUEST_COUNT } from '../src/game/state/quests.ts';
import { DAYS_PER_SEASON } from '../src/game/state/seasons.ts';
import { LEVELS, UPGRADABLE } from '../src/game/state/upgrades.ts';
import { COMBO } from '../src/game/systems/Combo.ts';
import { DODGE } from '../src/game/systems/Dodge.ts';
import { LOCK_ON } from '../src/game/systems/LockOn.ts';

type Row = Record<string, string>;

function table (file: string, name: string): Row[]
{
    const lines = readFileSync(new URL(`../docs/game/${file}`, import.meta.url), 'utf8').split(/\r?\n/);
    const start = lines.indexOf(`<!-- table: ${name} -->`);
    assert.ok(start >= 0, `${file}: no table "${name}"`);

    const rows: string[][] = [];
    for (let i = start + 1; i < lines.length && lines[i].startsWith('|'); i++)
    {
        rows.push(lines[i].split('|').slice(1, -1).map(cell => cell.trim().replace(/`/g, '')));
    }
    const [header, , ...body] = rows;
    return body.map(cells => Object.fromEntries(header.map((column, i) => [column, cells[i]])));
}

const gold = (amount: number | undefined) => (amount === undefined ? '-' : `${amount}g`);
const clockTime = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const sorted = (list: string[]) => [...list].sort();
const item = (id: string): ItemDef => getItem(id)!;
/** A cell listing ids, "-" for none. */
const words = (cell: string) => (cell === '-' ? [] : cell.split(' '));
const percent = (value: number | undefined) => (value ? `${Math.round(value * 100)}%` : '-');
const optional = (value: number | undefined) => (value === undefined ? '-' : String(value));

describe('docs/game stays true to the code', () =>
{
    test('every tool, its energy, price and whether it upgrades', () =>
    {
        const rows = table('tools-and-weapons.md', 'tools');
        const tools = (Object.values(ITEMS) as ItemDef[]).filter(i => i.kind === 'tool');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(tools.map(i => i.id)));
        for (const row of rows)
        {
            assert.equal(Number(row.energy), TOOL_COST[row.id], `${row.id} energy`);
            assert.equal(row['ລາຄາຊື້'], gold(item(row.id).buyPrice), `${row.id} price`);
            assert.equal(row['ອັບເກຣດ'] === 'ໄດ້', row.id in UPGRADABLE, `${row.id} upgrade`);
        }
    });

    test('upgrade costs', () =>
    {
        const rows = table('tools-and-weapons.md', 'upgrades');
        assert.equal(rows.length, LEVELS.length);
        LEVELS.forEach((level, i) =>
        {
            const [[bar, count]] = Object.entries(level.needs);
            assert.equal(rows[i]['ຊື່'], level.name);
            assert.equal(rows[i]['ເງິນ'], `${level.money}g`);
            assert.equal(rows[i]['ແທ່ງໂລຫະ'], bar);
            assert.equal(Number(rows[i]['ຈຳນວນ']), count);
        });
    });

    test('what can be gathered', () =>
    {
        const rows = table('tools-and-weapons.md', 'resources');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(RESOURCES)));
        for (const row of rows)
        {
            const resource = RESOURCES[row.id];
            assert.equal(row['ເຄື່ອງມື'], resource.tool, row.id);
            assert.equal(Number(row['ຄັ້ງ']), resource.hits, row.id);
            assert.equal(row['ໄດ້'], resource.drop, row.id);
            assert.equal(row['ຈຳນວນ'], `${resource.min}–${resource.max}`, row.id);
            assert.equal(Number(row['ເກີດຄືນ (ມື້)']), resource.regrowDays, row.id);
            assert.equal(Number(row.XP), XP.gather[row.id], row.id);
        }
    });

    test('experience from crops', () =>
    {
        const rows = table('tools-and-weapons.md', 'harvest');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(CROPS)));
        for (const row of rows) { assert.equal(Number(row.XP), XP.harvest[row.id], row.id); }
    });

    test('wild creatures', () =>
    {
        const rows = table('animals.md', 'critters');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(SPECIES.map(s => s.id)));
        for (const species of SPECIES)
        {
            const row = rows.find(r => r.id === species.id)!;
            const caught = species.catch?.item;
            assert.equal(row['ເວລາ'], `${clockTime(species.from)}–${clockTime(species.to)}`, species.id);
            assert.equal(row['ຢູ່'], species.habitat, species.id);
            assert.equal(Number(row['ຫຼາຍສຸດ']), species.max, species.id);
            assert.equal(row['ຈັບ'], caught ?? '-', species.id);
            assert.equal(row.XP, caught ? String(XP.catch) : '-', species.id);
            assert.equal(row['ຂາຍ'], caught ? gold(item(caught).sellPrice) : '-', species.id);
        }
    });

    test('beehives', () =>
    {
        const [row] = table('animals.md', 'hives');
        assert.equal(Number(row['ແຮງ']), BEE_STING);
        assert.equal(Number(row['ເຕັມຄືນ']), HIVE_DAYS);
        assert.equal(Number(row['ພະລັງ']), item(row.id).energy);
        assert.equal(row['ຂາຍ'], gold(item(row.id).sellPrice));
        assert.equal(Number(row.XP), XP.honey);

        const [hive] = table('animals.md', 'beehive');
        assert.equal(hive['ຂາຍ'], gold(item(hive.id).sellPrice));
        assert.deepEqual([Number(hive['ເກີດໃໝ່']), Number(hive['ໄລຍະຄວັນໄຟ'])], [HIVE_RETURN_DAYS, SMOKE_TILES]);
    });

    test('weapons', () =>
    {
        const rows = table('tools-and-weapons.md', 'weapons');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(WEAPONS)));
        for (const row of rows)
        {
            const weapon = WEAPONS[row.id];
            assert.deepEqual([Number(row['ແຮງ']), Number(row['ໄລຍະ']), Number(row['ຊ່ວງ'])], [weapon.damage, weapon.reach, weapon.cooldown], row.id);
        }
    });

    test('dangerous animals and what they leave', () =>
    {
        const rows = table('animals.md', 'beasts');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(BEASTS)));
        const counts = (id: BeastId) =>
            ((forest.beasts as Partial<Record<BeastId, number>>)[id] ?? 0)
            + ((mine.beasts as Partial<Record<BeastId, number>>)[id] ?? 0)
            + ((mineDeep.beasts as Partial<Record<BeastId, number>>)[id] ?? 0)
            + ((mineAbyss.beasts as Partial<Record<BeastId, number>>)[id] ?? 0)
            + RAID_WAVES.flat().filter(s => s.id === id).length;
        for (const row of rows)
        {
            const beast = BEASTS[row.id as BeastId];
            assert.deepEqual([Number(row.HP), Number(row['ແຮງ']), Number(row.XP)], [beast.health, beast.damage, beast.xp], row.id);
            assert.equal(Number(row['ຈຳນວນ']), counts(row.id as BeastId), row.id);
            assert.equal(row['ອອກ'], beast.from ? clockTime(beast.from) : 'ທັງມື້', row.id);
        }

        const drops = table('animals.md', 'drops').map(r => `${r['ຈາກ']} ${r.id} ${r['ໂອກາດ']} ${r['ຈຳນວນ']} ${r['ຂາຍ']}`);
        const real = Object.values(BEASTS).flatMap(beast => beast.drops.map(d =>
            `${beast.id} ${d.item} ${d.chance * 100}% ${d.min}–${d.max} ${gold(item(d.item).sellPrice)}`));
        assert.deepEqual(sorted(drops), sorted(real));
    });

    test('fish and eggs', () =>
    {
        const fish = table('animals.md', 'fish');
        const real = FISH.filter(f => item(f.item).energy);
        assert.deepEqual(sorted(fish.map(r => r.id)), sorted(real.map(f => f.item)));
        for (const f of real)
        {
            const row = fish.find(r => r.id === f.item)!;
            assert.equal(row['ກິນເບັດຕັ້ງແຕ່'], f.from ? clockTime(f.from) : 'ທັງມື້', f.item);
            assert.equal(Number(row['ພະລັງ']), item(f.item).energy, f.item);
            assert.equal(row['ຂາຍ'], gold(item(f.item).sellPrice), f.item);
            assert.equal(Number(row.XP), XP.fish[f.item], f.item);
        }
        for (const row of table('animals.md', 'eggs'))
        {
            assert.equal(Number(row['ພະລັງ']), item(row.id).energy, row.id);
            assert.equal(row['ຂາຍ'], gold(item(row.id).sellPrice), row.id);
            assert.equal(Number(row.XP), XP.egg, row.id);
        }
    });

    test('the dodge roll', () =>
    {
        const rows = table('combat.md', 'dodge');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(DODGE)));
        for (const row of rows)
        {
            assert.equal(Number(row['ຄ່າ']), DODGE[row.id as keyof typeof DODGE], row.id);
        }
    });

    test('melee combo and counter-crit', () =>
    {
        const rows = table('combat.md', 'combo');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(COMBO)));
        for (const row of rows)
        {
            assert.equal(Number(row['ຄ່າ']), COMBO[row.id as keyof typeof COMBO], row.id);
        }
    });

    test('target lock-on', () =>
    {
        const rows = table('combat.md', 'lock_on');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(LOCK_ON)));
        for (const row of rows)
        {
            assert.equal(Number(row['ຄ່າ']), LOCK_ON[row.id as keyof typeof LOCK_ON], row.id);
        }
    });

    test('the skill tree', () =>
    {
        const rows = table('skills.md', 'skills');
        assert.deepEqual(rows.map(r => r.id), SKILL_NODES.map(n => n.id));
        for (const node of SKILL_NODES)
        {
            const row = rows.find(r => r.id === node.id)!;
            assert.equal(row['ຊື່'], node.name, node.id);
            assert.equal(Number(row.SP), node.cost, node.id);
            assert.deepEqual(words(row['ຕ້ອງມີ']), node.requires, node.id);
            assert.deepEqual(words(row['ປົດ']), node.unlocksItems ?? [], node.id);
        }
    });

    test('power buffs', () =>
    {
        const rows = table('skills.md', 'power_buffs');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(BUFF_SKILLS)));
        for (const buff of Object.values(BUFF_SKILLS))
        {
            const row = rows.find(r => r.id === buff.id)!;
            assert.deepEqual([Number(row['ຢູ່ໄດ້ (ວິ)']), Number(row['ພັກ (ວິ)']), Number(row['ພະລັງ'])],
                [buff.durationMs / 1000, buff.cooldownMs / 1000, buff.energyCost], buff.id);
            assert.equal(row['ຕ້ອງມີ'], buff.requiresSkill ?? '-', buff.id);
        }
    });

    test('villagers and the guard armory', () =>
    {
        assert.deepEqual(table('village.md', 'villagers').map(r => `${r.id} ${r['ຊື່']} ${r['ອາຊີບ']}`),
            Object.values(NPCS).map(n => `${n.id} ${n.name} ${n.role}`));

        const rows = table('village.md', 'guard_tiers');
        assert.equal(rows.length, GUARD_TIERS.length);
        GUARD_TIERS.forEach((tier, i) =>
        {
            assert.deepEqual([Number(rows[i].tier), rows[i]['ຊື່'], Number(rows[i].HP), Number(rows[i]['ແຮງ']), Number(rows[i]['ເງິນ'])],
                [tier.tier, tier.name, tier.maxHp, tier.damage, tier.money]);
            const needs = Object.entries(tier.needs).map(([id, count]) => `${id}×${count}`);
            assert.deepEqual(words(rows[i]['ວັດຖຸ']), needs, tier.name);
        });
    });

    test('pets', () =>
    {
        const rows = table('village.md', 'pets');
        assert.deepEqual(rows.map(r => r.id), PET_LIST.map(p => p.id));
        for (const pet of PET_LIST)
        {
            const row = rows.find(r => r.id === pet.id)!;
            const stats = petStats(pet.id, 1);
            assert.deepEqual([Number(row.HP), Number(row['ແຮງ']), Number(row['ໄວ']), row['ອາຫານ'], row['ທ່າ']],
                [stats.maxHp, stats.attack, stats.speed, pet.treat, pet.skillName], pet.id);
        }
        assert.deepEqual(table('village.md', 'pet_upgrades').map(r => [Number(r.level), Number(r['ເງິນ']), Number(r['ອາຫານ'])]),
            PET_UPGRADE_TABLE.map(r => [r.level, r.money, r.treats]));
    });

    test('worn gear', () =>
    {
        const rows = table('village.md', 'gear');
        assert.deepEqual(sorted(rows.map(r => r.id)), sorted(Object.keys(GEAR)));
        for (const gear of Object.values(GEAR))
        {
            const row = rows.find(r => r.id === gear.id)!;
            assert.deepEqual([row['ຊ່ອງ'], row['ປ້ອງກັນ'], row['ຄວາມໄວ'], row['ໂຊກ'], row['ແຮງຕີ'], row['ແສງ']],
                [gear.slot, optional(gear.defense), percent(gear.speed), percent(gear.luck), percent(gear.attack), optional(gear.glow)], gear.id);
        }
    });

    test('village, barn, season and price numbers', () =>
    {
        const real: Record<string, number> = {
            raid_every_days: RAID_INTERVAL_DAYS, raid_start_hour: RAID_START_MINUTES / 60, raid_waves: RAID_WAVES.length,
            raid_reward_gold: RAID_REWARD_GOLD, raid_reward_xp: RAID_REWARD_XP, days_per_season: DAYS_PER_SEASON,
            barn_animals: MAX_BARN_ANIMALS, barn_hay: MAX_HAY, wool_days: SHEEP_WOOL_DAYS,
            pet_adopt_gold: PET_ADOPT_COST, pet_max_level: PET_MAX_LEVEL, pet_rest_seconds: PET_RESPAWN_MS / 1000,
            house_gold: HOUSE_UPGRADE_COST.money, house_wood: HOUSE_UPGRADE_COST.needs.wood, house_stone: HOUSE_UPGRADE_COST.needs.stone,
            greenhouse_gold: GREENHOUSE_COST.money, greenhouse_wood: GREENHOUSE_COST.needs.wood, greenhouse_stone: GREENHOUSE_COST.needs.stone,
            berry_days: BERRY_REGROW_DAYS, berry_days_summer: SUMMER_BERRY_REGROW_DAYS,
            fruit_days: FRUIT_REGROW_DAYS, fruit_yield: FRUIT_HARVEST_YIELD, daily_quests: DAILY_QUEST_COUNT,
            season_sale_rate: SEASON_SALE_RATE, season_demand_rate: SEASON_HOT_RATE, daily_hot_rate: DAILY_HOT_RATE,
        };
        const written = Object.fromEntries(table('village.md', 'numbers').map(r => [r.id, Number(r['ຄ່າ'])]));
        assert.deepEqual(written, real);
    });
});

describe('docs/game/learning.md', () =>
{
    test('what a right answer is worth', () =>
    {
        const rows = table('learning.md', 'lesson-rewards');
        assert.deepEqual(rows.map(row => row['ກໍລະນີ']), Object.keys(REWARDS));
        for (const row of rows)
        {
            const reward = REWARDS[row['ກໍລະນີ'] as keyof typeof REWARDS];
            assert.deepEqual(
                [row['ພະລັງງານ'], row['ເງິນ'], row['ເມັດຜັກກາດ'], row['XP']],
                [String(reward.energy), `${reward.money}g`, String(reward.seeds), String(reward.xp)], row['ກໍລະນີ']);
        }
    });

    test('the lessons there are', () =>
    {
        const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/lessons/${name}.json`, import.meta.url), 'utf8'));
        const shipped = parseIndex(read('index')).map(id =>
        {
            const parsed = parseLesson(read(id));
            assert.ok(parsed.ok);
            return [id, parsed.lesson.title, String(parsed.lesson.questions.length)];
        });
        assert.deepEqual(table('learning.md', 'lessons').map(row => [row.id, row['ຊື່'], row['ຄຳຖາມ']]), shipped);
    });
});
