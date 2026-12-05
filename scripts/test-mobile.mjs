import { spawn } from "node:child_process";
import { once } from "node:events";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
try {
  const url = server.resolvedUrls.local[0];
  const checks = [
    ["collection-pagination.mjs"],
    ["mobile-regressions.mjs"],
    ["talents-and-batch-summary.mjs"],
    ["compressed-save.mjs"],
    ["localized-cards.mjs", "--offline"],
    ["portal-regressions.mjs"],
  ];
  for (const [file, ...args] of checks) {
    const child = spawn(process.execPath, ["tests/" + file, url, ...args], { stdio: "inherit" });
    const [code, signal] = await once(child, "exit");
    if (code !== 0) throw new Error(file + " failed: " + (signal ?? code));
  }
} finally { await server.close(); }
