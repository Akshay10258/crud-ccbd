
// Transaction.js - FIXED
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Transaction = sequelize.define("Transaction", {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  transactionId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true // ✅ ensures no duplicate events
  },
  account_id: {  // ✅ MISSING - your code uses this
    type: DataTypes.UUID,
    allowNull: false
  },
  transaction_type: {  // ✅ MISSING - your code uses this (not 'type')
    type: DataTypes.ENUM("deposit", "withdrawal"),  // ✅ Add "withdrawal"
    allowNull: false
  },
  amount: {
    type: DataTypes.FLOAT,
    allowNull: false
  },
  timestamp: {  // ✅ MISSING - your code uses this
    type: DataTypes.DATE,
    allowNull: false
  }
});

module.exports = Transaction;