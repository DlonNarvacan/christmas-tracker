import { useState } from 'react'
import { type Gift, type Year, newId, peso, totals } from '../data/model'
import { dispatch } from '../data/store'
import { toast } from '../toast'
import { Icon, MoneyInput, Sheet, TextInput, Tick } from '../ui'

export function Gifts({ year, data }: { year: string; data: Year }) {
  const [editing, setEditing] = useState<{ gift: Gift; isNew: boolean } | null>(null)
  const t = totals(data)
  const now = () => new Date().toISOString()

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Personal gifts · {year}</span>
          <h1>{peso(t.gifts)}</h1>
          <span className="muted">
            {data.gifts.filter(g => g.bought).length} bought · {t.giftGivenCount} of {t.giftCount} given
            {t.noPrice.length ? ` · ${t.noPrice.length} without a price` : ''}
          </span>
        </div>
        <button
          className="btn primary"
          onClick={() =>
            setEditing({ isNew: true, gift: { id: newId(), recipient: '', gift: '', price: 0, bought: false, given: false } })
          }
        >
          <Icon name="plus" /> Gift
        </button>
      </div>

      <div className="card">
        {data.gifts.length === 0 ? (
          <div className="empty">
            <Icon name="gift" />
            <p>No personal gifts yet.</p>
          </div>
        ) : (
          <div className="list">
            <div className="row muted" style={{ fontSize: 11, fontWeight: 600, padding: '0 4px 6px', gap: 12 }}>
              <span style={{ width: 30, textAlign: 'center' }}>Bought</span>
              <span style={{ width: 30, textAlign: 'center' }}>Given</span>
            </div>
            {data.gifts.map(g => (
              <div key={g.id} className={'item' + (g.given ? ' done' : '')}>
                <Tick
                  amber
                  checked={g.bought}
                  label={`Bought gift for ${g.recipient}`}
                  onChange={v => dispatch({ t: 'updateGift', year, id: g.id, patch: { bought: v, boughtAt: v ? now() : undefined } })}
                />
                <Tick
                  checked={g.given}
                  label={`Given gift to ${g.recipient}`}
                  onChange={v =>
                    dispatch({
                      t: 'updateGift',
                      year,
                      id: g.id,
                      patch: v
                        ? { given: true, givenAt: now(), bought: true, boughtAt: g.boughtAt || now() }
                        : { given: false, givenAt: undefined }
                    })
                  }
                />
                <button className="main-tap" onClick={() => setEditing({ gift: g, isNew: false })}>
                  <span className="name">{g.recipient}</span>
                  <span className="sub">
                    {[g.gift, g.details, g.store].filter(Boolean).join(' · ') || 'No gift picked yet'}
                  </span>
                </button>
                <span className={'amt' + (g.price ? '' : ' faint')}>{g.price ? peso(g.price) : '—'}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {t.giftsExtra > 0 && (
        <div className="card row between wrap">
          <div>
            <b>Lump sum from the sheet</b>
            <div className="muted" style={{ fontSize: 13 }}>
              A Personal Gifts Total typed in by hand, on top of the prices above.
            </div>
          </div>
          <div className="row">
            <span className="amt num" style={{ fontWeight: 650 }}>{peso(t.giftsExtra)}</span>
            <button
              className="btn small ghost"
              onClick={() => {
                const v = prompt('Lump sum (₱). Clear it to count only the gift prices.', String(t.giftsExtra))
                if (v === null) return
                const n = parseFloat(v.replace(/[^\d.]/g, ''))
                dispatch({ t: 'setGiftsExtra', year, amount: isFinite(n) ? n : 0 })
              }}
            >
              <Icon name="edit" /> Edit
            </button>
          </div>
        </div>
      )}

      {editing && <GiftSheet year={year} data={data} gift={editing.gift} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </div>
  )
}

function GiftSheet({ year, data, gift, isNew, onClose }: { year: string; data: Year; gift: Gift; isNew: boolean; onClose: () => void }) {
  const [g, setG] = useState(gift)
  const names = Array.from(new Set(data.people.map(p => p.name))).sort()
  return (
    <Sheet title={isNew ? 'Add gift' : 'Edit gift'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={e => {
          e.preventDefault()
          const recipient = g.recipient.trim()
          if (!recipient) return toast('Type who the gift is for')
          const clean = { ...g, recipient, gift: g.gift.trim(), details: g.details?.trim() || undefined, store: g.store?.trim() || undefined }
          if (isNew) dispatch({ t: 'addGift', year, gift: clean })
          else {
            const { id, ...patch } = clean
            dispatch({ t: 'updateGift', year, id, patch })
          }
          onClose()
        }}
      >
        <TextInput label="For" value={g.recipient} onChange={recipient => setG({ ...g, recipient })} list="xt-names" />
        <datalist id="xt-names">
          {names.map(n => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <div className="grid-2">
          <TextInput label="Gift" value={g.gift} onChange={v => setG({ ...g, gift: v })} placeholder="e.g. Shoes" />
          <TextInput label="Details / size" value={g.details || ''} onChange={details => setG({ ...g, details })} />
        </div>
        <div className="grid-2">
          <MoneyInput label="Price (₱)" value={g.price} onChange={price => setG({ ...g, price })} />
          <TextInput label="Store or link" value={g.store || ''} onChange={store => setG({ ...g, store })} />
        </div>
        <div className="row wrap" style={{ gap: 18 }}>
          <label className="row">
            <Tick amber checked={g.bought} label="Bought" onChange={bought => setG({ ...g, bought, boughtAt: bought ? g.boughtAt || new Date().toISOString() : undefined })} />
            Bought
          </label>
          <label className="row">
            <Tick checked={g.given} label="Given" onChange={given => setG({ ...g, given, givenAt: given ? g.givenAt || new Date().toISOString() : undefined })} />
            Given
          </label>
        </div>
        <div className="sheet-actions">
          {!isNew ? (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                dispatch({ t: 'removeGift', year, id: g.id })
                toast(`Gift for ${gift.recipient} removed`, true)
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
