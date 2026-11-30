import { Scene } from 'phaser';
import { SceneKey, TextureKey } from '../config';
import { createPlayerAnims, loadPlayerSprite } from '../entities/playerSprite';
import { loadLessons, queueLessons } from '../learning/loading';

export class Preloader extends Scene
{
    constructor ()
    {
        super(SceneKey.Preloader);
    }

    preload ()
    {
        this.load.image(TextureKey.Tiles, 'assets/tiles.png');
        this.load.atlas(TextureKey.Items, 'assets/items.png', 'assets/items.json');
        this.load.atlas(TextureKey.Npcs, 'assets/npcs.png', 'assets/npcs.json');
        this.load.atlas(TextureKey.Trees, 'assets/trees.png', 'assets/trees.json');
        this.load.atlas(TextureKey.FruitTrees, 'assets/fruit_trees.png', 'assets/fruit_trees.json');
        this.load.image(TextureKey.ShopStall, 'assets/shop.png');
        this.load.atlas(TextureKey.Grass, 'assets/grass.png', 'assets/grass.json');
        this.load.atlas(TextureKey.Water, 'assets/water.png', 'assets/water.json');
        this.load.atlas(TextureKey.Beach, 'assets/beach.png', 'assets/beach.json');
        this.load.image(TextureKey.OceanRipples, 'assets/ocean_ripples.png');
        this.load.image(TextureKey.OceanCaustics, 'assets/ocean_caustics.png');
        this.load.atlas(TextureKey.Edges, 'assets/edges.png', 'assets/edges.json');
        this.load.atlas(TextureKey.Decor, 'assets/decor.png', 'assets/decor.json');
        this.load.atlas(TextureKey.WorldProps, 'assets/world_props.png', 'assets/world_props.json');
        this.load.atlas(TextureKey.Waterfall, 'assets/waterfall.png', 'assets/waterfall.json');
        this.load.atlas(TextureKey.Border, 'assets/border.png', 'assets/border.json');
        this.load.atlas(TextureKey.Buildings, 'assets/buildings.png', 'assets/buildings.json');
        this.load.atlas(TextureKey.Chicken, 'assets/chicken.png', 'assets/chicken.json');
        this.load.atlas(TextureKey.Livestock, 'assets/livestock.png', 'assets/livestock.json');
        this.load.atlas(TextureKey.Pets, 'assets/pets.png', 'assets/pets.json');
        this.load.atlas(TextureKey.Critters, 'assets/critters.png', 'assets/critters.json');
        this.load.atlas(TextureKey.Beasts, 'assets/beasts.png', 'assets/beasts.json');
        this.load.atlas(TextureKey.SlimeKing, 'assets/slime_king.png', 'assets/slime_king.json');
        this.load.atlas(TextureKey.ObsidianGolem, 'assets/obsidian_golem.png', 'assets/obsidian_golem.json');
        this.load.atlas(TextureKey.Guards, 'assets/guards.png', 'assets/guards.json');
        this.load.atlas(TextureKey.Goblins, 'assets/goblins.png', 'assets/goblins.json');
        this.load.image(TextureKey.Dummy, 'assets/dummy.png');
        this.load.atlas(TextureKey.Furniture, 'assets/furniture.png', 'assets/furniture.json');
        this.load.atlas(TextureKey.Fences, 'assets/fences.png', 'assets/fences.json');
        this.load.spritesheet(TextureKey.Campfire, 'assets/campfire.png', { frameWidth: 16, frameHeight: 24 });
        this.load.image(TextureKey.Workbench, 'assets/workbench.png');
        this.load.image(TextureKey.Furnace, 'assets/furnace.png');
        this.load.image(TextureKey.Cauldron, 'assets/cauldron.png');
        this.load.atlas(TextureKey.BerryBush, 'assets/berry_bush.png', 'assets/berry_bush.json');
        this.load.image(TextureKey.Sawhorse, 'assets/sawhorse.png');
        this.load.image(TextureKey.TanningRack, 'assets/tanning_rack.png');
        this.load.image(TextureKey.Anvil, 'assets/anvil.png');
        this.load.image(TextureKey.CheesePress, 'assets/cheese_press.png');
        this.load.image(TextureKey.Loom, 'assets/loom.png');
        this.load.image(TextureKey.Watchtower, 'assets/watchtower.png');
        this.load.image(TextureKey.SpikeBarricade, 'assets/spike_barricade.png');
        this.load.image(TextureKey.MineEntrance, 'assets/mine_entrance.png');
        this.load.image(TextureKey.QuestBoard, 'assets/quest_board.png');
        this.load.atlas(TextureKey.Props, 'assets/props.png', 'assets/props.json');
        this.load.atlas(TextureKey.MineNodes, 'assets/mine_nodes.png', 'assets/mine_nodes.json');
        this.load.spritesheet(TextureKey.Hive, 'assets/hive.png', { frameWidth: 12, frameHeight: 16 });
        this.load.spritesheet(TextureKey.Torch, 'assets/torch.png', { frameWidth: 16, frameHeight: 16 });
        this.load.image(TextureKey.ShadowActor, 'assets/shadow_actor.png');
        this.load.image(TextureKey.ShadowTree, 'assets/shadow_tree.png');
        this.load.image(TextureKey.ShadowStall, 'assets/shadow_stall.png');
        loadPlayerSprite(this);
        queueLessons(this);
    }

    create ()
    {
        createPlayerAnims(this);
        loadLessons(this);
        this.scene.start(SceneKey.MainMenu);
    }
}
