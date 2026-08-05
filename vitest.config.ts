import { defineConfig } from "vitest/config";

/**
 * Deliberately SEPARATE from vite.config.ts, and deliberately minimal.
 *
 * The suite covers leaf utilities in src/utils — pure functions plus
 * localStorage. It needs no React plugin, no Tailwind, no jsdom: the storage
 * tests install their own controllable fake (src/test/fakeLocalStorage.ts),
 * which can do the one thing jsdom's storage cannot, namely throw.
 *
 * That keeps the run fast, and speed is load-bearing here. `.agents/hooks/
 * post-edit-check.sh` runs this after every edit an agent makes; a suite that
 * took as long as `tsc` (~39s on this machine) would either be dropped from
 * the hook or make the hook useless.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
