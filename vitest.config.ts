import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["worker/**/*.test.ts", "shared/**/*.test.ts"],
    exclude: ["mobile/**", "node_modules/**", "dist/**", ".cloudflare/**"],
  },
});
