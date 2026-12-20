import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { fileURLToPath } from 'node:url'

import { defineProject } from 'vitest/config'

// API tests run inside workerd with the bindings from wrangler.jsonc, on a local D1 with every
// migration in ./migrations applied (src/test/apply-migrations.ts).
const migrations = await readD1Migrations(
  fileURLToPath(new URL('./migrations', import.meta.url).href),
)

export default defineProject({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      // Integration tests through `exports.default` see the site as public; the gate tests in
      // src/middleware/access.test.ts set SITE_MODE themselves.
      miniflare: {
        bindings: { ENVIRONMENT: 'test', SITE_MODE: 'public', TEST_MIGRATIONS: migrations },
        // Empty D1s for migration tests that start from an older schema, one per test file
        // (src/db/migration-0019.test.ts, -0020.test.ts, -0021.test.ts, -0023.test.ts).
        d1Databases: {
          MIGRATION_DB: 'migration-test',
          MIGRATION_DB_0020: 'migration-test-0020',
          MIGRATION_DB_0021: 'migration-test-0021',
          MIGRATION_DB_0023: 'migration-test-0023',
        },
      },
    }),
  ],
  test: {
    name: 'api',
    include: ['src/**/*.test.ts'],
    setupFiles: ['./src/test/apply-migrations.ts'],
    // Windows CI runs this stage about 12x slower than Linux (≈430 s against ≈36 s, 2026-11-05),
    // and now and then one test's setup (a reset and seed of D1) stalls past 30 s. A different
    // test each time, so the limit on Windows is generous; a real hang still fails. Not
    // antivirus: the runner image already excludes both drives from Defender scans. Tests get the
    // same allowance as hooks: placement tests take 27–48 s there (2026-11-16) and failed at 20 s.
    testTimeout: process.platform === 'win32' ? 120_000 : 20_000,
    hookTimeout: process.platform === 'win32' ? 120_000 : 30_000,
  },
})
