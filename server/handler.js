import mongoose from "mongoose";
import { app } from "./app.js";

// Share a pending connection across concurrent requests on the same Vercel instance.
let pending;
export default async function handler(req, res) {
  try {
    if (mongoose.connection.readyState !== 1) {
      pending ??= mongoose
        .connect(process.env.MONGODB_URI, {
          maxPoolSize: 5,
          serverSelectionTimeoutMS: 8000,
        })
        .finally(() => {
          pending = undefined;
        });
      await pending;
    }
  } catch {
    res.writeHead(503, { "Content-Type": "application/json" });
    return res.end(
      JSON.stringify({ message: "Database unavailable", errors: [] }),
    );
  }
  return app(req, res);
}
