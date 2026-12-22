// Run from a trusted admin terminal. The password comes from stdin, never argv.
import "dotenv/config";
import { readFileSync } from "node:fs";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "./models.js";
const [, , role, email, name, hostelBlock, specialization] = process.argv;
const info = z
  .object({
    role: z.enum(["warden", "staff"]),
    email: z.string().trim().toLowerCase().email(),
    name: z.string().trim().min(1).max(80),
    hostelBlock: z.string().trim().min(1).max(30),
    specialization: z.string().trim().max(60).optional(),
  })
  .parse({ role, email, name, hostelBlock, specialization });
const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (password.length < 12 || Buffer.byteLength(password) > 72)
  throw Error("Use at least 12 characters and at most 72 bytes");
await mongoose.connect(process.env.MONGODB_URI);
try {
  await User.init();
  await User.create({ ...info, passwordHash: await bcrypt.hash(password, 12) });
  console.log("Account created");
} finally {
  await mongoose.disconnect();
}
