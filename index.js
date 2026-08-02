const path = require("path");
const express = require("express");
const mongoose = require("mongoose");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const Feedback = mongoose.models.Feedback ||
  mongoose.model("Feedback", new mongoose.Schema({
    answers: { type: Map, of: mongoose.Schema.Types.Mixed },   // question -> 1..10 or a choice label
    secondDate: Boolean,
    note: String,
    createdAt: { type: Date, default: Date.now },
  }));

// ponytail: cache the connection across serverless invocations so we don't reconnect per request
let conn = null;
async function db() {
  if (!conn) conn = mongoose.connect(process.env.MONGODB_URI).catch(e => { conn = null; throw e; });
  return conn;
}

app.post("/api/submit", async (req, res) => {
  try {
    await db();
    const { answers, secondDate, note } = req.body || {};
    if (!answers || typeof answers !== "object") return res.status(400).json({ error: "bad answers" });
    for (const v of Object.values(answers)) {
      const ok = (Number.isInteger(v) && v >= 1 && v <= 10) || (typeof v === "string" && v.length > 0);
      if (!ok) return res.status(400).json({ error: "answer must be 1-10 or a choice" });
    }
    await Feedback.create({ answers, secondDate: !!secondDate, note: String(note || "").slice(0, 1000) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Local dev only; Vercel imports the app instead of listening.
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`http://localhost:${port}`));
}

module.exports = app;
