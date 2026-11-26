// A small conversation runner: a graph of nodes with lines, choices, conditions and effects.
// Pure (no Phaser, no globals): the game state is reached through the `World` passed in.
// Text is always a string id, looked up in strings.<lang>.json by whoever displays it.

export interface Condition
{
    /** All the given parts must hold. */
    flag?: string;
    notFlag?: string;
    hasItem?: string;
    /** With hasItem: how many (default 1). */
    count?: number;
    /** At least this many friendship points. */
    friendship?: number;
}

export interface Effects
{
    set?: string[];
    take?: { item: string; count: number };
    money?: number;
    friendship?: number;
}

export interface Choice
{
    text: string;
    /** Next node; omitted = the conversation ends. */
    to?: string;
    if?: Condition;
    /** Costs and rewards go here (on the pick), so revisiting a node can't repeat them. */
    do?: Effects;
}

export interface DialogueNode
{
    /** One line id, or several to rotate through day by day. */
    text: string | string[];
    next?: string;
    choices?: Choice[];
    /** Flags only (safe to run again). */
    do?: { set?: string[] };
    /** Offer to give the held item here. */
    gift?: boolean;
}

export interface Graph
{
    /** Checked in order; the first whose condition holds starts the talk. The last needs no condition. */
    entry: { if?: Condition; node: string }[];
    nodes: Record<string, DialogueNode>;
}

export interface World
{
    npc: string;
    day: number;
    hasFlag (flag: string): boolean;
    setFlag (flag: string): void;
    countItem (item: string): number;
    takeItem (item: string, count: number): void;
    addMoney (amount: number): void;
    friendship (): number;
    addFriendship (points: number): void;
    /** Name of the held item if it can be given today, else null. */
    giftOffer (): string | null;
    /** Hand over the held item. Says how it went down. */
    giveGift (): 'loved' | 'liked';
}

export interface Option
{
    text: string;
    /** Fills {item} in the line. */
    item?: string;
}

export interface View
{
    textId: string;
    /** Empty = just continue. */
    options: Option[];
}

export function holds (condition: Condition | undefined, world: World): boolean
{
    if (!condition) { return true; }
    const { flag, notFlag, hasItem, count = 1, friendship } = condition;

    return (flag === undefined || world.hasFlag(flag))
        && (notFlag === undefined || !world.hasFlag(notFlag))
        && (hasItem === undefined || world.countItem(hasItem) >= count)
        && (friendship === undefined || world.friendship() >= friendship);
}

const GIFT = 'ui.give';

/** One running conversation. Read `view`; call `advance` or `choose` until it becomes null. */
export class Conversation
{
    /** What to show now, or null when the talk is over. */
    view: View | null = null;

    private readonly graph: Graph;
    private readonly world: World;
    private node: DialogueNode | null = null;
    private choices: (Choice | 'gift')[] = [];

    constructor (graph: Graph, world: World)
    {
        this.graph = graph;
        this.world = world;
        const start = graph.entry.find(e => holds(e.if, world));
        this.goto(start?.node);
    }

    /** Continue past a line without choices. */
    advance ()
    {
        if (this.view && this.view.options.length === 0) { this.goto(this.node?.next); }
    }

    choose (index: number)
    {
        const choice = this.choices[index];
        if (!choice) { return; }

        if (choice === 'gift')
        {
            const result = this.world.giveGift();
            this.node = null;
            this.choices = [];
            this.view = { textId: `${this.world.npc}.gift_${result}`, options: [] };
            return;
        }

        this.apply(choice.do);
        this.goto(choice.to);
    }

    private apply (effects: Effects | undefined)
    {
        if (!effects) { return; }

        effects.set?.forEach(flag => this.world.setFlag(flag));
        if (effects.take) { this.world.takeItem(effects.take.item, effects.take.count); }
        if (effects.money) { this.world.addMoney(effects.money); }
        if (effects.friendship) { this.world.addFriendship(effects.friendship); }
    }

    private goto (id: string | undefined)
    {
        const node = id === undefined ? undefined : this.graph.nodes[id];
        if (!node)
        {
            this.node = null;
            this.view = null;
            this.choices = [];
            return;
        }

        this.node = node;
        this.apply(node.do);

        this.choices = (node.choices ?? []).filter(c => holds(c.if, this.world));
        const options: Option[] = this.choices.map(c => ({ text: (c as Choice).text }));

        const gift = node.gift ? this.world.giftOffer() : null;
        if (gift)
        {
            // A plain line gains a way to just leave, so giving stays optional.
            if (options.length === 0) { this.choices.push({ text: 'ui.bye', to: node.next }); options.push({ text: 'ui.bye' }); }
            this.choices.push('gift');
            options.push({ text: GIFT, item: gift });
        }

        const textId = Array.isArray(node.text) ? node.text[this.world.day % node.text.length] : node.text;
        this.view = { textId, options };
    }
}

/** Problems with a graph: missing nodes, strings or items, costs in the wrong place, unreachable nodes. */
export function validateGraph (npc: string, graph: Graph, strings: Record<string, string>, items: readonly string[]): string[]
{
    const problems: string[] = [];
    const nodes = graph.nodes ?? {};
    const reached = new Set<string>();

    const needText = (id: string) =>
    {
        if (!Object.prototype.hasOwnProperty.call(strings, id)) { problems.push(`missing string "${id}"`); }
    };
    const needNode = (id: string, from: string) =>
    {
        if (!nodes[id]) { problems.push(`${from} points to unknown node "${id}"`); }
    };
    const needItem = (id: string, from: string) =>
    {
        if (!items.includes(id)) { problems.push(`${from}: unknown item "${id}"`); }
    };

    if (!graph.entry?.length) { problems.push('entry is empty'); }
    else if (graph.entry[graph.entry.length - 1].if) { problems.push('the last entry must have no condition'); }
    graph.entry?.forEach(e =>
    {
        needNode(e.node, 'entry');
        if (e.if?.hasItem) { needItem(e.if.hasItem, 'entry'); }
    });

    ['gift_loved', 'gift_liked'].forEach(key => needText(`${npc}.${key}`));

    const queue = (graph.entry ?? []).map(e => e.node);
    while (queue.length > 0)
    {
        const id = queue.pop()!;
        const node = nodes[id];
        if (!node || reached.has(id)) { continue; }
        reached.add(id);

        [node.text].flat().forEach(needText);
        if (node.next !== undefined && node.choices) { problems.push(`node "${id}" has both next and choices`); }
        if (node.next !== undefined) { needNode(node.next, `node "${id}"`); queue.push(node.next); }
        if (node.do && Object.keys(node.do).some(k => k !== 'set')) { problems.push(`node "${id}": only "set" is allowed on a node; put costs and rewards on a choice`); }

        node.choices?.forEach(choice =>
        {
            needText(choice.text);
            if (choice.to !== undefined) { needNode(choice.to, `node "${id}"`); queue.push(choice.to); }
            if (choice.if?.hasItem) { needItem(choice.if.hasItem, `node "${id}"`); }

            const take = choice.do?.take;
            if (take)
            {
                needItem(take.item, `node "${id}"`);
                // Taking must be guarded by having them, or the player could pay with nothing.
                if (choice.if?.hasItem !== take.item || (choice.if.count ?? 1) < take.count)
                {
                    problems.push(`node "${id}": a choice takes ${take.count} ${take.item} without requiring them`);
                }
            }
        });

        if (node.choices && !node.choices.some(c => !c.if)) { problems.push(`node "${id}": needs a choice without a condition`); }
    }

    Object.keys(nodes).filter(id => !reached.has(id)).forEach(id => problems.push(`node "${id}" is unreachable`));
    return problems;
}
