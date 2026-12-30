#!/usr/bin/env node
/**
 * Guardrail: Zero-downtime migration & backfill documentation checker.
 * Scans changed (or explicitly passed) SQL / ORM migration files for:
 *  1. Destructive operations without explicit Expand & Contract acknowledgement.
 *  2. New columns / tables without an explicit backfill strategy comment.
 *
 * Usage:
 *   node scripts/guardrails/check-migration-backfill.mjs [--base origin/main] [--since YYYYMMDD] [--ignore-file path] [file1 file2 ...]
 *
 * Brownfield options (never edit already-applied migrations and risk checksum drift):
 *   --since <YYYYMMDD>     Skip migrations whose dated prefix is strictly older than YYYYMMDD
 *   --ignore-file <path>   Newline-separated list of legacy migration paths/names to skip (# comments allowed)
 *
 * Accepted annotations inside migration files (case-insensitive):
 *   -- backfill: <strategy or "none: ...">   (or // backfill: ... or # backfill: ...)
 *   -- expand-contract: <phase / rationale>  (required only for destructive statements)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATION_PATH_RE = /(^|\/)(migrations?|prisma\/migrations|drizzle|db\/migrate)\/.*\.(sql|ts|js|mjs|cjs|py)$/i;
const DATED_MIGRATION_RE = /(?:^|\/)V?(\d{8})(?:\d{0,6})[_.-]/i;
const BACKFILL_NOTE_RE = /(?:--|\/\/|#|\*)\s*backfill\s*:\s*\S+/i;
const EXPAND_CONTRACT_NOTE_RE = /(?:--|\/\/|#|\*)\s*expand-contract\s*:\s*\S+/i;

const DESTRUCTIVE_PATTERNS = [
  { name: 'DROP TABLE', re: /\bDROP\s+TABLE\b/i },
  { name: 'DROP COLUMN', re: /\bDROP\s+COLUMN\b/i },
  { name: 'ALTER COLUMN TYPE', re: /\bALTER\s+COLUMN\b[^;]*\bTYPE\b/i },
  { name: 'RENAME COLUMN/TABLE', re: /\bRENAME\s+(COLUMN|TO)\b/i },
  { name: 'TRUNCATE TABLE', re: /\bTRUNCATE\s+(TABLE\s+)?\w+/i },
];

const SCHEMA_EXPANSION_PATTERNS = [
  /\bADD\s+COLUMN\b/i,
  /\bCREATE\s+TABLE\b/i,
  /\baddColumn\s*\(/,
  /\bcreateTable\s*\(/,
];

function parseArgs(argv) {
  let baseRef = 'origin/main';
  let since = null;
  let ignoreFile = null;
  const explicitFiles = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--base' && argv[i + 1]) {
      baseRef = argv[++i];
    } else if (arg === '--since' && argv[i + 1]) {
      since = argv[++i];
      if (!/^\d{8}$/.test(since)) {
        console.error(`[guardrail:migrations] ERROR: Invalid --since value "${since}". Expected YYYYMMDD.`);
        process.exit(2);
      }
    } else if (arg === '--ignore-file' && argv[i + 1]) {
      ignoreFile = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: check-migration-backfill.mjs [--base origin/main] [--since YYYYMMDD] [--ignore-file path] [file1 ...]');
      process.exit(0);
    } else if (arg.startsWith('-')) {
      console.error(`[guardrail:migrations] ERROR: Unknown or incomplete option "${arg}".`);
      process.exit(2);
    } else {
      explicitFiles.push(arg);
    }
  }
  return { baseRef, since, ignoreFile, explicitFiles };
}

function loadIgnoreEntries(ignoreFile) {
  if (!ignoreFile) return [];
  if (!fs.existsSync(ignoreFile)) {
    console.error(`[guardrail:migrations] ERROR: --ignore-file not found: ${ignoreFile}`);
    process.exit(2);
  }
  return fs
    .readFileSync(ignoreFile, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.replace(/\\/g, '/').replace(/^\/+|\/+$/g, ''));
}

function isIgnoredByBaseline(relPath, ignoreEntries) {
  const norm = relPath.replace(/\\/g, '/');
  return ignoreEntries.some(
    (entry) =>
      norm === entry ||
      norm.endsWith(`/${entry}`) ||
      norm.includes(`/${entry}/`) ||
      norm.startsWith(`${entry}/`)
  );
}

function extractMigrationDate(filePath) {
  const norm = filePath.replace(/\\/g, '/');
  const match = norm.match(DATED_MIGRATION_RE);
  return match ? match[1] : null;
}

function getChangedFilesFromGit(baseRef) {
  const files = new Set();
  let baseExists = false;

  try {
    execFileSync('git', ['rev-parse', '--verify', baseRef], { stdio: 'ignore' });
    baseExists = true;
    const committed = execFileSync(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMR', `${baseRef}...HEAD`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (committed) {
      for (const f of committed.split(/\r?\n/).filter(Boolean)) files.add(f);
    }
  } catch {
    // baseRef unavailable (shallow clone or no remote)
  }

  try {
    const status = execFileSync('git', ['status', '--porcelain', '-uall'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    for (const line of status.split(/\r?\n/)) {
      if (!line) continue;
      const code = line.slice(0, 2);
      if (code.includes('D')) continue;
      let entry = line.slice(3).trim();
      if (entry.includes(' -> ')) entry = entry.split(' -> ').pop().trim();
      if (entry.startsWith('"') && entry.endsWith('"')) entry = entry.slice(1, -1);
      if (entry) files.add(entry);
    }
  } catch {
    // Not a git repo or git unavailable
  }

  if (!baseExists && files.size === 0) {
    try {
      const lastCommit = execFileSync(
        'git',
        ['diff', '--name-only', '--diff-filter=ACMR', 'HEAD~1...HEAD'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      if (lastCommit) {
        for (const f of lastCommit.split(/\r?\n/).filter(Boolean)) files.add(f);
      }
    } catch {
      // Ignore fallback failure
    }
  }

  return [...files];
}

const { baseRef, since, ignoreFile, explicitFiles } = parseArgs(process.argv.slice(2));
const ignoreEntries = loadIgnoreEntries(ignoreFile);
const rawFiles = explicitFiles.length > 0 ? explicitFiles : getChangedFilesFromGit(baseRef);
const migrationFiles = rawFiles.filter(
  (f) => (explicitFiles.length > 0 || MIGRATION_PATH_RE.test(f.replace(/\\/g, '/'))) && fs.existsSync(f)
);

if (migrationFiles.length === 0) {
  console.log('[guardrail:migrations] OK: No migration files to check.');
  process.exit(0);
}

let failed = false;

for (const file of migrationFiles) {
  const rel = path.relative(process.cwd(), path.resolve(file)).replace(/\\/g, '/');

  if (isIgnoredByBaseline(rel, ignoreEntries)) {
    console.log(`[guardrail:migrations] SKIP (baseline ignore): ${rel}`);
    continue;
  }

  if (since) {
    const migrationDate = extractMigrationDate(rel);
    if (migrationDate && migrationDate < since) {
      console.log(`[guardrail:migrations] SKIP (legacy ${migrationDate} < ${since}): ${rel}`);
      continue;
    }
  }

  const content = fs.readFileSync(file, 'utf8');
  const issues = [];

  const destructiveHits = DESTRUCTIVE_PATTERNS.filter((p) => p.re.test(content)).map((p) => p.name);
  if (destructiveHits.length > 0 && !EXPAND_CONTRACT_NOTE_RE.test(content)) {
    issues.push(
      `Destructive operation(s) detected (${destructiveHits.join(', ')}) without "-- expand-contract: <rationale>" note.`
    );
  }

  const hasAddNotNullWithoutDefault =
    /\bADD\s+COLUMN\b[^;]*\bNOT\s+NULL\b(?![^;]*\bDEFAULT\b)/i.test(content);
  if (hasAddNotNullWithoutDefault && !EXPAND_CONTRACT_NOTE_RE.test(content)) {
    issues.push(
      'ADD COLUMN ... NOT NULL without DEFAULT breaks rolling updates; make it nullable first or document "-- expand-contract: ...".'
    );
  }

  const expandsSchema = SCHEMA_EXPANSION_PATTERNS.some((re) => re.test(content));
  if (expandsSchema && !BACKFILL_NOTE_RE.test(content)) {
    issues.push(
      'Schema expansion detected without explicit backfill note. Add "-- backfill: <strategy or none: reason>".'
    );
  }

  if (issues.length > 0) {
    failed = true;
    console.error(`[guardrail:migrations] FAIL: ${rel}`);
    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }
  } else {
    console.log(`[guardrail:migrations] OK: ${rel}`);
  }
}

process.exit(failed ? 1 : 0);
