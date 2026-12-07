import { fileURLToPath } from 'node:url';
import { defineWorkersConfig, readD1Migrations } from '@cloudflare/vitest-pool-workers/config';

const migrations = await readD1Migrations(fileURLToPath(new URL('./migrations', import.meta.url)));

export default defineWorkersConfig({
	test: {
		setupFiles: ['./test/setup.ts'],
		poolOptions: {
			workers: {
				wrangler: { configPath: './wrangler.jsonc' },
				miniflare: {
					d1Databases: { MIGRATION_TEST_DB: { id: 'migration-test-db' } },
					bindings: {
						TEST_MIGRATIONS: migrations,
						// Admin route tests exercise handlers, not Access; test/access.spec.ts
						// covers the verification itself with an explicit env.
						DEV_BYPASS_ACCESS: 'true',
					},
				},
			},
		},
	},
});
