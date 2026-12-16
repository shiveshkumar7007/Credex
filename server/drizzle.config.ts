import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'drizzle-kit'

// Load the repository-root .env so `npm run db:migrate --workspace=server` works from root.
config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
})
