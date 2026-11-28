import { assertConfig } from "./config";
import { connectDatabase } from "./db";
import { client } from "./discord/client";
import { startDiscordBot } from "./discord";
import { startApi } from "./api";

/** Application entry point: database → Discord bot → HTTP API. */
const main = async () => {
  assertConfig();
  await connectDatabase();
  await startDiscordBot(client);
  startApi(client);
};

main().catch((error) => {
  console.error("Fatal error during startup:", error);
  process.exit(1);
});
