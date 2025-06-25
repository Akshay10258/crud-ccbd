const { Account, Customer } = require("../models");

exports.createAccount = async (req, res) => {
  const { customerId, type } = req.body;
  const account = await Account.create({ CustomerId: customerId, type });
  res.json(account);
};

exports.getAccounts = async (req, res) => {
  const accounts = await Account.findAll({ include: Customer });
  res.json(accounts);
};
