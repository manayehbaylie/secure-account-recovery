import nodemailer from "nodemailer";

export async function sendOtpEmail(to, otp) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  const info = await transporter.sendMail({
    from: `"Secure Account Recovery" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Your password reset code",
    text: `Your verification code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`,
  });

  console.log("MAIL accepted:", info.accepted, "| rejected:", info.rejected);
}