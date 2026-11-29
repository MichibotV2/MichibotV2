/**
 * Response shapes of the HTTP API.
 * The dashboard has a copy of these in michibot-dashboard/src/types/api.ts:
 * keep both in sync.
 */

export interface VoiceChannelDto {
  id: string;
  name: string;
}

/** GET /guilds/:userId */
export interface GuildDto {
  guildId: string;
  guildName: string;
  voiceChannels: VoiceChannelDto[];
}

/** POST /play request body */
export interface PlayRequest {
  /** Discord ID of the signed-in user (must be able to join the channel) */
  userId: string;
  channelId: string;
  sound: string;
}

/** GET /health (the only route that needs no secret) */
export interface HealthDto {
  status: "ok";
  discord: "ready" | "starting";
}

/** GET /leaderboard?guildId=<id>: top Michis among the guild's members */
export interface LeaderboardEntryDto {
  userId: string;
  michiName: string;
  level: number;
  xp: number;
  currency: number;
  /** 1 = best; always distinct (ties are broken by user id) */
  rank: number;
}
