import { GameObjects, Math as PMath, Scene, Tilemaps } from 'phaser';
import { SHADOW_DEPTH, TextureKey, TILE_SIZE } from '../config';
import { cropTile } from '../items/crops';
import { actorDepth } from '../entities/Player';
import { getResource } from '../items/resources';
import { berries } from '../state/berries';
import { clock } from '../state/clock';
import { fruitTrees, type FruitKind } from '../state/fruitTrees';
import { greenhouse } from '../state/greenhouse';
import type { SoilCell } from '../state/soil';
import type { Spot } from '../critters/brain';
import type { Habitat } from '../critters/species';
import { campfireLight, drawPane, lampLight, lanternLight, torchLight, type Light } from '../systems/Lighting';
import type { Grid, TilePoint } from '../systems/Pathfinder';
import type { LightKind } from './daylight';
import { tileInfoAt, type ParsedMap, type TileInfo, type WarpJson } from './MapData';
import { SOLID_TILE_INDICES, TILE_INDEX, TILES } from './tiles';
import { Water } from './Water';
import { BeachScenery } from './BeachScenery';
import { WorldProps } from './WorldProps';
import { Waterfalls } from './Waterfalls';
import { BORDER, createBorder } from './Border';
import { getBuilding } from './buildings';
import { getFurniture } from './furniture';
import { createDecor } from './Decor';
import { Fences, isFenceOrGate, isGate } from './Fences';
import { createGrassEdges } from './Edges';

/** Depths: ground < soil < crops < objects < (player = 10) < above. Debug overlays sit in between / on top. */
const DEPTH = { ground: 0, soil: 0.5, crops: 0.7, objects: 1, above: 30 } as const;

/** A big tree covers its trunk tile, one tile either side and three tiles above. */
const CROWN = { side: 1, up: 3 };
/** The shop stall is three shop_stall tiles in a row, with its sprite reaching two tiles above them. */
const STALL_UP = 2;
/** Depths of furniture that isn't sorted with the characters. */
const RUG_DEPTH = 0.45;
const HUNG_DEPTH = 1.5;

/** Frames of a standing torch in torch.png, and how long each shows. */
const TORCH_FRAMES = [2, 3];
/** Frames of campfire.png: out, then burning. */
const FIRE_OUT = 0;
const FIRE_FRAMES = [1, 2, 3];
/** Where a hive hangs from its tree: right of the trunk, high enough to clear the head of whoever stands by. */
const HIVE = { dx: 5, up: 44, empty: 0, full: 1 };
const FLICKER_MS = 160;

/** Where the clumps of one grass tile sit, from its centre: one behind whoever stands there, two in front. */
const CLUMPS = [{ dx: 1, foot: 1 }, { dx: -4, foot: 8 }, { dx: 4, foot: 7 }];

/** A fixed pseudo-random number for a tile, so looks don't change between visits. */
const hash = (x: number, y: number): number => ((x * 73856093) ^ (y * 19349663)) >>> 3;

/** A parsed map turned into Phaser tilemap layers. Also acts as the pathfinding grid. */
export class Level implements Grid
{
    readonly name: string;
    readonly cols: number;
    readonly rows: number;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly warps: WarpJson[];
    /** Scenery past each side of the map, in pixels (all 0 indoors). The camera may show it. */
    readonly margin: { top: number; side: number; bottom: number };

    /** Layers the player collides with. */
    readonly solidLayers: Tilemaps.TilemapLayer[];

    private readonly data: ParsedMap;
    private readonly soilLayer: Tilemaps.TilemapLayer;
    private readonly cropLayer: Tilemaps.TilemapLayer;
    private readonly objectLayer: Tilemaps.TilemapLayer;
    /** "x,y" of a trunk -> the big tree drawn there. */
    private readonly trees = new Map<string, GameObjects.Image>();
    /** "x,y" of a trunk -> the hive in that tree, with the bees about it. */
    private readonly hives = new Map<string, { sprite: GameObjects.Image; bees: GameObjects.Rectangle[]; ripe: boolean }>();
    private readonly stalls: GameObjects.Image[] = [];
    /** The trees around the map: only scenery, but they too can hide the player. */
    private readonly borderTrees: GameObjects.Image[];
    private readonly buildings: GameObjects.Image[] = [];
    /** Furniture whose picture moves (a fire). */
    private readonly burning: { sprite: GameObjects.Image; frames: string[] }[] = [];
    /** Daylight falling from the windows; the caller fades it with the sky. */
    readonly beams: GameObjects.Graphics[] = [];
    /** Light from windows, fires and the farm stall; lamps are added to these in `lights`. */
    private readonly fixedLights: Light[] = [];
    /** Map-native lamp tile positions cached once at load (avoids scanning every tile each frame). */
    private readonly mapLamps: { x: number; y: number; key: string; light: Light }[] = [];
    /** Cached combined static+built lights; rebuilt only when built tiles, fires, or windows change. */
    private cachedLights: Light[] | null = null;
    /** Flat cached array of tall sprites (trees, fruit trees, stalls, border trees, buildings) for zero-alloc fadeTall. */
    private readonly tallSprites: GameObjects.Image[] = [];
    /** Per trunk tile: the shadow of the standing tree, and the stump shown once it is felled. */
    private readonly treeRemains = new Map<string, { shadow: GameObjects.Image; stump: GameObjects.Image }>();
    private readonly decor: Map<string, GameObjects.Image>;
    private readonly fences: Fences;
    /** "x,y" of every gate -> whether it is shut. */
    private readonly shutGates = new Map<string, boolean>();
    private readonly water: Water;
    private readonly beach: BeachScenery;
    private readonly worldProps: WorldProps;
    private readonly waterfalls: Waterfalls;
    /** "x,y" -> the clumps drawn on a tall_grass or poison_grass tile. */
    private readonly grass = new Map<string, GameObjects.Image[]>();
    /** Which tile each walker was last on, so grass rustles once per step into it. */
    private readonly walkers = new Map<string, string>();
    /** "x,y" of resources that have been gathered and are currently gone. */
    private readonly cleared = new Set<string>();
    /** "x,y" -> tile name of what the player has put down. */
    private readonly built = new Map<string, string>();
    /** "x,y" -> the burning torch drawn on that tile. */
    private readonly torches = new Map<string, GameObjects.Image>();
    /** "x,y" -> the campfire drawn on that tile, and whether it burns. */
    private readonly campfires = new Map<string, { sprite: GameObjects.Image; lit: boolean }>();
    /** "x,y" -> the workbench sprite and its ground shadow. */
    private readonly workbenches = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> the placed furnace sprite and its ground shadow. */
    private readonly furnaces = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> the placed alchemy cauldron sprite and its ground shadow. */
    private readonly cauldrons = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> placed artisan machine sprites (cheese_press, loom) and their shadows. */
    private readonly machines = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> large rock / large bush sprite and its ground shadow. */
    private readonly props = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> persistent wild berry bush sprite (ripe or bare) and its shadow. */
    private readonly berryBushes = new Map<string, { sprite: GameObjects.Image; shadow: GameObjects.Ellipse }>();
    /** "x,y" -> harvestable fruit tree (Apple / Orange) sprite and its kind. */
    private readonly fruitTreeSprites = new Map<string, { sprite: GameObjects.Image; kind: FruitKind }>();
    /** Where each villager on this map currently is (kept up to date by systems/Villagers). */
    private readonly villagers = new Map<string, TilePoint & { standing: boolean }>();

    constructor (scene: Scene, data: ParsedMap)
    {
        this.data = data;
        this.name = data.name;
        this.cols = data.cols;
        this.rows = data.rows;
        this.widthPx = data.cols * TILE_SIZE;
        this.heightPx = data.rows * TILE_SIZE;
        this.warps = data.warps;

        const scale = data.border ? TILE_SIZE : 0;
        this.margin = { top: BORDER.top * scale, side: BORDER.side * scale, bottom: BORDER.bottom * scale };
        this.borderTrees = data.border ? createBorder(scene, data) : [];

        const ground = this.createLayer(scene, data.ground, DEPTH.ground, true);
        const objects = this.createLayer(scene, data.objects, DEPTH.objects, true);
        this.createLayer(scene, data.above, DEPTH.above, false);
        this.objectLayer = objects;
        this.createTrees(scene);
        this.createFruitTrees(scene);
        this.createProps(scene);
        this.createStalls(scene);
        this.createBuildings(scene);
        this.createFurniture(scene);
        this.createGrass(scene);
        this.water = new Water(scene, data, ground);
        this.beach = new BeachScenery(scene, data);
        this.worldProps = new WorldProps(scene, data);
        this.waterfalls = new Waterfalls(scene, data);
        createGrassEdges(scene, data);
        this.decor = createDecor(scene, data);

        // Farm layers start empty; filled from the soil state via showSoil.
        const empty = () => data.ground.map(row => row.map(() => -1));
        this.soilLayer = this.createLayer(scene, empty(), DEPTH.soil, false);
        this.cropLayer = this.createLayer(scene, empty(), DEPTH.crops, false);

        this.solidLayers = [ground, objects];

        this.fences = new Fences(scene, (x, y) => this.fenceTile(x, y));
        data.objects.forEach((row, y) => row.forEach((id, x) =>
        {
            if (id === TILE_INDEX.lamp)
            {
                this.mapLamps.push({ x, y, key: `${x},${y}`, light: lampLight(x, y) });
            }
            const name = TILES[id]?.name ?? null;
            if (!isFenceOrGate(name)) { return; }
            objects.getTileAt(x, y).setAlpha(0); // the tile only blocks
            if (isGate(name)) { this.setGate(x, y, false); }
            this.fences.draw(x, y);
        }));

        this.tallSprites.push(
            ...this.trees.values(),
            ...[...this.fruitTreeSprites.values()].map(f => f.sprite),
            ...this.stalls,
            ...this.borderTrees,
            ...this.buildings,
        );
    }

    /** The fence or gate standing on a tile, as it looks now. */
    private fenceTile (tx: number, ty: number): string | null
    {
        const key = `${tx},${ty}`;
        const shut = this.shutGates.get(key);
        if (shut !== undefined) { return shut ? 'gate' : 'gate_open'; }

        const id = this.data.objects[ty]?.[tx] ?? -1;
        const name = this.built.get(key) ?? (TILES[id]?.name ?? null);
        return isFenceOrGate(name) ? name : null;
    }

    /** Shut or open the gate on a tile. */
    setGate (tx: number, ty: number, shut: boolean)
    {
        this.shutGates.set(`${tx},${ty}`, shut);
        // An open gate's tile doesn't collide.
        this.objectLayer.putTileAt(TILE_INDEX[shut ? 'gate' : 'gate_open'], tx, ty).setAlpha(0);
        this.fences?.refresh(tx, ty);
    }

    /**
     * A `tree_trunk` tile is where a tree stands: the tile itself only blocks, and a big sprite is drawn
     * over it, sorted with the characters so one can walk behind it.
     */
    private createTrees (scene: Scene)
    {
        this.data.objects.forEach((row, y) => row.forEach((id, x) =>
        {
            if (id !== TILE_INDEX.tree_trunk) { return; }

            this.objectLayer.getTileAt(x, y).setAlpha(0);
            const center = this.tileCenter(x, y);
            const tree = scene.add.image(center.x, (y + 1) * TILE_SIZE, TextureKey.Trees, this.treeKind(x, y))
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(center.y));
            this.trees.set(`${x},${y}`, tree);
            this.treeRemains.set(`${x},${y}`, {
                shadow: scene.add.image(center.x, center.y + 5, TextureKey.ShadowTree).setDepth(SHADOW_DEPTH),
                stump: scene.add.image(center.x, center.y, TextureKey.Decor, 'stump')
                    .setDepth(SHADOW_DEPTH + 0.1)
                    .setVisible(false),
            });
        }));
    }

    /** Curated harvestable Apple & Orange fruit trees (regrow fruit every 3 days). */
    private createFruitTrees (scene: Scene)
    {
        for (const spot of fruitTrees.onMap(this.name))
        {
            const center = this.tileCenter(spot.x, spot.y);
            const ripe = fruitTrees.isRipe(this.name, spot.x, spot.y, clock.day);
            const frame = `${spot.kind}_${ripe ? 'ripe' : 'bare'}`;
            scene.add.image(center.x, center.y + 5, TextureKey.ShadowTree).setDepth(SHADOW_DEPTH);
            const sprite = scene.add.image(center.x, (spot.y + 1) * TILE_SIZE, TextureKey.FruitTrees, frame)
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(center.y));
            this.fruitTreeSprites.set(`${spot.x},${spot.y}`, { sprite, kind: spot.kind });
        }
    }

    /** Rocks, bushes and mine ore nodes: organic sprites with soft ground shadows, sorted with characters. */
    private createProps (scene: Scene)
    {
        const props: Record<string, { texture: string; shadow: [number, number] }> = {
            rock: { texture: TextureKey.Props, shadow: [13, 5] },
            bush: { texture: TextureKey.Props, shadow: [12, 5] },
            rock_big: { texture: TextureKey.Props, shadow: [24, 8] },
            bush_big: { texture: TextureKey.Props, shadow: [22, 8] },
            copper_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            iron_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            gold_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            iridium_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            coal_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            geode_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            quartz_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            gem_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
            diamond_node: { texture: TextureKey.MineNodes, shadow: [16, 6] },
        };

        this.data.objects.forEach((row, y) => row.forEach((id, x) =>
        {
            const name = TILES[id]?.name;
            if (name === 'furnace')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x + 1, foot - 2, 18, 6, 0x000000, 0.28).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.Furnace)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                this.fixedLights.push(campfireLight(x, y));
                return;
            }
            if (name === 'cauldron')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x + 1, foot - 2, 20, 6, 0x000000, 0.28).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.Cauldron)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                this.fixedLights.push(campfireLight(x, y));
                return;
            }
            if (name === 'mine_entrance')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                // Hide raw flanking cave_wall tiles visually (collision stays intact) so the rocky mound sits cleanly.
                for (const dx of [-1, 1])
                {
                    if (this.tileInfo(x + dx, y)?.objects === 'cave_wall')
                    {
                        this.objectLayer.getTileAt(x + dx, y)?.setAlpha(0);
                    }
                }
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                scene.add.ellipse(center.x, foot + 3, 76, 16, 0x000000, 0.28).setDepth(SHADOW_DEPTH);
                scene.add.image(center.x, foot + 14, TextureKey.MineEntrance)
                    .setOrigin(0.5, 1)
                    .setDepth(DEPTH.objects + 0.8);
                return;
            }
            if (name === 'quest_board')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x + 1, foot - 2, 32, 8, 0x000000, 0.28).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.QuestBoard)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                return;
            }
            if (name === 'berry_bush')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x, foot - 2, 18, 6, 0x000000, 0.26).setDepth(SHADOW_DEPTH);
                const frame = berries.isRipe(this.name, x, y, clock.day) ? 'ripe' : 'bare';
                const sprite = scene.add.image(center.x, foot, TextureKey.BerryBush, frame)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.berryBushes.set(`${x},${y}`, { sprite, shadow });
                return;
            }
            if (name === 'sawhorse')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x, foot - 1, 22, 6, 0x000000, 0.26).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.Sawhorse)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                return;
            }
            if (name === 'tanning_rack')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x, foot - 1, 24, 7, 0x000000, 0.26).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.TanningRack)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                return;
            }
            if (name === 'anvil')
            {
                this.objectLayer.getTileAt(x, y).setAlpha(0);
                const center = this.tileCenter(x, y);
                const foot = (y + 1) * TILE_SIZE;
                const shadow = scene.add.ellipse(center.x, foot - 1, 20, 6, 0x000000, 0.28).setDepth(SHADOW_DEPTH);
                const sprite = scene.add.image(center.x, foot, TextureKey.Anvil)
                    .setOrigin(0.5, 1)
                    .setDepth(actorDepth(center.y));
                this.props.set(`${x},${y}`, { sprite, shadow });
                return;
            }
            const entry = name ? props[name] : undefined;
            if (!name || !entry) { return; }

            this.objectLayer.getTileAt(x, y).setAlpha(0);
            const center = this.tileCenter(x, y);
            const foot = (y + 1) * TILE_SIZE;
            const [sw, sh] = entry.shadow;
            const shadow = scene.add.ellipse(center.x + 1, foot - 2, sw, sh, 0x000000, 0.25)
                .setDepth(SHADOW_DEPTH);
            const sprite = scene.add.image(center.x, foot, entry.texture, name)
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(center.y));
            this.props.set(`${x},${y}`, { sprite, shadow });
        }));
    }

    /** The dangerous animals that live here. */
    get beasts (): ParsedMap['beasts']
    {
        return this.data.beasts;
    }

    /** Straw combat training dummies placed on this map. */
    get dummies (): ParsedMap['dummies']
    {
        return this.data.dummies;
    }

    /** Do the bees here go for passers-by? */
    get angryBees (): boolean
    {
        return this.data.angryBees;
    }

    /** Tiles of tall grass still standing. */
    tallGrass (): TilePoint[]
    {
        return [...this.grass.keys()]
            .filter(key => !this.cleared.has(key) && !this.built.has(key))
            .map(key => { const [x, y] = key.split(',').map(Number); return { x, y }; })
            .filter(({ x, y }) => this.data.objects[y][x] === TILE_INDEX.tall_grass);
    }

    /** Is there poison grass, still uncut, on this tile? */
    poisonAt (tx: number, ty: number): boolean
    {
        return this.data.objects[ty]?.[tx] === TILE_INDEX.poison_grass && !this.cleared.has(`${tx},${ty}`);
    }

    /** Where the hives hang just now. */
    get hiveSpots (): { x: number; y: number }[]
    {
        return [...this.hives.keys()].map(key => { const [x, y] = key.split(',').map(Number); return { x, y }; });
    }

    /** Where the map itself puts hives. */
    get naturalHives (): readonly { x: number; y: number }[]
    {
        return this.data.hives;
    }

    /** Is there a tree standing on this tile? */
    treeAt (tx: number, ty: number): boolean
    {
        return this.trees.has(`${tx},${ty}`) && !this.cleared.has(`${tx},${ty}`);
    }

    /** Is there a hive in a standing tree on this tile? */
    hiveAt (tx: number, ty: number): boolean
    {
        return this.hives.has(`${tx},${ty}`) && !this.cleared.has(`${tx},${ty}`);
    }

    /**
     * Show exactly these hives (state/hives.ts says which there are), each hanging in the tree on its tile and
     * looking full of honey or not.
     */
    setHives (list: readonly { x: number; y: number; ripe: boolean }[])
    {
        const wanted = new Set(list.map(({ x, y }) => `${x},${y}`));
        for (const [key, hive] of this.hives)
        {
            if (wanted.has(key)) { continue; }
            hive.sprite.destroy();
            hive.bees.forEach(bee => bee.destroy());
            this.hives.delete(key);
        }

        for (const { x, y, ripe } of list)
        {
            const tree = this.trees.get(`${x},${y}`);
            if (!tree) { continue; } // a save can outlive a map edit

            const hive = this.hives.get(`${x},${y}`) ?? this.createHive(tree, x, y);
            hive.ripe = ripe;
        }
    }

    private createHive (tree: GameObjects.Image, tx: number, ty: number)
    {
        const scene = tree.scene;
        const left = this.tileCenter(tx, ty).x + HIVE.dx;
        const top = (ty + 1) * TILE_SIZE - HIVE.up;
        const sprite = scene.add.image(left, top, TextureKey.Hive, HIVE.full).setOrigin(0.5, 0).setDepth(tree.depth + 0.0000005);
        const bees = [0, 1, 2].map(() => scene.add.rectangle(left, top, 1, 1, 0x2a1c26).setDepth(tree.depth + 0.000001));
        const hive = { sprite, bees, ripe: true };
        this.hives.set(`${tx},${ty}`, hive);
        return hive;
    }

    /**
     * A `tall_grass` tile is drawn as clumps sorted with the characters, so the front one hides their legs.
     * The tile itself stays invisible.
     */
    private createGrass (scene: Scene)
    {
        this.data.objects.forEach((row, y) => row.forEach((id, x) =>
        {
            const poison = id === TILE_INDEX.poison_grass;
            if (id !== TILE_INDEX.tall_grass && !poison) { return; }

            this.objectLayer.getTileAt(x, y).setAlpha(0);
            const center = this.tileCenter(x, y);
            // Blue-green comes in drifts a few tiles across.
            const blue = hash(x >> 2, y >> 2) % 5 === 0;

            const clumps = CLUMPS.map(({ dx, foot }, i) =>
            {
                const seed = hash(x * 2 + i, y);
                const frame = poison ? ['poison_a', 'poison_b'][seed % 2]
                    : blue ? ['blue_a', 'blue_b'][seed % 2] : ['green_a', 'green_b', 'green_c'][seed % 3];

                return scene.add.image(center.x + dx + (seed % 3) - 1, center.y + foot, TextureKey.Grass, frame)
                    .setOrigin(0.5, 1)
                    .setFlipX((seed & 8) !== 0)
                    .setDepth(actorDepth(center.y + foot - 5));
            });
            this.grass.set(`${x},${y}`, clumps);
        }));
    }

    /**
     * Call each frame for everyone on foot. When they step onto grass it sways away from them.
     * Returns true on that step.
     */
    stir (walker: string, worldX: number, worldY: number): boolean
    {
        const { x, y } = this.worldToTile(worldX, worldY);
        const key = `${x},${y}`;
        const previous = this.walkers.get(walker);
        if (previous === key) { return false; }
        this.walkers.set(walker, key);

        const clumps = this.grass.get(key);
        if (previous === undefined || !clumps || this.cleared.has(key)) { return false; }

        for (const clump of clumps)
        {
            const scene = clump.scene;
            const away = clump.x >= worldX ? 1 : -1;
            scene.tweens.killTweensOf(clump);
            scene.tweens.chain({
                targets: clump,
                tweens: [
                    { angle: 16 * away, duration: 90, ease: 'Sine.easeOut' },
                    { angle: -9 * away, duration: 150, ease: 'Sine.easeInOut' },
                    { angle: 4 * away, duration: 130, ease: 'Sine.easeInOut' },
                    { angle: 0, duration: 120, ease: 'Sine.easeOut' },
                ],
            });
        }
        return true;
    }

    /** One sprite over each building's footprint, whose tiles only block. */
    private createBuildings (scene: Scene)
    {
        for (const { type, x, y } of this.data.buildings)
        {
            const { w, h } = getBuilding(type)!; // the map parser has checked it
            for (let ty = y; ty < y + h; ty++)
            {
                for (let tx = x; tx < x + w; tx++) { this.objectLayer.getTileAt(tx, ty).setAlpha(0); }
            }

            const middle = (x + w / 2) * TILE_SIZE;
            const foot = (y + h) * TILE_SIZE;
            scene.add.rectangle(middle, foot, w * TILE_SIZE - 4, 4, 0x000000, 0.22).setDepth(SHADOW_DEPTH);
            // Sorted by the top of the door row: someone in the doorway stands in front of the house.
            const img = scene.add.image(middle, foot, TextureKey.Buildings, type)
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(foot - TILE_SIZE));
            if (this.name === 'farm' && type === 'greenhouse' && !greenhouse.unlocked)
            {
                img.setTint(0xc2bbb0);
            }
            this.buildings.push(img);
        }
    }

    /** Each piece's picture stands on the bottom of its footprint, whose tiles (if solid) only block. */
    private createFurniture (scene: Scene)
    {
        for (const { type, x, y } of this.data.furniture)
        {
            const def = getFurniture(type)!; // the map parser has checked it
            const middle = (x + def.w / 2) * TILE_SIZE;
            const foot = (y + def.h) * TILE_SIZE;
            const sprite = scene.add.image(middle, foot, TextureKey.Furniture, def.frames?.[0] ?? type).setOrigin(0.5, 1);

            if (def.kind === 'solid')
            {
                for (let ty = y; ty < y + def.h; ty++)
                {
                    for (let tx = x; tx < x + def.w; tx++) { this.objectLayer.getTileAt(tx, ty).setAlpha(0); }
                }
                sprite.setDepth(actorDepth(foot - TILE_SIZE / 2));
            }
            else { sprite.setDepth(def.kind === 'floor' ? RUG_DEPTH : HUNG_DEPTH); }

            if (def.frames) { this.burning.push({ sprite, frames: def.frames }); }
            if (def.light) { this.fixedLights.push({ x: middle, y: foot - 8, radius: def.light, kind: 'always', flicker: true }); }
            if (type === 'window')
            {
                const top = foot - 10;
                this.beams.push(scene.add.graphics().setDepth(HUNG_DEPTH).fillStyle(0xfff4c8, 0.16).fillPoints([
                    { x: middle - 6, y: top - 12 }, { x: middle + 6, y: top - 12 },
                    { x: middle - 4, y: top + 38 }, { x: middle - 22, y: top + 38 },
                ] as Phaser.Math.Vector2[], true));
            }
        }
    }

    /** The footprint of the first bed on this map. */
    get bed (): { x: number; y: number; w: number; h: number } | null
    {
        const piece = this.data.furniture.find(f => getFurniture(f.type)!.bed);
        return piece ? { x: piece.x, y: piece.y, w: getFurniture(piece.type)!.w, h: getFurniture(piece.type)!.h } : null;
    }

    /** Wall, furniture or building: part of the map itself, where nothing of the player's can be. */
    isStructure (tx: number, ty: number): boolean
    {
        return !!this.buildingAt(tx, ty) || (!this.outdoors && (this.data.solid[ty]?.[tx] ?? true));
    }

    private createStalls (scene: Scene)
    {
        const isStall = (x: number, y: number) => this.data.objects[y]?.[x] === TILE_INDEX.shop_stall;

        this.data.objects.forEach((row, y) => row.forEach((_, x) =>
        {
            if (!isStall(x, y)) { return; }

            this.objectLayer.getTileAt(x, y).setAlpha(0); // the tile only blocks
            if (!isStall(x - 1, y) || !isStall(x + 1, y)) { return; } // one sprite, from the middle tile

            const center = this.tileCenter(x, y);
            this.fixedLights.push({ x: center.x, y: center.y - 8, radius: 36, kind: 'always' });
            scene.add.image(center.x, (y + 1) * TILE_SIZE - 2, TextureKey.ShadowStall).setDepth(SHADOW_DEPTH);
            const stallImg = this.name === 'beach'
                ? scene.add.image(center.x, (y + 1) * TILE_SIZE, TextureKey.WorldProps, 'stall_fish')
                : scene.add.image(center.x, (y + 1) * TILE_SIZE, TextureKey.ShopStall);
            this.stalls.push(stallImg
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(center.y)));
        }));
    }

    /** Open to the sky. */
    get outdoors (): boolean
    {
        return this.data.border;
    }

    /** Underground cavern: always dark regardless of the clock. */
    get dark (): boolean
    {
        return this.data.dark;
    }

    /** Everything that sheds light after dark, apart from the player. Cached until built tiles or fires change. */
    lights (): readonly Light[]
    {
        if (this.cachedLights) { return this.cachedLights; }

        const all: Light[] = [...this.fixedLights];
        for (const lamp of this.mapLamps)
        {
            if (!this.built.has(lamp.key)) { all.push(lamp.light); }
        }
        for (const [key, tile] of this.built)
        {
            const [x, y] = key.split(',').map(Number);
            if (tile === 'lamp') { all.push(lampLight(x, y)); }
            if (tile === 'lantern') { all.push(lanternLight(x, y)); }
            if (tile === 'torch') { all.push(torchLight(x, y)); }
            if (tile === 'furnace' || tile === 'cauldron' || this.campfires.get(key)?.lit) { all.push(campfireLight(x, y)); }
        }
        this.cachedLights = all;
        return all;
    }

    /** The warm panes drawn over buildings' windows at night, batched by (LightKind, building row). */
    createWindowGlows (): { glow: GameObjects.Graphics; kind: LightKind }[]
    {
        const grouped = new Map<string, { glow: GameObjects.Graphics; kind: LightKind }>();
        this.data.buildings.forEach(({ type, x, y }, i) =>
        {
            const def = getBuilding(type)!;
            const sprite = this.buildings[i];
            if (!def.windows) { return; }

            const kind = def.light ?? 'home';
            const left = x * TILE_SIZE;
            const foot = (y + def.h) * TILE_SIZE;
            const top = foot - sprite.height;
            const key = `${kind}:${foot}`;
            let entry = grouped.get(key);
            if (!entry)
            {
                entry = {
                    glow: sprite.scene.add.graphics().setDepth(sprite.depth + 0.0000005).setAlpha(0),
                    kind,
                };
                grouped.set(key, entry);
            }
            for (const [cx, wy, w, h] of def.windows)
            {
                drawPane(entry.glow, left + cx - w / 2, top + wy, w, h);
                this.fixedLights.push({ x: left + cx, y: top + wy + h / 2, radius: 30, kind });
            }
            if (type === 'blacksmith') // the forge never goes out
            {
                this.fixedLights.push({ x: left + 71, y: top + 84, radius: 40, kind: 'always', flicker: true });
            }
        });
        this.cachedLights = null;
        return [...grouped.values()];
    }

    /** Where wild creatures live just now: standing trees, flowers, water by the bank and uncut tall grass. */
    habitats (): Record<Habitat, Spot[]>
    {
        const spots: Record<Habitat, Spot[]> = { tree: [], flower: [], water: [], grass: [] };
        const isLand = (x: number, y: number) =>
            x >= 0 && y >= 0 && x < this.cols && y < this.rows && !TILES[this.data.ground[y][x]].water;

        for (const key of this.trees.keys())
        {
            if (this.cleared.has(key)) { continue; }
            const [x, y] = key.split(',').map(Number);
            // among the lower boughs, a little to one side
            const side = (hash(x, y) % 17) - 8;
            spots.tree.push({ x: (x + 0.5) * TILE_SIZE + side, y: (y + 1) * TILE_SIZE, z: 30 + (hash(y, x) % 12) });
        }
        for (const key of this.grass.keys())
        {
            if (this.cleared.has(key) || this.built.has(key)) { continue; }
            const [x, y] = key.split(',').map(Number);
            spots.grass.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE - 3, z: 0 });
        }
        for (const [key, piece] of this.decor)
        {
            if (piece.frame.name !== 'daisy' || !piece.visible) { continue; }
            const [x, y] = key.split(',').map(Number);
            spots.flower.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE - 3, z: 6 });
        }
        this.data.objects.forEach((row, y) => row.forEach((id, x) =>
        {
            if (id === TILE_INDEX.flowers && !this.built.has(`${x},${y}`))
            {
                spots.flower.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE - 3, z: 6 });
            }
        }));
        this.data.ground.forEach((row, y) => row.forEach((id, x) =>
        {
            // only water right beside the bank: a net can reach there
            const bank = TILES[id].water && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isLand(x + dx, y + dy));
            if (bank) { spots.water.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.75) * TILE_SIZE, z: 9 }); }
        }));
        return spots;
    }

    /** The first building of a kind on this map: its footprint. */
    findBuilding (type: string): { type: string; x: number; y: number; w: number; h: number } | undefined
    {
        const found = this.data.buildings.find(b => b.type === type);
        return found && { ...found, ...getBuilding(found.type)! };
    }

    /** The building whose footprint covers a tile. */
    buildingAt (tx: number, ty: number): { type: string; x: number; y: number; w: number; h: number } | undefined
    {
        for (const b of this.data.buildings)
        {
            const { w, h } = getBuilding(b.type)!;
            if (tx >= b.x && tx < b.x + w && ty >= b.y && ty < b.y + h) { return { ...b, w, h }; }
        }
        return undefined;
    }

    /** True if a bookshelf piece covers tile (tx, ty) so the player can read the Town Library almanacs. */
    bookshelfAt (tx: number, ty: number): boolean
    {
        for (const f of this.data.furniture)
        {
            if (f.type !== 'bookshelf') { continue; }
            const def = getFurniture(f.type);
            if (!def) { continue; }
            if (tx >= f.x && tx < f.x + def.w && ty >= f.y && ty < f.y + def.h) { return true; }
        }
        return false;
    }

    /** True if an indoor kitchen stove covers tile (tx, ty). */
    stoveAt (tx: number, ty: number): boolean
    {
        for (const f of this.data.furniture)
        {
            if (f.type !== 'stove') { continue; }
            const def = getFurniture(f.type);
            if (!def) { continue; }
            if (tx >= f.x && tx < f.x + def.w && ty >= f.y && ty < f.y + def.h) { return true; }
        }
        return false;
    }

    /** True if the indoor Home Pet Bed covers tile (tx, ty). */
    petBedAt (tx: number, ty: number): boolean
    {
        for (const f of this.data.furniture)
        {
            if (f.type !== 'pet_bed') { continue; }
            const def = getFurniture(f.type);
            if (!def) { continue; }
            if (tx >= f.x && tx < f.x + def.w && ty >= f.y && ty < f.y + def.h) { return true; }
        }
        return false;
    }

    /** Tile coordinate of the indoor Home Pet Bed on this map, if present. */
    petBedTile (): TilePoint | null
    {
        const f = this.data.furniture.find(item => item.type === 'pet_bed');
        return f ? { x: f.x, y: f.y } : null;
    }

    /** Directional message if a decorative wooden signpost stands on (tx, ty). */
    signAt (tx: number, ty: number): string | null
    {
        return this.worldProps.signAt(tx, ty);
    }

    /** If x,y shows the upper part of a shop stall, the stall tile below it. */
    stallFor (tx: number, ty: number): TilePoint | null
    {
        for (let y = ty + 1; y <= ty + STALL_UP; y++)
        {
            if (this.tileInfo(tx, y)?.objects === 'shop_stall') { return { x: tx, y }; }
        }
        return null;
    }

    /** Which tree art a spot gets (fixed by position). */
    treeKind (tx: number, ty: number): 'pine' | 'oak'
    {
        return (tx * 7 + ty * 13) % 5 < 3 ? 'pine' : 'oak';
    }

    /** Per frame: move the water and the flames. */
    animate (time: number)
    {
        this.water.update(time);
        this.beach.update(time);
        this.waterfalls.update(time);
        const beat = Math.floor(time / FLICKER_MS);
        for (const { sprite, frames } of this.burning) { sprite.setFrame(frames[beat % frames.length]); }
        for (const torch of this.torches.values())
        {
            // Neighbours flicker out of step.
            torch.setFrame(TORCH_FRAMES[(beat + Math.floor(torch.x / TILE_SIZE)) % TORCH_FRAMES.length]);
        }
        for (const [key, { sprite, bees, ripe }] of this.hives)
        {
            const standing = !this.cleared.has(key);
            sprite.setVisible(standing).setFrame(ripe ? HIVE.full : HIVE.empty).setAlpha(this.trees.get(key)!.alpha);
            bees.forEach((bee, i) =>
            {
                const turn = time / (260 + i * 70) + i * 2;
                bee.setVisible(standing && ripe)
                    .setPosition(sprite.x + Math.cos(turn) * (7 + i), sprite.y + 8 + Math.sin(turn * 1.6) * 5);
            });
        }
        for (const { sprite, lit } of this.campfires.values())
        {
            sprite.setFrame(lit ? FIRE_FRAMES[(beat + Math.floor(sprite.x / TILE_SIZE)) % FIRE_FRAMES.length] : FIRE_OUT);
        }
    }

    /** Per frame: see through a tree crown or stall that is hiding the player (zero-alloc + distance culling). */
    fadeTall (playerX: number, playerY: number)
    {
        for (let i = 0; i < this.tallSprites.length; i++)
        {
            const tree = this.tallSprites[i];
            const dx = Math.abs(playerX - tree.x);
            const dy = tree.y - playerY;
            const behind = dy > TILE_SIZE / 2
                && dy < tree.height - 4 // the head reaches the tip
                && dx < tree.width / 2 - 4;
            if (!behind && tree.alpha >= 0.999) { continue; }
            const next = PMath.Linear(tree.alpha, behind ? 0.45 : 1, 0.2);
            tree.setAlpha(Math.abs(next - 1) < 0.005 ? 1 : next);
        }
    }

    /** Draw a farm tile as the soil state says (null = untouched ground). */
    showSoil (tx: number, ty: number, cell: Readonly<SoilCell> | null)
    {
        if (cell) { this.soilLayer.putTileAt(TILE_INDEX[`soil_${cell.state}`], tx, ty); }
        else { this.soilLayer.removeTileAt(tx, ty); }

        if (cell?.crop) { this.cropLayer.putTileAt(TILE_INDEX[cropTile(cell.crop.id, cell.crop.days)], tx, ty); }
        else { this.cropLayer.removeTileAt(tx, ty); }
    }

    /** Switch a wild berry bush sprite between 'ripe' (with berries) and 'bare' (picked). */
    refreshBerryBush (tx: number, ty: number, ripe: boolean)
    {
        const entry = this.berryBushes.get(`${tx},${ty}`);
        if (entry) { entry.sprite.setFrame(ripe ? 'ripe' : 'bare'); }
    }

    /** Switch a fruit tree sprite between ripe (fruit hanging) and bare (recently harvested). */
    refreshFruitTree (tx: number, ty: number, ripe: boolean)
    {
        const entry = this.fruitTreeSprites.get(`${tx},${ty}`);
        if (entry) { entry.sprite.setFrame(`${entry.kind}_${ripe ? 'ripe' : 'bare'}`); }
    }

    /** Quick leafy shake when harvesting apples or oranges from a fruit tree. */
    shakeFruitTree (tx: number, ty: number)
    {
        const entry = this.fruitTreeSprites.get(`${tx},${ty}`);
        if (!entry) { return; }
        const baseX = this.tileCenter(tx, ty).x;
        entry.sprite.scene.tweens.add({
            targets: entry.sprite,
            x: baseX + 2.5,
            duration: 60,
            yoyo: true,
            repeat: 2,
            onComplete: () => entry.sprite.setX(baseX),
        });
    }

    /** If (tx, ty) falls on a fruit tree's trunk or crown, return its trunk tile. */
    fruitTreeFor (tx: number, ty: number): TilePoint | null
    {
        for (const spot of fruitTrees.onMap(this.name))
        {
            if (Math.abs(tx - spot.x) <= 1 && ty <= spot.y && ty >= spot.y - 3)
            {
                return { x: spot.x, y: spot.y };
            }
        }
        return null;
    }

    /** Quick leafy rustle shake when the player harvests berries from a bush. */
    shakeBerryBush (tx: number, ty: number)
    {
        const entry = this.berryBushes.get(`${tx},${ty}`);
        if (!entry) { return; }
        const baseX = this.tileCenter(tx, ty).x;
        entry.sprite.scene.tweens.add({
            targets: entry.sprite,
            x: baseX + 2,
            duration: 55,
            yoyo: true,
            repeat: 2,
            onComplete: () => entry.sprite.setX(baseX),
        });
    }

    /** Tile coordinates of every berry bush on this map. */
    berryBushPositions (): { x: number; y: number }[]
    {
        const out: { x: number; y: number }[] = [];
        for (const key of this.berryBushes.keys())
        {
            const [x, y] = key.split(',').map(Number);
            out.push({ x, y });
        }
        return out;
    }

    /** Out-of-bounds counts as solid. */
    isBlocked (tx: number, ty: number): boolean
    {
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) { return true; }
        for (const v of this.villagers.values())
        {
            if (v.standing && v.x === tx && v.y === ty) { return true; }
        }
        const gate = this.shutGates.get(`${tx},${ty}`);
        if (gate !== undefined) { return gate; }
        const built = this.built.get(`${tx},${ty}`);
        if (built) { return TILES[TILE_INDEX[built]].solid === true; }
        if (this.cleared.has(`${tx},${ty}`)) { return false; } // resources only ever stand on walkable ground
        return this.data.solid[ty][tx];
    }

    /** The outermost ring of the map: its bushes and trees are the boundary and can't be gathered. */
    isEdge (tx: number, ty: number): boolean
    {
        return tx <= 0 || ty <= 0 || tx >= this.cols - 1 || ty >= this.rows - 1;
    }

    /** Remove (or put back) the resource standing on a tile. */
    setCleared (tx: number, ty: number, cleared: boolean)
    {
        const id = this.data.objects[ty]?.[tx] ?? -1;
        // A save can outlive a map edit: only ever touch tiles that really hold a resource.
        if (!getResource(TILES[id]?.name ?? null)) { return; }

        const tree = this.trees.get(`${tx},${ty}`);
        tree?.setVisible(!cleared);
        const remains = this.treeRemains.get(`${tx},${ty}`);
        remains?.shadow.setVisible(!cleared);
        remains?.stump.setVisible(cleared);
        const clumps = this.grass.get(`${tx},${ty}`);
        clumps?.forEach(clump => clump.setVisible(!cleared));
        const prop = this.props.get(`${tx},${ty}`);
        prop?.sprite.setVisible(!cleared);
        prop?.shadow.setVisible(!cleared);

        if (cleared)
        {
            this.cleared.add(`${tx},${ty}`);
            this.objectLayer.removeTileAt(tx, ty);
        }
        else
        {
            this.cleared.delete(`${tx},${ty}`);
            const tile = this.objectLayer.putTileAt(id, tx, ty);
            if (tree || clumps || prop) { tile.setAlpha(0); }
        }
    }

    /** Show (or with null remove) something the player put down on an empty tile. */
    setBuilt (tx: number, ty: number, tileName: string | null)
    {
        const key = `${tx},${ty}`;
        this.treeRemains.get(key)?.stump.setVisible(!tileName && this.cleared.has(key));
        this.decor.get(key)?.setVisible(!tileName);
        // Something built where grass now grows (an older save) flattens it.
        this.grass.get(key)?.forEach(clump => clump.setVisible(!tileName && !this.cleared.has(key)));

        if (tileName)
        {
            this.built.set(key, tileName);
            const tile = this.objectLayer.putTileAt(TILE_INDEX[tileName], tx, ty);
            if (isFenceOrGate(tileName) || tileName === 'torch' || tileName === 'campfire' || tileName === 'workbench' || tileName === 'furnace' || tileName === 'cauldron') { tile.setAlpha(0); } // drawn as sprites
        }
        else if (this.built.delete(key))
        {
            this.shutGates.delete(key);
            this.objectLayer.removeTileAt(tx, ty);
        }
        this.fences.refresh(tx, ty);
        this.showTorch(tx, ty, tileName === 'torch');
        this.showCampfire(tx, ty, tileName === 'campfire');
        this.showWorkbench(tx, ty, tileName === 'workbench');
        this.showFurnace(tx, ty, tileName === 'furnace');
        this.showCauldron(tx, ty, tileName === 'cauldron');
        this.cachedLights = null;
        this.showMachine(
            tx,
            ty,
            tileName === 'cheese_press'
                ? TextureKey.CheesePress
                : tileName === 'loom'
                ? TextureKey.Loom
                : tileName === 'watchtower'
                ? TextureKey.Watchtower
                : tileName === 'spike_barricade'
                ? TextureKey.SpikeBarricade
                : null
        );
    }

    /** Light or put out the campfire standing on a tile. */
    setFire (tx: number, ty: number, lit: boolean)
    {
        const fire = this.campfires.get(`${tx},${ty}`);
        if (!fire || fire.lit === lit) { return; }

        fire.lit = lit;
        this.cachedLights = null;
        fire.sprite.setFrame(lit ? FIRE_FRAMES[0] : FIRE_OUT);
    }

    /** Like a torch, a sprite sorted with the characters; its flame reaches into the tile above. */
    private showCampfire (tx: number, ty: number, standing: boolean)
    {
        const key = `${tx},${ty}`;
        this.campfires.get(key)?.sprite.destroy();
        this.campfires.delete(key);
        if (!standing) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        const sprite = this.objectLayer.scene.add.image(x, (ty + 1) * TILE_SIZE, TextureKey.Campfire, FIRE_OUT)
            .setOrigin(0.5, 1)
            .setDepth(actorDepth(y));
        this.campfires.set(key, { sprite, lit: false });
    }

    /** Detailed workbench sprite with a soft ground shadow underneath. */
    private showWorkbench (tx: number, ty: number, standing: boolean)
    {
        const key = `${tx},${ty}`;
        const existing = this.workbenches.get(key);
        existing?.sprite.destroy();
        existing?.shadow.destroy();
        this.workbenches.delete(key);
        if (!standing) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        const foot = (ty + 1) * TILE_SIZE;
        const shadow = this.objectLayer.scene.add.ellipse(x + 1, foot - 2, 18, 6, 0x000000, 0.26)
            .setDepth(SHADOW_DEPTH);
        const sprite = this.objectLayer.scene.add.image(x, foot, TextureKey.Workbench)
            .setOrigin(0.5, 1)
            .setDepth(actorDepth(y));
        this.workbenches.set(key, { sprite, shadow });
    }

    /** Detailed stone smelting furnace sprite with a soft ground shadow underneath. */
    private showFurnace (tx: number, ty: number, standing: boolean)
    {
        const key = `${tx},${ty}`;
        const existing = this.furnaces.get(key);
        existing?.sprite.destroy();
        existing?.shadow.destroy();
        this.furnaces.delete(key);
        if (!standing) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        const foot = (ty + 1) * TILE_SIZE;
        const shadow = this.objectLayer.scene.add.ellipse(x + 1, foot - 2, 18, 6, 0x000000, 0.28)
            .setDepth(SHADOW_DEPTH);
        const sprite = this.objectLayer.scene.add.image(x, foot, TextureKey.Furnace)
            .setOrigin(0.5, 1)
            .setDepth(actorDepth(y));
        this.furnaces.set(key, { sprite, shadow });
    }

    /** Bubbling iron alchemy cauldron sprite with a soft ground shadow underneath. */
    private showCauldron (tx: number, ty: number, standing: boolean)
    {
        const key = `${tx},${ty}`;
        const existing = this.cauldrons.get(key);
        existing?.sprite.destroy();
        existing?.shadow.destroy();
        this.cauldrons.delete(key);
        if (!standing) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        const foot = (ty + 1) * TILE_SIZE;
        const shadow = this.objectLayer.scene.add.ellipse(x + 1, foot - 2, 20, 6, 0x000000, 0.28)
            .setDepth(SHADOW_DEPTH);
        const sprite = this.objectLayer.scene.add.image(x, foot, TextureKey.Cauldron)
            .setOrigin(0.5, 1)
            .setDepth(actorDepth(y));
        this.cauldrons.set(key, { sprite, shadow });
    }

    /** Wooden Cheese Press / Spinning Loom artisan machine sprite with soft ground shadow. */
    private showMachine (tx: number, ty: number, texture: string | null)
    {
        const key = `${tx},${ty}`;
        const existing = this.machines.get(key);
        existing?.sprite.destroy();
        existing?.shadow.destroy();
        this.machines.delete(key);
        if (!texture) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        const foot = (ty + 1) * TILE_SIZE;
        const sw = texture === TextureKey.Watchtower ? 36 : texture === TextureKey.SpikeBarricade ? 26 : 18;
        const sh = texture === TextureKey.Watchtower ? 10 : texture === TextureKey.SpikeBarricade ? 7 : 6;
        const shadow = this.objectLayer.scene.add.ellipse(x + 1, foot - 2, sw, sh, 0x000000, 0.28)
            .setDepth(SHADOW_DEPTH);
        const sprite = this.objectLayer.scene.add.image(x, foot, texture)
            .setOrigin(0.5, 1)
            .setDepth(actorDepth(y));
        this.machines.set(key, { sprite, shadow });
    }

    /** A torch is a sprite sorted with the characters, so one can walk behind it. */
    private showTorch (tx: number, ty: number, standing: boolean)
    {
        const key = `${tx},${ty}`;
        this.torches.get(key)?.destroy();
        this.torches.delete(key);
        if (!standing) { return; }

        const { x, y } = this.tileCenter(tx, ty);
        this.torches.set(key, this.objectLayer.scene.add.image(x, y, TextureKey.Torch, TORCH_FRAMES[0])
            .setDepth(actorDepth(y)));
    }

    /**
     * If x,y shows part of a standing tree's crown (and nothing else stands there), the tile of that tree's
     * trunk; the front-most one when crowns overlap.
     */
    trunkFor (tx: number, ty: number): TilePoint | null
    {
        if (this.tileInfo(tx, ty)?.objects) { return null; }

        for (let y = ty + CROWN.up; y >= ty; y--)
        {
            for (const x of [tx, tx - CROWN.side, tx + CROWN.side])
            {
                if (this.trees.has(`${x},${y}`) && !this.cleared.has(`${x},${y}`)) { return { x, y }; }
            }
        }
        return null;
    }

    warpAt (tx: number, ty: number): WarpJson | undefined
    {
        return this.warps.find(w => w.x === tx && w.y === ty);
    }

    /**
     * Grid for walking: like the level itself, but warps are blocked so a route never passes through
     * a door by accident. A warp tile is only entered if it is `goal`.
     */
    walkGrid (goal?: TilePoint): Grid
    {
        return {
            cols: this.cols,
            rows: this.rows,
            isBlocked: (x, y) =>
                this.isBlocked(x, y)
                || (this.warpAt(x, y) !== undefined && !(goal && x === goal.x && y === goal.y)),
        };
    }

    /** World-space waypoints for a tile path (the first tile, where we already stand, is dropped). */
    waypoints (path: TilePoint[]): PMath.Vector2[]
    {
        const points = path.map(t => this.tileCenter(t.x, t.y));
        if (points.length > 1) { points.shift(); }
        return points;
    }

    /** Record (or with null forget) a villager's tile. */
    setVillager (id: string, at: (TilePoint & { standing: boolean }) | null)
    {
        if (at) { this.villagers.set(id, at); }
        else { this.villagers.delete(id); }
    }

    npcTile (id: string): TilePoint | undefined
    {
        return this.villagers.get(id);
    }

    npcAt (tx: number, ty: number): { id: string } | undefined
    {
        for (const [id, v] of this.villagers)
        {
            if (v.x === tx && v.y === ty) { return { id }; }
        }
        return undefined;
    }

    get spawnNames (): string[]
    {
        return Object.keys(this.data.spawns);
    }

    /** World position (tile center) of a named spawn; falls back to "default". */
    spawnPoint (name: string): PMath.Vector2
    {
        const s = this.data.spawns[name] ?? this.data.spawns.default;
        return this.tileCenter(s.x, s.y);
    }

    tileInfo (tx: number, ty: number): TileInfo | null
    {
        const info = tileInfoAt(this.data, tx, ty);
        if (!info) { return null; }

        if (this.cleared.has(`${tx},${ty}`)) { info.objects = null; info.solid = false; }
        const built = this.built.get(`${tx},${ty}`);
        if (built) { info.objects = built; info.solid = this.isBlocked(tx, ty); }
        const gate = this.shutGates.get(`${tx},${ty}`);
        if (gate !== undefined) { info.objects = gate ? 'gate' : 'gate_open'; info.solid = gate; }
        return info;
    }

    worldToTile (x: number, y: number): TilePoint
    {
        return { x: Math.floor(x / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
    }

    tileCenter (tx: number, ty: number): PMath.Vector2
    {
        return new PMath.Vector2((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
    }

    private createLayer (scene: Scene, ids: number[][], depth: number, collides: boolean): Tilemaps.TilemapLayer
    {
        const map = scene.make.tilemap({ data: ids, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
        const tileset = map.addTilesetImage(TextureKey.Tiles, TextureKey.Tiles, TILE_SIZE, TILE_SIZE, 0, 0);
        if (!tileset) { throw new Error('Failed to create tileset'); }

        const layer = map.createLayer(0, tileset, 0, 0);
        if (!(layer instanceof Tilemaps.TilemapLayer)) { throw new Error('Failed to create tile layer'); }

        layer.setDepth(depth);
        if (collides) { layer.setCollision(SOLID_TILE_INDICES); }

        return layer;
    }
}
