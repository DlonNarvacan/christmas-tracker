import { useState } from 'react'
import { type Doc, type Year, carryOver, emptyYear } from '../data/model'
import { getConnection, importFromSheet, loadDoc, setConnection, writeYearToSheet } from '../data/api'
import { adopt, dispatch, pendingCount, refresh, resetLocal, useStore } from '../data/store'
import { THEMES, type ThemePref, getThemePref, setThemePref } from '../theme'
import { toast } from '../toast'
import { Icon } from '../ui'

export function Settings({ year, data, setYear }: { year: string; data: Year; setYear: (y: string) => void }) {
  const st = useStore()
  const conn = getConnection()
  const [url, setUrl] = useState(conn?.url || '')
  const [key, setKey] = useState(conn?.key || '')
  const [busy, setBusy] = useState<string | null>(null)
  const [theme, setTheme] = useState<ThemePref>(getThemePref())
  const years = Object.keys(st.doc.years).sort().reverse()

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label)
    try {
      await fn()
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const connect = () =>
    run('connect', async () => {
      const c = { url: url.trim(), key: key.trim() }
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(c.url) && !(import.meta.env.DEV && c.url.startsWith('http://localhost'))) throw new Error('The address should start with https://script.google.com/')
      if (!c.key) throw new Error('Type the app key from your script.')
      const server: Doc = await loadDoc(c)
      setConnection(c)
      if (!Object.keys(server.years).length) {
        // A fresh script: bring in the existing Christmas tabs straight away.
        const r = await importFromSheet(c)
        adopt(r.doc)
        toast(r.imported.length ? `Connected · imported ${r.imported.join(', ')}` : 'Connected')
        const latest = Object.keys(r.doc.years).sort().pop()
        if (latest) setYear(latest)
      } else {
        adopt(server)
        toast('Connected to your sheet')
        const latest = Object.keys(server.years).sort().pop()
        if (latest) setYear(latest)
      }
    })

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Settings</h1>
      </div>

      <section className="card stack">
        <div className="row between">
          <h2>Google Sheet</h2>
          {conn ? <span className="chip pos">Connected</span> : <span className="chip warn">Not connected</span>}
        </div>
        {!conn && (
          <div className="note">
            You’re looking at <b>sample data</b>. Connect your sheet to see your own list on every device. The
            setup steps are in the project’s README (about 10 minutes, once).
          </div>
        )}
        <label className="field">
          <span>Web App URL</span>
          <input className="input mono" style={{ fontSize: 13 }} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" />
        </label>
        <label className="field">
          <span>App key</span>
          <input className="input mono" type="password" value={key} onChange={e => setKey(e.target.value)} placeholder="The APP_KEY you set in the script" autoComplete="off" />
        </label>
        <div className="row wrap">
          <button className="btn primary" disabled={!!busy} onClick={connect}>
            {busy === 'connect' ? 'Connecting…' : conn ? 'Reconnect' : 'Connect'}
          </button>
          {conn && (
            <>
              <button className="btn" disabled={!!busy} onClick={() => run('sync', refresh)}>
                <Icon name="sync" /> Sync now
              </button>
              <button
                className="btn ghost danger"
                onClick={() => {
                  if (pendingCount() && !confirm('Some changes haven’t reached the sheet yet. Disconnect anyway?')) return
                  setConnection(null)
                  resetLocal()
                  toast('Disconnected — this device shows sample data again')
                }}
              >
                Disconnect
              </button>
            </>
          )}
        </div>
        {conn && (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {st.status === 'synced' && st.lastSync ? `Last synced ${new Date(st.lastSync).toLocaleTimeString()}` : null}
            {st.status === 'error' || st.status === 'offline' ? st.error : null}
          </p>
        )}
      </section>

      {conn && (
        <section className="card stack">
          <h2>Sheet tabs</h2>
          <p className="muted" style={{ margin: 0 }}>
            The app keeps its data in a hidden <span className="mono">App Data</span> tab. You can still have the
            familiar formatted tab for any year.
          </p>
          <div className="row wrap">
            <button
              className="btn"
              disabled={!!busy}
              onClick={() =>
                run('write', async () => {
                  const tab = await writeYearToSheet(conn, year, data)
                  toast(`“${tab}” rebuilt in your sheet`)
                })
              }
            >
              {busy === 'write' ? 'Writing…' : `Write “Christmas ${year}” tab`}
            </button>
            <button
              className="btn"
              disabled={!!busy}
              onClick={() =>
                run('import', async () => {
                  if (pendingCount()) await refresh()
                  const r = await importFromSheet(conn)
                  adopt(r.doc)
                  toast(r.imported.length ? `Imported ${r.imported.join(', ')}` : 'No new Christmas tabs to import')
                })
              }
            >
              {busy === 'import' ? 'Importing…' : 'Import Christmas tabs'}
            </button>
          </div>
          <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
            Import only adds years the app doesn’t have yet, so it never overwrites changes made here.
          </p>
        </section>
      )}

      <section className="card stack">
        <h2>Years</h2>
        <div className="row wrap">
          {years.map(y => (
            <button key={y} className={'btn small' + (y === year ? ' primary' : '')} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
        <div className="row wrap">
          <NewYearButton years={years} setYear={setYear} />
          {years.length > 1 && (
            <button
              className="btn ghost danger"
              onClick={() => {
                if (!confirm(`Delete everything in ${year}? This can be undone right after.`)) return
                dispatch({ t: 'removeYear', year })
                setYear(years.find(y => y !== year)!)
                toast(`${year} deleted`, true)
              }}
            >
              <Icon name="trash" /> Delete {year}
            </button>
          )}
        </div>
      </section>

      <section className="card stack">
        <h2>Theme</h2>
        <div className="theme-grid">
          <button
            className="theme-opt"
            aria-pressed={theme === 'auto'}
            onClick={() => {
              setTheme('auto')
              setThemePref('auto')
            }}
          >
            <span className="sw" style={{ background: 'linear-gradient(135deg,#112019 50%,#ffffff 50%)' }}>
              <i style={{ background: '#e3bf6e' }} />
            </span>
            <span>
              <b>Auto</b>
              <br />
              <span className="muted" style={{ fontSize: 12 }}>
                Christmas in Dec
              </span>
            </span>
          </button>
          {THEMES.map(t => (
            <button
              key={t.id}
              className="theme-opt"
              aria-pressed={theme === t.id}
              onClick={() => {
                setTheme(t.id)
                setThemePref(t.id)
              }}
            >
              <span className="sw" style={{ background: t.swatch[0] }}>
                <i style={{ background: t.swatch[1] }} />
              </span>
              <span>
                <b>{t.name}</b>
                <br />
                <span className="muted" style={{ fontSize: 12 }}>
                  {t.family} · {t.dark ? 'dark' : 'light'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Add to Home Screen</h2>
        <ol className="steps muted">
          <li>
            <b>iPhone / iPad:</b> open this page in Safari → Share → <i>Add to Home Screen</i>.
          </li>
          <li>
            <b>Android:</b> Chrome menu ⋮ → <i>Add to Home screen</i> (or <i>Install app</i>).
          </li>
          <li>
            <b>Computer:</b> Chrome or Edge → the install icon in the address bar.
          </li>
        </ol>
      </section>
    </div>
  )
}

function NewYearButton({ years, setYear }: { years: string[]; setYear: (y: string) => void }) {
  const st = useStore()
  const latest = years[0]
  const next = String((latest ? Number(latest) : new Date().getFullYear()) + 1)
  return (
    <button
      className="btn"
      onClick={() => {
        const from = latest ? st.doc.years[latest] : undefined
        dispatch({ t: 'addYear', year: next, data: from ? carryOver(from) : emptyYear() })
        setYear(next)
        toast(from ? `${next} started from ${latest} — every tick cleared` : `${next} started`, true)
      }}
    >
      <Icon name="plus" /> Start {next}
      {latest ? ` from ${latest}` : ''}
    </button>
  )
}
