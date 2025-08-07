// const fs = require("fs/promises");
// const path = require("path");
// const { sequelize, Customer, Account, Transaction } = require("./models");
// const { v4: uuidv4 } = require("uuid");

// async function importEventsFromNDJSON() {
//   const rawData = await fs.readFile(path.join(__dirname, "events1000.ndjson"), "utf-8");
//   const lines = rawData.split("\n").filter(line => line.trim() !== "");
//   const events = lines.map(line => JSON.parse(line));

//   for (const event of events) {
//     const { event_type, account_id, name, amount } = event;
//     const transactionId = event.transactionId || uuidv4(); // ✅ ensure every event has an ID

//     // Handle Account creation
//     if (event_type === "AccountCreated") {
//       const [customer] = await Customer.findOrCreate({ where: { name } });
//       await Account.findOrCreate({
//         where: { id: account_id },
//         defaults: {
//           CustomerId: customer.id,
//           balance: 0,
//           type: "savings"
//         }
//       });
//       console.log(`Created account ${account_id} for ${name}`);
//     }

//     // Prevent duplicate events
//     const alreadyExists = await Transaction.findOne({ where: { transactionId } });
//     if (alreadyExists) {
//       console.log(`Skipping duplicate event ${transactionId}`);
//       continue;
//     }

//     // Handle Deposit
//     if (event_type === "MoneyDeposited") {
//       const account = await Account.findByPk(account_id);
//       if (!account) {
//         console.warn(`Account ${account_id} not found for deposit`);
//         continue;
//       }

//       account.balance += amount;
//       await account.save();

//       await Transaction.create({
//         type: "deposit",
//         amount: amount,
//         AccountId: account_id,
//         transactionId: transactionId
//       });

//       console.log(`Deposited ₹${amount} into account ${account_id} [${transactionId}]`);
//     }

//     // Handle Withdraw
//     if (event_type === "MoneyWithdrawn") {
//       const account = await Account.findByPk(account_id);
//       if (!account) {
//         console.warn(`Account ${account_id} not found for withdrawal`);
//         continue;
//       }

//       account.balance -= amount;
//       await account.save();

//       await Transaction.create({
//         type: "withdraw",
//         amount: amount,
//         AccountId: account_id,
//         transactionId: transactionId
//       });

//       console.log(`💸 Withdrew ₹${amount} from account ${account_id} [${transactionId}]`);
//     }
//   }

//   console.log("✅ Finished importing events.");
// }

// // Connect DB and run
// sequelize.sync().then(() => {
//   importEventsFromNDJSON().catch((err) => {
//     console.error("❌ Error importing events:", err);
//   });
// });

const client = require('prom-client');
const express = require('express');
const fs = require("fs/promises");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const {
  sequelize,
  User,
  Transaction,
  RejectedTransaction,
  AuditLog
} = require("./models");

// Create a Registry which registers the metrics
const register = new client.Registry();

// Add a default label which is added to all metrics
register.setDefaultLabels({
  app: 'crud-banking-system'
});

// Enable the collection of default metrics
client.collectDefaultMetrics({ register });

// Define custom metrics for CRUD system comparison
const processedEvents = new client.Counter({
  name: 'processed_events_total',
  help: 'Total number of processed events from NDJSON file',
  registers: [register]
});

const eventsByType = new client.Counter({
  name: 'processed_events_by_type_total',
  help: 'Total processed events by event type',
  labelNames: ['event_type'],
  registers: [register]
});

const eventProcessingTime = new client.Histogram({
  name: 'event_processing_duration_seconds',
  help: 'Time taken to process each event',
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register]
});

const eventsReceived = new client.Counter({
  name: 'events_received_total',
  help: 'Number of events received from NDJSON file',
  registers: [register]
});

const eventsOutput = new client.Counter({
  name: 'events_output_total',
  help: 'Number of events successfully output to database',
  labelNames: ['type', 'status'],
  registers: [register]
});

const failureCount = new client.Counter({
  name: 'failures_total',
  help: 'Total number of failed event processing attempts',
  labelNames: ['event_type', 'error_type'],
  registers: [register]
});

const dbOperationTime = new client.Histogram({
  name: 'db_operation_duration_seconds',
  help: 'Time taken for database operations (equivalent to checkpoint_delay)',
  labelNames: ['operation_type'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register]
});

const throughputGauge = new client.Gauge({
  name: 'process_rate',
  help: 'Current processing rate (events per second)',
  registers: [register]
});

const processLatencyGauge = new client.Gauge({
  name: 'process_latency_avg',
  help: 'Average processing latency in seconds',
  registers: [register]
});

const commitLatencyGauge = new client.Gauge({
  name: 'commit_latency_avg', 
  help: 'Average database commit latency in seconds',
  registers: [register]
});

// Tracking variables for calculations
let totalProcessingTime = 0;
let totalCommitTime = 0;
let eventCount = 0;
let startTime = Date.now();

async function importEventsFromNDJSON() {
  const importStartTime = Date.now();
  
  try {
    const rawData = await fs.readFile(path.join(__dirname, "events10000.ndjson"), "utf-8");
    const lines = rawData.split("\n").filter(line => line.trim() !== "");
    const events = lines.map(line => JSON.parse(line));

    console.log(`📊 Processing ${events.length} events...`);
    eventsReceived.inc(events.length);

    for (const event of events) {
      const eventStartTime = Date.now();
      const processingTimer = eventProcessingTime.startTimer();
      
      try {
        const { event_id, account_id, name, event_type, amount, transaction_id, timestamp } = event;

        // Log all events to AuditLog for tracking
        const auditTimer = dbOperationTime.startTimer({ operation_type: 'audit_log' });
        try {
          await AuditLog.create({
            event_id,
            event_type,
            account_id,
            raw_event: event,
            created_at: new Date(timestamp)
          });
          auditTimer();
          eventsOutput.labels('audit_log', 'success').inc();
        } catch (auditErr) {
          auditTimer();
          console.error(`❌ Failed to log audit entry for event ${event_id}:`, auditErr.message);
          failureCount.labels(event_type, 'audit_log_error').inc();
          eventsOutput.labels('audit_log', 'failed').inc();
        }

        switch (event_type) {
          case "AccountCreated":
            const createTimer = dbOperationTime.startTimer({ operation_type: 'account_creation' });
            try {
              await User.create({
                account_id,
                name,
                balance: amount || 0,
                created_at: new Date(timestamp),
                event_id,
                last_update: new Date(timestamp)
              });
              createTimer();
              console.log(`✅ Account created: ${name} (${account_id})`);
              eventsOutput.labels('account_creation', 'success').inc();
            } catch (err) {
              createTimer();
              if (err.name === 'SequelizeUniqueConstraintError') {
                console.warn(`⚠️ Account ${account_id} already exists, skipping...`);
                eventsOutput.labels('account_creation', 'duplicate').inc();
              } else {
                console.error(`❌ Failed to create account ${account_id}:`, err.message);
                failureCount.labels(event_type, 'creation_error').inc();
                eventsOutput.labels('account_creation', 'failed').inc();
              }
            }
            break;

          case "MoneyDeposited":
            if (!transaction_id) {
              console.warn(`⚠️ Missing transaction_id for deposit event: account=${account_id}`);
              failureCount.labels(event_type, 'missing_transaction_id').inc();
              continue;
            }

            const depositTimer = dbOperationTime.startTimer({ operation_type: 'deposit' });
            try {
              const account = await User.findByPk(account_id);
              if (!account) {
                console.warn(`⚠️ No account found for deposit: account=${account_id}`);
                failureCount.labels(event_type, 'account_not_found').inc();
                depositTimer();
                continue;
              }

              // Check if transaction already exists to prevent duplicates
              const existingTransaction = await Transaction.findOne({
                where: { transactionId: transaction_id }
              });

              if (existingTransaction) {
                console.warn(`⚠️ Transaction ${transaction_id} already processed, skipping...`);
                eventsOutput.labels('deposit', 'duplicate').inc();
                depositTimer();
                continue;
              }

              await Transaction.create({
                transactionId: transaction_id,
                account_id,
                transaction_type: "deposit",  // ✅ This is correct now with updated model
                amount,
                timestamp: new Date(timestamp),
              });

              account.balance += amount;
              account.last_update = new Date(timestamp);
              await account.save();
              depositTimer();

              console.log(`💰 Deposit processed: $${amount} to account ${account_id} (New balance: $${account.balance})`);
              eventsOutput.labels('deposit', 'success').inc();
            } catch (err) {
              depositTimer();
              console.error(`❌ Failed to process deposit for account ${account_id}:`, err.message);
              failureCount.labels(event_type, 'processing_error').inc();
              eventsOutput.labels('deposit', 'failed').inc();
            }
            break;

          case "MoneyWithdrawn":
            if (!transaction_id) {
              console.warn(`⚠️ Missing transaction_id for withdrawal event: account=${account_id}`);
              failureCount.labels(event_type, 'missing_transaction_id').inc();
              continue;
            }

            const withdrawalTimer = dbOperationTime.startTimer({ operation_type: 'withdrawal' });
            try {
              const account = await User.findByPk(account_id);
              if (!account) {
                console.warn(`⚠️ No account found for withdrawal: account=${account_id}`);
                failureCount.labels(event_type, 'account_not_found').inc();
                withdrawalTimer();
                continue;
              }

              // Check if transaction already exists to prevent duplicates
              const existingTransaction = await Transaction.findOne({
                where: { transactionId: transaction_id }
              });

              if (existingTransaction) {
                console.warn(`⚠️ Transaction ${transaction_id} already processed, skipping...`);
                eventsOutput.labels('withdrawal', 'duplicate').inc();
                withdrawalTimer();
                continue;
              }

              if (account.balance >= amount) {
                await Transaction.create({
                  transactionId: transaction_id,
                  account_id,
                  transaction_type: "withdrawal",  // ✅ This is correct now with updated model
                  amount,
                  timestamp: new Date(timestamp),
                });
                account.balance -= amount;
                account.last_update = new Date(timestamp);
                await account.save();
                withdrawalTimer();

                console.log(`💸 Withdrawal processed: $${amount} from account ${account_id} (New balance: $${account.balance})`);
                eventsOutput.labels('withdrawal', 'success').inc();
              } else {
                const rejectedTimer = dbOperationTime.startTimer({ operation_type: 'rejected_transaction' });
                await RejectedTransaction.create({
                  transaction_id,  // ✅ This matches your RejectedTransaction model
                  account_id,
                  transaction_type: "withdrawal",  // ✅ This matches your RejectedTransaction model
                  amount,
                  timestamp: new Date(timestamp),
                  state: "rejected"
                });
                rejectedTimer();
                withdrawalTimer();

                console.info(`🚫 Withdrawal rejected for account ${account_id}: Insufficient balance (Available: $${account.balance}, Requested: $${amount})`);
                eventsOutput.labels('withdrawal', 'rejected').inc();
              }
            } catch (err) {
              withdrawalTimer();
              console.error(`❌ Failed to process withdrawal for account ${account_id}:`, err.message);
              failureCount.labels(event_type, 'processing_error').inc();
              eventsOutput.labels('withdrawal', 'failed').inc();
            }
            break;

          default:
            console.warn(`⚠️ Unknown event_type: ${event_type} (event_id=${event_id})`);
            failureCount.labels(event_type, 'unknown_event_type').inc();
        }

        // Update metrics
        const eventEndTime = Date.now();
        const eventProcessingDuration = (eventEndTime - eventStartTime) / 1000;
        
        processedEvents.inc();
        eventsByType.labels(event_type).inc();
        processingTimer();
        
        // Track for average calculations
        totalProcessingTime += eventProcessingDuration;
        eventCount++;
        
        // Update gauges every 100 events
        if (eventCount % 100 === 0) {
          const currentTime = Date.now();
          const elapsedSeconds = (currentTime - startTime) / 1000;
          const currentThroughput = eventCount / elapsedSeconds;
          const avgProcessingLatency = totalProcessingTime / eventCount;
          
          throughputGauge.set(currentThroughput);
          processLatencyGauge.set(avgProcessingLatency);
        }

      } catch (err) {
        processingTimer();
        console.error(`❌ Error processing event:`, err.message);
        failureCount.labels('unknown', 'general_error').inc();
      }
    }

    // Final metrics update
    const importEndTime = Date.now();
    const totalImportTime = (importEndTime - importStartTime) / 1000;
    const finalThroughput = events.length / totalImportTime;
    const avgProcessingLatency = totalProcessingTime / eventCount;
    
    throughputGauge.set(finalThroughput);
    processLatencyGauge.set(avgProcessingLatency);
    commitLatencyGauge.set(totalCommitTime / eventCount);

    console.log("🎉 Event processing completed!");
    console.log(`📈 Final Metrics:`);
    console.log(`   - Total events processed: ${eventCount}`);
    console.log(`   - Total time: ${totalImportTime.toFixed(2)}s`);
    console.log(`   - Throughput: ${finalThroughput.toFixed(2)} events/sec`);
    console.log(`   - Avg processing latency: ${avgProcessingLatency.toFixed(4)}s`);

  } catch (err) {
    console.error("❌ Error reading or processing events file:", err);
    failureCount.labels('file_processing', 'file_read_error').inc();
  }
}

// Initialize database and import events
async function init() {
  try {
    await sequelize.sync({ alter: true });
    console.log("🔄 Database synchronized");
    await importEventsFromNDJSON();
  } catch (err) {
    console.error("❌ Error initializing:", err);
  }
}

// Prometheus metrics endpoint
const app = express();
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (ex) {
    res.status(500).end(ex);
  }
});

const port = process.env.METRICS_PORT || 9091;
app.listen(port, () => {
  console.log(`📊 Prometheus metrics server running on port ${port}`);
  console.log(`📊 Metrics available at: http://localhost:${port}/metrics`);
});

// Start the application
init();

module.exports = {
  register,
  processedEvents,
  eventsByType,
  eventProcessingTime,
  eventsReceived,
  eventsOutput,
  failureCount,
  dbOperationTime,
  throughputGauge,
  processLatencyGauge,
  commitLatencyGauge
};