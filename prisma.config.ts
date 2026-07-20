import { defineConfig } from 'prisma/config';
import dotenv from 'dotenv';

// Load .env for local development.
// In Docker the vars come from the container environment — dotenv is a no-op there.
dotenv.config();

export default defineConfig({
  earlyAccess: true,
  schema: './prisma/schema.prisma',

  // `datasource.url` is only consumed by migrate commands (migrate deploy, migrate dev, etc.)
  // It is NOT used during `prisma generate`, so an undefined value at build time is safe.
  datasource: {
    url: process.env['DATABASE_URL'] ?? '',
  },

  // Adapter used by the Prisma Client at runtime for all queries
  migrate: {
    async adapter() {
      const url = process.env['DATABASE_URL'];
      if (!url) throw new Error('DATABASE_URL environment variable is not set');

      const { PrismaPg } = await import('@prisma/adapter-pg');
      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: url });
      return new PrismaPg(pool);
    },
  },
});
