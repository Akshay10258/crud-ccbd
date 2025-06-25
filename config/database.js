const { Sequelize } = require("sequelize");

const sequelize = new Sequelize("banking_system", "postgres", "akshaya", {
  host: "localhost",
  dialect: "postgres"
});

module.exports = sequelize;
