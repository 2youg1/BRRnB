'use strict'
const assert = require('node:assert/strict')
const Effect = require('effect/Effect')
const { createSaveTransfer } = require('../src/save-transfer.ts')

async function exercise() {
  const reads = []
  const writes = []
  const save = createSaveTransfer(
    {
      limit: 5,
      read(text) {
        reads.push(text)
        return text ? { state: text, reason: '' } : { state: null, reason: '空文件' }
      },
      exportText: (value, share) => (share ? '副本' : value),
    },
    (blob, name) =>
      Effect.sync(() => {
        writes.push({ blob, name })
      })
  )
  const file = (text) => new Blob([text])
  const invalid = await save.select()(file(''))
  assert.equal(invalid.failure._tag, 'InvalidSave')
  assert.equal(invalid.failure.reason, '空文件')
  const unreadable = await save.select()({ size: 4, text: () => Promise.reject(Error('private path')) })
  assert.equal(unreadable.failure._tag, 'Unreadable')
  assert.doesNotMatch(unreadable.failure.reason, /private/)
  const large = await save.select()(file('三分'))
  assert.equal(large.failure._tag, 'TooLarge')
  const pending = Promise.withResolvers()
  const first = save.select()({ size: 3, text: () => pending.promise })
  const second = save.select()
  const result = await second(file('三12'))
  assert.equal(result.success, '三12')
  pending.resolve('old')
  assert.equal(await first, undefined)
  const left = save.select()
  save.cancel()
  assert.equal(await left(file('late')), undefined)
  assert.deepEqual(reads, ['', '三12'])
  assert.equal(save.save('full', false, '1').success.warn, false)
  assert.equal(save.save('full', true, '2').success.warn, true)
  assert.equal(writes[1].name, '2')
  assert.equal(await writes[0].blob.text(), 'full')
  assert.equal(await writes[1].blob.text(), '副本')
  const broken = createSaveTransfer({
    exportText() {
      throw Error()
    },
  })
  assert.equal(broken.save({}, false, '3').failure._tag, 'DownloadUnavailable')
  console.log('Save transfer limits, cancellation, failures and downloads passed')
}
exercise().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
