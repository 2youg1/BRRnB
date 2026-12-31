import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const suites = readdirSync('tools')
  .filter((file) => file.endsWith('-test.ts'))
  .sort()
for (const file of suites) {
  const flags = [
    'thermal-test.ts',
    'physiology-test.ts',
    'garage-test.ts',
    'exposure-test.ts',
    'pantry-test.ts',
    'frost-test.ts',
  ].includes(file)
    ? ['--integrated']
    : []
  const run = spawnSync('node', ['tools/' + file, ...flags], { stdio: 'inherit' })
  if (run.status !== 0) throw new Error(file + ' failed')
}
console.log(suites.length + ' suites passed')
