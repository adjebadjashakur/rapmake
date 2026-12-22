import { defineEventHandler, setHeader } from "h3";
import { testConnection } from "#db/client";

export default defineEventHandler(async (event) => {
  setHeader(event, "Cache-Control", "no-store");
  return {
    status: "ok",
    database: (await testConnection()) ? "up" : "down",
    timestamp: new Date().toISOString(),
  };
});
