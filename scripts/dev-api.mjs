import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(repositoryRoot, '.env');
const localEnv = {};

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[2].startsWith('#')) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    localEnv[match[1]] = value;
  }
}

const isWindows = process.platform === 'win32';
const child = spawn(
  isWindows ? process.env.ComSpec || 'cmd.exe' : 'corepack',
  isWindows
    ? ['/d', '/s', '/c', 'corepack pnpm --filter @nclms/api dev']
    : ['pnpm', '--filter', '@nclms/api', 'dev'],
  {
    cwd: repositoryRoot,
    env: { ...process.env, ...localEnv },
    stdio: 'inherit',
  },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
  process.stderr.write(`Could not start the NCLMS API: ${error.message}\n`);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
