import type { Doc, Year } from './model'

/**
 * Talks to the Apps Script attached to your Google Sheet.
 *
 * The address and key are typed in once per device (Settings) and kept in
 * this browser only — never in the code, so the public site holds no data and
 * no way in.
 *
 * Requests are sent as `text/plain` so the browser does not first send a
 * CORS "preflight", which Apps Script cannot answer.
 */

export interface Connection {
  url: string
  key: string
}

const CONN_KEY = 'xt.connection'

export function getConnection(): Connection | null {
  try {
    const c = JSON.parse(localStorage.getItem(CONN_KEY) || 'null')
    return c && c.url && c.key ? c : null
  } catch {
    return null
  }
}

export function setConnection(c: Connection | null): void {
  if (c) localStorage.setItem(CONN_KEY, JSON.stringify(c))
  else localStorage.removeItem(CONN_KEY)
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'auth' | 'conflict' | 'server',
    readonly doc?: Doc
  ) {
    super(message)
  }
}

interface Reply {
  ok: boolean
  error?: string
  conflict?: boolean
  doc?: Doc
  version?: number
  imported?: string[]
  tab?: string
}

async function call(c: Connection, body: Record<string, unknown>): Promise<Reply> {
  let res: Response
  try {
    res = await fetch(c.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, key: c.key }),
      redirect: 'follow'
    })
  } catch {
    // A browser hides the real reason, so name the usual ones. Offline is the
    // only one that comes and goes; the rest need a fix in the deployment.
    throw new ApiError(
      navigator.onLine === false
        ? 'You’re offline. Changes are kept and will sync when you’re back online.'
        : 'Can’t reach your script. Open the Web App URL in a new tab: it should say “The Christmas Tracker backend is running.” If not, redeploy with Who has access: Anyone.',
      'network'
    )
  }
  let reply: Reply
  try {
    reply = await res.json()
  } catch {
    throw new ApiError(
      'The address didn’t answer like the Christmas Tracker script. Check the Web App URL and that it’s deployed for “Anyone”.',
      'server'
    )
  }
  if (!reply.ok) {
    if (reply.conflict) throw new ApiError('Changed on another device', 'conflict', reply.doc)
    if (reply.error === 'bad-key') throw new ApiError('The app key doesn’t match the one in your script.', 'auth')
    throw new ApiError(reply.error || 'The script reported an error.', 'server')
  }
  return reply
}

export async function loadDoc(c: Connection): Promise<Doc> {
  const r = await call(c, { action: 'load' })
  return r.doc!
}

/** Saves `doc` if the server is still at `baseVersion`; returns the new version. */
export async function saveDoc(c: Connection, doc: Doc, baseVersion: number): Promise<number> {
  const r = await call(c, { action: 'save', doc, baseVersion })
  return r.version!
}

/** Reads your existing "Christmas <year>" tabs into the app (years the app doesn't have yet). */
export async function importFromSheet(c: Connection): Promise<{ doc: Doc; imported: string[] }> {
  const r = await call(c, { action: 'import' })
  return { doc: r.doc!, imported: r.imported || [] }
}

/** Rebuilds the formatted "Christmas <year>" tab in the sheet from the app's data. */
export async function writeYearToSheet(c: Connection, year: string, data: Year): Promise<string> {
  const r = await call(c, { action: 'writeTab', year, data })
  return r.tab || `Christmas ${year}`
}
