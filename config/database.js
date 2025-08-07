const { Sequelize } = require("sequelize");

const sequelize = new Sequelize("banking_system", "postgres", "1234", {
  host: "localhost",
  dialect: "postgres"
});

module.exports = sequelize;
