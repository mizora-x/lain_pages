import { fileURLToPath } from 'node:url';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { browserScript } from './vite.config.mts';

const migrations = await readD1Migrations(fileURLToPath(new URL('./migrations', import.meta.url)));

export default defineConfig({
	plugins: [
		browserScript(),
		cloudflareTest({
			config: true,
			miniflare: {
				d1Databases: { MIGRATION_TEST_DB: { id: 'migration-test-db' } },
				bindings: {
					TEST_MIGRATIONS: migrations,
					// Admin route tests exercise handlers, not Access; test/access.spec.ts
					// covers the verification itself with an explicit env.
					DEV_BYPASS_ACCESS: 'true',
				},
			},
		}),
	],
	test: { setupFiles: ['./test/setup.ts'] },
});
