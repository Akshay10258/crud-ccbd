const express = require("express");
const path = require("path"); // ✅ Add this
const bodyParser = require("body-parser");
const { sequelize } = require("./models");

const customerRoutes = require("./routes/customerRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transactionRoutes = require("./routes/transactionRoutes");

const app = express();
app.use(bodyParser.json());

// ✅ Serve static files from the 'public' folder
app.use(express.static(path.join(__dirname, "public")));

// ✅ Optional: Route /ui to the HTML page
app.get("/ui", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// API routes
app.use("/customers", customerRoutes);
app.use("/accounts", accountRoutes);
app.use("/transactions", transactionRoutes);

const PORT = process.env.PORT || 3000;

sequelize.sync({ force: true }).then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});
