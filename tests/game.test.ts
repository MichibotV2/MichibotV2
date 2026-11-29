import {
  applyDecay,
  cooldownRemaining,
  feed,
  GAME,
  levelForXp,
  MichiState,
  pet,
  statBar,
  validateName,
  xpForLevel,
} from "../src/game";

const T0 = new Date("2026-01-01T12:00:00Z");
const after = (ms: number) => new Date(T0.getTime() + ms);
const HOUR = 60 * 60 * 1000;

const base = (over: Partial<MichiState> = {}): MichiState => ({
  fullness: 80,
  happiness: 80,
  xp: 0,
  level: 1,
  currency: 0,
  lastFedAt: null,
  lastPetAt: null,
  ...over,
});

describe("applyDecay", () => {
  it("does not decay without timestamps", () => {
    expect(applyDecay(base(), after(10 * HOUR))).toEqual(base());
  });

  it("loses 10 fullness and 5 happiness per hour", () => {
    const state = base({ lastFedAt: T0, lastPetAt: T0 });
    const result = applyDecay(state, after(2 * HOUR));
    expect(result.fullness).toBe(60);
    expect(result.happiness).toBe(70);
  });

  it("never goes below 0", () => {
    const result = applyDecay(base({ lastFedAt: T0 }), after(100 * HOUR));
    expect(result.fullness).toBe(0);
  });

  it("ignores a clock that moved backwards", () => {
    const result = applyDecay(base({ lastFedAt: T0 }), after(-HOUR));
    expect(result.fullness).toBe(80);
  });
});

describe("levels", () => {
  it("costs n * 100 XP to go from level n to n+1", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(299)).toBe(2);
    expect(levelForXp(300)).toBe(3);
  });
});

describe("feed", () => {
  it("fills fullness (capped at 100) and rewards XP and coins", () => {
    const result = feed(base(), T0);
    if (!result.ok) throw new Error("expected ok");
    expect(result.state.fullness).toBe(100);
    expect(result.state.xp).toBe(GAME.feed.xp);
    expect(result.state.currency).toBe(GAME.feed.coins);
    expect(result.state.lastFedAt).toEqual(T0);
  });

  it("applies decay before adding fullness", () => {
    const state = base({ fullness: 50, lastFedAt: T0 });
    const result = feed(state, after(2 * HOUR));
    if (!result.ok) throw new Error("expected ok");
    expect(result.state.fullness).toBe(70); // 50 - 20 + 40
  });

  it("is blocked for 1 hour", () => {
    const state = base({ lastFedAt: T0 });
    const result = feed(state, after(37 * 60 * 1000));
    expect(result).toEqual({ ok: false, remainingMs: 23 * 60 * 1000 });
    expect(feed(state, after(HOUR)).ok).toBe(true);
  });

  it("does not touch happiness's base value", () => {
    const state = base({ happiness: 60, lastPetAt: T0 });
    const result = feed(state, after(2 * HOUR));
    if (!result.ok) throw new Error("expected ok");
    expect(result.state.happiness).toBe(60);
    expect(result.state.lastPetAt).toEqual(T0);
  });

  it("levels up when XP is enough", () => {
    const result = feed(base({ xp: 90 }), T0);
    if (!result.ok) throw new Error("expected ok");
    expect(result.state.level).toBe(2);
    expect(result.leveledUp).toBe(true);
  });
});

describe("pet", () => {
  it("raises happiness and rewards XP and coins", () => {
    const result = pet(base({ happiness: 50 }), T0);
    if (!result.ok) throw new Error("expected ok");
    expect(result.state.happiness).toBe(70);
    expect(result.state.xp).toBe(GAME.pet.xp);
    expect(result.state.currency).toBe(GAME.pet.coins);
    expect(result.leveledUp).toBe(false);
  });

  it("is blocked for 10 minutes", () => {
    const state = base({ lastPetAt: T0 });
    expect(pet(state, after(5 * 60 * 1000)).ok).toBe(false);
    expect(pet(state, after(10 * 60 * 1000)).ok).toBe(true);
  });
});

describe("helpers", () => {
  it("cooldownRemaining is 0 when never used", () => {
    expect(cooldownRemaining(null, HOUR, T0)).toBe(0);
  });

  it("draws a 5-block bar", () => {
    expect(statBar(100)).toBe("█████");
    expect(statBar(60)).toBe("███░░");
    expect(statBar(0)).toBe("░░░░░");
  });

  it("validates names (trimmed, 1-24 chars)", () => {
    expect(validateName("  Mochi ")).toBe("Mochi");
    expect(validateName("   ")).toBeNull();
    expect(validateName("a".repeat(25))).toBeNull();
    expect(validateName("a".repeat(24))).not.toBeNull();
  });
});
