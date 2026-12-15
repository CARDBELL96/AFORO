const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const { spawnSync } = require('node:child_process');

const root = resolve(__dirname, '..');
const apps = [
  { directory: 'apps/web', loaders: ['--import', 'tsx'], tests: 'src/**/*.test.ts', source: 'src/**' },
  { directory: 'apps/studio', loaders: [], tests: 'tests/*.test.mjs', source: 'src/**' },
  { directory: 'apps/access', loaders: ['--experimental-strip-types'], tests: 'tests/*.test.mjs', source: 'src/**' },
];

for (const app of apps) {
  const output = resolve(root, 'backend', 'coverage', 'clients', app.directory);
  mkdirSync(output, { recursive: true });
  const result = spawnSync(process.execPath, [
    ...app.loaders, '--experimental-test-coverage',
    '--test-coverage-include=' + app.source,
    '--test-coverage-exclude=**/*.test.*',
    '--test-reporter=tap', '--test-reporter-destination=' + resolve(output, 'coverage.tap'),
    '--test-reporter=lcov', '--test-reporter-destination=' + resolve(output, 'lcov.info'),
    '--test', app.tests,
  ], { cwd: resolve(root, app.directory), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
