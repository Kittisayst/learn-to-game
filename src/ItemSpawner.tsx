// Debug panel: conjure any item. Click an icon to get that many.
import { useEffect, useState } from 'react';
import { GameEvent, HOTBAR_SIZE } from './game/config';
import { EventBus } from './game/EventBus';
import { ITEMS, type ItemDef } from './game/items/items';
import { animals } from './game/state/animals';
import { hotbar } from './game/state/hotbar';

const ALL = Object.values(ITEMS) as ItemDef[];
const AMOUNTS = [1, 10, 99];

type Frames = Record<string, { frame: { x: number; y: number } }>;

function give (item: ItemDef, amount: number): string
{
    // A hen is never carried: it moves into the coop.
    if (item.kind === 'animal') { return animals.addHen() ? `+1 ${item.name} (at the coop)` : 'The coop is full'; }

    // One of each tool is enough.
    const isTool = item.kind === 'tool';
    if (isTool && hotbar.count(item.id) > 0) { return `You already have the ${item.name}`; }

    const count = isTool ? 1 : amount;
    if (!hotbar.add(item.id, count)) { return 'Inventory full'; }

    const hidden = hotbar.slots.findIndex(slot => slot?.id === item.id) >= HOTBAR_SIZE;
    return `+${count} ${item.name}${hidden ? ' (in the backpack: I)' : ''}`;
}

export function ItemSpawner ({ disabled }: { disabled: boolean })
{
    const [amount, setAmount] = useState(AMOUNTS[1]);
    const [frames, setFrames] = useState<Frames | null>(null);

    // Where each icon sits in the sheet.
    useEffect(() =>
    {
        fetch('assets/items.json')
            .then(response => response.json())
            .then((sheet: { frames: Frames }) => setFrames(sheet.frames))
            .catch(error => console.warn('Could not load the item icons', error));
    }, []);

    const spawn = (items: ItemDef[]) =>
    {
        const messages = items.map(item => give(item, amount));
        EventBus.emit(GameEvent.Toast, items.length === 1 ? messages[0] : 'Got every tool');
        // Hand the keyboard back to the game.
        (document.activeElement as HTMLElement | null)?.blur();
    };

    return (
        <section>
            <h3>Items</h3>
            <div className="buttons">
                {AMOUNTS.map(n => (
                    <button key={n} className={n === amount ? 'on' : ''} onClick={() => setAmount(n)}>×{n}</button>
                ))}
                <button disabled={disabled} onClick={() => spawn(ALL.filter(item => item.kind === 'tool'))}>
                    All tools
                </button>
            </div>
            <div className="items">
                {ALL.map(item =>
                {
                    const at = frames?.[item.id]?.frame;
                    return (
                        <button
                            key={item.id}
                            title={item.name}
                            aria-label={`Get ${item.name}`}
                            disabled={disabled}
                            onClick={() => spawn([item])}
                        >
                            {at
                                ? <span style={{ backgroundPosition: `-${at.x}px -${at.y}px` }} />
                                : item.name.slice(0, 2)}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
