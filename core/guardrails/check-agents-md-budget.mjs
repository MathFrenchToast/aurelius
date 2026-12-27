#!/usr/bin/env node
/**
 * Guardrail: AGENTS.md size & line budget checker.
 * Prevents silent prompt truncation by enforcing strict limits on every AGENTS.md
 * in the repository (supports single repos and nested monorepos).
 *
 * Usage:
 *   node scripts/guardrails/check-agents-md-budget.mjs [--max-lines 120] [--max-bytes 8192] [rootDir]
 */

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_MAX_LINES = 120;
const DEFAULT_MAX_BYTES = 8192;
const IGNORED_DIRS = new Set([
  '.git',
  '.docker',
  '.nx',
  '.cache',
  'node_modules',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'coverage',
  'test-results',
  'logs',
  'vendor',
  '.venv',
  'venv',
]);

function parseArgs(argv) {
  let maxLines = DEFAULT_MAX_LINES;
  let maxBytes = DEFAULT_MAX_BYTES;
  let rootDir = process.cwd();

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--max-lines' && argv[i + 1]) {
      maxLines = Number.parseInt(argv[++i], 10);
    } else if (arg === '--max-bytes' && argv[i + 1]) {
      maxBytes = Number.parseInt(argv[++i], 10);
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: check-agents-md-budget.mjs [--max-lines 120] [--max-bytes 8192] [rootDir]');
      process.exit(0);
    } else if (!arg.startsWith('-')) {
      rootDir = path.resolve(arg);
    }
  }

  if (!Number.isFinite(maxLines) || maxLines <= 0 || !Number.isFinite(maxBytes) || maxBytes <= 0) {
    console.error('Error: --max-lines and --max-bytes must be positive integers.');
    process.exit(2);
  }

  return { maxLines, maxBytes, rootDir };
}

function findAgentsFiles(dir, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EPERM')) {
      return results;
    }
    throw err;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        findAgentsFiles(path.join(dir, entry.name), results);
      }
    } else if (entry.isFile() && entry.name === 'AGENTS.md') {
      results.push(path.join(dir, entry.name));
    }
  }
  return results;
}

const { maxLines, maxBytes, rootDir } = parseArgs(process.argv.slice(2));
const files = findAgentsFiles(rootDir);

if (files.length === 0) {
  console.error(`[guardrail:agents-md] FAIL: No AGENTS.md found under ${rootDir}`);
  process.exit(1);
}

let failed = false;

for (const filePath of files) {
  const rel = path.relative(rootDir, filePath) || 'AGENTS.md';
  const buf = fs.readFileSync(filePath);
  const bytes = buf.byteLength;
  const content = buf.toString('utf8');
  const lines = content.length === 0 ? 0 : content.split(/\r?\n/).length;

  const overLines = lines > maxLines;
  const overBytes = bytes > maxBytes;

  if (overLines || overBytes) {
    failed = true;
    console.error(
      `[guardrail:agents-md] FAIL: ${rel} exceeds budget (${lines}/${maxLines} lines, ${bytes}/${maxBytes} bytes).`
    );
    console.error(
      '  -> Move domain rules to specs/domains/<domain>.md or turn lessons into executable guardrails.'
    );
  } else {
    console.log(
      `[guardrail:agents-md] OK: ${rel} (${lines}/${maxLines} lines, ${bytes}/${maxBytes} bytes)`
    );
  }
}

process.exit(failed ? 1 : 0);
