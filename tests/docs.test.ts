// The reference tables in docs/game/ must say what the code does. A table is read from the line after its
// `<!-- table: name -->` marker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { SPECIES } from '../src/game/critters/species.ts';
import { CROPS } from '../src/game/items/crops.ts';
import { FISH } from '../src/game/items/fish.ts';
import { BEE_STING, HIVE_DAYS } from '../src/game/items/hazards.ts';
import { getItem, ITEMS, type ItemDef } from '../src/game/items/items.ts';
import { RESOURCES } from '../src/game/items/resources.ts';
import { XP } from '../src/game/items/xp.ts';
import { TOOL_COST } from '../src/game/state/energy.ts';
import { LEVELS, UPGRADABLE } from '../src/game/state/upgrades.ts';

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
            assert.equal(rows[i]['ຊື່'], level.name);
            assert.equal(rows[i]['ເງິນ'], `${level.money}g`);
            assert.equal(Number(rows[i]['ຫີນ']), level.needs.stone ?? 0);
            assert.equal(Number(rows[i]['ໄມ້']), level.needs.wood ?? 0);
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
});
