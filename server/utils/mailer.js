import nodemailer from "nodemailer";

export async function sendOtpEmail(to, otp) {
  const subject = "Your password reset code";
  const text = `Your verification code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`;

  // Deployed on Render (free plan): send over HTTPS with Brevo
  if (process.env.BREVO_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Secure Account Recovery", email: process.env.EMAIL_FROM },
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
    });
    if (!res.ok) throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
    console.log("MAIL accepted for", to);
    return;
  }

  // Local computer: send with Gmail (your existing code)
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  const info = await transporter.sendMail({
    from: `"Secure Account Recovery" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
  });

  console.log("MAIL accepted:", info.accepted, "| rejected:", info.rejected);
}