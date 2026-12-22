import mongoose from "mongoose";
import { app } from "./app.js";
await mongoose.connect(process.env.MONGODB_URI);
const server = app.listen(process.env.PORT || 5000, () =>
  console.log("Hostel API ready"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => mongoose.disconnect()));
