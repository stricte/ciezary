import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["worker/**/*.test.ts", "shared/**/*.test.ts", "js/**/*.test.js"],
    exclude: ["mobile/**", "node_modules/**", "dist/**", ".cloudflare/**"],
  },
});
