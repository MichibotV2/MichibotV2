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
  },
  {
    sequelize,
    modelName: "User",
  },
);
