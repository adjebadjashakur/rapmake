import { defineEventHandler, setHeader } from "h3";
import { createBackup } from "#services";

export default defineEventHandler(async (event) => {
  const backup = await createBackup();
  const date = new Date().toISOString().slice(0, 10);
  setHeader(event, "Content-Type", "application/json; charset=utf-8");
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename="rapmake-sauvegarde-${date}.json"`,
  );
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "no-store");
  return backup;
});
