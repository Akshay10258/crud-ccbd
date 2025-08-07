// metrics-server.js

const express = require("express");
const client = require("prom-client");
const register = client.register;

const app = express();
const port = 9100; // Can be anything, Prometheus scrapes from here

// Define contrast metrics (compare event-sourced and CRUD state counts)
const contrastMetric = new client.Gauge({
  name: "db_state_contrast_difference",
  help: "Difference between event-sourced state and CRUD state (account count)",
});

const lastCheckTimestamp = new client.Gauge({
  name: "db_state_contrast_last_checked",
  help: "Last time the contrast check was performed (Unix timestamp)",
});

const mismatchAccountIds = new client.Gauge({
  name: "db_state_contrast_mismatch_accounts",
  help: "Number of accounts with mismatching balances",
});

// Set up metrics collection job
async function collectContrastMetrics() {
  const { Sequelize } = require("sequelize");
  const sequelize = new Sequelize("postgres://postgres:postgres@localhost:5432/bank");

  try {
    const [crudResult] = await sequelize.query("SELECT COUNT(*) FROM accounts");
    const [esResult] = await sequelize.query("SELECT COUNT(*) FROM materialized_view");

    const crudCount = parseInt(crudResult[0].count);
    const esCount = parseInt(esResult[0].count);

    contrastMetric.set(crudCount - esCount);

    const [mismatches] = await sequelize.query(`
      SELECT a.account_id
      FROM accounts a
      INNER JOIN materialized_view mv ON a.account_id = mv.account_id
      WHERE a.balance != mv.balance
    `);

    mismatchAccountIds.set(mismatches.length);
    lastCheckTimestamp.set(Date.now());

    console.log(`[✔] Metrics updated: Δ=${crudCount - esCount}, mismatches=${mismatches.length}`);
  } catch (error) {
    console.error("❌ Error collecting contrast metrics:", error.message);
  }
}

// Update every 10 seconds
setInterval(collectContrastMetrics, 10000);

// Expose the /metrics endpoint
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.listen(port, () => {
  console.log(`📈 Prometheus metrics server running at http://localhost:${port}/metrics`);
});
