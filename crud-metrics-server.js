// crud-metrics-server.js

const express = require("express");
const client = require("prom-client");
const { performance } = require("perf_hooks");

const app = express();
const register = new client.Registry();
client.collectDefaultMetrics({ register });

const port = 9200; // Different from metrics-server.js

// Define CRUD performance metrics
const crudOpsTotal = new client.Counter({
  name: 'crud_operations_total',
  help: 'Total CRUD operations processed',
  labelNames: ['operation']
});

const crudLatency = new client.Histogram({
  name: 'crud_operation_latency_seconds',
  help: 'Latency for CRUD operations',
  labelNames: ['operation'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2] // seconds
});

const crudFailures = new client.Counter({
  name: 'crud_failures_total',
  help: 'Number of failed CRUD operations',
  labelNames: ['operation']
});

const dbCommitTime = new client.Histogram({
  name: 'crud_db_commit_duration_seconds',
  help: 'Simulated commit latency (e.g., disk flush)',
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5]
});

// Register the metrics
register.registerMetric(crudOpsTotal);
register.registerMetric(crudLatency);
register.registerMetric(crudFailures);
register.registerMetric(dbCommitTime);

// Simulate CRUD operation metrics every few seconds
const simulateCrudOp = async (operation) => {
  const start = performance.now();
  crudOpsTotal.labels(operation).inc();

  try {
    // Simulate DB commit time
    const commitStart = performance.now();
    await new Promise(resolve => setTimeout(resolve, Math.random() * 100)); // 0-100ms
    const commitTime = (performance.now() - commitStart) / 1000;
    dbCommitTime.observe(commitTime);

    const totalTime = (performance.now() - start) / 1000;
    crudLatency.labels(operation).observe(totalTime);
  } catch (err) {
    crudFailures.labels(operation).inc();
  }
};

// Trigger simulation every 5s
setInterval(() => {
  simulateCrudOp("create");
  simulateCrudOp("read");
  simulateCrudOp("update");
  simulateCrudOp("delete");
}, 5000);

// Expose metrics
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.listen(port, () => {
  console.log(`🧪 CRUD metrics server running at http://localhost:${port}/metrics`);
});
