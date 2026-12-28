import { useSyncExternalStore } from 'react'
import { type Doc, type Op, type Profile, type Year, applyOp } from './model'
import { ApiError, getConnection, loadDoc, saveDoc } from './api'
import { sampleDoc } from './sample'

/**
 * The sync engine.
 *
 * Every change is applied here at once (the screen never waits for the
 * network) and queued. The queue is sent to the sheet shortly after the last
 * change. If another device saved first, the newer document is fetched, the
 * queued changes are replayed on top of it, and the save is tried again — so
 * edits made on the phone and the laptop at the same time both survive.
 *
 * The document and the queue are also kept in this browser, so a closed tab
 * or a dead signal loses nothing; they go up the next time the app is open
 * and online.
 */

export type SyncStatus = 'local' | 'loading' | 'saving' | 'synced' | 'offline' | 'error'

export interface State {
  doc: Doc
  status: SyncStatus
  error?: string
  lastSync?: string
  canUndo: boolean
}

const DOC_KEY = 'xt.doc'
const QUEUE_KEY = 'xt.queue'
const BASE_KEY = 'xt.base'

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

let doc: Doc = read<Doc | null>(DOC_KEY, null) ?? sampleDoc(new Date().getFullYear())
let queue: Op[] = read<Op[]>(QUEUE_KEY, [])
/** The server version `doc` was built on (before the queued changes). */
let base: number = read<number>(BASE_KEY, 0)
let state: State = { doc, status: getConnection() ? 'loading' : 'local', canUndo: false }
const listeners = new Set<() => void>()
type UndoEntry = { year: string; before: Year | undefined } | { profiles: Record<string, Profile> | undefined }
const undoStack: UndoEntry[] = []

function persist(): void {
  localStorage.setItem(DOC_KEY, JSON.stringify(doc))
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  localStorage.setItem(BASE_KEY, JSON.stringify(base))
}

function set(patch: Partial<State>): void {
  state = { ...state, doc, canUndo: undoStack.length > 0, ...patch }
  listeners.forEach(l => l())
}

let saveTimer: number | undefined
let saving = false
let retryMs = 4000

function schedule(ms = 700): void {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(flush, ms)
}

async function flush(): Promise<void> {
  const conn = getConnection()
  if (!conn) return
  if (saving || queue.length === 0) return
  saving = true
  set({ status: 'saving', error: undefined })
  const sent = queue.length
  try {
    const version = await saveDoc(conn, { ...doc, updatedAt: new Date().toISOString() }, base)
    base = version
    queue = queue.slice(sent)
    doc = { ...doc, version }
    retryMs = 4000
    persist()
    set({ status: queue.length ? 'saving' : 'synced', lastSync: new Date().toISOString() })
  } catch (e) {
    if (e instanceof ApiError && e.kind === 'conflict' && e.doc) {
      // Another device saved first: rebuild on top of theirs and try again.
      base = e.doc.version
      doc = queue.reduce(applyOp, e.doc)
      persist()
      set({})
      saving = false
      return flush()
    }
    const offline = e instanceof ApiError && e.kind === 'network'
    set({ status: offline ? 'offline' : 'error', error: (e as Error).message })
    saving = false
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(flush, retryMs)
    retryMs = Math.min(retryMs * 2, 60000)
    return
  }
  saving = false
  if (queue.length) schedule(200)
}

/** Fetches the sheet's copy; replaces ours only if it is newer and nothing is waiting to go up. */
export async function refresh(): Promise<void> {
  const conn = getConnection()
  if (!conn) {
    set({ status: 'local' })
    return
  }
  if (queue.length) return flush()
  if (saving) return
  try {
    const server = await loadDoc(conn)
    if (queue.length || saving) return
    if (server.version !== base || state.status === 'loading') {
      base = server.version
      doc = server
      persist()
    }
    set({ status: 'synced', error: undefined, lastSync: new Date().toISOString() })
  } catch (e) {
    const offline = e instanceof ApiError && e.kind === 'network'
    set({ status: offline ? 'offline' : 'error', error: (e as Error).message })
  }
}

export function dispatch(op: Op, undoable = true): void {
  if (undoable && (op.t === 'setProfile' || op.t === 'setProfiles')) {
    undoStack.push({ profiles: doc.profiles })
    if (undoStack.length > 30) undoStack.shift()
  } else if (undoable && 'year' in op) {
    undoStack.push({ year: op.year, before: doc.years[op.year] })
    if (undoStack.length > 30) undoStack.shift()
  }
  doc = applyOp(doc, op)
  if (getConnection()) {
    queue.push(op)
    persist()
    set({ status: 'saving' })
    schedule()
  } else {
    persist()
    set({})
  }
}

export function undo(): void {
  const last = undoStack.pop()
  if (!last) return
  if ('profiles' in last) return dispatch({ t: 'setProfiles', profiles: last.profiles }, false)
  dispatch(
    last.before ? { t: 'setYear', year: last.year, data: last.before } : { t: 'removeYear', year: last.year },
    false
  )
}

/** Replaces everything with a document straight from the server (after connecting or importing). */
export function adopt(server: Doc): void {
  doc = server
  base = server.version
  queue = []
  undoStack.length = 0
  persist()
  set({ status: getConnection() ? 'synced' : 'local', error: undefined, lastSync: new Date().toISOString() })
}

/** Forgets the connection's data on this device and goes back to the sample. */
export function resetLocal(): void {
  doc = sampleDoc(new Date().getFullYear())
  base = 0
  queue = []
  undoStack.length = 0
  persist()
  set({ status: getConnection() ? 'loading' : 'local' })
}

export function pendingCount(): number {
  return queue.length
}

export function useStore(): State {
  return useSyncExternalStore(
    l => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state
  )
}

// Keep the devices in step: check on opening, on coming back to the tab, on
// reconnecting, and every 30 seconds while the app is in front.
export function startSync(): void {
  refresh()
  window.addEventListener('online', () => refresh())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh()
  })
  window.setInterval(() => {
    if (document.visibilityState === 'visible') refresh()
  }, 30000)
}
