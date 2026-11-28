import { Client } from "discord.js";
import { config } from "../config";
import { createApp } from "./app";

/** Starts the HTTP API used by the dashboard's server. */
export const startApi = (client: Client) => {
  const { port, secret } = config.api;
  return createApp(client, { apiSecret: secret }).listen(port, () =>
    console.log(`API listening on http://localhost:${port}`),
  );
};
