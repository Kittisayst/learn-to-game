# Art sources

Pixel art is written as code with `pxl` (`../ai-assets/claude-pxl`, next to this project; needs Node 22.18+).
The game only needs the built PNGs in `public/assets/`, which are committed.

## Player

`player.px.js` → `public/assets/player.png` (16×24 frames; rows down/left/right/up, columns stand/step A/step B).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/player.px.js --out art/out
Copy-Item art/out/player.png public/assets/player.png
```

Upscaled previews are written to `art/out/_preview/` (not committed). The frame layout is mirrored in
`src/game/entities/playerSprite.ts`.

## Tiles

`tiles.px.js` → `public/assets/tiles.png` + `tiles.json` (16×16, 8 per row, same order as `TILES` in
`src/game/world/tiles.ts`; `npm run map:check` compares the two).

```powershell
node ../ai-assets/claude-pxl/bin/pxl.js build art/tiles.px.js --out art/out
Copy-Item art/out/tiles.png, art/out/tiles.json public/assets/
```

`art/out/_preview/board.png` shows ground tiles repeated and objects side by side.

## Provenance

Everything here was drawn for this project as pxl code written by Claude (an AI model) at the project owner's
request. No third-party art is included. Keep this note up to date if outside assets are added (it matters for
licences and for store AI-content disclosures).

## Still placeholders

Item icons in the hotbar and shop (colored squares with a letter, `items/items.ts`).
