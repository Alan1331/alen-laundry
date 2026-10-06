import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Service tests share one throwaway database, so run files one at a time.
    fileParallelism: false,
    env: {
      MONGODB_URI: "mongodb://127.0.0.1:27017",
      MONGODB_DB: "alen_laundry_test",
    },
  },
});
