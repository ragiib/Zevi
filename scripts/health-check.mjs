import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readPortFromEnvFile() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) {
    return undefined;
  }
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('PORT=')) {
      return line
        .slice('PORT='.length)
        .trim()
        .replace(/^['"]|['"]$/g, '');
    }
  }
  return undefined;
}

const port = process.env.PORT || readPortFromEnvFile() || '3001';
const targetUrl = process.env.HEALTH_CHECK_URL || `http://127.0.0.1:${port}/v1/health/ready`;

try {
  const response = await fetch(targetUrl, {
    headers: { Accept: 'application/json' },
  });
  const text = await response.text();
  process.stdout.write(`HTTP ${response.status}\n${text}\n`);
  process.exit(response.ok ? 0 : 1);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Health check request to ${targetUrl} failed: ${message}\n`);
  process.exit(1);
}
