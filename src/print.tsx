import { type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { type Year, peso, totals } from './data/model'

/**
 * What gets printed. It sits outside the app (a portal on <body>), is hidden on
 * screen, and is the only thing shown when printing — so "Print" or "Save as
 * PDF" from the share sheet gives a clean page, not a screenshot of the app.
 */
export function PrintOnly({ children }: { children: ReactNode }) {
  return createPortal(<div className="print-root">{children}</div>, document.body)
}

export function PrintReport({ year, data }: { year: string; data: Year }) {
  const t = totals(data)
  const when = new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
  return (
    <div className="pr">
      <header className="pr-head">
        <h1>Christmas {year}</h1>
        <span>Report printed {when}</span>
      </header>
      <table className="pr-sum">
        <tbody>
          <tr><th>Cash gifts</th><td>{peso(t.cash)}</td><td>{peso(t.cashGiven)} given · {t.cashGivenCount} of {t.cashCount} people</td></tr>
          <tr><th>Personal gifts</th><td>{peso(t.gifts)}</td><td>{peso(t.giftsGiven)} given · {t.giftGivenCount} of {t.giftCount} gifts</td></tr>
          <tr><th>Shares &amp; other</th><td>{peso(t.others)}</td><td>{peso(t.othersPaid)} paid</td></tr>
          <tr className="pr-grand"><th>Grand total</th><td>{peso(t.grand)}</td><td>{peso(t.done)} given &amp; paid · {peso(t.left)} still to give</td></tr>
          {data.budget ? (
            <tr><th>Budget</th><td>{peso(data.budget)}</td><td>{t.grand > data.budget ? `${peso(t.grand - data.budget)} over` : `${peso(data.budget - t.grand)} under`}</td></tr>
          ) : null}
        </tbody>
      </table>

      <h2>Cash gifts</h2>
      <div className="pr-cols">
        {t.groups.map(g => (
          <table key={g.group.id} className="pr-list">
            <thead>
              <tr><th>{g.group.name}</th><th className="r">{peso(g.total)}</th><th className="c">Given</th></tr>
            </thead>
            <tbody>
              {data.people.filter(p => p.groupId === g.group.id).map(p => (
                <tr key={p.id} className={p.amount ? '' : 'pr-zero'}>
                  <td>{p.name}{p.note ? <small> · {p.note}</small> : null}</td>
                  <td className="r">{peso(p.amount)}</td>
                  <td className="c">{p.given ? '✓' : '☐'}</td>
                </tr>
              ))}
              {g.budget ? (
                <tr className="pr-note"><td colSpan={3}>Budget {peso(g.budget)} · {g.over > 0 ? `${peso(g.over)} over` : `${peso(-g.over)} under`}</td></tr>
              ) : null}
            </tbody>
          </table>
        ))}
      </div>

      {data.gifts.length > 0 && (
        <>
          <h2>Personal gifts</h2>
          <table className="pr-list wide">
            <thead><tr><th>For</th><th>Gift</th><th>Details</th><th className="r">Price</th><th className="c">Bought</th><th className="c">Given</th></tr></thead>
            <tbody>
              {data.gifts.map(g => (
                <tr key={g.id}>
                  <td>{g.recipient}</td><td>{g.gift}</td><td>{[g.details, g.store].filter(Boolean).join(' · ')}</td>
                  <td className="r">{g.price ? peso(g.price) : '—'}</td><td className="c">{g.bought ? '✓' : '☐'}</td><td className="c">{g.given ? '✓' : '☐'}</td>
                </tr>
              ))}
              {data.giftsExtra ? <tr className="pr-note"><td colSpan={3}>Lump sum typed in the sheet</td><td className="r">{peso(data.giftsExtra)}</td><td /><td /></tr> : null}
            </tbody>
          </table>
        </>
      )}

      {data.others.length > 0 && (
        <>
          <h2>Shares &amp; other</h2>
          <table className="pr-list wide">
            <tbody>
              {data.others.map(o => (
                <tr key={o.id}><td>{o.name}{o.note ? <small> · {o.note}</small> : null}</td><td className="r">{peso(o.amount)}</td><td className="c">{o.paid ? 'Paid ✓' : 'Not paid'}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

export interface LabelOptions {
  onlyNotGiven: boolean
  showAmount: boolean
  from: string
  greeting: string
}

export function labelPeople(data: Year, o: LabelOptions) {
  return data.groups.flatMap(g =>
    data.people
      .filter(p => p.groupId === g.id && p.amount > 0 && (!o.onlyNotGiven || !p.given))
      .map(p => ({ ...p, group: g.name }))
  )
}

export function Labels({ year, data, options }: { year: string; data: Year; options: LabelOptions }) {
  const people = labelPeople(data, options)
  return (
    <div className="labels">
      {people.map(p => (
        <div className="label" key={p.id}>
          <div className="label-greet">{options.greeting || `Merry Christmas ${year}`}</div>
          <div className="label-name">{p.name}</div>
          {options.showAmount && <div className="label-amt">{peso(p.amount)}</div>}
          {options.from && <div className="label-from">from {options.from}</div>}
        </div>
      ))}
    </div>
  )
}
