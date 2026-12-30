import { copyFileSync } from "node:fs";
for (const name of ["app", "models", "analytics", "hub"])
  copyFileSync(
    new URL("../server/" + name + ".js", import.meta.url),
    new URL("./functions/api/" + name + ".js", import.meta.url),
  );
