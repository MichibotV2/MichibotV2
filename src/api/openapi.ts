/**
 * OpenAPI 3 description of the HTTP API, shown as Swagger UI at /docs.
 * Keep it in sync with src/api/types.ts and the files in src/api/routes/.
 */

const error = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
});

const unauthorized = error("Missing or wrong API secret");

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Michibot API",
    version: "0.0.1",
    description:
      "HTTP API of the Michibot Discord bot. It is called only by the dashboard's server. Every route except GET /health needs `Authorization: Bearer <BOT_API_SECRET>`.",
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: { error: { type: "string" } },
        required: ["error"],
      },
      Health: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["ok"] },
          discord: { type: "string", enum: ["ready", "starting"] },
        },
        required: ["status", "discord"],
      },
      VoiceChannel: {
        type: "object",
        properties: { id: { type: "string" }, name: { type: "string" } },
        required: ["id", "name"],
      },
      Guild: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          guildName: { type: "string" },
          voiceChannels: {
            type: "array",
            items: { $ref: "#/components/schemas/VoiceChannel" },
          },
        },
        required: ["guildId", "guildName", "voiceChannels"],
      },
      LeaderboardEntry: {
        type: "object",
        properties: {
          userId: { type: "string" },
          michiName: { type: "string" },
          level: { type: "integer" },
          xp: { type: "integer" },
          currency: { type: "integer" },
          rank: { type: "integer", description: "1 = best" },
        },
        required: ["userId", "michiName", "level", "xp", "currency", "rank"],
      },
      PlayRequest: {
        type: "object",
        properties: {
          userId: {
            type: "string",
            description:
              "Discord ID of the user (must be able to join the channel)",
          },
          channelId: { type: "string" },
          sound: { type: "string", example: "meow.mp3" },
        },
        required: ["userId", "channelId", "sound"],
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: {
        summary: "Health check (public)",
        security: [],
        responses: {
          "200": {
            description: "The API is up",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Health" },
              },
            },
          },
        },
      },
    },
    "/audios": {
      get: {
        summary: "List the playable sounds",
        responses: {
          "200": {
            description: "File names from assets/",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "string" } },
              },
            },
          },
          "401": unauthorized,
          "500": error("Error reading sounds"),
        },
      },
    },
    "/guilds": {
      get: {
        summary: "Raw list of every guild the bot is in (debugging aid)",
        responses: {
          "200": {
            description: "Raw discord.js guild objects",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "object" } },
              },
            },
          },
          "401": unauthorized,
          "503": error("Discord client is not ready"),
        },
      },
    },
    "/guilds/{userId}": {
      get: {
        summary:
          "Guilds shared with a user, with the voice channels they can join",
        parameters: [
          {
            name: "userId",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Discord user ID",
          },
        ],
        responses: {
          "200": {
            description: "Guilds the bot and the user share",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Guild" },
                },
              },
            },
          },
          "401": unauthorized,
          "503": error("Discord client is not ready"),
        },
      },
    },
    "/leaderboard": {
      get: {
        summary: "Top 50 Michis among the members of a guild",
        parameters: [
          {
            name: "guildId",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Discord guild ID (the bot must be in it)",
          },
        ],
        responses: {
          "200": {
            description: "Sorted by level, XP, then coins",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/LeaderboardEntry" },
                },
              },
            },
          },
          "400": error("Missing guildId"),
          "401": unauthorized,
          "404": error("The bot is not in that guild"),
          "503": error("Discord client is not ready"),
        },
      },
    },
    "/play": {
      post: {
        summary: "Join a voice channel, play one sound, then leave",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PlayRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "The sound started playing",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    channelId: { type: "string" },
                    sound: { type: "string" },
                  },
                },
              },
            },
          },
          "400": error("Missing userId or unknown sound"),
          "401": unauthorized,
          "403": error("The user can't join that voice channel"),
          "404": error("Voice channel not found"),
          "503": error("Discord client is not ready"),
        },
      },
    },
  },
};
