export interface BookSection {
  title: string
  href: string
}

const epubNamespace = 'http://www.idpf.org/2007/ops'

export function bookSourceRoot(sourceUrl: string): string {
  const match = /^https:\/\/standardebooks\.org\/ebooks\/([a-z0-9_-]+(?:\/[a-z0-9_-]+)+)\/text$/.exec(sourceUrl)
  if (!match) throw new Error('This book does not have a supported reading source.')
  return `https://raw.githubusercontent.com/standardebooks/${match[1].replaceAll('/', '_')}/master/src/epub/`
}

function parseXml(content: string): Document {
  const document = new DOMParser().parseFromString(content, 'application/xhtml+xml')
  if (document.querySelector('parsererror')) throw new Error('The book source returned invalid content.')
  return document
}

async function fetchXml(url: string, signal: AbortSignal): Promise<Document> {
  const response = await fetch(url, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`The book source returned HTTP ${response.status}.`)
  return parseXml(await response.text())
}

export async function loadBookSections(sourceUrl: string, signal: AbortSignal): Promise<BookSection[]> {
  const root = bookSourceRoot(sourceUrl)
  const document = await fetchXml(`${root}toc.xhtml`, signal)
  const sections = Array.from(document.querySelectorAll('nav#toc a')).flatMap((link) => {
    const href = link.getAttribute('href') ?? ''
    const title = link.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    return title && /^text\/[a-z0-9_-]+\.xhtml(?:#[a-z0-9_.:-]+)?$/i.test(href) ? [{ title, href }] : []
  })
  if (!sections.length) throw new Error('No readable sections were found in this book.')
  return sections
}

export async function loadSectionPassages(sourceUrl: string, section: BookSection, signal: AbortSignal): Promise<string[]> {
  if (!/^text\/[a-z0-9_-]+\.xhtml(?:#[a-z0-9_.:-]+)?$/i.test(section.href)) {
    throw new Error('The book section has an invalid address.')
  }
  const document = await fetchXml(`${bookSourceRoot(sourceUrl)}${section.href}`, signal)
  const fragment = section.href.split('#')[1]
  const target = fragment ? document.getElementById(fragment) : document.querySelector('body')
  if (!target) throw new Error('The selected section could not be found in the book.')
  const container = /^h[1-6]$/i.test(target.localName) ? target.closest('section') ?? target : target
  const paragraphs = (container.localName === 'p' ? [container] : Array.from(container.querySelectorAll('p')))
    .filter((paragraph) => !paragraph.closest('header') && !paragraph.getAttributeNS(epubNamespace, 'type')?.split(/\s+/).includes('title'))
  const passages = paragraphs.map((paragraph) => {
    const copy = paragraph.cloneNode(true) as Element
    for (const link of Array.from(copy.querySelectorAll('a'))) {
      if (link.getAttributeNS(epubNamespace, 'type')?.split(/\s+/).includes('noteref')) link.remove()
    }
    return copy.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  }).filter(Boolean)
  if (!passages.length) throw new Error('No passages were found in this section. Try another section.')
  return passages
}
