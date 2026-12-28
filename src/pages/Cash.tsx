import { useMemo, useState } from 'react'
import { type Group, type Person, type Year, newId, peso, totals } from '../data/model'
import { dispatch } from '../data/store'
import { toast } from '../toast'
import { Icon, MoneyInput, Sheet, TextInput, Tick } from '../ui'

type Editing =
  | { kind: 'person'; person: Person; isNew: boolean }
  | { kind: 'group'; group: Group; isNew: boolean }
  | null

export function Cash({ year, data, openPerson }: { year: string; data: Year; openPerson: (name: string) => void }) {
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<Editing>(null)
  const t = useMemo(() => totals(data), [data])
  const query = q.trim().toLowerCase()

  const tickPerson = (p: Person, given: boolean) =>
    dispatch({ t: 'updatePerson', year, id: p.id, patch: { given, givenAt: given ? new Date().toISOString() : undefined } })

  const addPerson = (groupId: string) => {
    const inGroup = data.people.filter(p => p.groupId === groupId)
    const last = inGroup[inGroup.length - 1]
    setEditing({
      kind: 'person',
      isNew: true,
      person: { id: newId(), groupId, name: '', amount: last?.amount ?? 0, given: false }
    })
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <span className="eyebrow">Cash gifts · {year}</span>
          <h1>{peso(t.cash)}</h1>
          <span className="muted">
            {peso(t.cashGiven)} given · {t.cashGivenCount} of {t.cashCount} people
          </span>
        </div>
        <button
          className="btn primary"
          onClick={() => setEditing({ kind: 'group', isNew: true, group: { id: newId(), name: '' } })}
        >
          <Icon name="plus" /> Group
        </button>
      </div>

      <label className="search">
        <Icon name="search" />
        <span className="sr-only">Search names</span>
        <input className="input" placeholder="Search names" value={q} onChange={e => setQ(e.target.value)} />
      </label>

      {data.groups.length === 0 && (
        <div className="card empty">
          <Icon name="cash" />
          <p>No groups yet. Add one, like “Godchildren”.</p>
        </div>
      )}

      {t.groups.map((g, gi) => {
        const people = data.people.filter(
          p => p.groupId === g.group.id && (!query || p.name.toLowerCase().includes(query) || (p.note || '').toLowerCase().includes(query))
        )
        if (query && people.length === 0) return null
        const open = query ? true : !closed.has(g.group.id)
        const allGiven = g.counted > 0 && g.givenCount === g.counted
        return (
          <section key={g.group.id} className={'card group-card' + (open ? ' open' : '')}>
            <button
              className="group-head"
              aria-expanded={open}
              onClick={() =>
                setClosed(s => {
                  const n = new Set(s)
                  if (n.has(g.group.id)) n.delete(g.group.id)
                  else n.add(g.group.id)
                  return n
                })
              }
            >
              <Icon name="chevron" className="chev" />
              <div className="title">
                <h2>{g.group.name}</h2>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {g.givenCount} of {g.counted} given{g.left ? ` · ${peso(g.left)} left` : ''}
                  {g.budget ? (
                    <span className={g.over > 0 ? 'neg' : ''}>
                      {' · '}
                      {g.over > 0 ? `▲ ${peso(g.over)} over budget` : `budget ${peso(g.budget)}`}
                    </span>
                  ) : null}
                </span>
              </div>
              <span className="amt num" style={{ fontWeight: 650, fontSize: 16 }}>
                {peso(g.total)}
              </span>
            </button>
            {open && (
              <div className="group-body">
                <div className="list">
                  {people.map(p => (
                    <div key={p.id} className={'item' + (p.given ? ' done' : '') + (!p.amount ? ' zero' : '')}>
                      <Tick checked={p.given} onChange={v => tickPerson(p, v)} label={`Given to ${p.name}`} />
                      <button className="main-tap" onClick={() => setEditing({ kind: 'person', person: p, isNew: false })}>
                        <span className="name">{p.name}</span>
                        {p.note ? <span className="sub">{p.note}</span> : null}
                      </button>
                      <span className="amt">{peso(p.amount)}</span>
                    </div>
                  ))}
                </div>
                {!query && (
                  <div className="row wrap" style={{ marginTop: 10 }}>
                    <button className="btn small" onClick={() => addPerson(g.group.id)}>
                      <Icon name="plus" /> Add person
                    </button>
                    {g.counted > 0 && (
                      <button
                        className="btn small ghost"
                        onClick={() => {
                          dispatch({ t: 'setGroupGiven', year, groupId: g.group.id, given: !allGiven, at: new Date().toISOString() })
                          toast(allGiven ? `${g.group.name}: ticks cleared` : `${g.group.name}: all marked given`, true)
                        }}
                      >
                        {allGiven ? 'Clear all' : 'Mark all given'}
                      </button>
                    )}
                    <span style={{ flex: 1 }} />
                    <button
                      className="btn small icon ghost"
                      aria-label={`Move ${g.group.name} up`}
                      disabled={gi === 0}
                      onClick={() => dispatch({ t: 'moveGroup', year, id: g.group.id, dir: -1 })}
                    >
                      <Icon name="up" />
                    </button>
                    <button
                      className="btn small icon ghost"
                      aria-label={`Move ${g.group.name} down`}
                      disabled={gi === t.groups.length - 1}
                      onClick={() => dispatch({ t: 'moveGroup', year, id: g.group.id, dir: 1 })}
                    >
                      <Icon name="down" />
                    </button>
                    <button
                      className="btn small icon ghost"
                      aria-label={`Edit ${g.group.name}`}
                      onClick={() => setEditing({ kind: 'group', group: g.group, isNew: false })}
                    >
                      <Icon name="edit" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}

      {editing?.kind === 'person' && (
        <PersonSheet
          year={year}
          data={data}
          person={editing.person}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onAddAnother={groupId => addPerson(groupId)}
          openPerson={openPerson}
        />
      )}
      {editing?.kind === 'group' && (
        <GroupSheet year={year} data={data} group={editing.group} isNew={editing.isNew} onClose={() => setEditing(null)} />
      )}
    </div>
  )
}

function PersonSheet({
  year,
  data,
  person,
  isNew,
  onClose,
  onAddAnother,
  openPerson
}: {
  year: string
  data: Year
  person: Person
  isNew: boolean
  onClose: () => void
  onAddAnother: (groupId: string) => void
  openPerson: (name: string) => void
}) {
  const [p, setP] = useState(person)
  const save = (another: boolean) => {
    const name = p.name.trim()
    if (!name) return toast('Type a name first')
    const clean = { ...p, name, note: p.note?.trim() || undefined }
    if (isNew) dispatch({ t: 'addPerson', year, person: clean })
    else {
      const { id, ...patch } = clean
      dispatch({ t: 'updatePerson', year, id, patch })
    }
    onClose()
    if (another) setTimeout(() => onAddAnother(clean.groupId), 0)
  }
  const idx = data.people.filter(x => x.groupId === person.groupId).findIndex(x => x.id === person.id)
  return (
    <Sheet title={isNew ? 'Add person' : 'Edit person'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={e => {
          e.preventDefault()
          save(false)
        }}
      >
        <TextInput label="Name" value={p.name} onChange={name => setP({ ...p, name })} />
        <MoneyInput label="Amount (₱)" value={p.amount} onChange={amount => setP({ ...p, amount })} />
        <label className="field">
          <span>Group</span>
          <select className="input" value={p.groupId} onChange={e => setP({ ...p, groupId: e.target.value })}>
            {data.groups.map(g => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <TextInput label="Note (optional)" value={p.note || ''} onChange={note => setP({ ...p, note })} />
        {!isNew && (
          <button type="button" className="btn ghost" style={{ justifyContent: 'flex-start' }} onClick={() => { onClose(); openPerson(person.name) }}>
            <Icon name="people" /> History, sizes &amp; gift ideas
          </button>
        )}
        {!isNew && (
          <div className="row">
            <span className="muted" style={{ flex: 1, fontSize: 13 }}>
              Order in group
            </span>
            <button type="button" className="btn small" disabled={idx <= 0} onClick={() => dispatch({ t: 'movePerson', year, id: p.id, dir: -1 })}>
              <Icon name="up" /> Up
            </button>
            <button type="button" className="btn small" onClick={() => dispatch({ t: 'movePerson', year, id: p.id, dir: 1 })}>
              <Icon name="down" /> Down
            </button>
          </div>
        )}
        <div className="sheet-actions">
          {isNew ? (
            <button type="button" className="btn" onClick={() => save(true)}>
              Save &amp; add another
            </button>
          ) : (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                dispatch({ t: 'removePerson', year, id: p.id })
                toast(`${person.name} removed`, true)
                onClose()
              }}
            >
              <Icon name="trash" /> Remove
            </button>
          )}
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  )
}

function GroupSheet({
  year,
  data,
  group,
  isNew,
  onClose
}: {
  year: string
  data: Year
  group: Group
  isNew: boolean
  onClose: () => void
}) {
  const [name, setName] = useState(group.name)
  const [budget, setBudget] = useState(group.budget || 0)
  const count = data.people.filter(p => p.groupId === group.id).length
  return (
    <Sheet title={isNew ? 'Add group' : 'Edit group'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={e => {
          e.preventDefault()
          const n = name.trim()
          if (!n) return toast('Type a group name first')
          const b = budget > 0 ? budget : undefined
          if (isNew) dispatch({ t: 'addGroup', year, group: { ...group, name: n, budget: b } })
          else dispatch({ t: 'updateGroup', year, id: group.id, patch: { name: n, budget: b } })
          onClose()
        }}
      >
        <TextInput label="Group name" value={name} onChange={setName} placeholder="e.g. Godchildren" />
        <MoneyInput label="Budget (₱, optional)" value={group.budget || 0} onChange={setBudget} />
        <div className="sheet-actions">
          {!isNew ? (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (count && !confirm(`Remove “${group.name}” and the ${count} people in it?`)) return
                dispatch({ t: 'removeGroup', year, id: group.id })
                toast(`${group.name} removed`, true)
                onClose()
              }}
            >
              <Icon name="trash" /> Remove group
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
