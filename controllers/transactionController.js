const { Transaction, Account } = require("../models");
const { v4: uuidv4 } = require("uuid");

exports.deposit = async (req, res) => {
  const { accountId, amount } = req.body;

  try {
    const account = await Account.findByPk(accountId.trim());
    if (!account) return res.status(404).json({ error: "Account not found" });

    account.balance += amount;
    await account.save();

    await Transaction.create({
      type: "deposit",
      amount,
      AccountId: account.id,
      transactionId: uuidv4()
    });

    res.status(200).json(account);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.withdraw = async (req, res) => {
  const { accountId, amount } = req.body;

  try {
    const account = await Account.findByPk(accountId.trim());
    if (!account) return res.status(404).json({ error: "Account not found" });

    if (account.balance < amount) {
      return res.status(400).json({ error: "Insufficient funds" });
    }

    account.balance -= amount;
    await account.save();

    await Transaction.create({
      type: "withdraw",
      amount,
      AccountId: account.id,
      transactionId: uuidv4()
    });

    res.json(account);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.transfer = async (req, res) => {
  const { fromAccountId, toAccountId, amount } = req.body;

  try {
    const from = await Account.findByPk(fromAccountId.trim());
    const to = await Account.findByPk(toAccountId.trim());

    if (!from || !to) {
      return res.status(404).json({ error: "One or both accounts not found" });
    }

    if (from.balance < amount) {
      return res.status(400).json({ error: "Insufficient funds" });
    }

    from.balance -= amount;
    to.balance += amount;

    await from.save();
    await to.save();

    await Transaction.create({
      AccountId: from.id,
      type: "transfer-out",
      amount,
      transactionId: uuidv4()
    });

    await Transaction.create({
      AccountId: to.id,
      type: "transfer-in",
      amount,
      transactionId: uuidv4()
    });

    res.json({ from, to });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
