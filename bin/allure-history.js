// Keeps Allure history between CDP runs, so the report shows trends and
// per-test history. It is stored next to the run folders in S3:
// <RESULTS_OUTPUT_S3_PATH without the run id>/_allure-history
//
//   node bin/allure-history.js restore   before the report is built
//   node bin/allure-history.js save      after the report is published
//
// Problems only log a warning, so the report still publishes without trends.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const RESULTS_HISTORY = 'allure-results/history'
// The single-file report has no history folder, so a normal report is built for it
const BUILD_DIR = 'allure-history-build'

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: ROOT })
  return result.status === 0
}

function historyPath() {
  const runPath = process.env.RESULTS_OUTPUT_S3_PATH?.replace(/\/+$/, '')
  if (!runPath) return null
  return `${runPath.slice(0, runPath.lastIndexOf('/'))}/_allure-history`
}

const action = process.argv[2]
const s3Path = historyPath()

if (!s3Path) {
  console.log('RESULTS_OUTPUT_S3_PATH is not set, skipping Allure history')
} else if (action === 'restore') {
  const ok = run('aws', [
    's3',
    'cp',
    '--quiet',
    s3Path,
    RESULTS_HISTORY,
    '--recursive'
  ])
  console.log(
    ok
      ? `Allure history restored from ${s3Path}`
      : `Could not restore Allure history from ${s3Path}, the report will have no trends`
  )
} else if (action === 'save') {
  const ok =
    run('npx', [
      'allure',
      'generate',
      'allure-results',
      '--clean',
      '-o',
      BUILD_DIR
    ]) &&
    run('aws', [
      's3',
      'cp',
      '--quiet',
      `${BUILD_DIR}/history`,
      s3Path,
      '--recursive'
    ])
  console.log(
    ok
      ? `Allure history saved to ${s3Path}`
      : `Could not save Allure history to ${s3Path}`
  )
} else {
  console.log('Usage: node bin/allure-history.js restore|save')
}
