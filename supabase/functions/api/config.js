import { sessionKey } from "./db.js";
export default {
  HOSTEL_EDGE: true,
  CLIENT_URL:
    Deno.env.get("CLIENT_URL") || "https://hostel-complaint-tracker.vercel.app",
  JWT_SECRET: await sessionKey(),
  NODE_ENV: "edge",
};
