const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Account = sequelize.define("Account", {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  type: DataTypes.STRING,
  balance: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  }
});

module.exports = Account;
