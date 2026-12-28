import { useEffect, useState } from 'react'
import { carryOver, emptyYear } from './data/model'
import { dispatch, undo, useStore } from './data/store'
import { dismissToast, toast, useToast } from './toast'
import { Icon } from './ui'
import { Summary } from './pages/Summary'
import { Cash } from './pages/Cash'
import { Gifts } from './pages/Gifts'
import { Others } from './pages/Others'
import { Settings } from './pages/Settings'
import { Reports } from './pages/Reports'
import { People } from './pages/People'
import { Planner } from './pages/Planner'
import { LabelsPage } from './pages/LabelsPage'
import { More } from './pages/More'

export type Page = 'summary' | 'cash' | 'gifts' | 'others' | 'reports' | 'more' | 'people' | 'planner' | 'labels' | 'settings'

const NAV: { id: Page; label: string; icon: string }[] = [
  { id: 'summary', label: 'Summary', icon: 'summary' },
  { id: 'cash', label: 'Cash', icon: 'cash' },
  { id: 'gifts', label: 'Gifts', icon: 'gift' },
  { id: 'others', label: 'Shares', icon: 'other' },
  { id: 'reports', label: 'Reports', icon: 'report' },
  { id: 'more', label: 'More', icon: 'more' }
]

/** Pages reached from More; the More tab stays highlighted on them. */
const UNDER_MORE: Page[] = ['people', 'planner', 'labels', 'settings']
const ALL_PAGES: Page[] = ['summary', 'cash', 'gifts', 'others', 'reports', 'more', ...UNDER_MORE]

const STATUS_TEXT = {
  local: 'Sample data',
  loading: 'Loading…',
  saving: 'Saving…',
  synced: 'Saved',
  offline: 'Offline — will sync',
  error: 'Not saved'
} as const

function routeFromHash(): { page: Page; arg?: string } {
  const [h, ...rest] = location.hash.replace('#', '').split('/')
  const page = ALL_PAGES.includes(h as Page) ? (h as Page) : 'summary'
  const arg = rest.length ? decodeURIComponent(rest.join('/')) : undefined
  return { page, arg }
}

export function App() {
  const st = useStore()
  const t = useToast()
  const [route, setRoute] = useState(routeFromHash)
  const page = route.page
  const years = Object.keys(st.doc.years).sort().reverse()
  const [year, setYearState] = useState<string>(() => localStorage.getItem('xt.year') || years[0] || String(new Date().getFullYear()))

  const setYear = (y: string) => {
    setYearState(y)
    localStorage.setItem('xt.year', y)
  }
  // If the chosen year disappears (deleted elsewhere, fresh sync), fall back to the newest.
  const activeYear = st.doc.years[year] ? year : years[0] || year
  const data = st.doc.years[activeYear] || emptyYear()

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (p: Page, arg?: string) => {
    location.hash = arg ? `${p}/${encodeURIComponent(arg)}` : p
    setRoute({ page: p, arg })
    window.scrollTo({ top: 0 })
  }

  const startYear = () => {
    const prev = years.find(y => Number(y) < Number(activeYear))
    const from = prev ? st.doc.years[prev] : undefined
    dispatch({ t: 'addYear', year: activeYear, data: from ? carryOver(from) : emptyYear() })
    toast(from ? `${activeYear} started from ${prev}` : `${activeYear} started`, true)
  }

  return (
    <div className="app">
      <nav className="nav" aria-label="Pages">
        <div className="nav-brand brand">
          <span className="brand-mark">
            <Icon name="tree" />
          </span>
          Christmas
        </div>
        {NAV.map(n => (
          <button
            key={n.id}
            aria-current={page === n.id || (n.id === 'more' && UNDER_MORE.includes(page)) ? 'page' : undefined}
            onClick={() => go(n.id)}
          >
            <Icon name={n.icon} />
            {n.label}
          </button>
        ))}
      </nav>

      <div>
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="tree" />
            </span>
          </div>
          <label className="sr-only" htmlFor="year">
            Year
          </label>
          <select id="year" className="year-select" value={activeYear} onChange={e => setYear(e.target.value)}>
            {years.map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            {!years.includes(activeYear) && <option value={activeYear}>{activeYear}</option>}
          </select>
          <span className="spacer" />
          <span className={'sync ' + st.status} title={st.error || ''}>
            <span className="dot" />
            <span className="txt">{STATUS_TEXT[st.status]}</span>
          </span>
          <button className="btn icon ghost" aria-label="Undo" title="Undo" disabled={!st.canUndo} onClick={undo}>
            <Icon name="undo" />
          </button>
        </header>

        <main className="main">
          {st.status === 'error' && st.error && (
            <div className="note neg" style={{ marginBottom: 14 }}>
              {st.error} Your changes are kept on this device and will be retried.
            </div>
          )}
          {page === 'summary' && <Summary year={activeYear} data={data} go={go} onStart={startYear} />}
          {page === 'cash' && <Cash year={activeYear} data={data} openPerson={n => go('people', n)} />}
          {page === 'gifts' && <Gifts year={activeYear} data={data} />}
          {page === 'others' && <Others year={activeYear} data={data} />}
          {page === 'reports' && <Reports doc={st.doc} year={activeYear} data={data} />}
          {page === 'more' && <More go={go} />}
          {page === 'people' && <People doc={st.doc} name={route.arg} open={n => go('people', n)} />}
          {page === 'planner' && <Planner year={activeYear} data={data} />}
          {page === 'labels' && <LabelsPage year={activeYear} data={data} />}
          {page === 'settings' && <Settings year={activeYear} data={data} setYear={setYear} />}
        </main>
      </div>

      {t && (
        <div className="toast" role="status" key={t.id}>
          <span>{t.text}</span>
          {t.undo && (
            <button
              className="btn small"
              onClick={() => {
                undo()
                dismissToast()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
