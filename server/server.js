import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { db } from "./config/firebase.js";
import authRoutes from "./routes/auth.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, try again later." },
});
app.use("/api/auth", authLimiter, authRoutes);

app.get("/api/health", async (req, res) => {
  try {
    await db.collection("health").doc("ping").set({ time: Date.now() });
    res.json({ status: "ok", firestore: "connected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Firestore connection failed" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));