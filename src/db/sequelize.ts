import fs from "fs";
import path from "path";
import { Sequelize } from "sequelize";
import { config } from "../config";

// SQLite does not create missing folders
fs.mkdirSync(path.dirname(config.db.storage), { recursive: true });

export const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: config.db.storage,
  logging: false, // set to console.log to see the SQL
});
