import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const suites = readdirSync('tools')
  .filter((file) => file.endsWith('-test.js'))
  .sort()
for (const file of suites) {
  const flags = [
    'thermal-test.js',
    'physiology-test.js',
    'garage-test.js',
    'exposure-test.js',
    'pantry-test.js',
    'frost-test.js',
  ].includes(file)
    ? ['--integrated']
    : []
  const run = spawnSync('node', ['tools/' + file, ...flags], { stdio: 'inherit' })
  if (run.status !== 0) throw new Error(file + ' failed')
}
console.log(suites.length + ' suites passed')
