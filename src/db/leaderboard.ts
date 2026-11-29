import { Guild } from "discord.js";
import { RankableMichi, RankedMichi, rankMichis } from "../game";
import { User } from "./models/User";

/** Discord accepts at most 100 user ids per member fetch. */
const FETCH_BATCH_SIZE = 100;

/**
 * Every Michi whose owner is a member of the guild, ranked.
 * Users who left the guild (or can't be found) are skipped.
 */
export const getGuildLeaderboard = async (
  guild: Guild,
): Promise<RankedMichi[]> => {
  const users = await User.findAll();
  const members: RankableMichi[] = [];
  const entries: RankableMichi[] = users.map((user) => ({
    userId: user.id,
    michiName: user.michiName,
    level: user.level,
    xp: user.xp,
    currency: user.currency,
  }));

  for (let i = 0; i < entries.length; i += FETCH_BATCH_SIZE) {
    const batch = entries.slice(i, i + FETCH_BATCH_SIZE);
    const found = await guild.members.fetch({
      user: batch.map((entry) => entry.userId),
    });
    members.push(...batch.filter((entry) => found.has(entry.userId)));
  }

  return rankMichis(members);
};
