#!/usr/bin/env node
/**
 * Guardrail: Living Specs sync reminder/check.
 * Detects significant code changes (multiple source files, migrations, routes/schemas)
 * when no file under specs/ was updated in the same branch/diff.
 *
 * Usage:
 *   node scripts/guardrails/check-specs-sync.mjs [--base origin/main] [--strict] [--threshold 5]
 *
 * By default exits 0 with a clear warning (advisory). Use --strict in CI to enforce.
 */

import { execFileSync } from 'node:child_process';

const CODE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|cs|rb|php|sql|tf)$/i;
const STRUCTURAL_PATH_RE = /(migrations?|schema|routes?|controllers?|endpoints?|middleware|guards?|webhooks?|uploads?|storage|auth|security|permissions?|billing|prisma|drizzle)/i;
const TEST_PATH_RE = /(^|\/)(__tests__|tests?|e2e|spec)(\/|\.)|\.(test|spec)\./i;

function parseArgs(argv) {
  let baseRef = 'origin/main';
  let strict = false;
  let threshold = 5;
  let allowNoSpec = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--base' && argv[i + 1]) {
      baseRef = argv[++i];
    } else if (arg === '--threshold' && argv[i + 1]) {
      threshold = Number.parseInt(argv[++i], 10);
    } else if (arg === '--strict') {
      strict = true;
    } else if (arg === '--allow-no-spec') {
      allowNoSpec = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: check-specs-sync.mjs [--base origin/main] [--threshold 5] [--strict] [--allow-no-spec]');
      process.exit(0);
    }
  }

  return { baseRef, strict, threshold, allowNoSpec };
}

function getChangedFiles(baseRef) {
  const files = new Set();
  let baseExists = false;

  try {
    execFileSync('git', ['rev-parse', '--verify', baseRef], { stdio: 'ignore' });
    baseExists = true;
    const committed = execFileSync(
      'git',
      ['diff', '--name-only', '--diff-filter=ACMRD', `${baseRef}...HEAD`],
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
        ['diff', '--name-only', '--diff-filter=ACMRD', 'HEAD~1...HEAD'],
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

const { baseRef, strict, threshold, allowNoSpec } = parseArgs(process.argv.slice(2));
if (allowNoSpec) {
  console.log('[guardrail:specs-sync] SKIP: --allow-no-spec provided.');
  process.exit(0);
}

const files = getChangedFiles(baseRef).map((f) => f.replace(/\\/g, '/'));
if (files.length === 0) {
  console.log('[guardrail:specs-sync] OK: No changed files detected.');
  process.exit(0);
}

const touchedSpecs = files.some((f) => f.startsWith('specs/'));
if (touchedSpecs) {
  console.log('[guardrail:specs-sync] OK: specs/ updated alongside code changes.');
  process.exit(0);
}

const nonTestCodeFiles = files.filter((f) => CODE_EXT_RE.test(f) && !TEST_PATH_RE.test(f));
const structuralHits = nonTestCodeFiles.filter((f) => STRUCTURAL_PATH_RE.test(f));

const needsAttention = nonTestCodeFiles.length >= threshold || structuralHits.length > 0;

if (!needsAttention) {
  console.log(`[guardrail:specs-sync] OK: Minor change (${nonTestCodeFiles.length} non-test code file(s)).`);
  process.exit(0);
}

const level = strict ? 'FAIL' : 'WARN';
const logger = strict ? console.error : console.warn;

logger(
  `[guardrail:specs-sync] ${level}: ${nonTestCodeFiles.length} code file(s) changed (${structuralHits.length} structural) with no update under specs/.`
);
if (structuralHits.length > 0) {
  logger(`  Structural files: ${structuralHits.slice(0, 5).join(', ')}`);
}
logger(
  '  -> Verify whether specs/domains/<domain>.md, specs/architecture.md, specs/context-map.md or specs/adr/ should be updated (skill: aurelius-spec-sync).'
);

process.exit(strict ? 1 : 0);
