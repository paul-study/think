import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import source from './catalog-source.mjs';
import passages from './book-passages.mjs';
import readingList from './reading-list.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const output = path.join(root, 'public', 'data');
const offline = process.argv.includes('--offline');
const headers = { 'User-Agent': 'ThinkSmartCatalog/1.0 (educational catalog; contact: https://github.com/)' };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const normalize = (value) => value.toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const topics = [
  ['Learning', 'learning', 'memory', 'education'],
  ['Productivity', 'productivity', 'time management', 'project management'],
  ['Health', 'health', 'exercise', 'nutrition'],
  ['Communication', 'communication', 'listening', 'rhetoric'],
  ['Decision Making', 'decision making', 'judgment', 'risk'],
  ['Personal Finance', 'personal finance', 'investment', 'economics'],
  ['Mindfulness', 'mindfulness', 'meditation', 'attention'],
  ['Creativity', 'creativity', 'design', 'innovation'],
  ['Systems Thinking', 'systems theory', 'feedback', 'complexity'],
  ['Habits', 'habit', 'motivation', 'behavior'],
  ['Relationships', 'interpersonal relationship', 'conflict resolution', 'social psychology'],
  ['Science & Critical Thinking', 'scientific method', 'critical thinking', 'statistics'],
];

async function getJson(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// Load the entire previous manifest before writing anything. A broken or missing
// chunk is an error, not permission to silently discard previously fetched items.
async function loadPrevious() {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(output, 'manifest.json'), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  if (!Array.isArray(manifest.files)) throw new Error('Invalid existing catalog manifest');
  const items = [];
  for (const file of manifest.files) {
    if (typeof file !== 'string' || !/^\/data\/catalog-[a-z0-9-]+\.json$/.test(file)) {
      throw new Error(`Invalid existing catalog path: ${file}`);
    }
    const chunk = JSON.parse(await readFile(path.join(output, path.basename(file)), 'utf8'));
    if (!Array.isArray(chunk) || chunk.some((item) => !item || typeof item.id !== 'string')) {
      throw new Error(`Invalid existing catalog chunk: ${file}`);
    }
    items.push(...chunk);
  }
  return items;
}

const previous = await loadPrevious();
// Each editorial note remains useful offline; source lookups improve links.
const wikipediaUrls = new Map();
const bookUrls = new Map();
const articles = source.filter((item) => item.page);
const books = source.filter((item) => item.type === 'book');
let wikiStatus = 'offline';
let bookStatus = 'offline';
let wikiAvailable = false;
let booksAvailable = false;

if (!offline) {
  try {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'info',
      inprop: 'url', redirects: '1', titles: articles.map((item) => item.page).join('|'),
    });
    const data = await getJson(url);
    if (!Array.isArray(data.query?.pages)) throw new Error('invalid Wikipedia response');
    wikiAvailable = true;
    const redirects = new Map([...(data.query.normalized || []), ...(data.query.redirects || [])]
      .map(({ from, to }) => [from, to]));
    for (const item of articles) {
      let title = item.page;
      const seen = new Set();
      while (redirects.has(title) && !seen.has(title)) {
        seen.add(title);
        title = redirects.get(title);
      }
      const page = data.query.pages.find((entry) => entry.title === title && !entry.missing);
      if (page?.fullurl?.startsWith('https://en.wikipedia.org/')) wikipediaUrls.set(item.id, page.fullurl);
    }
    wikiStatus = `${wikipediaUrls.size}/${articles.length} links resolved`;
  } catch (error) {
    wikiStatus = `unavailable (${error.cause?.code || error.message}); using editorial links`;
  }

  let failures = 0;
  for (let offset = 0; offset < books.length; offset += 3) {
    if (offset > 0) await wait(500);
    const batch = books.slice(offset, offset + 3);
    const results = await Promise.allSettled(batch.map(async (item) => {
      const url = new URL('https://openlibrary.org/search.json');
      url.search = new URLSearchParams({ title: item.title, author: item.author, fields: 'key,title,author_name', limit: '5' });
      const data = await getJson(url);
      if (!Array.isArray(data.docs)) throw new Error('invalid Open Library response');
      const match = data.docs.find((doc) =>
        normalize(doc.title || '') === normalize(item.title)
        && (doc.author_name || []).some((name) => normalize(name) === normalize(item.author))
        && /^\/works\/OL\d+W$/.test(doc.key || ''));
      if (match) bookUrls.set(item.id, `https://openlibrary.org${match.key}`);
    }));
    if (results.some((result) => result.status === 'fulfilled')) booksAvailable = true;
    failures += results.filter((result) => result.status === 'rejected').length;
    // Avoid repeatedly contacting an unavailable or rate-limiting service.
    if (results.every((result) => result.status === 'rejected')) break;
  }
  bookStatus = `${bookUrls.size}/${books.length} links resolved${failures ? `; ${failures} requests failed, using search links for unresolved books` : ''}`;
}

const editorialIds = new Set();
const editorial = source.map(({ page, author, ...item }) => {
  if (editorialIds.has(item.id)) throw new Error(`Duplicate id: ${item.id}`);
  editorialIds.add(item.id);
  if (!item.id || !item.title || !item.category || !item.summary || !item.keyTakeaway
      || !item.tags.length || !item.actionSteps.length || !Number.isFinite(item.timeMinutes)
      || item.timeMinutes <= 0 || !item.difficulty) throw new Error(`Incomplete item: ${item.id}`);
  if (page) {
    return { ...item, sourceName: 'Wikipedia', sourceUrl: wikipediaUrls.get(item.id)
      || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replaceAll(' ', '_'))}` };
  }
  const query = new URLSearchParams({ title: item.title, author });
  return { ...item, sourceName: 'Open Library', sourceUrl: bookUrls.get(item.id)
    || `https://openlibrary.org/search?${query}` };
});

// Never discard prior discoveries, including on offline or partially failed runs.
const byId = new Map(previous.map((item) => [item.id, item]));
for (const item of editorial) {
  const old = byId.get(item.id);
  // Keep a previously resolved link when the current request cannot resolve it.
  if (old?.sourceUrl && ((item.sourceName === 'Open Library' && item.sourceUrl.includes('/search?'))
    || (item.sourceName === 'Wikipedia' && !wikipediaUrls.has(item.id)))) item.sourceUrl = old.sourceUrl;
  byId.set(item.id, item);
}

for (const item of passages) {
  const { passage } = item;
  if (!item.id || !item.title || !item.category || !item.summary || !item.keyTakeaway
      || !item.sourceUrl?.startsWith('https://') || !passage?.bookId || !passage.bookTitle
      || !passage.author || !passage.location || !passage.text || !passage.rights) {
    throw new Error(`Incomplete book passage: ${item.id}`);
  }
  if (editorialIds.has(item.id)) throw new Error(`Duplicate id: ${item.id}`);
  editorialIds.add(item.id);
  byId.set(item.id, {
    ...item, type: 'book', tags: [passage.bookTitle, passage.author, 'Passage'],
    actionSteps: [], timeMinutes: 2, difficulty: 'Easy', sourceName: passage.bookTitle,
  });
}

for (const book of readingList) {
  if (!book.id || !book.title || !book.author || !book.url?.startsWith('https://')
      || !book.source || !book.availability) throw new Error(`Incomplete book listing: ${book.id}`);
  if (editorialIds.has(book.id)) throw new Error(`Duplicate id: ${book.id}`);
  editorialIds.add(book.id);
  byId.set(book.id, {
    id: book.id, title: book.title, type: 'book', category: 'Strategy & Philosophy',
    tags: [book.title, book.author, ...(book.translator ? [book.translator] : [])],
    summary: book.availability,
    keyTakeaway: book.recordOnly ? 'View the book record at the source.' : 'Read the complete work at the source.',
    actionSteps: [], timeMinutes: 2, difficulty: 'Easy', sourceName: book.source, sourceUrl: book.url,
    bookListing: { bookId: book.id, bookTitle: book.title, author: book.author,
      ...(book.translator ? { translator: book.translator } : {}),
      availability: book.availability, ...(book.recordOnly ? { recordOnly: true } : {}) },
  });
}

let wikiFetched = 0;
let booksFetched = 0;
let wikiFailure;
let booksFailure;
const clean = (text) => typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';

if (wikiAvailable) {
  for (const [category, ...queries] of topics) {
    for (const query of queries) {
      await wait(250);
      try {
        const url = new URL('https://en.wikipedia.org/w/api.php');
        url.search = new URLSearchParams({
          action: 'query', format: 'json', formatversion: '2', generator: 'search',
          gsrsearch: query, gsrnamespace: '0', gsrlimit: '50', prop: 'extracts|info',
          exintro: '1', explaintext: '1', exsentences: '3', inprop: 'url',
        });
        const data = await getJson(url);
        if (data.error || (data.query?.pages && !Array.isArray(data.query.pages))) {
          throw new Error('invalid Wikipedia search response');
        }
        for (const page of data.query?.pages || []) {
          const title = clean(page.title);
          const extract = clean(page.extract);
          if (!Number.isSafeInteger(page.pageid) || !title || extract.length < 80
            || /\(disambiguation\)$/i.test(title) || /may refer to:?\s*$/i.test(extract)
            || !page.fullurl?.startsWith('https://en.wikipedia.org/wiki/')) continue;
          const id = `wiki-${page.pageid}`;
          if (editorialIds.has(id)) continue;
          byId.set(id, {
            id, title, type: 'concept', category, tags: [query, 'Wikipedia'],
            summary: `Wikipedia excerpt: ${extract}`,
            keyTakeaway: 'Use this introduction as a starting point, then consult the linked article for context and sources.',
            actionSteps: ['Read the linked article and identify one idea relevant to you.',
              'Check a cited source for context or limitations.',
              'Write down a question or practical connection to explore next.'],
            timeMinutes: 10, difficulty: 'Easy', sourceName: 'Wikipedia (CC BY-SA)', sourceUrl: page.fullurl,
          });
          wikiFetched++;
        }
      } catch (error) {
        wikiFailure = error.cause?.code || error.message;
        break;
      }
    }
    if (wikiFailure) break;
  }
}

if (booksAvailable) {
  for (const [category, ...queries] of topics) {
    for (const query of queries) {
      await wait(250);
      try {
        const url = new URL('https://openlibrary.org/search.json');
        url.search = new URLSearchParams({
          q: query, fields: 'key,title,author_name,first_publish_year', limit: '50',
        });
        const data = await getJson(url);
        if (!Array.isArray(data.docs)) throw new Error('invalid Open Library search response');
        for (const doc of data.docs) {
          const title = clean(doc.title);
          const author = clean(doc.author_name?.[0]);
          if (!/^\/works\/OL\d+W$/.test(doc.key || '') || !title || !author) continue;
          const id = `openlibrary-${doc.key.slice('/works/'.length)}`;
          byId.set(id, {
            id, title, type: 'book', category, tags: [query, 'Books'],
            summary: `Open Library lists ${title} by ${author}${Number.isInteger(doc.first_publish_year) ? `, first published in ${doc.first_publish_year}` : ''}. Consult the linked record for details; this listing is not a review.`,
            keyTakeaway: 'Use the library record to decide whether this book fits your learning goal.',
            actionSteps: ['Read the book record and check the author and edition.',
              'Look for a description, sample, or library copy before choosing it.',
              'If you read it, note one useful idea and how you might apply it.'],
            timeMinutes: 10, difficulty: 'Easy', sourceName: 'Open Library', sourceUrl: `https://openlibrary.org${doc.key}`,
          });
          booksFetched++;
        }
      } catch (error) {
        booksFailure = error.cause?.code || error.message;
        break;
      }
    }
    if (booksFailure) break;
  }
}

const items = [...byId.values()];
await mkdir(output, { recursive: true });
const files = [];
for (let offset = 0; offset < items.length; offset += 100) {
  const content = `${JSON.stringify(items.slice(offset, offset + 100), null, 2)}\n`;
  const hash = createHash('sha256').update(content).digest('hex');
  const filename = `catalog-${hash}.json`;
  try {
    await writeFile(path.join(output, filename), content, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  files.push(`/data/${filename}`);
}
const manifestTemp = path.join(output, `manifest-${process.pid}.tmp`);
await writeFile(manifestTemp, `${JSON.stringify({ files }, null, 2)}\n`);
await rename(manifestTemp, path.join(output, 'manifest.json'));
console.log(`Built ${items.length} items in ${files.length} chunks across ${new Set(items.map((item) => item.category)).size} categories.`);
console.log(`Wikipedia: ${wikiStatus}; ${wikiFetched} search results normalized${wikiFailure ? `; search stopped (${wikiFailure})` : ''}`);
console.log(`Open Library: ${bookStatus}; ${booksFetched} search results normalized${booksFailure ? `; search stopped (${booksFailure})` : ''}`);
