import { type ReactNode, useEffect, useRef, useState } from 'react'
import { peso } from './data/model'

/*
 * Small hand-made SVG/HTML charts.
 *  - Series colours are the validated categorical slots (--series-1..3), with a
 *    dark-theme step of their own; text always uses text colours.
 *  - Thin marks, 4px rounded data ends, a 2px gap between stacked segments.
 *  - Every mark answers hover and tap with a tooltip; every chart offers a table.
 */

export function ChartCard({
  title,
  sub,
  table,
  children,
  action
}: {
  title: string
  sub?: ReactNode
  table: ReactNode
  children: ReactNode
  action?: ReactNode
}) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className="card stack chart-card">
      <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>{title}</h2>
          {sub && <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{sub}</div>}
        </div>
        <div className="row">
          {action}
          <button className="btn small ghost" aria-pressed={asTable} onClick={() => setAsTable(v => !v)}>
            {asTable ? 'Chart' : 'Table'}
          </button>
        </div>
      </div>
      {asTable ? <div className="table-wrap">{table}</div> : children}
    </section>
  )
}

export interface Series {
  key: string
  label: string
  color: string
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="chart-legend" aria-hidden="true">
      {series.map(s => (
        <span key={s.key}>
          <i style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  )
}

/* ---- tooltip ------------------------------------------------------------- */
interface Tip {
  x: number
  y: number
  content: ReactNode
}

function useTip() {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const show = (e: { clientX: number; clientY: number }, content: ReactNode) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, content })
  }
  const el = tip ? (
    <div
      className="chart-tip"
      role="status"
      style={{
        left: Math.min(Math.max(tip.x, 70), (ref.current?.clientWidth || 300) - 70),
        top: tip.y
      }}
    >
      {tip.content}
    </div>
  ) : null
  return { ref, show, hide: () => setTip(null), el }
}

/* ---- horizontal stacked bars (one row per category, e.g. per year) -------- */
export function StackedBars({
  rows,
  series,
  marker
}: {
  rows: { label: string; values: Record<string, number>; total: number; markerValue?: number }[]
  series: Series[]
  /** Label for an optional marker line on each row (e.g. "Budget"). */
  marker?: string
}) {
  const tip = useTip()
  const max = Math.max(1, ...rows.map(r => Math.max(r.total, r.markerValue || 0)))
  return (
    <div className="chart" ref={tip.ref} onMouseLeave={tip.hide}>
      <Legend series={series} />
      <div className="hbars">
        {rows.map(r => (
          <div className="hbar-row" key={r.label}>
            <div className="hbar-label">{r.label}</div>
            <div className="hbar-track">
              <div className="hbar-fill" style={{ width: `${(r.total / max) * 100}%` }}>
                {series
                  .filter(s => r.values[s.key] > 0)
                  .map(s => (
                    <div
                      key={s.key}
                      className="hbar-seg"
                      tabIndex={0}
                      style={{ flexGrow: r.values[s.key], background: s.color }}
                      aria-label={`${r.label} ${s.label}: ${peso(r.values[s.key])}`}
                      onMouseMove={e =>
                        tip.show(e, (
                          <>
                            <b>{r.label}</b>
                            <span>
                              <i style={{ background: s.color }} /> {s.label} {peso(r.values[s.key])}
                            </span>
                            <span className="muted">{Math.round((r.values[s.key] / (r.total || 1)) * 100)}% of {peso(r.total)}</span>
                          </>
                        ))
                      }
                      onClick={e =>
                        tip.show(e, (
                          <>
                            <b>{r.label}</b>
                            <span>
                              <i style={{ background: s.color }} /> {s.label} {peso(r.values[s.key])}
                            </span>
                          </>
                        ))
                      }
                    />
                  ))}
              </div>
              {r.markerValue ? (
                <div className="hbar-marker" style={{ left: `${(r.markerValue / max) * 100}%` }} title={`${marker}: ${peso(r.markerValue)}`} />
              ) : null}
            </div>
            <div className="hbar-total">{peso(r.total)}</div>
          </div>
        ))}
      </div>
      {marker && rows.some(r => r.markerValue) && (
        <div className="chart-legend">
          <span>
            <i className="marker-key" /> {marker}
          </span>
        </div>
      )}
      {tip.el}
    </div>
  )
}

/* ---- cumulative line over days ------------------------------------------- */
export function LineChart({
  points,
  color,
  label
}: {
  points: { x: string; y: number; detail?: ReactNode }[]
  color: string
  label: string
}) {
  const tip = useTip()
  const [hover, setHover] = useState<number | null>(null)
  // Draw at the real width so text stays 12px on a phone instead of shrinking.
  const [W, setW] = useState(640)
  useEffect(() => {
    const el = tip.ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [tip.ref])
  const H = W < 480 ? 200 : 220
  const P = { l: 56, r: 16, t: 14, b: 28 }
  const max = Math.max(1, ...points.map(p => p.y))
  const nice = niceMax(max)
  const xs = (i: number) => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i / (points.length - 1)) * (W - P.l - P.r))
  const ys = (v: number) => P.t + (1 - v / nice) * (H - P.t - P.b)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join(' ')
  const ticks = [0, nice / 2, nice]
  const pick = (clientX: number, rect: DOMRect) => {
    const x = ((clientX - rect.left) / rect.width) * W
    let best = 0
    points.forEach((_, i) => {
      if (Math.abs(xs(i) - x) < Math.abs(xs(best) - x)) best = i
    })
    return best
  }
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const i = pick(e.clientX, e.currentTarget.getBoundingClientRect())
    setHover(i)
    const p = points[i]
    tip.show(e, (
      <>
        <b>{fmtDay(p.x)}</b>
        <span>
          {label}: {peso(p.y)}
        </span>
        {p.detail}
      </>
    ))
  }
  const labelIdx = points.length <= 2 ? points.map((_, i) => i) : [0, Math.floor((points.length - 1) / 2), points.length - 1]
  return (
    <div className="chart" ref={tip.ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="line-svg"
        role="img"
        aria-label={`${label} over time, reaching ${peso(points[points.length - 1]?.y || 0)}`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => {
          setHover(null)
          tip.hide()
        }}
      >
        {ticks.map(t => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={ys(t)} y2={ys(t)} className="grid" />
            <text x={P.l - 8} y={ys(t) + 4} textAnchor="end" className="axis">
              {short(t)}
            </text>
          </g>
        ))}
        {labelIdx.map(i => (
          <text key={i} x={xs(i)} y={H - 8} textAnchor={i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle'} className="axis">
            {fmtDay(points[i].x)}
          </text>
        ))}
        {hover !== null && <line x1={xs(hover)} x2={xs(hover)} y1={P.t} y2={H - P.b} className="crosshair" />}
        <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={p.x}
            cx={xs(i)}
            cy={ys(p.y)}
            r={hover === i ? 6 : 4}
            fill={color}
            stroke="var(--c-card)"
            strokeWidth="2"
          />
        ))}
      </svg>
      {tip.el}
    </div>
  )
}

/* ---- planned vs budget, one row per group -------------------------------- */
export function BudgetBars({
  rows,
  color,
  onEdit
}: {
  rows: { id: string; label: string; planned: number; budget: number }[]
  color: string
  onEdit?: (id: string) => void
}) {
  const tip = useTip()
  const max = Math.max(1, ...rows.map(r => Math.max(r.planned, r.budget)))
  return (
    <div className="chart" ref={tip.ref} onMouseLeave={tip.hide}>
      <div className="hbars">
        {rows.map(r => {
          const diff = r.planned - r.budget
          const status = !r.budget ? null : diff > 0 ? 'over' : 'under'
          const text = !r.budget ? 'No budget' : diff > 0 ? `${peso(diff)} over` : diff < 0 ? `${peso(-diff)} under` : 'On budget'
          return (
            <div className="hbar-row budget-row" key={r.id}>
              <div className="hbar-label">{r.label}</div>
              <div
                className="hbar-track"
                onMouseMove={e =>
                  tip.show(e, (
                    <>
                      <b>{r.label}</b>
                      <span>Planned {peso(r.planned)}</span>
                      <span>{r.budget ? `Budget ${peso(r.budget)}` : 'No budget set'}</span>
                    </>
                  ))
                }
              >
                <div className="hbar-fill" style={{ width: `${(r.planned / max) * 100}%` }}>
                  <div className="hbar-seg" style={{ flexGrow: 1, background: color }} />
                </div>
                {r.budget ? <div className="hbar-marker" style={{ left: `${(r.budget / max) * 100}%` }} /> : null}
              </div>
              <button
                className={'budget-status' + (status ? ' ' + status : '')}
                onClick={() => onEdit?.(r.id)}
                aria-label={`${r.label}: ${text}. Edit budget`}
              >
                {status === 'over' ? '▲ ' : status === 'under' ? '✓ ' : ''}
                {text}
              </button>
            </div>
          )
        })}
      </div>
      <div className="chart-legend">
        <span>
          <i style={{ background: color }} /> Planned
        </span>
        <span>
          <i className="marker-key" /> Budget
        </span>
      </div>
      {tip.el}
    </div>
  )
}

/* ---- helpers --------------------------------------------------------------- */
function niceMax(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}

function short(n: number): string {
  if (n >= 1000) return '₱' + (n / 1000).toLocaleString('en-PH', { maximumFractionDigits: 1 }) + 'k'
  return '₱' + n
}

export function fmtDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}
