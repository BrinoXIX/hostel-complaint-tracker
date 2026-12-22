import { close } from "./db.js";
import { app } from "./app.js";

const server = app.listen(process.env.PORT || 5000, () =>
  console.log("Hostel API ready"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => close()));
