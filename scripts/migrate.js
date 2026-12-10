import { getMigrations } from 'better-auth/db/migration'
import { auth, database } from '../server/auth.js'

if (!auth)
  throw new Error(
    'Set DATABASE_URL, BETTER_AUTH_URL, and BETTER_AUTH_SECRET before migrating.',
  )
try {
  const migration = await getMigrations(auth.options)
  await migration.runMigrations()
  await database.query(`
    CREATE TABLE IF NOT EXISTS typing_results (
      owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      result_id uuid NOT NULL,
      finished_at timestamptz NOT NULL,
      summary jsonb NOT NULL,
      PRIMARY KEY (owner_id,result_id)
    )
  `)
  await database.query(
    'CREATE INDEX IF NOT EXISTS typing_results_by_date ON typing_results(owner_id, finished_at DESC, result_id DESC)',
  )
  console.log('Account and practice-history tables are ready.')
} finally {
  await database.end()
}
