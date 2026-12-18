import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.turbo']);

const SKIPPED_FILES = new Set(['pnpm-lock.yaml', 'scripts/scan-secrets.mjs']);

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
]);

const FORBIDDEN_FILE_PATTERNS = [/^\.env($|\.)/i, /\.(pem|key|p12|pfx)$/i];
const ALLOWED_ENV_FILES = new Set(['.env.example']);

const SECRET_PATTERNS = [
  {
    name: 'Private key header',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  },
  { name: 'AWS access key ID', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'GitHub token', regex: /\b(?:ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{20,})\b/ },
  { name: 'Slack token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'Stripe live/webhook secret', regex: /\b(?:sk_live_|pk_live_|whsec_)[0-9A-Za-z]{16,}\b/ },
];

function collectFiles(dir, rootDir, acc) {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) {
      continue;
    }
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectFiles(fullPath, rootDir, acc);
    } else if (stat.isFile()) {
      acc.push(relative(rootDir, fullPath).replace(/\\/g, '/'));
    }
  }
}

const rootDir = process.cwd();
const files = [];
collectFiles(rootDir, rootDir, files);

const findings = [];

// Verify .env is git-ignored
const ignoreCheck = spawnSync('git', ['check-ignore', '.env'], {
  encoding: 'utf8',
});
if (ignoreCheck.status !== 0) {
  findings.push('.env is NOT ignored by git (.gitignore check failed)');
}

for (const relPath of files) {
  if (SKIPPED_FILES.has(relPath)) {
    continue;
  }

  const baseName = relPath.split('/').pop() ?? relPath;
  if (
    !ALLOWED_ENV_FILES.has(baseName) &&
    baseName !== '.env' &&
    FORBIDDEN_FILE_PATTERNS.some((re) => re.test(baseName))
  ) {
    findings.push(`Sensitive file type present in workspace: ${relPath}`);
    continue;
  }

  if (baseName === '.env') {
    // Local .env is allowed on disk if git-ignored, do not scan its local values as a repo leak.
    continue;
  }

  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx !== -1 && BINARY_EXTENSIONS.has(baseName.slice(dotIdx).toLowerCase())) {
    continue;
  }

  const content = readFileSync(join(rootDir, relPath), 'utf8');
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      findings.push(`${pattern.name} matched in ${relPath}`);
    }
  }
}

if (findings.length > 0) {
  process.stderr.write(`Secret scan failed (${findings.length} finding(s)):\n`);
  for (const finding of findings) {
    process.stderr.write(`  - ${finding}\n`);
  }
  process.exit(1);
}

process.stdout.write(`Secret scan clean (${files.length} files checked).\n`);
