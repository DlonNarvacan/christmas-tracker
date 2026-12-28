import { useState } from 'react'
import { type Doc, type Profile, allNames, peso, personHistory } from '../data/model'
import { dispatch } from '../data/store'
import { toast } from '../toast'
import { Icon } from '../ui'

export function People({ doc, name, open }: { doc: Doc; name?: string; open: (name?: string) => void }) {
  // Keyed by the saved profile so the form resets when it changes elsewhere (undo, another device).
  if (name) return <Person key={name + JSON.stringify(doc.profiles?.[name] || {})} doc={doc} name={name} back={() => open()} />
  return <PeopleList doc={doc} open={open} />
}

function PeopleList({ doc, open }: { doc: Doc; open: (name: string) => void }) {
  const [q, setQ] = useState('')
  const names = allNames(doc)
  const query = q.trim().toLowerCase()
  const shown = names.filter(n => !query || n.toLowerCase().includes(query))
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Everyone · all years</span>
          <h1>People</h1>
          <span className="muted">History, sizes and gift ideas for each person</span>
        </div>
      </div>
      <label className="search">
        <Icon name="search" />
        <span className="sr-only">Search people</span>
        <input className="input" placeholder={`Search ${names.length} people`} value={q} onChange={e => setQ(e.target.value)} />
      </label>
      <div className="card">
        <div className="list">
          {shown.map(n => {
            const h = personHistory(doc, n)
            const latest = h[0]
            const p = doc.profiles?.[n]
            return (
              <button key={n} className="item" style={{ background: 'none', border: 0, borderTop: '1px solid var(--c-line)', width: '100%', textAlign: 'left' }} onClick={() => open(n)}>
                <span className="main-tap" style={{ pointerEvents: 'none' }}>
                  <span className="name">{n}</span>
                  <span className="sub">
                    {latest ? `${latest.year}: ${[latest.cash ? peso(latest.cash.amount) : '', latest.gifts.map(g => g.gift).filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'gift'}` : 'No years yet'}
                    {p?.sizes ? ` · ${p.sizes}` : ''}
                  </span>
                </span>
                {(p?.ideas || p?.sizes) && <span className="chip accent">Notes</span>}
                <Icon name="chevron" className="chev" />
              </button>
            )
          })}
          {!shown.length && <p className="muted empty">No one matches “{q}”.</p>}
        </div>
      </div>
    </div>
  )
}

function Person({ doc, name, back }: { doc: Doc; name: string; back: () => void }) {
  const history = personHistory(doc, name)
  const saved = doc.profiles?.[name] || {}
  const [p, setP] = useState<Profile>(saved)
  const dirty = (p.sizes || '') !== (saved.sizes || '') || (p.ideas || '') !== (saved.ideas || '') || (p.notes || '') !== (saved.notes || '')
  const cashYears = history.filter(h => h.cash)
  const totalCash = cashYears.reduce((s, h) => s + (h.cash?.amount || 0), 0)
  const totalGifts = history.reduce((s, h) => s + h.gifts.reduce((a, g) => a + g.price, 0), 0)
  const max = Math.max(1, ...history.map(h => (h.cash?.amount || 0) + h.gifts.reduce((a, g) => a + g.price, 0)))

  return (
    <div className="stack">
      <div>
        <button className="btn small ghost" onClick={back} style={{ marginLeft: -8 }}>
          <Icon name="back" /> People
        </button>
      </div>
      <div className="page-head">
        <div>
          <span className="eyebrow">{history.length} year{history.length === 1 ? '' : 's'}</span>
          <h1>{name}</h1>
          <span className="muted">
            {peso(totalCash)} cash{totalGifts ? ` · ${peso(totalGifts)} in gifts` : ''} across all years
          </span>
        </div>
      </div>

      <section className="card stack">
        <h2>History</h2>
        {history.length ? (
          <div className="list">
            {history.map(h => {
              const gifts = h.gifts.reduce((a, g) => a + g.price, 0)
              const cash = h.cash?.amount || 0
              return (
                <div key={h.year} className="item" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
                  <div className="row between" style={{ width: '100%' }}>
                    <b className="num" style={{ color: 'var(--c-ink-strong)' }}>{h.year}</b>
                    <span className="amt">{peso(cash + gifts)}</span>
                  </div>
                  <div className="person-bar" aria-hidden="true">
                    {cash > 0 && <div style={{ width: `${(cash / max) * 100}%`, background: 'var(--series-1)' }} />}
                    {gifts > 0 && <div style={{ width: `${(gifts / max) * 100}%`, background: 'var(--series-2)' }} />}
                  </div>
                  {h.cash && (
                    <span className="sub" style={{ whiteSpace: 'normal' }}>
                      <i className="dot-key" style={{ background: 'var(--series-1)' }} /> Cash {peso(h.cash.amount)} · {h.cash.group}
                      {h.cash.amount ? (h.cash.given ? ' · given ✓' : ' · not given yet') : ' · skipped'}
                    </span>
                  )}
                  {h.gifts.map((g, i) => (
                    <span key={i} className="sub" style={{ whiteSpace: 'normal' }}>
                      <i className="dot-key" style={{ background: 'var(--series-2)' }} /> {g.gift || 'Gift'}
                      {g.details ? ` (${g.details})` : ''}
                      {g.price ? ` · ${peso(g.price)}` : ''}
                      {g.given ? ' · given ✓' : ''}
                    </span>
                  ))}
                </div>
              )
            })}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>Not on any year’s list yet.</p>
        )}
      </section>

      <section className="card stack">
        <h2>Sizes &amp; gift ideas</h2>
        <label className="field">
          <span>Sizes</span>
          <input className="input" value={p.sizes || ''} placeholder="e.g. Shoes 22 · Shirt M" onChange={e => setP({ ...p, sizes: e.target.value })} />
        </label>
        <label className="field">
          <span>Gift ideas</span>
          <textarea className="input" rows={3} value={p.ideas || ''} placeholder="Things they mentioned, wish lists, links" onChange={e => setP({ ...p, ideas: e.target.value })} />
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea className="input" rows={2} value={p.notes || ''} placeholder="Favourite colour, allergies, what they already have" onChange={e => setP({ ...p, notes: e.target.value })} />
        </label>
        <div className="row">
          <button
            className="btn primary"
            disabled={!dirty}
            onClick={() => {
              dispatch({ t: 'setProfile', name, profile: { sizes: p.sizes?.trim() || undefined, ideas: p.ideas?.trim() || undefined, notes: p.notes?.trim() || undefined } })
              toast('Saved')
            }}
          >
            Save
          </button>
          {dirty && <span className="muted" style={{ fontSize: 13 }}>Not saved yet</span>}
        </div>
      </section>
    </div>
  )
}
