// Furniture indoors: what each piece covers and how it is drawn. Pure data (no Phaser). Maps list pieces by type
// (`"furniture"`), giving the top-left tile of the footprint; art is public/assets/furniture.png (art/furniture.px.js).

export interface FurnitureDef
{
    /** Footprint in tiles. The picture sits on its bottom edge, centred, and may reach higher. */
    w: number;
    h: number;
    /** `solid` blocks and is sorted with characters; `floor` lies under them; `wall` hangs on the wall. */
    kind: 'solid' | 'floor' | 'wall';
    /** Frames when it moves; otherwise the frame is the type's own name. */
    frames?: string[];
    /** One can sleep in it. */
    bed?: boolean;
    /** Gives off light of this radius (px), flickering. */
    light?: number;
}

export const FURNITURE: Record<string, FurnitureDef> = {
    window: { w: 1, h: 2, kind: 'wall' },
    painting: { w: 2, h: 1, kind: 'wall' },
    clock: { w: 1, h: 1, kind: 'wall' },
    fireplace: { w: 2, h: 1, kind: 'solid', frames: ['fireplace_a', 'fireplace_b', 'fireplace_c'], light: 64 },
    stove: { w: 1, h: 1, kind: 'solid' },
    counter: { w: 2, h: 1, kind: 'solid' },
    dresser: { w: 2, h: 1, kind: 'solid' },
    bookshelf: { w: 2, h: 1, kind: 'solid' },
    table: { w: 2, h: 1, kind: 'solid' },
    chair: { w: 1, h: 1, kind: 'solid' },
    plant_big: { w: 1, h: 1, kind: 'solid' },
    flower_pot: { w: 1, h: 1, kind: 'solid' },
    bed_red: { w: 2, h: 2, kind: 'solid', bed: true },
    rug_red: { w: 3, h: 2, kind: 'floor' },
    mat: { w: 1, h: 1, kind: 'floor' },
    pet_bed: { w: 1, h: 1, kind: 'solid' },

    // Mali's
    bed_flower: { w: 2, h: 2, kind: 'solid', bed: true },
    pot: { w: 1, h: 1, kind: 'solid' },
    rug_green: { w: 3, h: 2, kind: 'floor' },
    // Uncle Kham and Noy's
    bed_blue: { w: 2, h: 2, kind: 'solid', bed: true },
    bed_small: { w: 1, h: 2, kind: 'solid', bed: true },
    tools_rack: { w: 2, h: 1, kind: 'wall' },
    rocker: { w: 1, h: 1, kind: 'solid' },
    loom: { w: 2, h: 1, kind: 'solid' },
    basket: { w: 1, h: 1, kind: 'solid' },
    toy: { w: 1, h: 1, kind: 'floor' },
    rug_blue: { w: 3, h: 2, kind: 'floor' },
};

export function getFurniture (type: string): FurnitureDef | undefined
{
    return Object.prototype.hasOwnProperty.call(FURNITURE, type) ? FURNITURE[type] : undefined;
}
