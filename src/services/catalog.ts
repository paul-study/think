import MiniSearch from 'minisearch'
import type { SmartItem } from '../types'

export async function loadCatalog(): Promise<SmartItem[]> {
  const response = await fetch('/data/manifest.json')
  if (!response.ok) throw new Error('The local catalog could not be loaded.')
  const manifest: { files: string[] } = await response.json()
  const chunks = await Promise.all(manifest.files.map(async (file) => {
    const result = await fetch(file.startsWith('/') ? file : `/data/${file}`)
    if (!result.ok) throw new Error('A catalog section could not be loaded.')
    return result.json() as Promise<SmartItem[]>
  }))
  return chunks.flat()
}

export function makeSearch(items: SmartItem[]) {
  const index = new MiniSearch<SmartItem>({
    fields: ['title', 'summary', 'category', 'tags'],
    storeFields: ['id'],
    searchOptions: { boost: { title: 3 }, prefix: true, fuzzy: 0.2 },
  })
  index.addAll(items)
  return index
}

export async function searchWider(query: string): Promise<SmartItem[]> {
  const wikipedia = fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=8&prop=extracts|info&exintro=1&explaintext=1&exsentences=3&inprop=url&format=json&origin=*`)
    .then(async (r) => {
      if (!r.ok) throw new Error('Wikipedia is unavailable')
      const data = await r.json()
      return Object.values(data.query?.pages ?? {}).map((raw) => {
        const page = raw as { pageid: number; title: string; extract?: string; fullurl?: string }
        return {
          id: `wiki-${page.pageid}`, title: page.title, type: 'concept', category: 'Science & Curiosity',
          tags: ['Wikipedia'], summary: page.extract || `Explore ${page.title} on Wikipedia.`,
          keyTakeaway: `Explore the evidence and ideas behind ${page.title}.`,
          actionSteps: [`Write down one thing you learned about ${page.title}.`, 'Connect it to a situation in your own life.'],
          timeMinutes: 5, difficulty: 'Easy', sourceName: 'Wikipedia', sourceUrl: page.fullurl,
        } as SmartItem
      })
    })
  const books = fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(query)}&limit=8&fields=key,title,author_name,first_publish_year`)
    .then(async (r) => {
      if (!r.ok) throw new Error('Open Library is unavailable')
      const data = await r.json()
      return (data.docs ?? []).map((book: { key: string; title: string; author_name?: string[]; first_publish_year?: number }) => ({
        id: `book-${book.key}`, title: book.title, type: 'book', category: 'Books',
        tags: ['Books', ...(book.author_name ?? []).slice(0, 2)],
        summary: `${book.title}${book.author_name?.length ? ` by ${book.author_name.join(', ')}` : ''}${book.first_publish_year ? `, first published in ${book.first_publish_year}` : ''}. Explore this book on Open Library and consider what you could learn from its ideas.`,
        keyTakeaway: 'Choose one idea from this book to explore further.',
        actionSteps: ['Read the book description or a sample.', 'Write down one idea you want to explore.'],
        timeMinutes: 10, difficulty: 'Easy', sourceName: 'Open Library', sourceUrl: `https://openlibrary.org${book.key}`,
      } as SmartItem))
    })
  const results = await Promise.allSettled([wikipedia, books])
  const items = results.flatMap((result) => result.status === 'fulfilled' ? result.value : [])
  if (results.every((result) => result.status === 'rejected')) throw new Error('Live search is unavailable. Check your connection and try again.')
  return items
}
