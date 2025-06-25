const sequelize = require("../config/database");
const Customer = require("./customer");
const Account = require("./account");
const Transaction = require("./transaction");

Customer.hasMany(Account);
Account.belongsTo(Customer);

Account.hasMany(Transaction);
Transaction.belongsTo(Account);

module.exports = {
  sequelize,
  Customer,
  Account,
  Transaction
};
