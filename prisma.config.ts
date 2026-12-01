import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads .env. Vercel and CI set the variables themselves,
// so a missing file is fine.
try {
  process.loadEnvFile();
} catch {}

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/schema/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env("DATABASE_URL"): that throws when it's unset, and `prisma
    // generate` (postinstall, typecheck CI) doesn't need a database
    url: process.env.DATABASE_URL ?? "",
    // Only `migrate diff --from-migrations` needs one (scripts/prepare-app.sh)
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
