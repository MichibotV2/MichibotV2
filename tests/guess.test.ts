import { ButtonInteraction } from "discord.js";
import {
  clearRounds,
  GUESS,
  pickOptions,
  startRound,
} from "../src/game/guessRound";
import {
  defaultMichiName,
  handleGuessButton,
} from "../src/discord/buttons/guess";
import { User } from "../src/db";

jest.mock("../src/db", () => ({ User: { findOrCreate: jest.fn() } }));
jest.mock("../src/voice", () => ({
  listSounds: jest.fn(),
  connectToChannel: jest.fn(),
  playSound: jest.fn(),
  hasInactivityMonitor: jest.fn(() => false),
}));

const SOUNDS = ["a.mp3", "b.mp3", "c.mp3", "d.mp3", "e.mp3", "f.mp3"];
/** Deterministic "random": always 0. */
const zero = () => 0;

beforeEach(() => clearRounds());

describe("pickOptions", () => {
  it("includes the answer and has no duplicates", () => {
    const options = pickOptions([...SOUNDS, "a.mp3"], "c.mp3", 4, Math.random);
    expect(options).toHaveLength(4);
    expect(options).toContain("c.mp3");
    expect(new Set(options).size).toBe(4);
  });

  it("returns fewer options when there are fewer sounds", () => {
    expect(pickOptions(["a.mp3", "b.mp3"], "a.mp3", 4, zero).sort()).toEqual([
      "a.mp3",
      "b.mp3",
    ]);
  });
});

describe("GuessRound", () => {
  it("lets the first correct click win and ends the round", () => {
    const round = startRound("g1", SOUNDS, { random: zero })!;
    const onEnd = jest.fn();
    round.onEnd(onEnd);

    expect(round.guess("u1", round.answer)).toEqual({ kind: "win" });
    expect(round.winnerId).toBe("u1");
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(round.guess("u2", round.answer)).toEqual({ kind: "over" });
  });

  it("blocks a user who already guessed wrong", () => {
    const round = startRound("g1", SOUNDS, { random: zero })!;
    const wrong = round.options.find((o) => o !== round.answer)!;

    expect(round.guess("u1", wrong)).toEqual({ kind: "wrong" });
    expect(round.guess("u1", round.answer)).toEqual({
      kind: "already-guessed",
    });
    expect(round.guess("u2", round.answer)).toEqual({ kind: "win" });
  });

  it("times out: expire() once, and late clicks are over", () => {
    const time = 1000;
    const round = startRound("g1", SOUNDS, { random: zero, now: () => time })!;
    expect(round.expire()).toBe(true);
    expect(round.expire()).toBe(false);
    expect(round.status).toBe("timed-out");
    expect(round.guess("u1", round.answer)).toEqual({ kind: "over" });
  });

  it("treats a click after the deadline as too late", () => {
    let time = 1000;
    const round = startRound("g1", SOUNDS, { random: zero, now: () => time })!;
    time += GUESS.timeoutMs;
    expect(round.guess("u1", round.answer)).toEqual({ kind: "over" });
    expect(startRound("g1", SOUNDS)).not.toBeNull(); // guild is free again
  });

  it("allows only one running round per guild", () => {
    const round = startRound("g1", SOUNDS)!;
    expect(startRound("g1", SOUNDS)).toBeNull();
    expect(startRound("g2", SOUNDS)).not.toBeNull();
    round.expire();
    expect(startRound("g1", SOUNDS)).not.toBeNull();
  });

  it("needs at least 2 sounds", () => {
    expect(startRound("g1", ["a.mp3"])).toBeNull();
    expect(startRound("g1", ["a.mp3", "a.mp3"])).toBeNull();
  });
});

describe("defaultMichiName", () => {
  it("trims to 24 characters and falls back to Michi", () => {
    expect(defaultMichiName("  Alvaro  ")).toBe("Alvaro");
    expect(defaultMichiName("x".repeat(40))).toHaveLength(24);
    expect(defaultMichiName("   ")).toBe("Michi");
    expect(defaultMichiName(undefined)).toBe("Michi");
  });
});

describe("handleGuessButton", () => {
  const click = (customId: string, userId = "u1") =>
    ({
      customId,
      guildId: "g1",
      replied: false,
      deferred: false,
      user: { id: userId, username: "alvaro", globalName: null },
      member: { displayName: "Alvaro" },
      reply: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }) as unknown as ButtonInteraction & {
      reply: jest.Mock;
      update: jest.Mock;
    };

  it("rewards the winner and creates their row if needed", async () => {
    const round = startRound("g1", SOUNDS, { random: zero })!;
    const row = { currency: 5, save: jest.fn() };
    (User.findOrCreate as jest.Mock).mockResolvedValue([row, true]);

    const interaction = click(`guess:${round.id}:${round.answer}`);
    await handleGuessButton(interaction);

    expect(interaction.update).toHaveBeenCalledTimes(1);
    expect(User.findOrCreate).toHaveBeenCalledWith({
      where: { id: "u1" },
      defaults: { id: "u1", michiName: "Alvaro" },
    });
    expect(row.currency).toBe(5 + GUESS.reward);
    expect(row.save).toHaveBeenCalled();
  });

  it("answers a wrong click with an ephemeral Nope", async () => {
    const round = startRound("g1", SOUNDS, { random: zero })!;
    const wrong = round.options.find((o) => o !== round.answer)!;
    const interaction = click(`guess:${round.id}:${wrong}`);
    await handleGuessButton(interaction);
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Nope 🙀" }),
    );
  });

  it("ignores clicks for a round that ended", async () => {
    const round = startRound("g1", SOUNDS)!;
    round.expire();
    const interaction = click(`guess:${round.id}:${round.answer}`);
    await handleGuessButton(interaction);
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "This round is over" }),
    );
    expect(interaction.update).not.toHaveBeenCalled();
  });
});
