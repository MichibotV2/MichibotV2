import { findRank, rankMichis } from "../src/game";

const michi = (userId: string, level = 1, xp = 0, currency = 0) => ({
  userId,
  michiName: `Michi ${userId}`,
  level,
  xp,
  currency,
});

describe("rankMichis", () => {
  it("sorts by level, then XP, then coins", () => {
    const ranked = rankMichis([
      michi("a", 1, 50, 99),
      michi("b", 2, 0, 0),
      michi("c", 1, 80, 0),
      michi("d", 1, 50, 100),
    ]);
    expect(ranked.map((e) => e.userId)).toEqual(["b", "c", "d", "a"]);
    expect(ranked.map((e) => e.rank)).toEqual([1, 2, 3, 4]);
  });

  it("breaks full ties by user id, with distinct ranks", () => {
    const ranked = rankMichis([michi("z"), michi("m"), michi("a")]);
    expect(ranked.map((e) => [e.userId, e.rank])).toEqual([
      ["a", 1],
      ["m", 2],
      ["z", 3],
    ]);
  });

  it("does not change the input", () => {
    const input = [michi("b"), michi("a", 5)];
    rankMichis(input);
    expect(input[0].userId).toBe("b");
  });
});

describe("findRank", () => {
  it("finds the caller, or undefined", () => {
    const ranked = rankMichis([michi("a", 3), michi("b", 1)]);
    expect(findRank(ranked, "b")?.rank).toBe(2);
    expect(findRank(ranked, "nobody")).toBeUndefined();
  });
});
