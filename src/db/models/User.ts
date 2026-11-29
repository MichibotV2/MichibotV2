import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from "sequelize";
import { sequelize } from "../sequelize";

/**
 * A Discord user's Michi profile.
 * Attributes use `declare` (not class fields) so they don't shadow Sequelize's getters.
 */
export class User extends Model<
  InferAttributes<User>,
  InferCreationAttributes<User>
> {
  /** Discord user ID */
  declare id: string;
  declare michiName: string;
  declare currency: CreationOptional<number>;
  declare level: CreationOptional<number>;
  /** 0-100, higher is better. Value at `lastFedAt`; decay is computed on read. */
  declare fullness: CreationOptional<number>;
  /** 0-100, higher is better. Value at `lastPetAt`; decay is computed on read. */
  declare happiness: CreationOptional<number>;
  /** Total XP; the level is derived from it. */
  declare xp: CreationOptional<number>;
  declare lastFedAt: CreationOptional<Date | null>;
  declare lastPetAt: CreationOptional<Date | null>;
}

User.init(
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    michiName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    currency: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    level: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    fullness: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 80,
    },
    happiness: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 80,
    },
    xp: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    lastFedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    lastPetAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: "User",
  },
);
