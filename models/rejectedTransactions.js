// RejectedTransaction.js
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const RejectedTransaction = sequelize.define("RejectedTransaction", {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  transaction_id: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true
  },
  account_id: {
    type: DataTypes.UUID,
    allowNull: false
  },
  transaction_type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  amount: {
    type: DataTypes.FLOAT,
    allowNull: false
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false
  },
  state: {
    type: DataTypes.STRING,
    defaultValue: 'rejected'
  }
});

module.exports = RejectedTransaction;