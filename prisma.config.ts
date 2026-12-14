// Prisma 7 config. Prisma does not load .env automatically — dotenv does.
// Migrations use DIRECT_URL (unpooled); the runtime client uses DATABASE_URL.
import "dotenv/config";
import { defineConfig } from "prisma/config";

const direct = process.env["DIRECT_URL"];
const pooled = process.env["DATABASE_URL"];

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: direct && direct.length > 0 ? direct : pooled,
  },
});
