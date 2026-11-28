import path from "path";

// Load .env from the working directory if it exists (Node's built-in loader).
// Variables already set in the environment (e.g. by Docker) take precedence.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment
}

/**
 * All configuration lives here. Read settings from `config`, never from
 * `process.env` directly, so every setting is documented in one place.
 */
export const config = {
  discord: {
    /** Bot token (Discord developer portal → Bot) */
    token: process.env.TOKEN ?? "",
    /** Application ID (Discord developer portal → General Information) */
    clientId: process.env.CLIENT_ID ?? "",
    /** Optional: register commands only in this guild, instantly (for development) */
    devGuildId: process.env.DEV_GUILD_ID || undefined,
  },
  api: {
    port: Number(process.env.API_PORT ?? 8081),
    /**
     * Shared secret the dashboard's server sends as `Authorization: Bearer <secret>`.
     * Must be the same value as BOT_API_SECRET in the dashboard.
     */
    secret: process.env.BOT_API_SECRET ?? "",
  },
  db: {
    /** SQLite file, relative to the working directory */
    storage: path.resolve(process.env.DB_STORAGE ?? "./data/michibot.sqlite"),
  },
  sounds: {
    /** Folder with the playable audio files (repo root /assets) */
    dir: path.resolve(__dirname, "..", "assets"),
    extensions: [".mp3", ".wav", ".ogg"],
    userJoined: "meow.mp3",
    userLeft: "sad-meow.mp3",
    inactivity: "darkusmeow2.mp3",
  },
  inactivity: {
    /** A user silent for this long in a /join channel gets meowed at */
    timeoutMs: 90_000,
    checkIntervalMs: 5_000,
  },
};

/** Fails fast with a clear message when required settings are missing. */
export const assertConfig = () => {
  const missing = [
    ["TOKEN", config.discord.token],
    ["CLIENT_ID", config.discord.clientId],
    ["BOT_API_SECRET", config.api.secret],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. Copy .env.example to .env and fill them in.`,
    );
  }
};
