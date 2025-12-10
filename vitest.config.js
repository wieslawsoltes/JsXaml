import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["**/*.test.js", "**/*.spec.js"],
    environment: "node",
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true
      }
    }
  }
});
