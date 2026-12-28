import { useMemo, useState } from 'react'
import { DENOMINATIONS, type Year, breakdown, peso } from '../data/model'
import { Icon } from '../ui'

const BILLS = DENOMINATIONS.filter(d => d >= 20)
const KEY = 'xt.planner'

interface Prefs {
  scope: 'left' | 'all'
  allowed: number[]
}

function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (p && Array.isArray(p.allowed)) return p
  } catch {
    /* fall through */
  }
  return { scope: 'left', allowed: [1000, 500, 200, 100, 50, 20] }
}

/** Which bills to withdraw so every envelope can be filled exactly. */
export function Planner({ year, data }: { year: string; data: Year }) {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs)
  const setPrefs = (p: Prefs) => {
    setPrefsState(p)
    localStorage.setItem(KEY, JSON.stringify(p))
  }
  const [open, setOpen] = useState(false)

  const plan = useMemo(() => {
    const people = data.groups.flatMap(g =>
      data.people
        .filter(p => p.groupId === g.id && p.amount > 0 && (prefs.scope === 'all' || !p.given))
        .map(p => ({ ...p, group: g.name, bills: breakdown(p.amount, prefs.allowed) }))
    )
    const totals = new Map<number, number>()
    for (const p of people) for (const [d, n] of p.bills) totals.set(d, (totals.get(d) || 0) + n)
    const amount = people.reduce((s, p) => s + p.amount, 0)
    const pieces = Array.from(totals.values()).reduce((s, n) => s + n, 0)
    return { people, totals, amount, pieces }
  }, [data, prefs])

  const coins = Array.from(plan.totals.keys()).some(d => d < 20)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Cash planner · {year}</span>
          <h1>{peso(plan.amount)}</h1>
          <span className="muted">
            {plan.people.length} envelope{plan.people.length === 1 ? '' : 's'} · {plan.pieces} bills &amp; coins
          </span>
        </div>
      </div>

      <section className="card stack">
        <div className="seg" role="radiogroup" aria-label="Which envelopes">
          <button role="radio" aria-checked={prefs.scope === 'left'} onClick={() => setPrefs({ ...prefs, scope: 'left' })}>
            Not given yet
          </button>
          <button role="radio" aria-checked={prefs.scope === 'all'} onClick={() => setPrefs({ ...prefs, scope: 'all' })}>
            Everyone
          </button>
        </div>
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Bills you can get</div>
          <div className="row wrap">
            {BILLS.map(d => {
              const on = prefs.allowed.includes(d)
              return (
                <button
                  key={d}
                  className={'chip-toggle' + (on ? ' on' : '')}
                  aria-pressed={on}
                  onClick={() => setPrefs({ ...prefs, allowed: on ? prefs.allowed.filter(x => x !== d) : [...prefs.allowed, d] })}
                >
                  ₱{d.toLocaleString('en-PH')}
                </button>
              )
            })}
          </div>
          <p className="faint" style={{ margin: '8px 0 0', fontSize: 12.5 }}>
            Turn off a bill you can’t get (say, no ₱1,000s for small envelopes) and the plan uses smaller ones.
          </p>
        </div>
      </section>

      <section className="card stack">
        <h2>Withdraw</h2>
        {plan.totals.size ? (
          <div className="bills">
            {Array.from(plan.totals)
              .sort(([a], [b]) => b - a)
              .map(([d, n]) => (
                <div key={d} className="bill">
                  <span className="bill-face">₱{d.toLocaleString('en-PH')}</span>
                  <span className="bill-count">× {n}</span>
                  <span className="muted num">{peso(d * n)}</span>
                </div>
              ))}
            <div className="bill total">
              <span>Total</span>
              <span />
              <b className="num">{peso(plan.amount)}</b>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>Nothing to withdraw — every envelope is given. 🎄</p>
        )}
        {coins && <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>Some amounts need coins with the bills you picked.</p>}
      </section>

      {plan.people.length > 0 && (
        <section className={'card group-card' + (open ? ' open' : '')}>
          <button className="group-head" aria-expanded={open} onClick={() => setOpen(v => !v)}>
            <Icon name="chevron" className="chev" />
            <div className="title">
              <h2>Per envelope</h2>
              <span className="muted" style={{ fontSize: 12.5 }}>What goes in each one</span>
            </div>
          </button>
          {open && (
            <div className="group-body">
              <div className="list">
                {plan.people.map(p => (
                  <div key={p.id} className="item">
                    <span className="main-tap" style={{ pointerEvents: 'none' }}>
                      <span className="name">{p.name}</span>
                      <span className="sub">
                        {Array.from(p.bills)
                          .map(([d, n]) => `${n}×₱${d.toLocaleString('en-PH')}`)
                          .join(' + ')}
                      </span>
                    </span>
                    <span className="amt">{peso(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
