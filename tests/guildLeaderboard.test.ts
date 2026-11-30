import { Guild } from "discord.js";
import { getGuildLeaderboard } from "../src/db/leaderboard";
import { User } from "../src/db/models/User";

jest.mock("../src/db/models/User", () => ({ User: { findAll: jest.fn() } }));

const row = (id: string, level: number) => ({
  id,
  michiName: `M${id}`,
  level,
  xp: 0,
  currency: 0,
});

describe("getGuildLeaderboard", () => {
  it("skips users who are not members and fetches in batches of 100", async () => {
    const rows = Array.from({ length: 150 }, (_, i) => row(`u${i}`, 1));
    rows.push(row("left", 99));
    jest.mocked(User.findAll).mockResolvedValue(rows as never);

    const fetch = jest.fn(async ({ user }: { user: string[] }) => {
      return new Map(user.filter((id) => id !== "left").map((id) => [id, {}]));
    });
    const guild = { members: { fetch } } as unknown as Guild;

    const ranked = await getGuildLeaderboard(guild);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0].user).toHaveLength(100);
    expect(ranked).toHaveLength(150);
    expect(ranked.find((e) => e.userId === "left")).toBeUndefined();
    expect(ranked[0].rank).toBe(1);
  });
});
