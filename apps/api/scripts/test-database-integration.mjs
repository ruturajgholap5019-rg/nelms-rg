import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(apiRoot, '../..');
const envPath = resolve(repositoryRoot, '.env');

const fileEnv = {};
try {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?(DATABASE_URL|DIRECT_URL)\s*=\s*(.*?)\s*$/);
    if (!match || match[2].startsWith('#')) continue;
    fileEnv[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const databaseEnv = {};
for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
  const value = process.env[key] ?? fileEnv[key];
  if (value) databaseEnv[key] = value;
}

// Local development commonly uses one loopback PostgreSQL URL for pooled and direct access.
// Keep the explicit target checks below for either URL before passing them to Prisma.
if (!databaseEnv.DIRECT_URL && databaseEnv.DATABASE_URL) {
  databaseEnv.DIRECT_URL = databaseEnv.DATABASE_URL;
}

for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
  if (!databaseEnv[key]) {
    throw new Error(`Database integration requires ${key} in the environment or root .env.`);
  }
  const target = new URL(databaseEnv[key]);
  if (!['127.0.0.1', 'localhost', '::1'].includes(target.hostname)) {
    throw new Error(`${key} must target loopback for integration tests.`);
  }
  if (target.pathname !== '/nclms_dev') {
    throw new Error(`${key} must target the disposable nclms_dev database.`);
  }
}

const isWindows = process.platform === 'win32';
const jestArgs = [
  'pnpm',
  'exec',
  'jest',
  '--runInBand',
  '--config',
  'jest.config.js',
  '--runTestsByPath',
  'src/integration/database.integration.spec.ts',
  'src/integration/authentication.integration.spec.ts',
];
function runJest(cwd, args) {
  const result = spawnSync(
    isWindows ? process.env.ComSpec || 'cmd.exe' : 'corepack',
    isWindows ? ['/d', '/s', '/c', `corepack ${args.join(' ')}`] : args,
    {
      cwd,
      env: { ...process.env, ...databaseEnv, NCLMS_DB_INTEGRATION: '1' },
      stdio: 'inherit',
    },
  );
  if (result.error) throw result.error;
  return result.status ?? 1;
}

const apiStatus = runJest(apiRoot, jestArgs);
if (apiStatus !== 0) {
  process.exitCode = apiStatus;
} else {
  const workerRoot = resolve(repositoryRoot, 'apps/worker');
  process.exitCode = runJest(workerRoot, [
    'pnpm',
    'exec',
    'jest',
    '--runInBand',
    '--config',
    'jest.config.js',
    '--runTestsByPath',
    'src/outbox-processor.integration.spec.ts',
  ]);
}
