import { defineEventHandler } from "h3";
import { testConnection } from "#db/client";

export default defineEventHandler(async () => {
  return {
    status: "ok",
    database: (await testConnection()) ? "up" : "down",
    timestamp: new Date().toISOString(),
  };
});
