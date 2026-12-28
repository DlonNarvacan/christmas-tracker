import { useState } from 'react'
import { type Other, type Year, newId, peso, totals } from '../data/model'
import { dispatch } from '../data/store'
import { toast } from '../toast'
import { Icon, MoneyInput, Sheet, TextInput, Tick } from '../ui'

export function Others({ year, data }: { year: string; data: Year }) {
  const [editing, setEditing] = useState<{ other: Other; isNew: boolean } | null>(null)
  const t = totals(data)
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Shares &amp; other · {year}</span>
          <h1>{peso(t.others)}</h1>
          <span className="muted">{peso(t.othersPaid)} paid</span>
        </div>
        <button className="btn primary" onClick={() => setEditing({ isNew: true, other: { id: newId(), name: '', amount: 0, paid: false } })}>
          <Icon name="plus" /> Expense
        </button>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        Your Christmas and New Year shares, plus anything else for the season — wrapping, food, decorations.
      </p>
      <div className="card">
        {data.others.length === 0 ? (
          <div className="empty">
            <Icon name="other" />
            <p>Nothing here yet.</p>
          </div>
        ) : (
          <div className="list">
            {data.others.map(o => (
              <div key={o.id} className={'item' + (o.paid ? ' done' : '')}>
                <Tick
                  checked={o.paid}
                  label={`Paid ${o.name}`}
                  onChange={paid => dispatch({ t: 'updateOther', year, id: o.id, patch: { paid, paidAt: paid ? new Date().toISOString() : undefined } })}
                />
                <button className="main-tap" onClick={() => setEditing({ other: o, isNew: false })}>
                  <span className="name">{o.name}</span>
                  {o.note ? <span className="sub">{o.note}</span> : null}
                </button>
                <span className="amt">{peso(o.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {editing && <OtherSheet year={year} other={editing.other} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </div>
  )
}

function OtherSheet({ year, other, isNew, onClose }: { year: string; other: Other; isNew: boolean; onClose: () => void }) {
  const [o, setO] = useState(other)
  return (
    <Sheet title={isNew ? 'Add expense' : 'Edit expense'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={e => {
          e.preventDefault()
          const name = o.name.trim()
          if (!name) return toast('Type a name first')
          const clean = { ...o, name, note: o.note?.trim() || undefined }
          if (isNew) dispatch({ t: 'addOther', year, other: clean })
          else {
            const { id, ...patch } = clean
            dispatch({ t: 'updateOther', year, id, patch })
          }
          onClose()
        }}
      >
        <TextInput label="Name" value={o.name} onChange={name => setO({ ...o, name })} placeholder="e.g. Christmas Share" />
        <MoneyInput label="Amount (₱)" value={o.amount} onChange={amount => setO({ ...o, amount })} />
        <TextInput label="Note (optional)" value={o.note || ''} onChange={note => setO({ ...o, note })} />
        <div className="sheet-actions">
          {!isNew ? (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                dispatch({ t: 'removeOther', year, id: o.id })
                toast(`${other.name} removed`, true)
                onClose()
              }}
            >
              <Icon name="trash" /> Remove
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
