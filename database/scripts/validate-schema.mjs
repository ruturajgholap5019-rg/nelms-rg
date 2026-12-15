import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  DATABASE_URL:
    process.env.DATABASE_URL ?? 'postgresql://nclms:nclms@localhost:5432/nclms_dev?schema=public',
  DIRECT_URL:
    process.env.DIRECT_URL ?? 'postgresql://nclms:nclms@localhost:5432/nclms_dev?schema=public',
};
const prismaCommand = process.platform === 'win32' ? 'prisma.cmd' : 'prisma';
const result = spawnSync(prismaCommand, ['validate', '--schema=prisma/schema.prisma'], {
  cwd: new URL('..', import.meta.url),
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
