import { randomBytes } from "node:crypto";
import logo from "../mail-logo.js";
import nodemailer from "nodemailer";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const ticket = req.body?.ticket;
  if (
    req.method !== "POST" ||
    typeof ticket !== "string" ||
    !/^[a-f0-9]{64}$/.test(ticket)
  )
    return res.status(400).end();
  const user = process.env.GMAIL_USER?.trim(),
    pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) return res.status(503).end();
  try {
    // Never accept a destination or message from a caller.
    const claim = await fetch(
      "https://pdnxwfepjdtsufevalyl.supabase.co/functions/v1/api/auth/mail-claim",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!claim.ok) return res.status(403).end();
    const { email, code } = await claim.json();
    if (!/^\d{6}$/.test(code) || !email) throw Error();
    const smtp = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 9000,
    });
    // A database-only diagnostic ticket can check SMTP without sending mail.
    // Public signup only accepts valid emails, so cannot select this marker.
    const diagnostic = email === "smtp-health-check";
    const reference = "R-" + randomBytes(3).toString("hex").toUpperCase();
    const message = {
      from: { name: "RESOLV", address: user },
      to: diagnostic ? "preview@example.invalid" : email,
      subject: "RESOLV student verification · " + reference,
      text:
        "Request " +
        reference +
        ". Your RESOLV verification code is " +
        code +
        ". It expires in 10 minutes. Never share it.",
      html: `<div style="background:#f5f6fb;padding:26px;font:16px Arial;color:#161e38"><div style="max-width:480px;margin:auto;background:white;border-radius:18px;padding:28px"><b style="font-size:23px"><img width="42" alt="" style="vertical-align:middle" src="cid:logo@resolv"> RESOLV</b><h2>Verify your student email</h2><p>Use this code only if your registration screen shows <strong>${reference}</strong>.</p><div style="background:#3849dc;color:white;padding:20px;border-radius:12px;font:bold 32px monospace;letter-spacing:6px;text-align:center">${code}</div><p>Expires in 10 minutes. Never share this code.</p><small>If you didn’t sign up for RESOLV, you can ignore this email.</small></div></div>`,
      attachments: [
        {
          filename: "resolv.png",
          content: Buffer.from(logo, "base64"),
          contentType: "image/png",
          cid: "logo@resolv",
        },
      ],
    };
    if (diagnostic) {
      const preview = await nodemailer
        .createTransport({ streamTransport: true, buffer: true })
        .sendMail(message);
      if (
        !preview.message.includes("image/png") ||
        !preview.message.includes("logo@resolv")
      )
        throw Error();
      await smtp.verify();
      return res.json({ verified: true, rendered: true });
    }
    const result = await smtp.sendMail(message);
    if (!result.accepted?.length) throw Error();
    return res.json({ sent: true, reference });
  } catch (error) {
    console.error(
      "Verification mail failed",
      error.code || "MAIL",
      error.responseCode || 0,
    );
    return res.status(502).end();
  }
}
