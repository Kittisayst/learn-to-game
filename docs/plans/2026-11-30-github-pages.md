# ເຜີຍແຜ່ເກມຂຶ້ນ GitHub Pages ໃຫ້ຄົນທົດສອບ

- **Date:** 2026-11-30
- **Status:** done
- **Project:** learn-to-game

## ເປົ້າໝາຍ (Goal)

ໃຫ້ຄົນອື່ນລອງຫຼິ້ນໃນ browser ທີ່ https://kittisayst.github.io/learn-to-game/ ແລະລາຍງານບັນຫາກັບມາໄດ້.

## ຂໍ້ຕັດສິນ

- ແຜງ debug **ຄົງໄວ້ຄືເກົ່າ** (ເປີດຢູ່ຕອນເຂົ້າເກມ, F2 ປິດ-ເປີດ).
- ອັບເດດເວັບທຸກຄັ້ງທີ່ push ເຂົ້າ `main` ແລະ type, test, ແຜນທີ່ ແລະ build ຜ່ານ.
- ໜ້າເມນູສະແດງເລກລຸ້ນ + commit, ລິ້ງລາຍງານບັນຫາໄປ GitHub Issues ແລະບອກວ່າຕ້ອງໃຊ້ຄອມ.
- ສຽງຫຍ້າ: ຢືນຢັນແລ້ວວ່າມາຈາກ Pixabay (ເບິ່ງ `docs/credits.md`).

## ດ້ານເຕັກນິກ

- `.github/workflows/pages.yml`; ການຕັ້ງຄ່າ repo: Pages ໃຊ້ GitHub Actions.
- `vite/build-info.mjs` ໃສ່ `__BUILD__` ຕອນ dev ແລະ build. path ຂອງຮູບເປັນແບບ relative ຢູ່ແລ້ວ.

## ກວດຫຼັງເຜີຍແຜ່

ເປີດ URL, ເລີ່ມເກມ, ບໍ່ມີໄຟລ໌ໂຫຼດບໍ່ໄດ້, ເລກລຸ້ນຕົງກັບ commit.

## ຖອຍກັບ

`git revert` commit ທີ່ມີບັນຫາ ແລ້ວ push; ເວັບຈະ build ໃໝ່.

## ຄວາມສ່ຽງ (Risks)

- save ຢູ່ໃນ browser ຂອງຜູ້ທົດສອບ: ການອັບເດດຕ້ອງອ່ານ save ເກົ່າໄດ້ (ADR 0005), ລວມທັງ prefix ຂອງ flag ໃນ `social`.
- ຜູ້ທົດສອບເປີດແຜງ debug ໄດ້ ຈຶ່ງຂ້າມຄວາມຍາກຂອງເກມໄດ້.
- ບໍ່ມີປຸ່ມສຳຜັດ: ມືຖືຫຼິ້ນໄດ້ບໍ່ຄົບ.
