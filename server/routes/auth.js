import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp.js";
import { sendOtpEmail } from "../utils/mailer.js";

const router = Router();

const MAX_ATTEMPTS = 5;

// ---------- Validation schemas ----------
const emailSchema = z.object({ email: z.string().email().toLowerCase() });

const strongPassword = z
  .string()
  .min(8)
  .regex(/[A-Z]/, "Needs an uppercase letter")
  .regex(/[a-z]/, "Needs a lowercase letter")
  .regex(/[0-9]/, "Needs a number");

const registerSchema = emailSchema.extend({
  fullName: z.string().trim().min(2).max(80),
  password: strongPassword,
});

const loginSchema = emailSchema.extend({ password: z.string().min(1) });

const verifySchema = emailSchema.extend({
  otp: z.string().regex(/^\d{6}$/),
});

const resetSchema = z.object({
  resetToken: z.string().min(10),
  newPassword: strongPassword,
});

// ---------- Register ----------
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid input or weak password" });
  }

  const { email, fullName, password } = parsed.data;

  try {
    const ref = db.collection("users").doc(email);
    if ((await ref.get()).exists) {
      return res.status(409).json({ message: "Account already exists" });
    }

    await ref.set({
      email,
      fullName,
      passwordHash: await bcrypt.hash(password, 12),
      createdAt: Date.now(),
    });
    res.status(201).json({ message: "Account created" });
  } catch (err) {
    console.error("register error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- Login ----------
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const { email, password } = parsed.data;
  const invalid = { message: "Incorrect email or password" };

  try {
    const snap = await db.collection("users").doc(email).get();
    if (!snap.exists) return res.status(401).json(invalid);

    const user = snap.data();
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json(invalid);

    const token = jwt.sign({ email, purpose: "access" }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });
    res.json({ token, user: { email, fullName: user.fullName || email } });
  } catch (err) {
    console.error("login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- Request OTP ----------
router.post("/request-otp", async (req, res) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid email" });

  const { email } = parsed.data;
  const generic = { message: "If the account exists, a code has been sent." };

  try {
    const user = await db.collection("users").doc(email).get();
    if (user.exists) {
      const otp = generateOtp();
      await db.collection("otps").doc(email).set({
        otpHash: await hashOtp(otp),
        expiresAt: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        createdAt: Date.now(),
      });
      await sendOtpEmail(email, otp);
    }
  } catch (err) {
    console.error("request-otp error:", err);
  }

  // ሁልጊዜ ተመሳሳይ መልስ፦ ኢሜይሉ መኖሩን ለአጥቂ እንዳናሳይ
  res.json(generic);
});

// ---------- Verify OTP ----------
router.post("/verify-otp", async (req, res) => {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const { email, otp } = parsed.data;
  const invalid = { message: "Invalid or expired code" };

  try {
    const ref = db.collection("otps").doc(email);
    const snap = await ref.get();
    if (!snap.exists) return res.status(400).json(invalid);

    const data = snap.data();

    if (!data.otpHash || Date.now() > data.expiresAt || data.attempts >= MAX_ATTEMPTS) {
      await ref.delete();
      return res.status(400).json(invalid);
    }

    const ok = await compareOtp(otp, data.otpHash);
    if (!ok) {
      await ref.update({ attempts: data.attempts + 1 });
      return res.status(400).json(invalid);
    }

    // ትክክል ነው፦ አንድ ጊዜ የሚሰራ reset token
    const jti = crypto.randomUUID();
    await ref.set({ resetJti: jti, resetExpiresAt: Date.now() + 10 * 60 * 1000 });

    const resetToken = jwt.sign(
      { email, purpose: "password-reset", jti },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );
    res.json({ resetToken });
  } catch (err) {
    console.error("verify-otp error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- Reset password ----------
router.post("/reset-password", async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid input or weak password" });
  }

  const { resetToken, newPassword } = parsed.data;
  const invalid = { message: "Invalid or expired reset token" };

  try {
    const payload = jwt.verify(resetToken, process.env.JWT_SECRET);
    if (payload.purpose !== "password-reset") return res.status(400).json(invalid);

    const otpRef = db.collection("otps").doc(payload.email);
    const snap = await otpRef.get();
    if (
      !snap.exists ||
      snap.data().resetJti !== payload.jti ||
      Date.now() > snap.data().resetExpiresAt
    ) {
      return res.status(400).json(invalid);
    }

    await db.collection("users").doc(payload.email).update({
      passwordHash: await bcrypt.hash(newPassword, 12),
      passwordChangedAt: Date.now(),
    });

    await otpRef.delete(); // token እንደገና መጠቀም አይቻልም
    res.json({ message: "Password updated successfully" });
  } catch (err) {
    return res.status(400).json(invalid);
  }
});

export default router;