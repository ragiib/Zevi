import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnv(filePath) {
  if (!existsSync(filePath)) {
    return {};
  }
  const parsed = {};
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  process.stderr.write('Usage: node scripts/with-test-env.mjs <command> [...args]\n');
  process.exit(1);
}

const dotEnv = loadDotEnv(resolve(process.cwd(), '.env'));
const defaultTestDbUrl = 'postgresql://postgres:postgres@localhost:5432/zevi_test?schema=public';

const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  dotEnv.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  defaultTestDbUrl;

const env = {
  ...dotEnv,
  ...process.env,
  NODE_ENV: 'test',
  LOG_LEVEL: process.env.LOG_LEVEL || dotEnv.LOG_LEVEL || 'warn',
  CORS_ORIGINS: process.env.CORS_ORIGINS || dotEnv.CORS_ORIGINS || 'http://localhost:3000',
  DATABASE_URL: testDbUrl,
};

const [command, ...commandArgs] = args;
const result = spawnSync(command, commandArgs, {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) {
  process.stderr.write(`Failed to execute "${command}": ${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
