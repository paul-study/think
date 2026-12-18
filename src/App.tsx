import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clock3, Compass, Home, Lightbulb, Menu, Search, Shuffle, Sparkles, Target, X, Zap } from 'lucide-react'
import { loadCatalog, makeSearch, searchWider } from './services/catalog'
import type { SmartItem } from './types'
import BookReader from './BookReader'
import './App.css'

type Page = 'home' | 'books' | 'lookup' | 'actions'
const nav: { id: Page; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home }, { id: 'lookup', label: 'Look Up', icon: Search },
  { id: 'books', label: 'Books', icon: BookOpen },
  { id: 'actions', label: 'Things to Do', icon: Target },
]
const categoryColors = ['peach', 'lavender', 'mint', 'yellow', 'blue', 'pink']
const colorFor = (category: string) => categoryColors[Array.from(category).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % categoryColors.length]
const prettyType = (type: string) => type.replace('-', ' ')
const duration = (minutes: number) => minutes === 60 ? '60 min' : `${minutes} min`

function App() {
  const [catalog, setCatalog] = useState<SmartItem[]>([])
  const [catalogError, setCatalogError] = useState('')
  const [page, setPage] = useState<Page>('home')
  const [query, setQuery] = useState('')
  const [bookQuery, setBookQuery] = useState('')
  const [category, setCategory] = useState('All categories')
  const [type, setType] = useState('All types')
  const [time, setTime] = useState('Any time')
  const [limit, setLimit] = useState(12)
  const [live, setLive] = useState<SmartItem[] | null>(null)
  const [liveStatus, setLiveStatus] = useState('')
  const [deck, setDeck] = useState<SmartItem[]>([])
  const [bookReader, setBookReader] = useState<SmartItem | null>(null)
  const [position, setPosition] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const touchStart = useRef(0)
  const searchRequest = useRef(0)
  const items = catalog
  const index = useMemo(() => makeSearch(items), [items])
  const categories = useMemo(() => [...new Set(items.map((item) => item.category))].sort(), [items])
  const passages = useMemo(() => items.filter((item) => item.passage), [items])
  const books = useMemo(() => {
    const groups = new Map<string, SmartItem[]>()
    for (const item of items) {
      const book = item.passage ?? item.bookListing
      if (!book) continue
      groups.set(book.bookId, [...(groups.get(book.bookId) ?? []), item])
    }
    return [...groups.values()]
  }, [items])
  const filteredBooks = useMemo(() => {
    const search = bookQuery.trim().toLocaleLowerCase()
    return books.filter((group) => {
      const book = group[0].passage ?? group[0].bookListing
      return book && [book.bookTitle, book.author, book.translator ?? ''].some((value) => value.toLocaleLowerCase().includes(search))
    })
  }, [books, bookQuery])
  const picks = useMemo(() => {
    if (!passages.length) return []
    const seed = Math.floor(Date.now() / 86400000) % passages.length
    return Array.from({ length: Math.min(5, passages.length) }, (_, i) => passages[(seed + i) % passages.length])
  }, [passages])
  const current = deck[position]

  useEffect(() => { loadCatalog().then(setCatalog).catch((error: Error) => setCatalogError(error.message)) }, [])
  useEffect(() => { setLimit(12) }, [query, category, type, time, page])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setPage('lookup'); setTimeout(() => searchRef.current?.focus(), 0)
      }
      if (!deck.length) return
      if (event.key === 'Escape') setDeck([])
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return
      if (event.key === 'ArrowRight') setPosition((i) => Math.min(i + 1, deck.length - 1))
      if (event.key === 'ArrowLeft') setPosition((i) => Math.max(i - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deck])
  const openDeck = (selected: SmartItem[], start = 0) => { if (selected.length) { setPosition(start); setDeck(selected) } }
  const go = (destination: Page) => { searchRequest.current++; setPage(destination); setMenuOpen(false); setLive(null); setLiveStatus(''); setCategory('All categories'); setType('All types'); setTime('Any time') }
  const filtered = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]))
    const matches = query.trim() ? index.search(query.trim()).map((result) => byId.get(result.id)).filter((item): item is SmartItem => !!item) : items
    return matches.filter((item) => (page !== 'actions' || item.type === 'action' || item.type === 'skill')
      && (category === 'All categories' || item.category === category)
      && (type === 'All types' || item.type === type)
      && (time === 'Any time' || (!item.bookListing && (time === 'Weekend' ? item.timeMinutes === 60 : item.timeMinutes <= Number(time)))))
  }, [items, index, query, page, category, type, time])
  const runLive = useCallback(async () => {
    if (!query.trim()) { setLiveStatus('Enter a search term to explore wider knowledge.'); return }
    const request = ++searchRequest.current
    setLiveStatus('Searching Wikipedia and Open Library…'); setLive(null)
    try { const results = await searchWider(query.trim()); if (request === searchRequest.current) { setLive(results); setLiveStatus(results.length ? '' : 'No live results found. Try another search.') } }
    catch (error) { if (request === searchRequest.current) setLiveStatus(error instanceof Error ? error.message : 'Live search is unavailable.') }
  }, [query])
  useEffect(() => {
    if (page !== 'lookup' || !query.trim() || !catalog.length || index.search(query.trim()).length) return
    const timer = window.setTimeout(() => { void runLive() }, 800)
    return () => { window.clearTimeout(timer); searchRequest.current++ }
  }, [page, query, catalog.length, index, runLive])
  const randomPassage = () => {
    if (passages.length) openDeck([passages[Math.floor(Math.random() * passages.length)]])
  }
  const itemCard = useCallback((item: SmartItem, collection: SmartItem[], i: number) => (
    <button className="idea-card" key={item.id} onClick={() => openDeck(collection, i)}>
      <div className={`card-art ${colorFor(item.category)}`}>
        <span className="art-label">{prettyType(item.type)}</span>
        <span className="art-symbol">{item.type === 'book' ? <BookOpen /> : item.type === 'action' || item.type === 'skill' ? <Zap /> : <Sparkles />}</span>
        <ArrowUpRight className="art-arrow" size={18} />
      </div>
      <div className="idea-meta"><span>{item.category}</span>{!item.bookListing && <><span>·</span><span>{duration(item.timeMinutes)}</span></>}</div>
      <h3>{item.title}</h3>
      <p>{item.keyTakeaway || item.summary}</p>
      <div className="card-bottom"><span>Explore idea</span><ArrowRight size={15} /></div>
    </button>
  ), [])

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => go('home')}><span className="brand-icon"><Lightbulb size={21} /></span><span>think<span className="brand-light">smart</span><b>.</b></span></button>
      <div className="sidebar-label">EXPLORE</div>
      <nav className="side-nav">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={page === id ? 'active' : ''} onClick={() => go(id)}><Icon size={19} /><span>{label}</span></button>)}</nav>
      <div className="sidebar-bottom">
        <div className="side-note"><div className="side-note-icon"><Sparkles size={17} /></div><strong>A little smarter,<br />every day.</strong><p>Small ideas can lead to big things.</p></div>
      </div>
    </aside>
    <div className="main-wrap">
      <header className="topbar"><button className="mobile-menu" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button><div className="top-crumb"><span>Explore</span><ChevronRight size={14} /><strong>{nav.find((n) => n.id === page)?.label}</strong></div>
        <div className="top-actions"><button className="search-trigger" aria-label="Search for anything" onClick={() => { go('lookup'); setTimeout(() => searchRef.current?.focus(), 0) }}><Search size={17} /><span>Search for anything...</span><kbd>⌘ K</kbd></button></div>
      </header>
      <main className="main-content">
        {page === 'home' && <>
          <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot" /> A LITTLE READING, A BIG IDEA</div><h1>A little wiser,<br /><em>every day.</em></h1><p className="lead">Discover a passage, consider an idea, and read further.</p><div className="hero-buttons"><button className="button primary" onClick={() => go('books')}>Explore books <ArrowRight size={17} /></button><button className="button text-button" onClick={randomPassage} disabled={!passages.length}><Shuffle size={17} /> Surprise me</button></div></div>
            <div className="hero-illustration" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><span className="hero-star star-one">✳</span><span className="hero-star star-two">✦</span><span className="hero-star star-three">✧</span><div className="bulb-circle"><Lightbulb size={77} strokeWidth={1.2} /></div><div className="floating-label label-one"><Sparkles size={15} /> bright ideas</div><div className="floating-label label-two"><Zap size={15} /> real action</div></div>
          </div>
          <div className="dashboard-row">
            <section className="progress-card"><div className="progress-heading"><div><span className="overline">THE READING LIBRARY</span><h2>Read at your own pace <span>✦</span></h2></div><div className="date-tag">{new Date().toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</div></div><div className="progress-stats"><div><div className="stat-icon purple"><BookOpen size={18} /></div><div><strong>{books.length}</strong><span>books</span></div></div><div><div className="stat-icon green"><Sparkles size={18} /></div><div><strong>{passages.length}</strong><span>curated passages</span></div></div></div></section>
            <button className="random-card" onClick={randomPassage} disabled={!passages.length}><span className="random-icon"><Shuffle size={21} /></span><span className="random-spark">✳</span><strong>Not sure where<br />to start?</strong><span>Read a passage from the library.</span><span className="random-link">Surprise me <ArrowUpRight size={16} /></span></button>
          </div>
          <div className="section-heading"><div><div className="overline">A FRESH PERSPECTIVE</div><h2>Today’s passages <span className="heading-spark">✳</span></h2><p>A rotating selection from the library, the same for everyone.</p></div><button className="inline-link" onClick={() => go('books')}>Explore all books <ArrowRight size={16} /></button></div>
          {catalogError && <p className="notice">{catalogError}</p>}
          <div className="card-grid home-grid">{picks.map((item, i) => itemCard(item, picks, i))}</div>
        </>}
        {page === 'books' && <><div className="page-heading"><div className="overline">THE READING LIBRARY</div><h1>Books worth exploring.</h1><p>Read selected passages here, or follow a link to read a complete book elsewhere.</p></div><div className="explore-search"><Search size={21} /><input aria-label="Search books" value={bookQuery} onChange={(event) => setBookQuery(event.target.value)} placeholder="Search by title, author or translator..." /></div>{catalogError && <p className="notice">{catalogError}</p>}<div className="results-heading"><p>{filteredBooks.length} {filteredBooks.length === 1 ? 'book' : 'books'}</p></div><div className="stash-grid">{filteredBooks.map((group) => { const item = group[0]; const book = item.passage ?? item.bookListing; if (!book) return null; return <div className="stash-card" key={book.bookId}><div className="stash-top"><span><BookOpen /></span></div><h3>{book.bookTitle}</h3><p>{book.author}{book.translator ? ` · translated by ${book.translator}` : ''}</p><p>{item.passage ? item.passage.rights : item.bookListing?.availability}</p><div className="stash-footer">{item.passage ? <><span>{group.length} passages</span><button onClick={() => openDeck(group)}>Read passages <ArrowRight size={15} /></button></> : item.bookListing?.recordOnly ? <><span>External link</span><a href={item.sourceUrl} target="_blank" rel="noreferrer">View book record <ArrowUpRight size={15} /></a></> : <><span>Online passages</span><button onClick={() => setBookReader(item)}>Read passages <ArrowRight size={15} /></button></>}</div></div> })}</div>{!filteredBooks.length && !catalogError && <p className="notice">No books found.</p>}</>}
        {(page === 'lookup' || page === 'actions') && <><div className="page-heading"><div className="overline">{page === 'lookup' ? 'A WORLD OF GOOD IDEAS' : 'LESS SCROLLING, MORE DOING'}</div><h1>{page === 'lookup' ? 'Look up anything.' : 'Make ideas happen.'}</h1><p>{page === 'lookup' ? 'Find a fresh perspective, one idea at a time.' : 'Small steps that make a real difference.'}</p></div>
          <div className="explore-search"><Search size={21} /><input ref={searchRef} value={query} onChange={(event) => { searchRequest.current++; setQuery(event.target.value); setLive(null); setLiveStatus('') }} placeholder={page === 'lookup' ? 'Search ideas, concepts, books and more...' : 'Find something to do...'} onKeyDown={(event) => { if (event.key === 'Enter' && page === 'lookup') void runLive() }} />{query && <button aria-label="Clear search" onClick={() => { searchRequest.current++; setQuery(''); setLive(null); setLiveStatus('') }}><X size={18} /></button>}</div>
          <div className="filters"><label><span className="sr-only">Category</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option>All categories</option>{categories.map((name) => <option key={name}>{name}</option>)}</select><ChevronDown size={15} /></label>{page === 'lookup' && <label><span className="sr-only">Type</span><select value={type} onChange={(e) => setType(e.target.value)}><option>All types</option>{['concept', 'book', 'mental-model', 'action', 'skill', 'insight'].map((value) => <option value={value} key={value}>{prettyType(value)}</option>)}</select><ChevronDown size={15} /></label>}<label><span className="sr-only">Time required</span><select value={time} onChange={(e) => setTime(e.target.value)}><option>Any time</option><option value="2">Up to 2 min</option><option value="5">Up to 5 min</option><option value="10">Up to 10 min</option><option value="30">Up to 30 min</option><option>Weekend</option></select><ChevronDown size={15} /></label>{page === 'actions' && <div className="time-chips">{[['2', '2 min'], ['10', '10 min'], ['30', '30 min'], ['Weekend', 'Weekend']].map(([value, label]) => <button className={time === value ? 'selected' : ''} key={value} onClick={() => setTime(time === value ? 'Any time' : value)}>{label}</button>)}</div>}</div>
          {page === 'lookup' && <div className="wider-banner"><div><span className="banner-icon"><Compass size={21} /></span><span><strong>Curious about something else?</strong><small>Explore beyond your local library with Wikipedia & Open Library.</small></span></div><button onClick={() => void runLive()}>Search wider knowledge <ArrowUpRight size={16} /></button></div>}
          {liveStatus && <p className="notice" role="status">{liveStatus}</p>}
          {live && <><div className="results-heading"><h2>Wider knowledge</h2><button className="inline-link" onClick={() => setLive(null)}>Close results <X size={15} /></button></div><div className="card-grid">{live.map((item, i) => itemCard(item, live, i))}</div></>}
          <div className="results-heading"><div><h2>{page === 'lookup' ? 'Explore the library' : 'Find your next action'}</h2><p>{filtered.length} {filtered.length === 1 ? 'idea' : 'ideas'} to explore</p></div></div>
          {catalogError && <p className="notice">{catalogError}</p>}
          <div className="card-grid">{filtered.slice(0, limit).map((item, i) => itemCard(item, filtered, i))}</div>
          {!filtered.length && <div className="empty-state">No ideas found. Try a different search or filter.</div>}
          {limit < filtered.length && <button className="button outline load-more" onClick={() => setLimit((n) => n + 12)}>Load more <ArrowDownLeft size={16} /></button>}
        </>}
      </main>
      <footer>Made for curious minds <span>✳</span> Keep thinking, keep growing.</footer>
    </div>
    <nav className="mobile-nav">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={page === id ? 'active' : ''} onClick={() => go(id)}><Icon size={19} /><span>{label}</span></button>)}</nav>
    {current && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDeck([]) }}><section className="reader" role="dialog" aria-modal="true" aria-label={current.title} onTouchStart={(e) => { touchStart.current = e.touches[0].clientX }} onTouchEnd={(e) => { const delta = e.changedTouches[0].clientX - touchStart.current; if (delta < -60) setPosition((i) => Math.min(i + 1, deck.length - 1)); if (delta > 60) setPosition((i) => Math.max(i - 1, 0)) }}>
      <div className="reader-top"><span className="reader-brand"><Lightbulb size={18} /> thinksmart.</span><span>{position + 1} / {deck.length}</span><button aria-label="Close reader" onClick={() => setDeck([])}><X size={21} /></button></div><div className="segments">{deck.map((item, i) => <span className={i <= position ? 'filled' : ''} key={`${item.id}-${i}`} />)}</div>
      <div className="reader-body"><div className={`reader-icon ${colorFor(current.category)}`}><Sparkles /></div><div className="idea-meta"><span>{current.category}</span><span>·</span><span>{current.passage ? 'book passage' : prettyType(current.type)}</span>{!current.bookListing && <><span>·</span><Clock3 size={14} /><span>{duration(current.timeMinutes)}</span></>}</div><h2>{current.title}</h2>{current.passage && <><blockquote className="book-passage">{current.passage.text}</blockquote><p className="passage-source">{current.passage.bookTitle} · {current.passage.author}{current.passage.translator ? ` · translated by ${current.passage.translator}` : ''} · {current.passage.location}<br />{current.passage.rights}</p></>}{current.bookListing && <p className="passage-source">{current.bookListing.author}{current.bookListing.translator ? ` · translated by ${current.bookListing.translator}` : ''}</p>}<p className="reader-summary">{current.summary}</p>{!current.bookListing && <div className="takeaway"><span>THE BIG IDEA</span><strong>{current.keyTakeaway}</strong></div>}
        {current.actionSteps.length > 0 && <><h3>Put it into practice <span>✳</span></h3><ol className="steps">{current.actionSteps.map((step, i) => <li key={`${step}-${i}`}>{step}</li>)}</ol></>}
        {current.sourceUrl && <div className="reader-tools">{current.bookListing && !current.bookListing.recordOnly && <button onClick={() => { setDeck([]); setBookReader(current) }}>Read passages <ArrowRight size={14} /></button>}<a href={current.sourceUrl} target="_blank" rel="noreferrer">{current.bookListing?.recordOnly ? 'View book record' : current.passage || current.bookListing ? 'Read full book' : 'Source'} <ArrowUpRight size={14} /></a></div>}
      </div><div className="reader-footer"><button disabled={position === 0} onClick={() => setPosition(position - 1)}><ChevronLeft size={18} /> Previous</button><span>{current.bookListing ? 'External link' : `${current.difficulty} · ${duration(current.timeMinutes)}`}</span><button disabled={position === deck.length - 1} onClick={() => setPosition(position + 1)}>Next <ChevronRight size={18} /></button></div>
    </section></div>}
    {bookReader && <BookReader item={bookReader} onClose={() => setBookReader(null)} />}
  </div>
}

export default App
