#!/usr/bin/env node
/**
 * Phase 4 P2 / R-10 — one repeatable test runner for BEYOND X.
 *
 * App TypeScript harnesses are discovered in tests-* directories.
 * Each is bundled separately with the already-installed esbuild and run
 * in its own Node process, preserving the isolation/global-fetch stubs
 * those harnesses were written for. No new dependency is introduced.
 *
 * Usage:
 *   node scripts/run-tests.mjs              # app tests + known external harnesses
 *   node scripts/run-tests.mjs --app-only   # only tests inside this app
 *   node scripts/run-tests.mjs r3 r5        # name filters (substring match)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const beyondAiRoot = resolve(appRoot, '..', '..')
const args = process.argv.slice(2)
const appOnly = args.includes('--app-only')
const filters = args.filter((a) => a !== '--app-only').map((a) => a.toLowerCase())

function wanted(name) {
  return filters.length === 0 || filters.some((f) => name.toLowerCase().includes(f))
}

function discoverAppTests() {
  const found = []
  for (const entry of readdirSync(appRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('tests-')) continue
    const dir = join(appRoot, entry.name)
    for (const file of readdirSync(dir).sort()) {
      if (file.endsWith('.test.ts')) found.push(join(dir, file))
    }
  }
  return found.sort()
}

const externalSuites = [
  {
    name: 'r2-intent',
    command: process.execPath,
    args: [join(beyondAiRoot, 'tests-phase4-p1', 'r2-intent.test.mjs')],
    cwd: beyondAiRoot,
  },
  {
    name: 'r6-projects',
    command: process.execPath,
    args: [join(beyondAiRoot, 'tests-phase4-p1', 'r6-projects.test.mjs')],
    cwd: beyondAiRoot,
  },
  {
    name: 'r4-workflow-validation',
    command: 'bash',
    args: [join(beyondAiRoot, 'phase4-p0-r4', 'test-id-validation.sh')],
    cwd: join(beyondAiRoot, 'phase4-p0-r4'),
  },
]

function run(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, { cwd, stdio: 'inherit' })
  if (result.error) {
    console.error(result.error.message)
    return 1
  }
  return result.status ?? 1
}

const esbuild = join(appRoot, 'node_modules', '.bin', 'esbuild')
if (!existsSync(esbuild)) {
  console.error('esbuild is missing — run npm install in beyond-x/app first.')
  process.exit(2)
}

const temp = mkdtempSync(join(tmpdir(), 'beyondx-tests-'))
let failures = 0
let ran = 0
let skipped = 0
try {
  for (const testFile of discoverAppTests()) {
    const name = testFile.slice(appRoot.length + 1)
    if (!wanted(name)) continue
    ran++
    console.log(`\n=== ${name} ===`)
    const bundle = join(temp, `${ran}.mjs`)
    const buildStatus = run(
      esbuild,
      [
        testFile,
        '--bundle',
        '--platform=node',
        '--format=esm',
        "--define:import.meta.env={}",
        `--outfile=${bundle}`,
      ],
      appRoot,
    )
    const status = buildStatus === 0 ? run(process.execPath, [bundle], appRoot) : buildStatus
    if (status !== 0) failures++
  }

  if (!appOnly) {
    for (const suite of externalSuites) {
      if (!wanted(suite.name)) continue
      if (!existsSync(suite.args[0])) {
        // The app can be copied without the phase harnesses. Say so
        // plainly instead of pretending those suites ran.
        skipped++
        console.log(`\n=== ${suite.name} ===\nSKIP — harness not present at ${suite.args[0]}`)
        continue
      }
      ran++
      console.log(`\n=== ${suite.name} ===`)
      if (run(suite.command, suite.args, suite.cwd) !== 0) failures++
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}

console.log(`\nTest suites: ${ran - failures}/${ran} passed${skipped ? `, ${skipped} skipped (not present)` : ''}`)
if (ran === 0) {
  console.error('No test suites matched.')
  process.exit(2)
}
process.exit(failures ? 1 : 0)
