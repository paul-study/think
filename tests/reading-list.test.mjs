import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import readingList from '../scripts/reading-list.mjs'

test('catalog contains 50 distinct full-text classics and the separate copyrighted record', async () => {
  const classics = readingList.filter((item) => !item.recordOnly)
  assert.equal(classics.length, 50)
  assert.equal(new Set(classics.map((item) => item.url)).size, 50)
  assert.ok(classics.every((item) => item.url.startsWith('https://standardebooks.org/ebooks/') && item.url.endsWith('/text')))
  assert.ok(classics.some((item) => item.title === 'The Art of War'))
  const record = readingList.find((item) => item.title === 'The 48 Laws of Power')
  assert.equal(record?.recordOnly, true)
  assert.match(record.url, /^https:\/\/openlibrary\.org\/books\//)

  const manifest = JSON.parse(await readFile(new URL('../public/data/manifest.json', import.meta.url), 'utf8'))
  const chunks = await Promise.all(manifest.files.map((file) => readFile(new URL(`../public${file}`, import.meta.url), 'utf8').then(JSON.parse)))
  const items = chunks.flat()
  for (const book of readingList) {
    const item = items.find((entry) => entry.id === book.id)
    assert.equal(item?.sourceUrl, book.url, `Missing or stale catalog listing: ${book.title}`)
    assert.equal(item?.bookListing?.recordOnly ?? false, !!book.recordOnly)
    assert.equal(item?.passage, undefined)
  }
})
