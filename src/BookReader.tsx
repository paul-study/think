import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Lightbulb, X } from 'lucide-react'
import { loadBookSections, loadSectionPassages } from './services/book-reader'
import type { BookSection } from './services/book-reader'
import type { SmartItem } from './types'

export default function BookReader({ item, onClose }: { item: SmartItem; onClose: () => void }) {
  const [sections, setSections] = useState<BookSection[]>([])
  const [selected, setSelected] = useState('')
  const [passages, setPassages] = useState<string[]>([])
  const [position, setPosition] = useState(0)
  const [status, setStatus] = useState('Loading book contents…')
  const [error, setError] = useState('')
  const [tocAttempt, setTocAttempt] = useState(0)
  const [sectionAttempt, setSectionAttempt] = useState(0)
  const book = item.bookListing
  const sourceUrl = item.sourceUrl ?? ''

  useEffect(() => {
    const controller = new AbortController()
    loadBookSections(sourceUrl, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setSections(result)
      setStatus('')
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return
      setStatus('')
      setError(reason instanceof Error ? reason.message : 'Could not load book contents.')
    })
    return () => controller.abort()
  }, [sourceUrl, tocAttempt])

  useEffect(() => {
    if (!selected) return
    const section = sections.find((entry) => entry.href === selected)
    if (!section) return
    const controller = new AbortController()
    loadSectionPassages(sourceUrl, section, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setPassages(result)
      setStatus('')
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return
      setStatus('')
      setError(reason instanceof Error ? reason.message : 'Could not load passages.')
    })
    return () => controller.abort()
  }, [sourceUrl, sections, selected, sectionAttempt])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="reader" role="dialog" aria-modal="true" aria-label={`${item.title} passages`}>
      <div className="reader-top"><span className="reader-brand"><Lightbulb size={18} /> thinksmart.</span><button aria-label="Close reader" onClick={onClose}><X size={21} /></button></div>
      <div className="reader-body">
        <h2>{item.title}</h2>
        <p className="passage-source">{book?.author}{book?.translator ? ` · translated by ${book.translator}` : ''}<br />Source: Standard Ebooks. Check rights for your location and edition.</p>
        <label className="section-picker">Choose a section
          <select value={selected} onChange={(event) => {
            const value = event.target.value
            setSelected(value)
            setPassages([])
            setPosition(0)
            setError('')
            setStatus(value ? 'Loading passages…' : '')
          }} disabled={!sections.length}>
            <option value="">Select a section</option>
            {sections.map((section, index) => <option key={`${section.href}-${index}`} value={section.href}>{section.title}</option>)}
          </select>
        </label>
        <p className="passage-source">Passages load from GitHub when you choose a section; your selection is not saved by this app.</p>
        {status && <p className="notice" role="status">{status}</p>}
        {error && <div role="alert" className="notice">{error} <button className="inline-link" onClick={() => {
          setError('')
          setStatus(selected ? 'Loading passages…' : 'Loading book contents…')
          if (selected) setSectionAttempt((value) => value + 1)
          else setTocAttempt((value) => value + 1)
        }}>Try again</button></div>}
        {passages.length > 0 && <><p className="passage-source">Passage {position + 1} of {passages.length}</p><blockquote className="book-passage">{passages[position]}</blockquote></>}
        <div className="reader-tools"><a href={sourceUrl} target="_blank" rel="noreferrer">Read at Standard Ebooks <ArrowUpRight size={14} /></a></div>
      </div>
      <div className="reader-footer"><button disabled={position === 0 || !passages.length} onClick={() => setPosition((value) => value - 1)}><ChevronLeft size={18} /> Previous</button><button disabled={position >= passages.length - 1} onClick={() => setPosition((value) => value + 1)}>Next <ChevronRight size={18} /></button></div>
    </section>
  </div>
}
