// The browser for the render tests, in the version that this Playwright needs. Does nothing when it is already here.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve("playwright/package.json")), "cli.js");
const ipv4 = new URL("ipv4.mjs", import.meta.url).href;
const { status } = spawnSync(
  process.execPath,
  ["--import", ipv4, cli, "install", "chromium", "--only-shell"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      // The download runs in a child process, so it needs the option too.
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --import ${ipv4}`.trim(),
      PLAYWRIGHT_SKIP_BROWSER_GC: "1", // browsers of other projects stay
    },
  },
);
process.exit(status ?? 1);
