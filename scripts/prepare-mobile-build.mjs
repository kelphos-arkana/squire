import { copyFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const shellPath = ".output/public/_shell.html";
const indexPath = ".output/public/index.html";

try {
  await access(shellPath, constants.R_OK);
} catch {
  throw new Error(
    `TanStack Start did not generate ${shellPath}. The mobile build cannot continue safely.`,
  );
}

await copyFile(shellPath, indexPath);
console.log("Prepared the offline Capacitor entry point:", indexPath);
