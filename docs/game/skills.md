# Skill ແລະພະລັງພິເສດ

ເອກະສານອ້າງອີງຂອງສິ່ງທີ່**ມີໃນເກມແລ້ວ**. ຕາຕະລາງທີ່ມີເຄື່ອງໝາຍ `<!-- table: ... -->` ຖືກ `tests/docs.test.ts`
ທຽບກັບ code: ແກ້ອັນໜຶ່ງແລ້ວລືມອີກອັນ `npm test` ຈະບໍ່ຜ່ານ.
ຂໍ້ມູນຢູ່ `skills/skillTree.ts`, ກົດຢູ່ `state/skills.ts`.

## ແຕ້ມ skill (SP)

ເປີດ skill tree ດ້ວຍ **K**.

- ເລີ່ມເກມມີ 2 SP, ຂຶ້ນ level ໄດ້ອີກ 1 SP.
- SP ພິເສດ ໄດ້ຄັ້ງດຽວຕໍ່ຢ່າງ: ຊະນະ boss ແຕ່ລະຊະນິດ (+1) ແລະປ້ອງກັນໝູ່ບ້ານຈາກການບຸກຄັ້ງທຳອິດ (+1).
- ຜ່ານບົດຮຽນໜຶ່ງ ໄດ້ +2 ຄັ້ງດຽວຕໍ່ບົດ ([ການຮຽນ](learning.md)).
- ລ້າງ skill ເພື່ອແຈກໃໝ່ ເສຍ 250g.
- ຂອງທີ່ຢູ່ໃນຊ່ອງ "ປົດ" ສ້າງ ຫຼືໃຊ້ບໍ່ໄດ້ ຈົນກວ່າຈະປົດ skill ນັ້ນ.
- ປົດທຸກອັນຕ້ອງໃຊ້ 29 SP. ຈາກການຫຼິ້ນໄດ້ສູງສຸດ 25 (2 + 19 ຈາກ level + 3 boss + 1 ການບຸກ); ອີກ 4 ມາຈາກບົດຮຽນ 2 ບົດ.

## Skill tree

`ຕ້ອງມີ` = ປົດອັນໃດອັນໜຶ່ງກໍພໍ.

<!-- table: skills -->
| id | ຊື່ | SP | ຕ້ອງມີ | ປົດ |
|---|---|---|---|---|
| `woodcraft_camp` | Woodcraft & Camp | 1 | - | `campfire` `torch` `chest` `fence` `gate` |
| `sword_mastery` | Blade & Spear Basics | 1 | - | `spear` `sword` |
| `wilds_ranch` | Wilds & Ranching | 1 | - | `net` `chicken_feed` `hay` `grilled_fish` `fried_egg` `baked_potato` `grilled_boar` |
| `stone_builder` | Stone & Workshop | 1 | `woodcraft_camp` | `workbench` `lamp` `stone_path` `stone_fence` |
| `copper_smelting` | Copper Metallurgy | 1 | `woodcraft_camp` `sword_mastery` | `furnace` `coal` `copper_bar` |
| `marksman_basics` | Hunter's Aim | 1 | `sword_mastery` `wilds_ranch` | `bow` `arrow` |
| `farm_kitchen` | Irrigation & Kitchen | 1 | `wilds_ranch` | `sprinkler` `tomato_omelette` `fish_soup` `grilled_catfish` `vegetable_stew` `boar_stew` `orchard_pie` |
| `explorer_gear` | Explorer Gear | 1 | `stone_builder` `copper_smelting` | `lantern` `leather_boots` `glow_ring` |
| `whirlwind_slash` | Whirlwind Cleave | 1 | `sword_mastery` `copper_smelting` | - |
| `twin_volley` | Twin Volley | 1 | `marksman_basics` | - |
| `artisan_craft` | Artisan Rancher | 1 | `farm_kitchen` | `cheese_press` `cheese` `loom` `cloth` |
| `warden_craft` | Field Engineer | 1 | `stone_builder` `explorer_gear` | `spike_barricade` `quality_sprinkler` |
| `iron_forging` | Iron Forging | 1 | `copper_smelting` `explorer_gear` `whirlwind_slash` | `iron_bar` `iron_sword` `hard_fence` `iron_fence` |
| `inner_focus` | Inner Focus | 1 | `explorer_gear` `whirlwind_slash` `twin_volley` | - |
| `alchemy_basics` | Alchemy Basics | 1 | `farm_kitchen` `artisan_craft` `twin_volley` | `cauldron` `health_potion` `stamina_tonic` `antidote` |
| `aegis_pulse` | Aegis Pulse | 1 | `warden_craft` `iron_forging` | - |
| `armor_smith` | Heavy Armorsmith | 1 | `iron_forging` `inner_focus` | `iron_greaves` |
| `elixir_gourmet` | Elixirs & Gourmet | 1 | `alchemy_basics` `artisan_craft` | `swiftness_elixir` `ironbark_draught` `pumpkin_custard` `seafood_platter` `lobster_bisque` `golden_cheese_tart` `royal_feast` |
| `siege_architect` | Solar Artificer | 1 | `aegis_pulse` `armor_smith` | `watchtower` `gold_bar` |
| `iridium_edge` | Crimson Berserker | 1 | `iron_forging` `armor_smith` | - |
| `shadow_step` | Tempest Strider | 1 | `twin_volley` `elixir_gourmet` | `ocean_striders` `lucky_pearl_ring` |
| `iridium_smelting` | Iridium Forging | 1 | `siege_architect` `iridium_edge` | `iridium_bar` `iridium_sword` |
| `arcane_jeweler` | Arcane Masterwork | 1 | `iridium_edge` `shadow_step` | `iridium_band` `greater_elixir` |
| `arcane_alchemist` | Grand Alchemist | 2 | `siege_architect` `iridium_smelting` | - |
| `crimson_vanguard` | Bloodsteel Executioner | 2 | `iridium_smelting` `arcane_jeweler` | - |
| `deadeye_focus` | Eagle Deadeye | 2 | `arcane_jeweler` `shadow_step` | - |

## ທ່າຕໍ່ສູ້ [V] ແລະ Buff [B]

ທ່າ **V** ໄດ້ຈາກ `whirlwind_slash`, `twin_volley`, `aegis_pulse`. Buff **B**:

<!-- table: power_buffs -->
| id | ຊື່ | ຕ້ອງມີ | ຢູ່ໄດ້ (ວິ) | ພັກ (ວິ) | ພະລັງ |
|---|---|---|---|---|---|
| `focus_aura` | Inner Focus | `inner_focus` | 6 | 18 | 10 |
| `crimson_berserk` | Crimson Berserk | `iridium_edge` | 10 | 24 | 14 |
| `tempest_focus` | Tempest Focus | `shadow_step` | 10 | 22 | 12 |
| `solar_aegis` | Solar Aegis | `siege_architect` | 12 | 26 | 14 |
