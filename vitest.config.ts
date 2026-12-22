import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}", "server/**/*.{test,spec}.ts"],
    testTimeout: 30_000,
    environmentOptions: {
      jsdom: { url: "http://localhost/" },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "#services": path.resolve(import.meta.dirname, "./server/services.ts"),
      "#db/client": path.resolve(import.meta.dirname, "./server/db/client.ts"),
      "#storage": path.resolve(
        import.meta.dirname,
        "./server/storage/fileStorage.ts",
      ),
      "#validation": path.resolve(
        import.meta.dirname,
        "./server/validation.ts",
      ),
      "#http": path.resolve(import.meta.dirname, "./server/utils/request.ts"),
    },
  },
});
