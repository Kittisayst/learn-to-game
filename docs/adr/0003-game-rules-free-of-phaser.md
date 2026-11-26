# ກົດຂອງເກມແຍກອອກຈາກ Phaser

ຂໍ້ມູນ, state ແລະກົດການຕັດສິນ (ເຊັ່ນ `systems/Farming.ts`, `Pathfinder.ts`, `Reel.ts`, `critters/brain.ts`,
`world/MapData.ts`) ຢູ່ໃນ module ທີ່ບໍ່ import Phaser; ສ່ວນທີ່ໃຊ້ Phaser ເຮັດພຽງຮັບ input, ແຕ້ມ ແລະເອີ້ນກົດເຫຼົ່ານັ້ນ.
ເຫດຜົນ: ຕອນຕັດສິນໃຈ ໂຄງການບໍ່ມີ test runner, ແຕ່ module ແບບນີ້ຣັນດ້ວຍ Node ໄດ້ໂດຍກົງ, ແລະ `map:check` ໃຊ້ຕົວອ່ານແຜນທີ່
ອັນດຽວກັນກັບເກມ ຈຶ່ງບໍ່ມີກົດ 2 ຊຸດທີ່ຂັດກັນ.

## ຜົນທີ່ຕາມມາ

- Node ພຽງແຕ່ຕັດ type ອອກ: import ຄ່າແບບ relative ຕ້ອງໃສ່ `.ts`, ແລະຫ້າມໃຊ້ parameter properties ຫຼື `enum`.
- State ເປັນ module singleton ໃນ `state/` ຈຶ່ງຢູ່ລອດເມື່ອປ່ຽນແຜນທີ່ (`scene.restart`).
- Feature ທີ່ມີກົດ ໃຫ້ຂຽນກົດເປັນ module ແບບນີ້ກ່ອນ ແລ້ວຈຶ່ງຕໍ່ກັບ Phaser.
- ກົດເຫຼົ່ານີ້ມີ test ໃນ `tests/` (`npm test`). ຕອນຂຽນ ADR ຄັ້ງທຳອິດຍັງບໍ່ມີ; ເພີ່ມພາຍຫຼັງ.
- test ຄຸມສະເພາະສ່ວນທີ່ບໍ່ໃຊ້ Phaser; ການສະແດງຜົນຍັງຕ້ອງກວດໃນ browser.

_ບັນທຶກຍ້ອນຫຼັງ 2026-11-26; ເລີ່ມໃນຊ່ວງ commit `f5298a7`._
