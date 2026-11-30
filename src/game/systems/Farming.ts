// What happens when the player acts on a tile. Pure rules (no Phaser, no state changes) so they're easy to test.
import { BEE_SMOKE } from '../items/hazards.ts';

export interface FarmTile
{
    ground: string | null;
    objects: string | null;
    /** The ground tile can be hoed (see `tillable` in world/tiles.ts). */
    tillable: boolean;
    soil: 'tilled' | 'watered' | null;
    crop: { name: string; ripe: boolean } | null;
    /** Something the player put down here. `empty` is false for a chest with things in it. */
    placed: { item: string; name: string; empty: boolean } | null;
    /** The campfire on this tile: is it burning, and would another log fit. */
    fire?: { lit: boolean; hasRoom: boolean } | null;
    /** A held placeable could be put down here. */
    canPlace: boolean;
    /** A bed here is the player's own. */
    ownBed: boolean;
    /** A villager standing here. */
    npc: { name: string } | null;
    /** Something gatherable standing here (a tree, a rock, ...), with the tool it needs. */
    resource: { name: string; tool: string; toolName: string } | null;
    /** The beehive in this tree, and whether it holds honey. */
    hive?: { ripe: boolean; smoked: boolean } | null;
    /** A standing tree a carried hive could be hung on. */
    hangable?: boolean;
    /** A hen standing here. */
    hen: boolean;
    /** A cow or sheep standing here. */
    livestock?: { kind: 'cow' | 'sheep'; ready: boolean; owned: boolean } | null;
    /** This tile is part of the chicken coop. */
    coop: boolean;
    /** This tile is part of the player's farm barn. */
    barn?: boolean;
    /** This tile is part of a village or forest specialty shop. */
    service: 'general' | 'smith' | 'carpenter' | 'hunter' | 'ranch' | null;
    /** A wild forageable (herb, mushroom, berry, bird egg, moonflower) lying on this tile. */
    forage?: { id: string; name: string } | null;
    /** A bookshelf the player can read (in the Town Library). */
    bookshelf?: boolean;
    /** An indoor kitchen stove the player can cook on (unlocked with House Lv 2). */
    stove?: boolean;
    /** The Home Pet Bed where the player adopts, switches, upgrades, or revives companions. */
    petBed?: boolean;
    /** A persistent wild berry bush standing on this tile. */
    berryBush?: { ripe: boolean; daysLeft: number } | null;
    /** A harvestable Apple or Orange fruit tree standing on this tile. */
    fruitTree?: { kind: 'apple' | 'orange'; ripe: boolean; daysLeft: number } | null;
    /** Optional directional signpost message on this tile. */
    signText?: string | null;
    water: boolean;
}

export type Effect = 'till' | 'water' | 'plant' | 'harvest' | 'clear' | 'sleep' | 'ship' | 'shop' | 'gather' | 'talk'
    | 'place' | 'pickup' | 'open' | 'pet' | 'feed' | 'collect' | 'livestock' | 'barn_feed' | 'barn_info'
    | 'cast' | 'smith' | 'gate' | 'cook' | 'stoke' | 'honey' | 'sting' | 'read' | 'hang'
    | 'workbench' | 'furnace' | 'cauldron' | 'cheese_press' | 'loom' | 'forage' | 'berry' | 'fruit' | 'quests' | 'library' | 'kitchen' | 'pet_bed';

export interface Outcome
{
    /** What to do, or null if the action achieves nothing. */
    effect: Effect | null;
    /** Short HUD message. */
    message: string;
}

export interface ActingItem
{
    id: string;
    name: string;
    kind: 'tool' | 'seed' | 'produce' | 'placeable' | 'animal';
}

const nothing = (message: string): Outcome => ({ effect: null, message });
const does = (effect: Effect, message: string): Outcome => ({ effect, message });

/** `item` is undefined for an empty hand. Villagers, beds, shop stalls, storage boxes and ripe crops work whatever you hold. */
export function resolveAction (item: ActingItem | undefined, tile: FarmTile): Outcome
{
    if (tile.npc) { return does('talk', tile.npc.name); }
    if (tile.hen) { return does('pet', 'Cluck!'); }
    if (tile.livestock)
    {
        const label = tile.livestock.owned && tile.livestock.ready
            ? (tile.livestock.kind === 'cow' ? 'Milked the cow' : 'Sheared the sheep')
            : (tile.livestock.kind === 'cow' ? 'Moo!' : 'Baa!');
        return does('livestock', label);
    }
    // The axe fells a hive tree like any other (and brings the hive home); anything else is after the honey,
    // which comes out safely only through smoke: a torch in hand, or smoke close by.
    if (tile.hive && item?.id !== 'axe')
    {
        if (item?.id === 'beehive') { return nothing('This tree has a hive already'); }
        if (!tile.hive.ripe) { return nothing('No honey yet'); }
        return item?.id === BEE_SMOKE || tile.hive.smoked ? does('honey', 'Got honey') : does('sting', 'Bees!');
    }
    if (item?.id === 'beehive')
    {
        return tile.hangable ? does('hang', 'Hung the hive') : nothing('Hang the hive on a tree');
    }
    if (tile.signText) { return does('read', tile.signText); }
    if (tile.objects === 'sign') { return does('read', 'Beware: wild animals ahead. Take a weapon!'); }
    if (tile.objects === 'quest_board') { return does('quests', 'Notice Board'); }
    if (tile.service === 'general' || tile.service === 'carpenter' || tile.service === 'hunter' || tile.service === 'ranch') { return does('shop', 'Welcome!'); }
    if (tile.service === 'smith') { return does('smith', 'Welcome!'); }
    if (tile.coop)
    {
        return item?.id === 'chicken_feed' ? does('feed', 'Filled the trough') : does('collect', 'Coop');
    }
    if (tile.barn)
    {
        return item?.id === 'hay' ? does('barn_feed', 'Filled the hay trough') : does('barn_info', 'Barn');
    }
    if (tile.objects === 'bed') { return tile.ownBed ? does('sleep', 'Good night') : nothing("That's not your bed"); }
    if (tile.objects === 'shop_stall') { return does('shop', 'Welcome!'); }
    // A gate of the map's own; one the player put down is handled with their other things.
    if ((tile.objects === 'gate' || tile.objects === 'gate_open') && !tile.placed) { return does('gate', 'Gate'); }
    if (tile.objects === 'storage_box') { return does('open', 'Storage box'); }
    if (tile.objects === 'furnace' && !tile.placed) { return does('furnace', 'Furnace'); }
    if (tile.objects === 'cauldron' && !tile.placed) { return does('cauldron', 'Alchemy Cauldron'); }
    if (tile.bookshelf) { return does('library', 'Library Books'); }
    if (tile.stove) { return does('kitchen', 'Kitchen Stove'); }
    if (tile.petBed) { return does('pet_bed', 'Pet Bed'); }
    if (tile.berryBush)
    {
        return tile.berryBush.ripe
            ? does('berry', 'Picked Wild Berries')
            : nothing(`Berry Bush: regrows in ${tile.berryBush.daysLeft} ${tile.berryBush.daysLeft === 1 ? 'day' : 'days'}`);
    }
    if (tile.fruitTree)
    {
        const labelName = tile.fruitTree.kind === 'apple' ? 'Apple Tree' : 'Orange Tree';
        return tile.fruitTree.ripe
            ? does('fruit', tile.fruitTree.kind === 'apple' ? 'Picked Crisp Apples' : 'Picked Sweet Oranges')
            : nothing(`${labelName}: regrows in ${tile.fruitTree.daysLeft} ${tile.fruitTree.daysLeft === 1 ? 'day' : 'days'}`);
    }
    if (tile.objects === 'shipping_bin')
    {
        return item?.kind === 'produce'
            ? does('ship', `Shipped ${item.name}`)
            : nothing('Hold something to ship (crops, wood, ...)');
    }

    const gathering = tile.resource;
    if (gathering && item?.kind === 'tool')
    {
        if (item.id === gathering.tool) { return does('gather', gathering.name); }
        if (item.id !== 'hoe' && item.id !== 'watering_can') { return nothing(`${gathering.name}: needs the ${gathering.toolName}`); }
    }
    if (gathering && !item) { return nothing(`${gathering.name}: needs the ${gathering.toolName}`); }

    const thing = tile.placed;
    if (thing)
    {
        if (item?.id === 'axe' || item?.id === 'pickaxe')
        {
            return thing.empty ? does('pickup', `Picked up the ${thing.name}`) : nothing('Empty the chest first');
        }
        if (thing.item === 'chest') { return does('open', 'Chest'); }
        if (thing.item === 'workbench') { return does('workbench', 'Workbench'); }
        if (thing.item === 'furnace') { return does('furnace', 'Furnace'); }
        if (thing.item === 'cauldron') { return does('cauldron', 'Alchemy Cauldron'); }
        if (thing.item === 'cheese_press') { return does('cheese_press', 'Cheese Press'); }
        if (thing.item === 'loom') { return does('loom', 'Spinning Loom'); }
        if (tile.fire)
        {
            // Wood in hand feeds the fire; anything else means cooking (or being told it is out).
            if (item?.id !== 'wood') { return does('cook', 'Campfire'); }
            return tile.fire.hasRoom ? does('stoke', 'Added wood') : nothing('The fire has plenty of wood');
        }
        if (thing.item === 'gate') { return does('gate', 'Gate'); }
        if (thing.item === 'sprinkler') { return nothing('The sprinkler waters its neighbours each morning'); }
        if (thing.item === 'quality_sprinkler') { return nothing('Waters all 8 surrounding tiles each morning'); }
        if (thing.item === 'watchtower') { return nothing('Watchtower: automatically shoots arrows at nearby raiders'); }
        if (thing.item === 'spike_barricade') { return nothing('Spike Barricade: blocks and deals 12 thorn damage to raiders'); }
    }

    if (tile.forage) { return does('forage', `Foraged ${tile.forage.name}`); }

    if (item?.kind === 'placeable')
    {
        return tile.canPlace ? does('place', `Placed the ${item.name}`) : nothing(`Can't put the ${item.name} there`);
    }

    // The pickaxe digs things up instead of picking them.
    if (tile.crop?.ripe && item?.id !== 'pickaxe') { return does('harvest', `Harvested ${tile.crop.name}`); }

    if (!item) { return nothing(tile.crop ? `${tile.crop.name} is not ready yet` : 'Nothing here'); }

    if (item.kind === 'seed')
    {
        if (!tile.soil) { return nothing('Till the soil first'); }
        if (tile.crop) { return nothing('Something is already planted'); }
        return does('plant', `Planted ${item.name}`);
    }

    switch (item.id)
    {
        case 'hoe':
            if (tile.soil) { return nothing('Already tilled'); }
            if (tile.objects) { return nothing(`Can't till: ${label(tile.objects)} is in the way`); }
            if (!tile.tillable) { return nothing(`Can't till ${label(tile.ground ?? 'this')}`); }
            return does('till', 'Tilled the soil');

        case 'watering_can':
            if (!tile.soil) { return nothing('Nothing to water here'); }
            if (tile.soil === 'watered') { return nothing('Already watered'); }
            return does('water', 'Watered');

        case 'pickaxe':
            if (tile.soil) { return does('clear', tile.crop ? `Dug up the ${tile.crop.name}` : 'Removed tilled soil'); }
            return nothing('Nothing to break here');

        case 'fishing_rod':
            return tile.water ? does('cast', '') : nothing('Cast the line into water');

        default:
            return nothing(`${item.name}: nothing to do here`);
    }
}

/** "tree_trunk" -> "tree trunk" */
function label (tileName: string): string
{
    return tileName.replace(/_/g, ' ');
}
