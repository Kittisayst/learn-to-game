# ໝູ່ບ້ານ, ສັດລ້ຽງ ແລະອຸປະກອນ

ເອກະສານອ້າງອີງຂອງສິ່ງທີ່**ມີໃນເກມແລ້ວ**. ຕາຕະລາງທີ່ມີເຄື່ອງໝາຍ `<!-- table: ... -->` ຖືກ `tests/docs.test.ts`
ທຽບກັບ code: ແກ້ອັນໜຶ່ງແລ້ວລືມອີກອັນ `npm test` ຈະບໍ່ຜ່ານ.

## ຊາວບ້ານ

ຕາຕະລາງເວລາ ແລະວຽກຢູ່ `npcs/`; ເບິ່ງທັງໝົດໃນເກມດ້ວຍ **N**. ຄວາມສະໜິດເປີດເຫດການພິເສດ (`dialogue/heartEvents.ts`).

<!-- table: villagers -->
| id | ຊື່ | ອາຊີບ |
|---|---|---|
| `mali` | Mali | farmer |
| `kham` | Uncle Kham | rancher |
| `noy` | Noy | librarian |
| `somsi` | Somsi | herbalist |
| `boun` | Boun | lumberjack |
| `kaeo` | Kaeo | hunter |
| `thong` | Thong | blacksmith |
| `dao` | Dao | merchant |

## ຍາມ ແລະ goblin ບຸກ

ຍາມ 2 ຄົນລາດຕະເວນທັງມື້ ແລະທັງ 5 ຄົນອອກໃນຕອນຄືນ (`guards/guardBrain.ts`). ອັບເກຣດຍາມຢູ່ຮ້ານຊ່າງຕີເຫຼັກ (Thong).
ຄືນບຸກ ແລະ wave ຢູ່ `guards/raid.ts`; ຕົວເລກຂອງ goblin ຢູ່ `animals.md`.

<!-- table: guard_tiers -->
| tier | ຊື່ | HP | ແຮງ | ເງິນ | ວັດຖຸ |
|---|---|---|---|---|---|
| 0 | Town Militia | 120 | 18 | 0 | - |
| 1 | Iron Guard | 160 | 25 | 600 | `iron_bar`×5 `goblin_tooth`×4 |
| 2 | Gold Guard | 210 | 34 | 1400 | `gold_bar`×5 `goblin_banner`×1 |
| 3 | Iridium Vanguard | 280 | 46 | 2800 | `iridium_bar`×3 `goblin_banner`×2 |

## Pet

ຮັບລ້ຽງ, ເລືອກ ແລະອັບເກຣດໃນໜ້າ Pets; **R** ໃຊ້ທ່າຂອງ pet. ຄ່າໃນຕາຕະລາງແມ່ນ level 1.

<!-- table: pets -->
| id | ຊື່ | HP | ແຮງ | ໄວ | ອາຫານ | ທ່າ |
|---|---|---|---|---|---|---|
| `dog` | Valley Hound | 90 | 14 | 96 | `boar_meat` | Scent Tracker |
| `cat` | Nimble Cat | 70 | 12 | 108 | `carp` | Nimble Stalk |
| `bird` | Valley Falcon | 60 | 11 | 118 | `wild_berry` | Eagle Eye |

ອັບເກຣດ pet ໃຊ້ເງິນ ແລະອາຫານທີ່ມັນມັກ:

<!-- table: pet_upgrades -->
| level | ເງິນ | ອາຫານ |
|---|---|---|
| 2 | 300 | 2 |
| 3 | 700 | 4 |
| 4 | 1400 | 6 |
| 5 | 2500 | 10 |

## ອຸປະກອນໃສ່ (ເກີບ ແລະແຫວນ)

ໃສ່ຈາກກະເປົາ (**I**).

<!-- table: gear -->
| id | ຊ່ອງ | ປ້ອງກັນ | ຄວາມໄວ | ໂຊກ | ແຮງຕີ | ແສງ |
|---|---|---|---|---|---|---|
| `leather_boots` | boots | 3 | 8% | - | - | - |
| `iron_greaves` | boots | 7 | 5% | - | - | - |
| `ocean_striders` | boots | 5 | 18% | - | - | - |
| `glow_ring` | ring | 2 | - | - | - | 88 |
| `lucky_pearl_ring` | ring | - | - | 12% | - | - |
| `iridium_band` | ring | - | - | 10% | 20% | 96 |

## ສັດໃນຄອກ, ເຮືອນ, ລະດູ ແລະເສດຖະກິດ

- ງົວໃຫ້ນົມທຸກມື້ທີ່ໄດ້ກິນ; ແກະໃຫ້ຂົນ. ສັດກິນຫຍ້າແຫ້ງ 1 ຕໍ່ຄືນ. ນົມ ແລະຂົນເອົາໄປເຮັດ cheese ແລະ cloth ໄດ້.
- ຂະຫຍາຍເຮືອນ ແລະສ້ອມເຮືອນແກ້ວ: ລົມກັບ Boun (ກົດ **U** ແລະ **G**).
- ລະດູວຽນ spring, summer, autumn, winter ແລະປ່ຽນລາຄາຮ້ານ.
- ຮ້ານສະເພາະມີຂອງຈຳນວນຈຳກັດທີ່ຊາວບ້ານຫາມາສົ່ງ (`state/economy.ts`). **ສະຕັອກນີ້ບໍ່ຖືກ save:** ໂຫຼດໜ້າໃໝ່ຈະກັບເປັນຄ່າຕົ້ນມື້.

<!-- table: numbers -->
| id | ຄືຫຍັງ | ຄ່າ |
|---|---|---|
| `raid_every_days` | goblin ບຸກທຸກໆ ... ມື້ | 3 |
| `raid_start_hour` | ເລີ່ມບຸກ (ໂມງ) | 19 |
| `raid_waves` | ຈຳນວນ wave | 3 |
| `raid_reward_gold` | ເງິນລາງວັນເມື່ອຊະນະ | 350 |
| `raid_reward_xp` | XP ລາງວັນ | 120 |
| `days_per_season` | ມື້ຕໍ່ລະດູ | 14 |
| `barn_animals` | ງົວ/ແກະໃນຄອກສູງສຸດ | 4 |
| `barn_hay` | ຫຍ້າແຫ້ງໃນຮາງສູງສຸດ | 24 |
| `wool_days` | ແກະກິນ ... ມື້ ຈຶ່ງຕັດຂົນໄດ້ | 2 |
| `pet_adopt_gold` | ຮັບລ້ຽງໂຕຕໍ່ໄປ (ໂຕທຳອິດຟຣີ) | 450 |
| `pet_max_level` | level ສູງສຸດຂອງ pet | 5 |
| `pet_rest_seconds` | pet ໝົດ HP ຕ້ອງພັກ (ວິ) | 60 |
| `house_gold` | ຂະຫຍາຍເຮືອນ: ເງິນ | 1500 |
| `house_wood` | ຂະຫຍາຍເຮືອນ: ໄມ້ | 40 |
| `house_stone` | ຂະຫຍາຍເຮືອນ: ຫີນ | 15 |
| `greenhouse_gold` | ສ້ອມເຮືອນແກ້ວ: ເງິນ | 1200 |
| `greenhouse_wood` | ສ້ອມເຮືອນແກ້ວ: ໄມ້ | 30 |
| `greenhouse_stone` | ສ້ອມເຮືອນແກ້ວ: ຫີນ | 20 |
| `berry_days` | ໝາກໄມ້ປ່າເກີດຄືນ (ມື້) | 3 |
| `berry_days_summer` | ໝາກໄມ້ປ່າເກີດຄືນໜ້າຮ້ອນ (ມື້) | 2 |
| `fruit_days` | ຕົ້ນໝາກໄມ້ອອກຄືນ (ມື້) | 3 |
| `fruit_yield` | ໝາກໄມ້ຕໍ່ການເກັບ | 2 |
| `daily_quests` | ວຽກໃນປ້າຍປະກາດຕໍ່ມື້ | 3 |
| `season_sale_rate` | ລາຄາຊື້ຂອງຫຼາຍຕາມລະດູ (ເທົ່າ) | 0.85 |
| `season_demand_rate` | ລາຄາຂາຍຂອງທີ່ຕ້ອງການຕາມລະດູ (ເທົ່າ) | 1.25 |
| `daily_hot_rate` | ລາຄາຂາຍຂອງເດັ່ນປະຈຳມື້ (ເທົ່າ) | 1.35 |
