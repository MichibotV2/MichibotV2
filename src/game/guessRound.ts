/**
 * "Guess the meow" round logic: pure TypeScript, no Discord or database code.
 * Randomness and time are injected so tests can control them.
 * Rounds live in memory (one per guild); losing a round on restart is fine.
 */

/** Tuning numbers for the game. */
export const GUESS = {
  /** Buttons per round (fewer only if there are fewer sounds). */
  options: 4,
  /** A round needs at least this many sounds to make sense. */
  minSounds: 2,
  timeoutMs: 20_000,
  /** Coins for the winner. */
  reward: 10,
} as const;

/** Returns a number in [0, 1), like Math.random. */
export type RandomFn = () => number;

/** Returns a shuffled copy (Fisher-Yates). */
const shuffle = <T>(items: T[], random: RandomFn): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Picks the answer plus up to `count - 1` other sounds, shuffled, with no duplicates.
 * The answer is always included.
 */
export const pickOptions = (
  sounds: string[],
  answer: string,
  count: number,
  random: RandomFn,
): string[] => {
  const others = shuffle(
    [...new Set(sounds)].filter((sound) => sound !== answer),
    random,
  ).slice(0, Math.max(count - 1, 0));
  return shuffle([answer, ...others], random);
};

/** What happened when someone clicked a button. */
export type GuessResult =
  | { kind: "win" }
  | { kind: "wrong" }
  | { kind: "already-guessed" }
  | { kind: "over" };

export type RoundStatus = "running" | "won" | "timed-out";

/** One running (or finished) round. Create it with `startRound`. */
export class GuessRound {
  status: RoundStatus = "running";
  winnerId: string | null = null;
  private readonly wrongGuessers = new Set<string>();
  private readonly endListeners: (() => void)[] = [];

  constructor(
    readonly id: string,
    readonly guildId: string,
    readonly answer: string,
    readonly options: string[],
    private readonly deadline: number,
    private readonly now: () => number,
    private readonly release: (round: GuessRound) => void,
  ) {}

  /** Runs `listener` once when the round ends (win or timeout). */
  onEnd(listener: () => void) {
    this.endListeners.push(listener);
  }

  /** A user clicked an option. The first correct click wins. */
  guess(userId: string, sound: string): GuessResult {
    // A click after the deadline counts as too late, even if the timer hasn't fired yet
    if (this.status === "running" && this.now() >= this.deadline) {
      this.finish("timed-out");
    }
    if (this.status !== "running") return { kind: "over" };
    if (this.wrongGuessers.has(userId)) return { kind: "already-guessed" };

    if (sound === this.answer) {
      this.winnerId = userId;
      this.finish("won");
      return { kind: "win" };
    }
    this.wrongGuessers.add(userId);
    return { kind: "wrong" };
  }

  /** Ends the round with no winner. Returns false if it had already ended. */
  expire(): boolean {
    if (this.status !== "running") return false;
    this.finish("timed-out");
    return true;
  }

  private finish(status: RoundStatus) {
    this.status = status;
    this.release(this);
    for (const listener of this.endListeners) listener();
  }
}

/** Active round per guild. */
const rounds = new Map<string, GuessRound>();
let nextRoundId = 1;

interface StartRoundOptions {
  random?: RandomFn;
  now?: () => number;
}

/**
 * Starts a round in a guild with a random answer from `sounds`.
 * Returns null if the guild already has a running round or there are too few sounds.
 */
export const startRound = (
  guildId: string,
  sounds: string[],
  { random = Math.random, now = Date.now }: StartRoundOptions = {},
): GuessRound | null => {
  const unique = [...new Set(sounds)];
  if (unique.length < GUESS.minSounds) return null;

  const existing = rounds.get(guildId);
  if (existing && existing.status === "running") return null;

  const answer = unique[Math.floor(random() * unique.length)];
  const round = new GuessRound(
    String(nextRoundId++),
    guildId,
    answer,
    pickOptions(unique, answer, GUESS.options, random),
    now() + GUESS.timeoutMs,
    now,
    (finished) => {
      if (rounds.get(finished.guildId) === finished) {
        rounds.delete(finished.guildId);
      }
    },
  );
  rounds.set(guildId, round);
  return round;
};

/** The running round of a guild, if any. */
export const getRound = (guildId: string) => rounds.get(guildId);

/** Forgets all rounds (for tests). */
export const clearRounds = () => rounds.clear();
