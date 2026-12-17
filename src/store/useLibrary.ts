import { useEffect, useState } from 'react'
import type { ActionLog, SmartItem, Stash } from '../types'

const today = () => new Date().toLocaleDateString('en-CA')
const starters: Stash[] = [
  { id: 'remember', name: 'Must Remember', description: 'Ideas worth coming back to.', emoji: '💡', itemIds: [], createdAt: new Date().toISOString() },
  { id: 'week', name: 'Try This Week', description: 'A little inspiration for the days ahead.', emoji: '⚡', itemIds: [], createdAt: new Date().toISOString() },
  { id: 'models', name: 'Mental Models', description: 'Better tools for better thinking.', emoji: '🧠', itemIds: [], createdAt: new Date().toISOString() },
]
const emptyLog: ActionLog = { queue: [], checkedSteps: {}, completed: [], completionDates: [], completedByDate: {}, notes: {}, readDates: {} }
interface Library { stashes: Stash[]; log: ActionLog; custom: SmartItem[]; dark: boolean }
const initial: Library = { stashes: starters, log: emptyLog, custom: [], dark: false }

export function useLibrary() {
  const [library, setLibrary] = useState<Library>(() => {
    try {
      const saved = localStorage.getItem('think-smart-library')
      return saved ? { ...initial, ...JSON.parse(saved) } : initial
    } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem('think-smart-library', JSON.stringify(library)) } catch { /* Storage may be unavailable. */ }
    document.documentElement.classList.toggle('dark', library.dark)
  }, [library])
  const changeLog = (fn: (log: ActionLog) => ActionLog) => setLibrary((old) => ({ ...old, log: fn(old.log) }))
  const queue = (item: SmartItem) => setLibrary((old) => ({
    ...old,
    custom: item.id.startsWith('wiki-') || item.id.startsWith('book-') ? [...old.custom.filter((x) => x.id !== item.id), item] : old.custom,
    log: { ...old.log, queue: old.log.queue.includes(item.id) ? old.log.queue.filter((x) => x !== item.id) : [...old.log.queue, item.id] },
  }))
  const toggleStep = (id: string, index: number) => changeLog((log) => {
    const current = log.checkedSteps[id] ?? []
    return { ...log, checkedSteps: { ...log.checkedSteps, [id]: current.includes(index) ? current.filter((x) => x !== index) : [...current, index] } }
  })
  const complete = (id: string) => changeLog((log) => ({
    ...log, completed: log.completed.includes(id) ? log.completed : [...log.completed, id],
    queue: log.queue.filter((x) => x !== id),
    completionDates: [...new Set([...log.completionDates, today()])],
    completedByDate: { ...log.completedByDate, [today()]: [...new Set([...(log.completedByDate?.[today()] ?? []), id])] },
  }))
  const read = (id: string) => changeLog((log) => ({
    ...log, readDates: { ...log.readDates, [today()]: [...new Set([...(log.readDates[today()] ?? []), id])] },
  }))
  const note = (id: string, value: string) => changeLog((log) => ({ ...log, notes: { ...log.notes, [id]: value } }))
  const save = (stashId: string, item: SmartItem) => setLibrary((old) => ({
    ...old,
    custom: item.id.startsWith('wiki-') || item.id.startsWith('book-') ? [...old.custom.filter((x) => x.id !== item.id), item] : old.custom,
    stashes: old.stashes.map((stash) => stash.id === stashId ? { ...stash, itemIds: stash.itemIds.includes(item.id) ? stash.itemIds.filter((x) => x !== item.id) : [...stash.itemIds, item.id] } : stash),
  }))
  const updateStashes = (fn: (stashes: Stash[]) => Stash[]) => setLibrary((old) => ({ ...old, stashes: fn(old.stashes) }))
  const addCustom = (item: SmartItem) => setLibrary((old) => ({ ...old, custom: [...old.custom, item] }))
  const toggleDark = () => setLibrary((old) => ({ ...old, dark: !old.dark }))
  const dates = new Set(library.log.completionDates)
  let streak = 0
  const cursor = new Date()
  if (!dates.has(today())) cursor.setDate(cursor.getDate() - 1)
  while (dates.has(cursor.toLocaleDateString('en-CA'))) { streak++; cursor.setDate(cursor.getDate() - 1) }
  return { ...library, queue, toggleStep, complete, read, note, save, updateStashes, addCustom, toggleDark, streak, today: today() }
}
