import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts"],
    // `whiskers render` opens a page several times, and a computer in CI is slower.
    testTimeout: 20_000,
  },
});
