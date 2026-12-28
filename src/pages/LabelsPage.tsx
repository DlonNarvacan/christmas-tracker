import { useState } from 'react'
import type { Year } from '../data/model'
import { type LabelOptions, Labels, PrintOnly, labelPeople } from '../print'
import { Icon } from '../ui'

const KEY = 'xt.labels'

function load(): LabelOptions {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (o) return o
  } catch {
    /* fall through */
  }
  return { onlyNotGiven: true, showAmount: false, from: '', greeting: '' }
}

export function LabelsPage({ year, data }: { year: string; data: Year }) {
  const [o, setO] = useState<LabelOptions>(load)
  const set = (p: Partial<LabelOptions>) => {
    const n = { ...o, ...p }
    setO(n)
    localStorage.setItem(KEY, JSON.stringify(n))
  }
  const count = labelPeople(data, o).length
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Envelope labels · {year}</span>
          <h1>{count} label{count === 1 ? '' : 's'}</h1>
          <span className="muted">One per cash gift, ready to print, cut and stick</span>
        </div>
        <button className="btn primary" disabled={!count} onClick={() => window.print()}>
          <Icon name="print" /> Print
        </button>
      </div>

      <section className="card stack">
        <label className="row toggle-row">
          <input type="checkbox" checked={o.onlyNotGiven} onChange={e => set({ onlyNotGiven: e.target.checked })} />
          Only people not given yet
        </label>
        <label className="row toggle-row">
          <input type="checkbox" checked={o.showAmount} onChange={e => set({ showAmount: e.target.checked })} />
          Show the amount on the label
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Greeting</span>
            <input className="input" value={o.greeting} placeholder={`Merry Christmas ${year}`} onChange={e => set({ greeting: e.target.value })} />
          </label>
          <label className="field">
            <span>From (optional)</span>
            <input className="input" value={o.from} placeholder="e.g. Ninong" onChange={e => set({ from: e.target.value })} />
          </label>
        </div>
        <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
          Prints 3 across on A4 or Letter. On a phone, Print → Save as PDF lets you print it later.
        </p>
      </section>

      <section className="card">
        <div className="eyebrow" style={{ marginBottom: 10 }}>Preview</div>
        <div className="labels-preview">
          <Labels year={year} data={data} options={o} />
        </div>
      </section>

      <PrintOnly>
        <Labels year={year} data={data} options={o} />
      </PrintOnly>
    </div>
  )
}
