import { useRef, useState } from 'react'
import { type Doc, type Year, groupsByYear, peso, timeline, totals, yearRows } from '../data/model'
import { dispatch } from '../data/store'
import { BudgetBars, ChartCard, LineChart, StackedBars, fmtDay } from '../charts'
import { downloadCSV, shareImage } from '../export'
import { PrintOnly, PrintReport } from '../print'
import { toast } from '../toast'
import { Icon, MoneyInput, Sheet } from '../ui'

const SERIES = [
  { key: 'cash', label: 'Cash gifts', color: 'var(--series-1)' },
  { key: 'gifts', label: 'Personal gifts', color: 'var(--series-2)' },
  { key: 'others', label: 'Shares & other', color: 'var(--series-3)' }
]

function Delta({ now, before, compact }: { now: number; before?: number; compact?: boolean }) {
  if (before === undefined) return <span className="faint">—</span>
  const d = now - before
  if (!d) return <span className="muted">same</span>
  // Spending more is not "bad" by itself, so the change wears text colours, not red/green.
  return (
    <span className="delta">
      {d > 0 ? '▲' : '▼'} {peso(Math.abs(d))}
      {before && !compact ? <small> ({d > 0 ? '+' : '−'}{Math.round((Math.abs(d) / before) * 100)}%)</small> : null}
    </span>
  )
}

export function Reports({ doc, year, data }: { doc: Doc; year: string; data: Year }) {
  const t = totals(data)
  const rows = yearRows(doc)
  const groups = groupsByYear(doc)
  const years = rows.map(r => r.year)
  const lastYears = years.slice(-3)
  const tl = timeline(data)
  const [editing, setEditing] = useState<{ kind: 'year' } | { kind: 'group'; id: string } | null>(null)
  const shareRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const prevYear = years[years.indexOf(year) - 1]
  const prevGrand = prevYear ? rows.find(r => r.year === prevYear)!.grand : undefined

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Reports · {year}</span>
          <h1>{peso(t.grand)}</h1>
          <span className="muted">
            {prevYear ? <>vs {prevYear}: <Delta now={t.grand} before={prevGrand} /></> : 'Your first year in the app'}
          </span>
        </div>
      </div>

      {/* ---- export ---- */}
      <section className="card stack">
        <h2>Export</h2>
        <div className="row wrap">
          <button className="btn" onClick={() => window.print()}>
            <Icon name="print" /> PDF report
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={async () => {
              if (!shareRef.current) return
              setBusy(true)
              try {
                const how = await shareImage(shareRef.current, `christmas-${year}.png`)
                if (how === 'downloaded') toast('Image saved to your downloads')
              } catch (e) {
                toast((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            <Icon name="image" /> {busy ? 'Making image…' : 'Summary image'}
          </button>
          <button className="btn" onClick={() => downloadCSV(doc, [year])}>
            <Icon name="download" /> CSV {year}
          </button>
          {years.length > 1 && (
            <button className="btn" onClick={() => downloadCSV(doc, years)}>
              <Icon name="download" /> CSV all years
            </button>
          )}
        </div>
        <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
          PDF report opens your device’s print screen: choose <b>Save as PDF</b> to keep a file.
        </p>
      </section>

      {/* ---- overall budget ---- */}
      <section className="card stack">
        <div className="row between">
          <h2>Budget</h2>
          <button className="btn small ghost" onClick={() => setEditing({ kind: 'year' })}>
            <Icon name="edit" /> {data.budget ? 'Edit' : 'Set budget'}
          </button>
        </div>
        {data.budget ? (
          <>
            <div className="row between wrap">
              <span className="num" style={{ fontSize: 22, fontWeight: 650, color: 'var(--c-ink-strong)' }}>
                {peso(t.grand)} <span className="muted" style={{ fontSize: 15 }}>of {peso(data.budget)}</span>
              </span>
              {t.grand > data.budget ? (
                <span className="chip neg">▲ {peso(t.grand - data.budget)} over budget</span>
              ) : (
                <span className="chip pos">✓ {peso(data.budget - t.grand)} left in budget</span>
              )}
            </div>
            <div className="bar budget-meter" aria-hidden="true">
              <div style={{ width: `${Math.min(100, (t.grand / data.budget) * 100)}%`, background: t.grand > data.budget ? 'var(--c-neg)' : 'var(--series-1)' }} />
            </div>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Set a total for {year} to see how much room is left. You can also set a budget for each group below.
          </p>
        )}
      </section>

      {/* ---- budget per group ---- */}
      {t.groups.length > 0 && (
        <ChartCard
          title="Budget per group"
          sub="Tap a group’s status to set or change its budget."
          table={
            <table className="data">
              <thead><tr><th>Group</th><th className="r">Planned</th><th className="r">Budget</th><th className="r">Difference</th></tr></thead>
              <tbody>
                {t.groups.map(g => (
                  <tr key={g.group.id}>
                    <td>{g.group.name}</td>
                    <td className="r">{peso(g.total)}</td>
                    <td className="r">{g.budget ? peso(g.budget) : '—'}</td>
                    <td className="r">{g.budget ? (g.over > 0 ? `${peso(g.over)} over` : `${peso(-g.over)} under`) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BudgetBars
            color="var(--series-1)"
            rows={t.groups.map(g => ({ id: g.group.id, label: g.group.name, planned: g.total, budget: g.budget }))}
            onEdit={id => setEditing({ kind: 'group', id })}
          />
        </ChartCard>
      )}

      {/* ---- year vs year ---- */}
      <ChartCard
        title="Year vs year"
        sub={years.length > 1 ? `${years[0]}–${years[years.length - 1]}, by kind` : 'Next year will appear here to compare.'}
        table={
          <table className="data">
            <thead><tr><th>Year</th><th className="r">Cash</th><th className="r">Gifts</th><th className="r">Shares</th><th className="r">Total</th><th className="r">Change</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.year}>
                  <td>{r.year}</td><td className="r">{peso(r.cash)}</td><td className="r">{peso(r.gifts)}</td><td className="r">{peso(r.others)}</td>
                  <td className="r"><b>{peso(r.grand)}</b></td><td className="r"><Delta now={r.grand} before={rows[i - 1]?.grand} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <StackedBars
          series={SERIES}
          marker="Budget"
          rows={[...rows].reverse().map(r => ({ label: r.year, values: { cash: r.cash, gifts: r.gifts, others: r.others }, total: r.grand, markerValue: r.budget || undefined }))}
        />
      </ChartCard>

      {years.length > 1 && (
        <section className="card stack">
          <h2>Groups, year by year</h2>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Group</th>
                  {lastYears.map(y => <th key={y} className="r">{y}</th>)}
                  <th className="r">Change</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(g => {
                  const a = lastYears[lastYears.length - 2]
                  const b = lastYears[lastYears.length - 1]
                  return (
                    <tr key={g.name}>
                      <td>{g.name}</td>
                      {lastYears.map(y => <td key={y} className="r">{g.byYear[y] !== undefined ? peso(g.byYear[y]) : <span className="faint">—</span>}</td>)}
                      <td className="r">{g.byYear[b] !== undefined ? <Delta compact now={g.byYear[b]} before={g.byYear[a]} /> : <span className="faint">—</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ---- timeline ---- */}
      <ChartCard
        title="Timeline"
        sub={`Money given and paid in ${year}, by the day each box was ticked.`}
        table={
          <table className="data">
            <thead><tr><th>Day</th><th className="r">That day</th><th className="r">Running total</th><th>What</th></tr></thead>
            <tbody>
              {tl.points.map(p => (
                <tr key={p.day}><td>{fmtDay(p.day)}</td><td className="r">{peso(p.amount)}</td><td className="r">{peso(p.cumulative)}</td><td className="muted">{p.items.join(', ')}</td></tr>
              ))}
              {tl.undated > 0 && <tr><td>No date</td><td className="r">{peso(tl.undated)}</td><td /><td className="muted">{tl.undatedCount} ticked before dates were kept</td></tr>}
            </tbody>
          </table>
        }
      >
        {tl.points.length ? (
          <LineChart
            color="var(--series-1)"
            label="Given so far"
            points={tl.points.map(p => ({
              x: p.day,
              y: p.cumulative,
              detail: (
                <span className="muted">
                  +{peso(p.amount)} · {p.items.slice(0, 3).join(', ')}
                  {p.items.length > 3 ? ` +${p.items.length - 3} more` : ''}
                </span>
              )
            }))}
          />
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nothing ticked with a date yet. Each time you tick Given or Paid, the day is recorded here.
          </p>
        )}
        {tl.undated > 0 && (
          <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
            {peso(tl.undated)} ({tl.undatedCount} items) was ticked in the sheet before the app, so it has no date.
          </p>
        )}
      </ChartCard>

      {/* the card turned into an image */}
      <div className="share-stage" aria-hidden="true">
        <div className="share-card" ref={shareRef}>
          <div className="share-top">
            <span className="brand-mark"><Icon name="tree" /></span>
            <span>Christmas {year}</span>
          </div>
          <div className="share-grand">{peso(t.grand)}</div>
          <div className="share-sub">
            {peso(t.done)} given &amp; paid · {peso(t.left)} to go · {t.grand ? Math.round((t.done / t.grand) * 100) : 0}% done
          </div>
          <div className="splitbar">
            {SERIES.map(s => {
              const v = s.key === 'cash' ? t.cash : s.key === 'gifts' ? t.gifts : t.others
              return v > 0 ? <div key={s.key} style={{ width: `${(v / (t.grand || 1)) * 100}%`, background: s.color }} /> : null
            })}
          </div>
          <div className="legend">
            {SERIES.map(s => (
              <div key={s.key} className="legend-row">
                <span className="sw" style={{ background: s.color }} />
                <span className="lbl">{s.label}</span>
                <span className="val">{peso(s.key === 'cash' ? t.cash : s.key === 'gifts' ? t.gifts : t.others)}</span>
              </div>
            ))}
          </div>
          <div className="share-groups">
            {t.groups.map(g => (
              <div key={g.group.id} className="legend-row">
                <span className="lbl">{g.group.name}</span>
                <span className="muted" style={{ fontSize: 12 }}>{g.givenCount}/{g.counted}</span>
                <span className="val">{peso(g.total)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <PrintOnly>
        <PrintReport year={year} data={data} />
      </PrintOnly>

      {editing && (
        <BudgetSheet
          title={editing.kind === 'year' ? `Budget for ${year}` : `Budget · ${data.groups.find(g => g.id === editing.id)?.name}`}
          value={editing.kind === 'year' ? data.budget || 0 : data.groups.find(g => g.id === editing.id)?.budget || 0}
          planned={editing.kind === 'year' ? t.grand : t.groups.find(g => g.group.id === editing.id)?.total || 0}
          onSave={amount => {
            if (editing.kind === 'year') dispatch({ t: 'setYearBudget', year, amount })
            else dispatch({ t: 'updateGroup', year, id: editing.id, patch: { budget: amount > 0 ? amount : undefined } })
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

export function BudgetSheet({
  title,
  value,
  planned,
  onSave,
  onClose
}: {
  title: string
  value: number
  planned: number
  onSave: (n: number) => void
  onClose: () => void
}) {
  const [n, setN] = useState(value)
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="stack"
        onSubmit={e => {
          e.preventDefault()
          onSave(n)
        }}
      >
        <MoneyInput label="Budget (₱)" value={value} onChange={setN} />
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Planned right now: <b>{peso(planned)}</b>. Leave empty for no budget.
        </p>
        <div className="sheet-actions">
          {value ? (
            <button type="button" className="btn danger" onClick={() => onSave(0)}>
              Remove budget
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  )
}
