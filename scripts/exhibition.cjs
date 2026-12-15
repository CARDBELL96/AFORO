const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'test-results');
const cache = path.join(output, 'raw');
const report = path.join(output, 'report');
const mode = process.argv[2] ?? 'all';
fs.mkdirSync(cache, { recursive: true });
fs.mkdirSync(report, { recursive: true });
const node = process.execPath;
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const backend = path.join(root, 'backend');
const log = [];
let failed = false;

function run(name, args, { cwd = root, env = process.env, command = node, file } = {}) {
  const started = Date.now();
  const fd = file ? fs.openSync(file, 'w') : null;
  const result = spawnSync(command, args, { cwd, env, shell: command === 'npm.cmd',
    stdio: fd === null ? 'inherit' : ['ignore', fd, 'inherit'] });
  if (fd !== null) fs.closeSync(fd);
  const ok = result.status === 0;
  log.push({ name, ok, ms: Date.now() - started });
  if (!ok) failed = true;
  console.log(`${name} · ${ok ? 'OK' : result.error?.code ?? result.status}`);
  return ok;
}

function readJson(file, fallback) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
}

function getJest(file) {
  return readJson(file, {}).testResults?.flatMap(suite => suite.assertionResults.map(item => ({
    title: item.fullName,
    file: path.relative(backend, suite.name),
    status: ({ passed: 'aprobada', failed: 'fallida', pending: 'omitida', todo: 'pendiente' })[item.status] ?? item.status,
    ms: item.duration,
  }))) ?? [];
}

const groupsPath = path.join(cache, 'groups.json');
let groups = readJson(groupsPath, {});
if (['all', 'unit'].includes(mode)) {
  groups = {};
  const reporter = pathToFileURL(path.join(__dirname, 'exhibition-node-reporter.mjs')).href;
  for (const [name, app, options, pattern] of [
    ['Web', 'apps/web', ['--import', 'tsx'], 'src/**/*.test.ts'],
    ['Studio', 'apps/studio', [], 'tests/*.test.mjs'],
    ['Access', 'apps/access', ['--experimental-strip-types'], 'tests/*.test.mjs'],
  ]) {
    const file = path.join(cache, path.basename(app) + '.jsonl');
    run(name, [...options, '--test', '--test-reporter=' + reporter, pattern], { cwd: path.join(root, app), file });
    groups[name] = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  }
  const built = run('Compilación API Core', ['run', 'build'], { cwd: backend, command: npm });
  const jest = path.join(backend, 'node_modules', 'jest', 'bin', 'jest.js');
  const unit = path.join(cache, 'api-unit.json');
  const complete = path.join(cache, 'api-complete.json');
  if (built) {
    fs.rmSync(unit, { force: true });
    const env = { ...process.env };
    delete env.DATABASE_URL;
    delete env.REDIS_URL;
    delete env.AFORO_REQUIRE_INTEGRATION;
    run('API Core · ejecución sin servicios', [jest, '--runInBand', '--json', '--outputFile', unit], { cwd: backend, env });
    const unitRows = getJest(unit);
    groups['API Core · unitarias y HTTP sin servicios'] = unitRows;
    if (mode === 'all') {
      const localEnv = { ...process.env, AFORO_REQUIRE_INTEGRATION: '1' };
      const safe = run('Protección de servicios locales', ['tests/local-services.cjs'], { cwd: backend, env: localEnv });
      if (safe && run('Migraciones en la base de pruebas', ['dist/db/deploy.js', 'migrate'], { cwd: backend, env: localEnv })) {
        const coverageDirectory = path.join(output, 'coverage');
        fs.rmSync(complete, { force: true });
        run('API Core · suite completa', [jest, '--runInBand', '--coverage', '--coverageDirectory', coverageDirectory,
          '--json', '--outputFile', complete], { cwd: backend, env: localEnv });
        const pending = new Set(unitRows.filter(item => item.status === 'omitida').map(item => item.file + item.title));
        groups['API Core · integración PostgreSQL / Redis'] = getJest(complete).filter(item => pending.has(item.file + item.title));
        groups['API Core · suite completa'] = getJest(complete);
      }
    }
  }
  if (mode === 'all') fs.writeFileSync(groupsPath, JSON.stringify(groups, null, 2));
}

if (mode === 'all') {
  fs.rmSync(path.join(output, 'e2e.json'), { force: true });
  run('Playwright', [path.join(root, 'node_modules', '@playwright', 'test', 'cli.js'), 'test']);
}
const e2e = readJson(path.join(output, 'e2e.json'), {});
function playwrightRows(suite) {
  return [...(suite.specs ?? []).flatMap(spec => spec.tests.map(item => {
    const result = item.results.at(-1);
    return { title: spec.title, file: spec.file,
      status: ({ passed: 'aprobada', failed: 'fallida', timedOut: 'fallida', skipped: 'omitida', interrupted: 'fallida' })[result?.status] ?? 'pendiente',
      ms: result?.duration, reason: item.annotations?.find(a => a.type === 'skip')?.description };
  })), ...(suite.suites ?? []).flatMap(playwrightRows)];
}
if (mode !== 'unit') groups['End-to-End · Playwright'] = (e2e.suites ?? []).flatMap(playwrightRows);
const coverage = readJson(path.join(output, 'coverage', 'coverage-summary.json'), {}).total;
const git = args => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? '';
const metadataPath = path.join(cache, 'run.json');
const metadata = mode === 'report' ? readJson(metadataPath, null) : {
  date: new Date().toISOString(), commit: git(['rev-parse', 'HEAD']), branch: git(['branch', '--show-current']),
  dirty: Boolean(git(['status', '--porcelain'])), environment: `Node ${process.version} · ${process.platform} · ${process.arch}`,
};
if (!metadata) throw new Error('Ejecuta primero npm run demo:tests.');
if (mode === 'all') fs.writeFileSync(metadataPath, JSON.stringify(metadata));
const render = require('./exhibition-html.cjs');
render({ report, groups, coverage: mode === 'unit' ? undefined : coverage, log, metadata,
  file: mode === 'unit' ? 'unit.html' : 'index.html' });
if (mode === 'all') {
  const unitGroups = Object.fromEntries(Object.entries(groups).filter(([name]) =>
    ['Web', 'Studio', 'Access', 'API Core · unitarias y HTTP sin servicios'].includes(name)));
  render({ report, groups: unitGroups, log: [], metadata, file: 'unit.html' });
}
process.exitCode = failed ? 1 : 0;
