import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { transformWithOxc } from 'vite'

const source = await readFile(new URL('../src/services/book-reader.ts', import.meta.url), 'utf8')
const { code: javascript } = await transformWithOxc(source, 'book-reader.ts')
const { bookSourceRoot, loadBookSections, loadSectionPassages } = await import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`)
const book = 'https://standardebooks.org/ebooks/sun-tzu/the-art-of-war/lionel-giles/text'

test('only supported Standard Ebooks URLs resolve to the official source repository', () => {
  assert.equal(bookSourceRoot(book), 'https://raw.githubusercontent.com/standardebooks/sun-tzu_the-art-of-war_lionel-giles/master/src/epub/')
  for (const invalid of ['https://openlibrary.org/books/OL8631581M', `${book}/extra`, 'https://standardebooks.org.evil.example/ebooks/a/b/text']) {
    assert.throws(() => bookSourceRoot(invalid), /supported reading source/)
  }
})

test('invalid section addresses and unavailable sources fail explicitly', async () => {
  const signal = new AbortController().signal
  await assert.rejects(loadSectionPassages(book, { title: 'Bad', href: '../private' }, signal), /invalid address/)
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response('', { status: 404 })
  try {
    await assert.rejects(loadBookSections(book, signal), /HTTP 404/)
  } finally {
    globalThis.fetch = originalFetch
  }
})
