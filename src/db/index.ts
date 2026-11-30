import { config } from "../config";
import { sequelize } from "./sequelize";
// Import every model here so sync() knows about it
export { User } from "./models/User";
export { getGuildLeaderboard } from "./leaderboard";

/**
 * Connects to SQLite and creates/updates tables to match the models.
 * There are no migrations: `alter: true` adapts tables in place.
 */
export const connectDatabase = async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  console.log("Database ready:", config.db.storage);
};

export { sequelize };
