const { Customer } = require("../models");

exports.createCustomer = async (req, res) => {
  const customer = await Customer.create(req.body);
  res.json(customer);
};

exports.getCustomers = async (req, res) => {
  const customers = await Customer.findAll();
  res.json(customers);
};
