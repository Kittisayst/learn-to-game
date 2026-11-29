// The reference tables in docs/game/ must say what the code does. A table is read from the line after its
// `<!-- table: name -->` marker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { BEASTS, type BeastId } from '../src/game/beasts/species.ts';
import { RAID_WAVES } from '../src/game/guards/raid.ts';
import { SPECIES } from '../src/game/critters/species.ts';
import { CROPS } from '../src/game/items/crops.ts';
import { FISH } from '../src/game/items/fish.ts';
import { BEE_STING, HIVE_DAYS, HIVE_RETURN_DAYS, SMOKE_TILES } from '../src/game/items/hazards.ts';
import { getItem, ITEMS, type ItemDef } from '../src/game/items/items.ts';
import { RESOURCES } from '../src/game/items/resources.ts';
import { WEAPONS } from '../src/game/items/weapons.ts';
import { XP } from '../src/game/items/xp.ts';
import forest from '../src/game/maps/forest.json' with { type: 'json' };
import mine from '../src/game/maps/mine.json' with { type: 'json' };
import mineDeep from '../src/game/maps/mine_deep.json' with { type: 'json' };
import mineAbyss from '../src/game/maps/mine_abyss.json' with { type: 'json' };
import { TOOL_COST } from '../src/game/state/energy.ts';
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
});
