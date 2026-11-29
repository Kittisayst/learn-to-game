// Town Library Almanac volumes (pure data, no Phaser). Readable from any bookshelf in the Town Library.
import { NPCS } from '../npcs/npcs.ts';

export interface LoreVolume
{
    id: string;
    title: string;
    subtitle: string;
    lines: string[];
}

export function getLoreVolumes (): LoreVolume[]
{
    const npcLines = Object.values(NPCS).map(
        n => `• ${n.name} (${n.title}) — Loves: ${n.loves.map(id => id.replace(/_/g, ' ')).join(', ')}`
    );

    return [
        {
            id: 'farming',
            title: 'I. Crops & Four Seasons',
            subtitle: 'By Mali, Village Farmer',
            lines: [
                'Each season lasts 14 days: Spring → Summer → Autumn → Winter.',
                '• Till grass with the Hoe, plant seeds, and water daily — unwatered crops pause.',
                '• Rainy mornings water every tilled plot automatically; Sprinklers water 4 neighbours, and Quality Sprinklers water all 8.',
                '• Turnips mature in 3 nights, Potatoes in 4, Tomatoes in 5 (and keep fruiting!), and Pumpkins in 7.',
                '• Upgrade your Hoe and Watering Can at Thong’s Blacksmith to work wider areas per swing.',
            ],
        },
        {
            id: 'ranching',
            title: 'II. Livestock & Beehives',
            subtitle: 'By Uncle Kham, Rancher',
            lines: [
                'Hens live in your farm Coop and lay fresh eggs each morning when fed.',
                '• Buy Chicken Feed or craft it from 2 Fiber, then right-click the Coop to fill the trough.',
                '• Pet every hen once per day — happy hens start laying valuable Large Eggs!',
                '• Wild Beehives hang in forest trees. Carry a lit Torch (or place a Campfire nearby) to calm the bees before harvesting golden Honey.',
                '• Felling a hive tree lets you carry the Beehive home and hang it on a farm tree.',
            ],
        },
        {
            id: 'alchemy',
            title: 'III. Herbs, Foraging & Alchemy',
            subtitle: 'By Somsi, Herbalist',
            lines: [
                'Fresh wild ingredients sprout every morning across the valley:',
                '• Farm & Village: Wild Herbs, Wild Berries, and speckled Bird Eggs.',
                '• Forest: Wild Herbs, Berries, Red Mushrooms (double on rainy days!), and rare Moonflowers.',
                '• Mines: Luminous Glow Mushrooms that light the dark caverns.',
                '• Brew at Somsi’s Apothecary Cauldron (or craft your own): Health Potion, Stamina Tonic, Antidote, Swiftness Elixir (+35% speed), Ironbark Draught (+4 DEF), and Greater Elixir.',
            ],
        },
        {
            id: 'hunting',
            title: 'IV. Beasts & Hunter Tactics',
            subtitle: 'By Kaeo, Forest Hunter',
            lines: [
                'Wild creatures roam the forest and mines — never venture out unarmed:',
                '• Lock onto a nearby beast with Q (cycle targets with Tab) to strafe and aim cleanly.',
                '• Roll with Space just before an enemy strikes to dodge harm and arm a Counter-Crit!',
                '• Land 3 consecutive melee strikes for a heavy Combo Finisher.',
                '• Craft a Bow and Arrows to snipe snakes, boars, and dholes from a safe distance — practice on the straw dummies on your farm!',
            ],
        },
        {
            id: 'mining',
            title: 'V. Mines, Ores & Slime King',
            subtitle: 'By Thong, Blacksmith',
            lines: [
                'The cave entrance lies in the northeast Forest. Bring a Pickaxe and a Torch or Lantern!',
                '• Mine L1 holds Copper, Coal, Iron, Quartz, and a free stone Furnace.',
                '• Smelt 5 Ore + 1 Coal into Metal Bars to forge Iron Swords, Quality Sprinklers, Alchemy Cauldrons, and tool upgrades.',
                '• Descend the ladder to Deep Mine for Gold, Iridium, Diamonds — and face the Giant Slime King boss! Drink an Ironbark Draught before engaging.',
            ],
        },
        {
            id: 'directory',
            title: 'VI. Village Directory',
            subtitle: 'Compiled by Noy, Town Librarian',
            lines: [
                'Everyone in our valley has a craft and a daily schedule. Bring a villager’s loved item to build friendship:',
                ...npcLines,
            ],
        },
    ];
}
