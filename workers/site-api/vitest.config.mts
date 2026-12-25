import { fileURLToPath } from 'node:url';
import { defineWorkersConfig, readD1Migrations } from '@cloudflare/vitest-pool-workers/config';
import { worker } from './cloudflare.config';
import { browserScript } from './vite.config.mts';

const migrations = await readD1Migrations(fileURLToPath(new URL('./migrations', import.meta.url)));

// vitest-pool-workers cannot read cloudflare.config.ts, so the runtime settings come from
// it here and the D1/R2 bindings are declared by name. Keep them in step with `worker.env`.
export default defineWorkersConfig({
	plugins: [browserScript()],
	test: {
		setupFiles: ['./test/setup.ts'],
		poolOptions: {
			workers: {
				main: worker.entrypoint,
				miniflare: {
					compatibilityDate: worker.compatibilityDate,
					compatibilityFlags: worker.compatibilityFlags,
					d1Databases: { DB: { id: 'test-db' }, MIGRATION_TEST_DB: { id: 'migration-test-db' } },
					r2Buckets: ['BUCKET'],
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
