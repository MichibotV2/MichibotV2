/**
 * Michi care rules: pure functions and tuning numbers, no Discord or database code.
 * Stats are stored as "the value at the time of the last action" plus a timestamp,
 * and decay is computed when read. There are no timers, so a restart loses nothing.
 */

/** All tuning numbers live here. */
export const GAME = {
  /** Starting value (0-100) for fullness and happiness. */
  startStat: 80,
  maxStat: 100,
  /** Points lost per hour. */
  fullnessDecayPerHour: 10,
  happinessDecayPerHour: 5,
  feed: { fullness: 40, xp: 20, coins: 5, cooldownMs: 60 * 60 * 1000 },
  pet: { happiness: 20, xp: 10, coins: 2, cooldownMs: 10 * 60 * 1000 },
  /** Going from level n to n+1 costs n * xpPerLevel XP. */
  xpPerLevel: 100,
  /** Allowed length of a Michi name. */
  nameMinLength: 1,
  nameMaxLength: 24,
} as const;

const HOUR_MS = 60 * 60 * 1000;

/** The fields of a User the game rules read and change. */
export interface MichiState {
  fullness: number;
  happiness: number;
  xp: number;
  level: number;
  currency: number;
  lastFedAt: Date | null;
  lastPetAt: Date | null;
}

/** Result of /feed or /pet. */
export type ActionResult =
  | { ok: false; remainingMs: number }
  | {
      ok: true;
      state: MichiState;
      gainedXp: number;
      gainedCoins: number;
      leveledUp: boolean;
    };

const clamp = (value: number) => Math.min(GAME.maxStat, Math.max(0, value));

/** A stat after `since` until `now`. A null `since` means "no decay yet". Never below 0. */
const decayStat = (
  value: number,
  since: Date | null,
  now: Date,
  perHour: number,
) => {
  if (!since) return clamp(value);
  const hours = Math.max(0, now.getTime() - since.getTime()) / HOUR_MS;
  return clamp(Math.floor(value - hours * perHour));
};

/**
 * The state with decay applied up to `now`. Use it to show stats.
 * Do NOT save the result without also moving the timestamps (the actions below do that).
 */
export const applyDecay = (state: MichiState, now: Date): MichiState => ({
  ...state,
  fullness: decayStat(
    state.fullness,
    state.lastFedAt,
    now,
    GAME.fullnessDecayPerHour,
  ),
  happiness: decayStat(
    state.happiness,
    state.lastPetAt,
    now,
    GAME.happinessDecayPerHour,
  ),
});

/** Total XP needed to reach `level` (level 1 needs 0). */
export const xpForLevel = (level: number) =>
  (GAME.xpPerLevel * (level - 1) * level) / 2;

/** The level a total amount of XP corresponds to. */
export const levelForXp = (xp: number) => {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
};

/** XP progress inside the current level: `{ current, needed }`. */
export const xpProgress = (xp: number) => {
  const level = levelForXp(xp);
  return {
    current: xp - xpForLevel(level),
    needed: xpForLevel(level + 1) - xpForLevel(level),
  };
};

/** Milliseconds left before an action can be used again (0 if ready). */
export const cooldownRemaining = (
  last: Date | null,
  cooldownMs: number,
  now: Date,
) => (last ? Math.max(0, last.getTime() + cooldownMs - now.getTime()) : 0);

/** Adds XP and coins and recomputes the level. */
const reward = (state: MichiState, xp: number, coins: number) => {
  const totalXp = state.xp + xp;
  const level = levelForXp(totalXp);
  return {
    state: { ...state, xp: totalXp, level, currency: state.currency + coins },
    leveledUp: level > state.level,
  };
};

/** Feeds the Michi: fills fullness, gives XP and coins. Respects the 1 h cooldown. */
export const feed = (state: MichiState, now: Date): ActionResult => {
  const remainingMs = cooldownRemaining(
    state.lastFedAt,
    GAME.feed.cooldownMs,
    now,
  );
  if (remainingMs > 0) return { ok: false, remainingMs };

  const decayed = applyDecay(state, now);
  const { state: next, leveledUp } = reward(
    {
      ...decayed,
      fullness: clamp(decayed.fullness + GAME.feed.fullness),
      lastFedAt: now,
      // Happiness was decayed relative to lastPetAt, so keep its base value
      happiness: state.happiness,
    },
    GAME.feed.xp,
    GAME.feed.coins,
  );
  return {
    ok: true,
    state: next,
    gainedXp: GAME.feed.xp,
    gainedCoins: GAME.feed.coins,
    leveledUp,
  };
};

/** Pets the Michi: raises happiness, gives XP and coins. Respects the 10 min cooldown. */
export const pet = (state: MichiState, now: Date): ActionResult => {
  const remainingMs = cooldownRemaining(
    state.lastPetAt,
    GAME.pet.cooldownMs,
    now,
  );
  if (remainingMs > 0) return { ok: false, remainingMs };

  const decayed = applyDecay(state, now);
  const { state: next, leveledUp } = reward(
    {
      ...decayed,
      happiness: clamp(decayed.happiness + GAME.pet.happiness),
      lastPetAt: now,
      // Fullness was decayed relative to lastFedAt, so keep its base value
      fullness: state.fullness,
    },
    GAME.pet.xp,
    GAME.pet.coins,
  );
  return {
    ok: true,
    state: next,
    gainedXp: GAME.pet.xp,
    gainedCoins: GAME.pet.coins,
    leveledUp,
  };
};

/** A 5-block bar for a 0-100 stat (20 points per block), e.g. "███░░". */
export const statBar = (value: number) => {
  const filled = Math.round(clamp(value) / 20);
  return "█".repeat(filled) + "░".repeat(5 - filled);
};

/** "23 min" / "1 min" style text for a remaining cooldown (rounded up). */
export const formatCooldown = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  return `${minutes} min`;
};

/** Trims a name and checks its length. Returns null if it is not valid. */
export const validateName = (input: string): string | null => {
  const name = input.trim();
  return name.length >= GAME.nameMinLength && name.length <= GAME.nameMaxLength
    ? name
    : null;
};
