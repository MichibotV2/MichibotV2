import { ChannelType, Client, Collection } from "discord.js";
import request from "supertest";
import { createApp } from "../src/api/app";
import { getGuildLeaderboard } from "../src/db";
import { connectToChannel, playSound } from "../src/voice";

// Don't touch real voice connections in tests
jest.mock("../src/voice/connection", () => ({
  connectToChannel: jest.fn(() => ({ fake: "connection" })),
}));
jest.mock("../src/db", () => ({ getGuildLeaderboard: jest.fn() }));
jest.mock("../src/voice/player", () => ({ playSound: jest.fn() }));

const SECRET = "test-secret";
const AUTH = { Authorization: `Bearer ${SECRET}` };
const VOICE_CHANNEL_ID = "vc-1";
const MEMBER_ID = "user-1";
const NO_ACCESS_MEMBER_ID = "user-no-access";

/** A minimal stand-in for the discord.js client: only what the API uses. */
const fakeClient = ({ ready = true } = {}) => {
  const members: Record<string, { id: string }> = {
    [MEMBER_ID]: { id: MEMBER_ID },
    [NO_ACCESS_MEMBER_ID]: { id: NO_ACCESS_MEMBER_ID },
  };
  const guild = {
    id: "guild-1",
    name: "Michi Server",
    members: {
      fetch: async (id: string) => {
        if (members[id]) return members[id];
        throw new Error("Unknown member");
      },
    },
    channels: { cache: new Collection<string, unknown>() },
  };
  // The voice channel is visible to everyone except NO_ACCESS_MEMBER_ID
  const voiceChannel = {
    id: VOICE_CHANNEL_ID,
    name: "General",
    type: ChannelType.GuildVoice,
    guild,
    permissionsFor: (member: { id: string }) => ({
      has: () => member.id !== NO_ACCESS_MEMBER_ID,
    }),
  };
  const textChannel = {
    id: "text-1",
    name: "chat",
    type: ChannelType.GuildText,
    guild,
    permissionsFor: () => ({ has: () => true }),
  };
  guild.channels.cache.set(voiceChannel.id, voiceChannel);
  guild.channels.cache.set(textChannel.id, textChannel);

  return {
    isReady: () => ready,
    guilds: { cache: new Collection([[guild.id, guild]]) },
    channels: { cache: new Collection([[voiceChannel.id, voiceChannel]]) },
  } as unknown as Client;
};

const appFor = (client = fakeClient()) =>
  createApp(client, { apiSecret: SECRET });

describe("HTTP API", () => {
  describe("authentication", () => {
    it("GET /health is public and reports Discord status", async () => {
      const res = await request(appFor(fakeClient({ ready: false }))).get(
        "/health",
      );
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok", discord: "starting" });
    });

    it.each([
      ["no header", {}],
      ["a wrong secret", { Authorization: "Bearer nope" }],
      ["a non-Bearer header", { Authorization: SECRET }],
    ])("rejects requests with %s (401)", async (_label, headers) => {
      const res = await request(appFor()).get("/audios").set(headers);
      expect(res.status).toBe(401);
    });

    it("rejects everything when no secret is configured", async () => {
      const app = createApp(fakeClient(), { apiSecret: "" });
      const res = await request(app).get("/audios").set(AUTH);
      expect(res.status).toBe(401);
    });
  });

  it("GET /audios lists the sound files in assets/", async () => {
    const res = await request(appFor()).get("/audios").set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body).toContain("meow.mp3");
  });

  it("responds 503 while the bot is not logged in", async () => {
    const app = appFor(fakeClient({ ready: false }));
    expect((await request(app).get("/guilds/user-1").set(AUTH)).status).toBe(
      503,
    );
    expect((await request(app).post("/play").set(AUTH).send({})).status).toBe(
      503,
    );
  });

  describe("GET /guilds/:userId", () => {
    it("returns shared guilds with only voice channels", async () => {
      const res = await request(appFor()).get(`/guilds/${MEMBER_ID}`).set(AUTH);
      expect(res.status).toBe(200);
      expect(res.body).toEqual([
        {
          guildId: "guild-1",
          guildName: "Michi Server",
          voiceChannels: [{ id: VOICE_CHANNEL_ID, name: "General" }],
        },
      ]);
    });

    it("returns an empty list for a user the bot doesn't share a guild with", async () => {
      const res = await request(appFor()).get("/guilds/stranger").set(AUTH);
      expect(res.body).toEqual([]);
    });
  });

  describe("POST /play", () => {
    const play = (body: object) =>
      request(appFor()).post("/play").set(AUTH).send(body);

    it("plays a known sound in a voice channel and disconnects after", async () => {
      const res = await play({
        userId: MEMBER_ID,
        channelId: VOICE_CHANNEL_ID,
        sound: "meow.mp3",
      });

      expect(res.status).toBe(200);
      expect(connectToChannel).toHaveBeenCalledTimes(1);
      expect(playSound).toHaveBeenCalledWith(
        { fake: "connection" },
        "meow.mp3",
        { disconnectAfter: true },
      );
    });

    it("requires userId (400)", async () => {
      const res = await play({
        channelId: VOICE_CHANNEL_ID,
        sound: "meow.mp3",
      });
      expect(res.status).toBe(400);
    });

    it.each(["../../.env", "not-a-sound.mp3", undefined])(
      "rejects unknown sound %p (400)",
      async (sound) => {
        const res = await play({
          userId: MEMBER_ID,
          channelId: VOICE_CHANNEL_ID,
          sound,
        });
        expect(res.status).toBe(400);
        expect(playSound).not.toHaveBeenCalled();
      },
    );

    it("responds 404 for a channel that isn't a known voice channel", async () => {
      const res = await play({
        userId: MEMBER_ID,
        channelId: "nope",
        sound: "meow.mp3",
      });
      expect(res.status).toBe(404);
    });

    it.each([
      ["can't see or join the channel", NO_ACCESS_MEMBER_ID],
      ["isn't in the guild", "stranger"],
    ])("responds 403 when the user %s", async (_label, userId) => {
      const res = await play({
        userId,
        channelId: VOICE_CHANNEL_ID,
        sound: "meow.mp3",
      });
      expect(res.status).toBe(403);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("GET /docs", () => {
    it("requires the API key", async () => {
      const res = await request(
        createApp(fakeClient(), { apiSecret: SECRET }),
      ).get("/docs/");
      expect(res.status).toBe(401);
    });

    it("serves Swagger UI with the key", async () => {
      const res = await request(createApp(fakeClient(), { apiSecret: SECRET }))
        .get("/docs/")
        .set(AUTH);
      expect(res.status).toBe(200);
      expect(res.text).toContain("swagger-ui");
    });
  });

  describe("GET /leaderboard", () => {
    const entry = {
      userId: MEMBER_ID,
      michiName: "Mochi",
      level: 3,
      xp: 10,
      currency: 5,
      rank: 1,
    };

    it("needs the secret (401)", async () => {
      const res = await request(appFor()).get("/leaderboard?guildId=guild-1");
      expect(res.status).toBe(401);
    });

    it("returns 503 when Discord is not ready", async () => {
      const res = await request(appFor(fakeClient({ ready: false })))
        .get("/leaderboard?guildId=guild-1")
        .set(AUTH);
      expect(res.status).toBe(503);
    });

    it("returns 400 without guildId", async () => {
      const res = await request(appFor()).get("/leaderboard").set(AUTH);
      expect(res.status).toBe(400);
    });

    it("returns 404 for a guild the bot is not in", async () => {
      const res = await request(appFor())
        .get("/leaderboard?guildId=other")
        .set(AUTH);
      expect(res.status).toBe(404);
      expect(getGuildLeaderboard).not.toHaveBeenCalled();
    });

    it("ranks that guild's members only, capped at 50", async () => {
      const many = Array.from({ length: 60 }, (_, i) => ({
        ...entry,
        userId: `u${i}`,
        rank: i + 1,
      }));
      jest.mocked(getGuildLeaderboard).mockResolvedValue(many);
      const res = await request(appFor())
        .get("/leaderboard?guildId=guild-1")
        .set(AUTH);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(50);
      expect(res.body[0]).toEqual({ ...entry, userId: "u0" });
      expect(jest.mocked(getGuildLeaderboard).mock.calls[0][0]).toMatchObject({
        id: "guild-1",
      });
    });
  });
});
