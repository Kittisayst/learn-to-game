// Village Guard Armory upgrades (purchased at Thong's Blacksmith). Pure: no Phaser.
// Persisted in `social` flag `guard_tier:<1|2|3>` so SaveData stays backward-compatible.
import { getItem } from '../items/items.ts';
import { hotbar } from './hotbar.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export interface GuardTierDef
{
    tier: number;
    name: string;
    maxHp: number;
    damage: number;
    recoverMs: number;
    money: number;
    needs: Record<string, number>;
    tint?: number;
}

export const GUARD_TIERS: readonly GuardTierDef[] = [
    { tier: 0, name: 'Town Militia',     maxHp: 120, damage: 18, recoverMs: 15_000, money: 0,    needs: {} },
    { tier: 1, name: 'Iron Guard',       maxHp: 160, damage: 25, recoverMs: 13_000, money: 600,  needs: { iron_bar: 5, goblin_tooth: 4 } },
    { tier: 2, name: 'Gold Guard',       maxHp: 210, damage: 34, recoverMs: 11_000, money: 1400, needs: { gold_bar: 5, goblin_banner: 1 }, tint: 0xffe8a3 },
    { tier: 3, name: 'Iridium Vanguard', maxHp: 280, damage: 46, recoverMs: 9_000,  money: 2800, needs: { iridium_bar: 3, goblin_banner: 2 }, tint: 0xd9b3ff },
];

function readTier (): number
{
    let best = 0;
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith('guard_tier:')) { continue; }
        const n = Number(flag.slice('guard_tier:'.length));
        if (Number.isInteger(n) && n >= 1 && n < GUARD_TIERS.length && n > best) { best = n; }
    }
    return best;
}

function writeTier (tier: number)
{
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !f.startsWith('guard_tier:'));
    if (tier > 0) { next.push(`guard_tier:${tier}`); }
    social.restore(next, snap.friends);
}

export const guardUpgrades = {
    get tier (): number { return readTier(); },
    get current (): GuardTierDef { return GUARD_TIERS[readTier()]; },
    get next (): GuardTierDef | null { return GUARD_TIERS[readTier() + 1] ?? null; },

    buy (): { ok: boolean; message: string }
    {
        const target = this.next;
        if (!target) { return { ok: false, message: 'Village Guards are already Iridium Vanguard!' }; }
        if (wallet.money < target.money) { return { ok: false, message: `Need ${target.money}g` }; }
        for (const [id, count] of Object.entries(target.needs))
        {
            if (hotbar.count(id) < count)
            {
                return { ok: false, message: `Need ${count} ${getItem(id)?.name ?? id}` };
            }
        }
        wallet.earn(-target.money);
        for (const [id, count] of Object.entries(target.needs)) { hotbar.remove(id, count); }
        writeTier(target.tier);
        return { ok: true, message: `Upgraded Village Guards to ${target.name} (${target.maxHp} HP, ${target.damage} DMG)!` };
    },

    reset ()
    {
        writeTier(0);
    },
};
