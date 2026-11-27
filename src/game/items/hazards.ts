// What can hurt, and the beehives that are worth the risk (documented in docs/game/animals.md). Pure data.

/** Damage of a bee swarm, before defense. */
export const BEE_STING = 10;
/** Days a robbed hive takes to fill again. */
export const HIVE_DAYS = 3;
/** Days until a natural hive that was carried off is built again on its tree. */
export const HIVE_RETURN_DAYS = 14;
/** A torch or burning campfire this many tiles from a hive keeps its bees calm. */
export const SMOKE_TILES = 2;
/** Tiles from a hive at which a wild map's bees go for you (a torch keeps them off). */
export const HIVE_TERRITORY = 1.6;
/** Walking into poison grass: this much health, a bit at a time over this long. Defense is no help. */
export const POISON = { damage: 10, ms: 5000, ticks: 5 };
/** The item whose smoke keeps the bees calm while their honey is taken. */
export const BEE_SMOKE = 'torch';
