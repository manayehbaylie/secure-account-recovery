import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp.js";
import { sendOtpEmail } from "../utils/mailer.js";

const router = Router();

// ---------- Constants ----------
const MAX_ATTEMPTS = 5;                    // የOTP ሙከራ ገደብ
const OTP_TTL_MS = 5 * 60 * 1000;          // OTP የሚቆይበት ጊዜ (5 ደቂቃ)
const RESEND_COOLDOWN_MS = 60 * 1000;      // ዳግም ለመጠየቅ የሚጠበቅ ጊዜ (60 ሰከንድ)
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // የreset token ጊዜ (10 ደቂቃ)

// ---------- Validation schemas ----------
const emailSchema = z.object({ email: z.string().trim().email().toLowerCase() });

const passwordSchema = z.string().min(8);

const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase().refine((email) => email.endsWith("@gmail.com"), {
    message: "Use a Gmail address",
  }),
  fullName: z.string().trim().min(2).max(80),
  password: passwordSchema,
});

const loginSchema = emailSchema.extend({ password: z.string().min(1) });

const verifySchema = emailSchema.extend({
  otp: z.string().regex(/^\d{6}$/),
});

const resetSchema = z.object({
  resetToken: z.string().min(10),
  newPassword: passwordSchema,
});

// ---------- Register ----------
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid input or weak password" });
  }

  const { email, fullName, password } = parsed.data;
  const userRef = db.collection("users").doc(email);

  try {
    if ((await userRef.get()).exists) {
      return res.status(409).json({ message: "Account already exists" });
    }

    await userRef.create({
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

  // ኢሜይሉ ቢኖርም ባይኖርም ተመሳሳይ መልስ (ኢሜይሉ መኖሩን ለአጥቂ እንዳናሳይ)
  const generic = {
    message: "If the account exists, a code has been sent.",
    expiresIn: OTP_TTL_MS / 1000,
    resendAfter: RESEND_COOLDOWN_MS / 1000,
  };

  try {
    const user = await db.collection("users").doc(email).get();
    if (!user.exists) {
      console.log("request-otp: no account for this email (nothing sent)");
      return res.json(generic);
    }

    const otpRef = db.collection("otps").doc(email);
    const existing = await otpRef.get();
    const lastSent = existing.exists ? existing.data().createdAt : 0;

    // Resend ገደብ፦ ከ60 ሰከንድ በፊት ሁለተኛ ኮድ አይላክም
    if (lastSent && Date.now() - lastSent < RESEND_COOLDOWN_MS) {
      console.log("request-otp: blocked by 60s cooldown");
      return res.json(generic);
    }

    const otp = generateOtp();
    await otpRef.set({
      otpHash: await hashOtp(otp),
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      createdAt: Date.now(),
    });

    try {
      await sendOtpEmail(email, otp);
    } catch (mailErr) {
      // መላክ ከከሸፈ ኮዱን ሰርዝ፣ ተጠቃሚው በ60 ሰከንድ እንዳይታገድ
      await otpRef.delete();
      console.error("request-otp: EMAIL SEND FAILED:", mailErr.message);
    }
  } catch (err) {
    console.error("request-otp error:", err);
  }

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

    // ጊዜው ካለፈ ወይም ሙከራው ከተሟጠጠ ኮዱ ይሰረዛል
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
    await ref.set({
      resetJti: jti,
      resetExpiresAt: Date.now() + RESET_TOKEN_TTL_MS,
    });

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