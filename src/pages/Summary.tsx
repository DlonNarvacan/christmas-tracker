import { type Year, daysToChristmas, peso, totals } from '../data/model'
import { Icon } from '../ui'
import type { Page } from '../App'

function Ring({ pct }: { pct: number }) {
  const r = 62
  const c = 2 * Math.PI * r
  const shown = Math.max(0, Math.min(1, pct))
  return (
    <div className="ring" role="img" aria-label={`${Math.round(shown * 100)}% given or paid`}>
      <svg viewBox="0 0 148 148">
        <circle cx="74" cy="74" r={r} fill="none" stroke="var(--c-raised)" strokeWidth="12" />
        {shown > 0 && (
          <circle
            cx="74"
            cy="74"
            r={r}
            fill="none"
            stroke="var(--c-pos)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${c * shown} ${c}`}
          />
        )}
      </svg>
      <div className="c">
        <b>{Math.round(shown * 100)}%</b>
        <span>given or paid</span>
      </div>
    </div>
  )
}

export function Summary({
  year,
  data,
  go,
  onStart
}: {
  year: string
  data: Year
  go: (p: Page) => void
  onStart: () => void
}) {
  const t = totals(data)
  const isEmpty = !data.groups.length && !data.gifts.length && !data.others.length
  const days = daysToChristmas(Number(year))

  if (isEmpty) {
    return (
      <div className="card empty stack">
        <Icon name="tree" />
        <h2>Nothing in {year} yet</h2>
        <p className="muted">Start from last year’s list, or add your first group on the Cash page.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={onStart}>
            Start {year}
          </button>
        </div>
      </div>
    )
  }

  const parts = [
    { label: 'Cash gifts', value: t.cash, done: t.cashGiven, color: 'var(--series-1)', page: 'cash' as Page },
    { label: 'Personal gifts', value: t.gifts, done: t.giftsGiven, color: 'var(--series-2)', page: 'gifts' as Page },
    { label: 'Shares & other', value: t.others, done: t.othersPaid, color: 'var(--series-3)', page: 'others' as Page }
  ]
  const attention = [
    { n: t.cashCount - t.cashGivenCount, text: 'cash gifts still to give', page: 'cash' as Page },
    { n: t.boughtNotGiven.length, text: 'gifts bought, not yet given', page: 'gifts' as Page },
    { n: t.giftCount - t.giftGivenCount - t.boughtNotGiven.length, text: 'gifts not bought yet', page: 'gifts' as Page },
    { n: t.noPrice.length, text: 'gifts with no price yet', page: 'gifts' as Page },
    { n: t.zeroPeople.length, text: 'people on ₱0 this year', page: 'cash' as Page }
  ].filter(a => a.n > 0)

  return (
    <div className="stack">
      <div className="card hero">
        <Ring pct={t.grand ? t.done / t.grand : 0} />
        <div>
          <div className="row between wrap">
            <span className="eyebrow">Grand total · {year}</span>
            {days >= 0 && days <= 120 && (
              <span className="chip accent">{days === 0 ? 'Merry Christmas!' : `${days} day${days === 1 ? '' : 's'} to Christmas`}</span>
            )}
          </div>
          <div className="hero-number">{peso(t.grand)}</div>
          {data.budget ? (
            <button className={'chip ' + (t.grand > data.budget ? 'neg' : 'pos')} style={{ border: 0, marginTop: 4 }} onClick={() => go('reports')}>
              {t.grand > data.budget ? `▲ ${peso(t.grand - data.budget)} over your ${peso(data.budget)} budget` : `✓ ${peso(data.budget - t.grand)} left of ${peso(data.budget)} budget`}
            </button>
          ) : null}
          <div className="stat-row">
            <div className="stat">
              <div className="v pos">{peso(t.done)}</div>
              <div className="l">Given &amp; paid</div>
            </div>
            <div className="stat">
              <div className="v">{peso(t.left)}</div>
              <div className="l">Still to give</div>
            </div>
            <div className="stat">
              <div className="v">
                {t.cashGivenCount} <span className="muted" style={{ fontSize: 14 }}>of {t.cashCount}</span>
              </div>
              <div className="l">Cash gifts given</div>
            </div>
            <div className="stat">
              <div className="v">
                {t.giftGivenCount} <span className="muted" style={{ fontSize: 14 }}>of {t.giftCount}</span>
              </div>
              <div className="l">Personal gifts given</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Where it goes</h2>
          {t.grand > 0 ? (
            <div className="splitbar" role="img" aria-label="Share of the grand total by kind">
              {parts
                .filter(p => p.value > 0)
                .map(p => (
                  <div
                    key={p.label}
                    style={{ width: `${(p.value / t.grand) * 100}%`, background: p.color }}
                    title={`${p.label}: ${peso(p.value)} (${Math.round((p.value / t.grand) * 100)}%)`}
                  />
                ))}
            </div>
          ) : (
            <p className="muted">Add amounts to see the split.</p>
          )}
          <div className="legend">
            {parts.map(p => (
              <button
                key={p.label}
                className="legend-row"
                style={{ background: 'none', border: 0, padding: '4px 0', textAlign: 'left' }}
                onClick={() => go(p.page)}
              >
                <span className="sw" style={{ background: p.color }} />
                <span className="lbl">
                  {p.label}
                  <span className="muted" style={{ fontSize: 12 }}>
                    {' '}
                    · {peso(p.done)} done
                  </span>
                </span>
                <span className="val">{peso(p.value)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>Needs attention</h2>
          {attention.length ? (
            <div className="list" style={{ marginTop: 6 }}>
              {attention.map(a => (
                <button
                  key={a.text}
                  className="item"
                  style={{ background: 'none', border: 0, borderTop: '1px solid var(--c-line)', width: '100%', textAlign: 'left' }}
                  onClick={() => go(a.page)}
                >
                  <span className="chip warn num">{a.n}</span>
                  <span style={{ flex: 1 }}>{a.text}</span>
                  <Icon name="chevron" className="chev" />
                </button>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ marginTop: 10 }}>
              All done — everything is given and paid. 🎄
            </p>
          )}
        </div>
      </div>

      {t.groups.length > 0 && (
        <>
          <div className="row between" style={{ marginTop: 6 }}>
            <h2>By group</h2>
            <span className="muted num">{peso(t.cash)} cash</span>
          </div>
          <div className="grid-3">
            {t.groups.map(g => {
              const pct = g.total ? g.given / g.total : 0
              return (
                <button key={g.group.id} className="card gcard" style={{ textAlign: 'left' }} onClick={() => go('cash')}>
                  <div className="top">
                    <span style={{ fontWeight: 600 }}>{g.group.name}</span>
                    <b>{peso(g.total)}</b>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <div style={{ width: `${pct * 100}%` }} />
                  </div>
                  <div className="row between" style={{ fontSize: 12.5 }}>
                    <span className="muted">
                      {g.givenCount} of {g.counted} given
                    </span>
                    <span className={g.left ? '' : 'pos'}>{g.left ? `${peso(g.left)} left` : 'Done'}</span>
                  </div>
                  {g.budget ? (
                    <div className={'budget-line' + (g.over > 0 ? ' neg' : '')}>
                      {g.over > 0 ? `▲ ${peso(g.over)} over the ${peso(g.budget)} budget` : `✓ within the ${peso(g.budget)} budget`}
                    </div>
                  ) : null}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
