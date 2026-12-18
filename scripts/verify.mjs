import { spawnSync } from 'node:child_process';

const steps = [
  ['lint', ['pnpm', 'lint']],
  ['typecheck', ['pnpm', 'typecheck']],
  ['build', ['pnpm', 'build']],
  ['test:unit', ['pnpm', 'test:unit']],
  ['test:integration', ['pnpm', 'test:integration']],
  ['scan:secrets', ['pnpm', 'scan:secrets']],
  ['audit', ['pnpm', 'audit', '--audit-level=high']],
];

for (const [label, [cmd, ...args]] of steps) {
  process.stdout.write(`\n=== verify: ${label} ===\n`);
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    process.stderr.write(`\nVerification failed at step "${label}" (exit ${res.status ?? 1}).\n`);
    process.exit(res.status ?? 1);
  }
}

process.stdout.write('\nAll verification steps passed.\n');
