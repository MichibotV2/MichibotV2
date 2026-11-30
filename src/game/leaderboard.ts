/** One Michi that can be ranked. */
export interface RankableMichi {
  userId: string;
  michiName: string;
  level: number;
  xp: number;
  currency: number;
}

/** A Michi with its position (1 = best). */
export type RankedMichi = RankableMichi & { rank: number };

/**
 * Sorts Michis by level, then XP, then coins (all highest first), then by
 * user id so the order is stable. Every entry gets a distinct rank: 1, 2, 3...
 * Does not change the input array.
 */
export const rankMichis = (entries: RankableMichi[]): RankedMichi[] =>
  [...entries]
    .sort(
      (a, b) =>
        b.level - a.level ||
        b.xp - a.xp ||
        b.currency - a.currency ||
        a.userId.localeCompare(b.userId),
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));

/** The ranked entry of one user, or undefined if they aren't in the list. */
export const findRank = (ranked: RankedMichi[], userId: string) =>
  ranked.find((entry) => entry.userId === userId);
