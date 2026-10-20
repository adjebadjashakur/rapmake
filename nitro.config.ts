import { defineNitroConfig } from "nitro/config";

// API + serveur PDF : handlers dans `server/api/**`, logique dans `server/services.ts`.
// Utilisé par `npm run dev:api` et le build de production Node.
export default defineNitroConfig({
  serverDir: "server",
  // API services use node-postgres and local filesystem storage for attachments.
  preset: "node-server",
  alias: {
    "#services": "./server/services.ts",
    "#db/client": "./server/db/client.ts",
  },
});
