import { ensureSchema } from "../db/ensureSchema";

export default async () => {
  try {
    await ensureSchema();
    console.log("[db] schema ready");
  } catch (error) {
    // Don't crash dev server startup; the next request will retry and surface the real error.
    console.error("[db] schema initialization failed:", error);
  }
};
