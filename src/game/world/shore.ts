// Which border pieces a tile needs, from which neighbors are the "other" terrain: pond banks around water
// (art/water.px.js) and grass fringes over bare ground (art/edges.px.js) use the same names.
// Pure (no Phaser), so it can be tested under Node.

/** True if the neighbor at this offset is land. */
export type LandAt = (dx: number, dy: number) => boolean;

/** Frame names in draw order: straight banks first, then the corners over them. */
export function shorePieces (land: LandAt): string[]
{
    const n = land(0, -1);
    const s = land(0, 1);
    const w = land(-1, 0);
    const e = land(1, 0);
    const pieces: string[] = [];

    if (s) { pieces.push('edge_s'); }
    if (w) { pieces.push('edge_w'); }
    if (e) { pieces.push('edge_e'); }
    if (n) { pieces.push('edge_n'); } // the tall north face goes over the side rims

    // Land on two sides: round the corner off.
    if (n && w) { pieces.push('corner_nw'); }
    if (n && e) { pieces.push('corner_ne'); }
    if (s && w) { pieces.push('corner_sw'); }
    if (s && e) { pieces.push('corner_se'); }

    // Land only diagonally: a nub, so the bank stays continuous around a bend.
    if (!n && !w && land(-1, -1)) { pieces.push('inner_nw'); }
    if (!n && !e && land(1, -1)) { pieces.push('inner_ne'); }
    if (!s && !w && land(-1, 1)) { pieces.push('inner_sw'); }
    if (!s && !e && land(1, 1)) { pieces.push('inner_se'); }

    return pieces;
}
