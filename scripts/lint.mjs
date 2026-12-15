import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const webRequire = createRequire(path.join(repositoryRoot, 'apps/web/package.json'));
const eslintPackage = path.dirname(webRequire.resolve('eslint/package.json'));
const eslintCli = path.join(eslintPackage, 'bin/eslint.js');
const config = path.join(repositoryRoot, 'apps/web/eslint.config.mjs');
const sources = [
  'apps/web',
  'apps/api/src',
  'apps/worker/src',
  'packages/contracts/src',
  'packages/types/src',
  'packages/ui/src',
  'packages/validation/src',
  'database/scripts',
];

const result = spawnSync(process.execPath, [eslintCli, '--config', config, ...sources], {
  cwd: repositoryRoot,
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
