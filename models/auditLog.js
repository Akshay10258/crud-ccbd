// AuditLog.js
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditLog = sequelize.define("AuditLog", {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  event_id: {
    type: DataTypes.UUID,
    allowNull: true  // Allow null in case of parsing issues
  },
  event_type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  account_id: {
    type: DataTypes.UUID,
    allowNull: false
  },
  raw_event: {
    type: DataTypes.JSONB,
    allowNull: false
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
});

module.exports = AuditLog;