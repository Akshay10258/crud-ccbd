const fs = require("fs/promises");
const path = require("path");
const { sequelize, Customer, Account, Transaction } = require("./models");
const { v4: uuidv4 } = require("uuid");

async function importEventsFromNDJSON() {
  const rawData = await fs.readFile(path.join(__dirname, "events1000.ndjson"), "utf-8");
  const lines = rawData.split("\n").filter(line => line.trim() !== "");
  const events = lines.map(line => JSON.parse(line));

  for (const event of events) {
    const { event_type, account_id, name, amount } = event;
    const transactionId = event.transactionId || uuidv4(); // ✅ ensure every event has an ID

    // Handle Account creation
    if (event_type === "AccountCreated") {
      const [customer] = await Customer.findOrCreate({ where: { name } });
      await Account.findOrCreate({
        where: { id: account_id },
        defaults: {
          CustomerId: customer.id,
          balance: 0,
          type: "savings"
        }
      });
      console.log(`✅ Created account ${account_id} for ${name}`);
    }

    // Prevent duplicate events
    const alreadyExists = await Transaction.findOne({ where: { transactionId } });
    if (alreadyExists) {
      console.log(`⚠️ Skipping duplicate event ${transactionId}`);
      continue;
    }

    // Handle Deposit
    if (event_type === "MoneyDeposited") {
      const account = await Account.findByPk(account_id);
      if (!account) {
        console.warn(`❌ Account ${account_id} not found for deposit`);
        continue;
      }

      account.balance += amount;
      await account.save();

      await Transaction.create({
        type: "deposit",
        amount: amount,
        AccountId: account_id,
        transactionId: transactionId
      });

      console.log(`💰 Deposited ₹${amount} into account ${account_id} [${transactionId}]`);
    }

    // Handle Withdraw
    if (event_type === "MoneyWithdrawn") {
      const account = await Account.findByPk(account_id);
      if (!account) {
        console.warn(`❌ Account ${account_id} not found for withdrawal`);
        continue;
      }

      account.balance -= amount;
      await account.save();

      await Transaction.create({
        type: "withdraw",
        amount: amount,
        AccountId: account_id,
        transactionId: transactionId
      });

      console.log(`💸 Withdrew ₹${amount} from account ${account_id} [${transactionId}]`);
    }
  }

  console.log("✅ Finished importing events.");
}

// Connect DB and run
sequelize.sync().then(() => {
  importEventsFromNDJSON().catch((err) => {
    console.error("❌ Error importing events:", err);
  });
});
