const express = require("express");
const choresRouter = require("./routes/chores.routes");

const app = express();

app.use(express.json());

app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

app.get("/", (req, res) => {
    res.send("Welcome to the Chore Chart API");
});

app.use("/chores", choresRouter);

app.use((req, res) => {
    res.status(404).json({ success: false, error: "Route not found" });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, error: "Internal server error" });
});

app.listen(3000, () => {
    console.log("Chore Chart API running on http://localhost:3000");
});