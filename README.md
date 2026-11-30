# Learn to Game: ເກມຟາມມຸມມອງຈາກເທິງ

ເກມປູກຝັງ ແລະຜະຈົນໄພແບບ top-down (ແນວ Stardew Valley) ສ້າງດ້ວຍ [Phaser 4](https://phaser.io), React 19, Vite ແລະ
TypeScript. ຫຼິ້ນໃນ browser.

*A top-down farming and adventure game in the browser, built with Phaser 4, React, Vite and TypeScript. The
in-game text is in English; the project's documents are mostly in Lao.*

![ໜ້າຟາມໃນເກມ](screenshot.png)

## ▶ ລອງຫຼິ້ນ

**https://kittisayst.github.io/learn-to-game/** (ໃຊ້ຄອມທີ່ມີແປ້ນພິມ ແລະເມົາສ໌; ຍັງຢູ່ລະຫວ່າງທົດສອບ)

ພົບບັນຫາ ຫຼືມີຄຳແນະນຳ: [ເປີດ issue](https://github.com/Kittisayst/learn-to-game/issues/new) ແລ້ວບອກເລກລຸ້ນທີ່ຢູ່ມຸມຂວາລຸ່ມ
ຂອງໜ້າເມນູ.

## ມີຫຍັງໃນເກມ

- **ການຮຽນ:** ອ່ານບົດຮຽນທີ່ຊັ້ນປຶ້ມໃນຫ້ອງສະໝຸດ, ຕອບຄຳຖາມກັບ Noy ເພື່ອໄດ້ພະລັງງານ, ເງິນ ແລະເມັດພັນ. ການນອນຟື້ນພະລັງງານ
  ແຕ່ເຄິ່ງດຽວ. ບົດຮຽນເປັນໄຟລ໌ JSON ຂອງວິຊາໃດກໍໄດ້ ([ວິທີເພີ່ມ](docs/game/learning.md)).
- **ຟາມ:** ຂຸດດິນ, ຫົດນ້ຳ, ປູກຜັກ, ຕົ້ນໝາກໄມ້, ເຮືອນແກ້ວ; ມີກາງເວັນ-ກາງຄືນ, ຝົນ ແລະ 4 ລະດູ.
- **ສັດ:** ລ້ຽງໄກ່, ງົວ ແລະແກະ; pet 3 ຊະນິດ; ຕົກປາ ແລະຈັບແມງໄມ້.
- **ສ້າງຂອງ:** ວາງຮົ້ວ, ຫີບ, ໂຕະຊ່າງ ແລະເຕົາຫຼອມ; ເຮັດອາຫານ, ປຸງຢາ, ເຮັດ cheese ແລະຜ້າ; ອັບເກຣດເຄື່ອງມື.
- **ໝູ່ບ້ານ:** ຊາວບ້ານ 8 ຄົນມີຕາຕະລາງຊີວິດ, ບົດສົນທະນາ, ຮ້ານຄ້າ ແລະປ້າຍວຽກປະຈຳມື້.
- **ຜະຈົນໄພ:** ປ່າ, ຫາດຊາຍ ແລະເໝືອງຫຼາຍຊັ້ນ; ສັດຮ້າຍ ແລະ boss; ດາບ, ຫອກ, ທະນູ, ການ roll ຫຼົບ ແລະ skill tree.
- **ປ້ອງກັນບ້ານ:** goblin ບຸກໃນຄືນທີ່ກຳນົດ; ມີຍາມ, ຫໍສັງເກດ ແລະຮົ້ວໜາມ.

ຕົວເລກທັງໝົດຂອງເກມຢູ່ໃນ [`docs/game/`](docs/game/).

## ເປີດໃນເຄື່ອງຂອງທ່ານ

ຕ້ອງມີ [Node.js](https://nodejs.org) 22.18 ຂຶ້ນໄປ.

```powershell
npm install
```

```powershell
npm run dev
```

ແລ້ວເປີດ http://localhost:8080. ເກມບັນທຶກອັດຕະໂນມັດໄວ້ໃນ browser (`localStorage`); ລ້າງຂໍ້ມູນ browser ຈະເສຍ save.

### ປຸ່ມຄວບຄຸມ

| ປຸ່ມ | ເຮັດຫຍັງ |
|---|---|
| WASD / ລູກສອນ, ຄລິກຊ້າຍ | ຍ່າງ (ຄລິກ: ຍ່າງໄປຫາ ຫຼືໃຊ້ງານ) |
| ຄລິກຂວາ / E | ໃຊ້ເຄື່ອງມື, ລົມ, ເກັບຂອງ |
| Shift · Space | ຍ່ອງ · roll ຫຼົບ |
| 1–9, 0, -, = ຫຼືລໍ້ເມົາສ໌ | ເລືອກຊ່ອງ hotbar |
| F | ກິນອາຫານ / ດື່ມຢາ |
| Q / Tab | ລັອກເປົ້າສັດຕູ |
| V · B · R | ທ່າຕໍ່ສູ້ · buff · ທ່າຂອງ pet |
| I · K · C · P | ກະເປົາ · skill tree · ສ້າງຂອງ · ຄ່າຕົວລະຄອນ |
| M · N · J | ແຜນທີ່ · ຊາວບ້ານ · ປຶ້ມສະສົມ |
| L | ຜົນການຮຽນ |
| H · Esc | ລາຍການປຸ່ມ · ພັກເກມ |
| F2 | ປິດ-ເປີດເຄື່ອງມື debug (ຂ້າມມື້, ວາບ, ເສກຂອງ); ເປີດຢູ່ຕອນເຂົ້າເກມ |

## ສຳລັບນັກພັດທະນາ

| ຄຳສັ່ງ | ເຮັດຫຍັງ |
|---|---|
| `npm run build` | build ໄປ `dist/` (ເປັນເວັບ static) |
| `npm test` | ທົດສອບກົດຂອງເກມ, save, ແຜນທີ່ ແລະເອກະສານ |
| `npm run test:e2e` | ທົດສອບໃນ browser ດ້ວຍ Playwright (ຄັ້ງທຳອິດ: `npx playwright install chromium`) |
| `npx tsc --noEmit` | ກວດ type |
| `npm run map:check` | ກວດແຜນທີ່, tile ແລະ icon |
| `npm run art -- check` | ກວດວ່າຕົ້ນສະບັບຮູບຍັງຕົງກັບເກມ |

ການ push ເຂົ້າ `main` ຈະອັບເດດເວັບທົດສອບອັດຕະໂນມັດ ([workflow](.github/workflows/pages.yml)).

ການ build ຮູບໃໝ່ຕ້ອງມີ Python ກັບ Pillow ແລະເຄື່ອງມື `pxl` ຊຶ່ງ**ບໍ່ໄດ້ຢູ່ໃນ repo ນີ້** (ຄາດວ່າຢູ່
`../ai-assets/claude-pxl` ຫຼືກຳນົດດ້ວຍຕົວແປ `PXL`). ການຫຼິ້ນ ແລະ build ເກມບໍ່ຕ້ອງໃຊ້.

### ໂຄງສ້າງ

| ບ່ອນ | ມີຫຍັງ |
|---|---|
| `src/game/` | ໂຄດເກມ: `scenes/`, `systems/`, `state/`, `items/`, `maps/`, `npcs/` |
| `art/`, `scripts/` | ຕົ້ນສະບັບຮູບ ແລະເຄື່ອງມື build / ກວດ |
| `public/assets/` | ຮູບ ແລະສຽງທີ່ເກມໃຊ້ |
| `public/lessons/` | ບົດຮຽນ |
| `tests/` | unit test ແລະ `e2e/` |
| `docs/` | [ແຜນທີ່ ແລະກົດ](docs/MAPS.md), [ຂໍ້ຕັດສິນ](docs/adr/), [ແຜນວຽກ](docs/plans/), [ຕົວເລກເກມ](docs/game/) |

[`CLAUDE.md`](CLAUDE.md) ອະທິບາຍສະຖາປັດຕະຍະກຳ ແລະຂໍ້ຕົກລົງຂອງໂຄດ. ໂປຣເຈັກນີ້ພັດທະນາໂດຍໃຫ້ AI (Claude) ຂຽນໂຄດ,
ແຜນທີ່ ແລະ pixel art ຕາມການກຳກັບຂອງເຈົ້າຂອງໂປຣເຈັກ.

## ເຄຣດິດ ແລະສັນຍາອະນຸຍາດ

- ເລີ່ມຈາກ [Phaser React TypeScript template](https://github.com/phaserjs/template-react-ts) ຂອງ Phaser Studio Inc
  (MIT). ໂຄດຂອງເກມໃຊ້ MIT ເຊັ່ນກັນ: ເບິ່ງ [`LICENSE`](LICENSE).
- ຮູບ: ສ່ວນໃຫຍ່ແຕ້ມເປັນໂຄດ; ບາງສ່ວນສ້າງດ້ວຍ AI image generation. ເບິ່ງ [`art/README.md`](art/README.md).
- ສຽງ: ສັງເຄາະດ້ວຍ WebAudio ຍົກເວັ້ນສຽງຍ່າງເທິງຫຍ້າ ດັດແປງຈາກ "Walk On Grass 1" ຂອງ joentnt (Pixabay Content License).
  ຢ່າເອົາໄຟລ໌ສຽງນີ້ໄປແຈກຕ່າງຫາກ; ເບິ່ງ [`docs/credits.md`](docs/credits.md).
