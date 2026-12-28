/**
 * The data the app keeps, and every change it can make to it.
 *
 * The whole tracker is one document ({@link Doc}). Changes are small operations
 * ({@link Op}) applied by {@link applyOp}. Because the sync engine keeps the
 * operations that have not reached the server yet, a save that loses a race
 * with another device can fetch the newer document and replay them on top,
 * instead of overwriting what the other device did.
 */

export type Id = string

export interface Group {
  id: Id
  name: string
  /** Planned spend for the group; 0 or absent means no budget. Used from phase 2. */
  budget?: number
}

/** A cash gift (aguinaldo) to one person. */
export interface Person {
  id: Id
  groupId: Id
  name: string
  amount: number
  given: boolean
  /** ISO time the Given box was ticked; kept for the phase 2 timeline. */
  givenAt?: string
  note?: string
}

/** A bought present. */
export interface Gift {
  id: Id
  recipient: string
  gift: string
  details?: string
  price: number
  store?: string
  bought: boolean
  boughtAt?: string
  given: boolean
  givenAt?: string
}

/** Christmas Share, New Year Share, wrapping, food — anything else you pay for. */
export interface Other {
  id: Id
  name: string
  amount: number
  paid: boolean
  paidAt?: string
  note?: string
}

export interface Year {
  groups: Group[]
  people: Person[]
  gifts: Gift[]
  others: Other[]
  /**
   * A Personal Gifts Total typed into the old sheet by hand, beyond the
   * gifts' own prices (2026 had a total but no prices). Counted in the gifts
   * total, and as given once every gift is given.
   */
  giftsExtra?: number
  /** Planned spend for the whole year (cash + gifts + shares); 0 or absent means none. */
  budget?: number
}

/** What you know about a person, kept across years (matched by name). */
export interface Profile {
  sizes?: string
  ideas?: string
  notes?: string
}

export interface Doc {
  /** Bumped by the server on every save; the client sends the one it started from. */
  version: number
  updatedAt?: string
  years: Record<string, Year>
  /** Sizes, gift ideas and notes per person, keyed by name. */
  profiles?: Record<string, Profile>
}

export type Op =
  | { t: 'addYear'; year: string; data: Year }
  | { t: 'setYear'; year: string; data: Year }
  | { t: 'removeYear'; year: string }
  | { t: 'addGroup'; year: string; group: Group }
  | { t: 'updateGroup'; year: string; id: Id; patch: Partial<Omit<Group, 'id'>> }
  | { t: 'removeGroup'; year: string; id: Id }
  | { t: 'moveGroup'; year: string; id: Id; dir: -1 | 1 }
  | { t: 'addPerson'; year: string; person: Person }
  | { t: 'updatePerson'; year: string; id: Id; patch: Partial<Omit<Person, 'id'>> }
  | { t: 'removePerson'; year: string; id: Id }
  | { t: 'movePerson'; year: string; id: Id; dir: -1 | 1 }
  | { t: 'setGroupGiven'; year: string; groupId: Id; given: boolean; at: string }
  | { t: 'addGift'; year: string; gift: Gift }
  | { t: 'updateGift'; year: string; id: Id; patch: Partial<Omit<Gift, 'id'>> }
  | { t: 'removeGift'; year: string; id: Id }
  | { t: 'setGiftsExtra'; year: string; amount: number }
  | { t: 'setYearBudget'; year: string; amount: number }
  | { t: 'setProfile'; name: string; profile: Profile }
  | { t: 'setProfiles'; profiles: Record<string, Profile> | undefined }
  | { t: 'addOther'; year: string; other: Other }
  | { t: 'updateOther'; year: string; id: Id; patch: Partial<Omit<Other, 'id'>> }
  | { t: 'removeOther'; year: string; id: Id }

export const emptyYear = (): Year => ({ groups: [], people: [], gifts: [], others: [] })

export function newId(): Id {
  const a = new Uint8Array(8)
  crypto.getRandomValues(a)
  return Array.from(a, b => b.toString(16).padStart(2, '0')).join('')
}

function moveIn<T extends { id: Id }>(list: T[], id: Id, dir: -1 | 1, sameBucket: (a: T, b: T) => boolean): T[] {
  const i = list.findIndex(x => x.id === id)
  if (i < 0) return list
  let j = i + dir
  while (j >= 0 && j < list.length && !sameBucket(list[i], list[j])) j += dir
  if (j < 0 || j >= list.length) return list
  const out = list.slice()
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

const patchById = <T extends { id: Id }>(list: T[], id: Id, patch: Partial<Omit<T, 'id'>>): T[] =>
  list.map(x => (x.id === id ? { ...x, ...patch } : x))

/**
 * Applies one change and returns a new document. An operation that refers to
 * something no longer there (deleted on another device) changes nothing.
 */
export function applyOp(doc: Doc, op: Op): Doc {
  const years = { ...doc.years }
  if (op.t === 'addYear') {
    if (!years[op.year]) years[op.year] = op.data
    return { ...doc, years }
  }
  if (op.t === 'setYear') {
    years[op.year] = op.data
    return { ...doc, years }
  }
  if (op.t === 'setProfile') {
    const profiles = { ...(doc.profiles || {}) }
    const p = op.profile
    if (p.sizes?.trim() || p.ideas?.trim() || p.notes?.trim()) profiles[op.name] = p
    else delete profiles[op.name]
    return { ...doc, profiles }
  }
  if (op.t === 'setProfiles') return { ...doc, profiles: op.profiles }
  if (op.t === 'removeYear') {
    delete years[op.year]
    return { ...doc, years }
  }
  const y = years[op.year]
  if (!y) return doc
  let n: Year = y
  switch (op.t) {
    case 'addGroup':
      n = { ...y, groups: [...y.groups, op.group] }
      break
    case 'updateGroup':
      n = { ...y, groups: patchById(y.groups, op.id, op.patch) }
      break
    case 'removeGroup':
      n = { ...y, groups: y.groups.filter(g => g.id !== op.id), people: y.people.filter(p => p.groupId !== op.id) }
      break
    case 'moveGroup':
      n = { ...y, groups: moveIn(y.groups, op.id, op.dir, () => true) }
      break
    case 'addPerson':
      n = { ...y, people: [...y.people, op.person] }
      break
    case 'updatePerson':
      n = { ...y, people: patchById(y.people, op.id, op.patch) }
      break
    case 'removePerson':
      n = { ...y, people: y.people.filter(p => p.id !== op.id) }
      break
    case 'movePerson':
      n = { ...y, people: moveIn(y.people, op.id, op.dir, (a, b) => a.groupId === b.groupId) }
      break
    case 'setGroupGiven':
      n = {
        ...y,
        people: y.people.map(p =>
          p.groupId !== op.groupId || p.amount <= 0 || p.given === op.given
            ? p
            : { ...p, given: op.given, givenAt: op.given ? op.at : undefined }
        )
      }
      break
    case 'addGift':
      n = { ...y, gifts: [...y.gifts, op.gift] }
      break
    case 'updateGift':
      n = { ...y, gifts: patchById(y.gifts, op.id, op.patch) }
      break
    case 'removeGift':
      n = { ...y, gifts: y.gifts.filter(g => g.id !== op.id) }
      break
    case 'setYearBudget':
      n = { ...y, budget: op.amount > 0 ? op.amount : undefined }
      break
    case 'setGiftsExtra':
      n = { ...y, giftsExtra: op.amount > 0 ? op.amount : undefined }
      break
    case 'addOther':
      n = { ...y, others: [...y.others, op.other] }
      break
    case 'updateOther':
      n = { ...y, others: patchById(y.others, op.id, op.patch) }
      break
    case 'removeOther':
      n = { ...y, others: y.others.filter(o => o.id !== op.id) }
      break
  }
  years[op.year] = n
  return { ...doc, years }
}

/** A copy of a year for starting the next one: same people and amounts, every tick cleared. */
export function carryOver(y: Year): Year {
  const groupIds = new Map(y.groups.map(g => [g.id, newId()]))
  return {
    groups: y.groups.map(g => ({ ...g, id: groupIds.get(g.id)! })),
    people: y.people.map(p => ({
      id: newId(),
      groupId: groupIds.get(p.groupId) ?? p.groupId,
      name: p.name,
      amount: p.amount,
      given: false,
      note: p.note
    })),
    gifts: y.gifts.map(g => ({ id: newId(), recipient: g.recipient, gift: '', price: 0, bought: false, given: false })),
    others: y.others.map(o => ({ id: newId(), name: o.name, amount: o.amount, paid: false, note: o.note })),
    budget: y.budget
  }
}

// ---------------------------------------------------------------------------
// Totals — everything the Summary shows is computed here, from one year.
// ---------------------------------------------------------------------------

export interface GroupTotals {
  group: Group
  total: number
  given: number
  left: number
  people: number
  /** People with an amount above ₱0. */
  counted: number
  givenCount: number
  budget: number
  /** Planned minus budget; positive means over budget. 0 when there is no budget. */
  over: number
}

export interface Totals {
  cash: number
  cashGiven: number
  gifts: number
  giftsGiven: number
  others: number
  othersPaid: number
  grand: number
  /** What has left your hands: cash given, gifts given, other lines marked paid. */
  done: number
  left: number
  groups: GroupTotals[]
  cashCount: number
  cashGivenCount: number
  giftCount: number
  giftGivenCount: number
  boughtNotGiven: Gift[]
  noPrice: Gift[]
  giftsExtra: number
  zeroPeople: Person[]
}

const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) ? v : 0)

export function totals(y: Year): Totals {
  const groups = y.groups.map(group => {
    const ps = y.people.filter(p => p.groupId === group.id)
    const total = ps.reduce((s, p) => s + num(p.amount), 0)
    const given = ps.filter(p => p.given).reduce((s, p) => s + num(p.amount), 0)
    const counted = ps.filter(p => num(p.amount) > 0)
    return {
      group,
      total,
      given,
      left: total - given,
      people: ps.length,
      counted: counted.length,
      givenCount: counted.filter(p => p.given).length,
      budget: num(group.budget),
      over: num(group.budget) ? total - num(group.budget) : 0
    }
  })
  const cash = groups.reduce((s, g) => s + g.total, 0)
  const cashGiven = groups.reduce((s, g) => s + g.given, 0)
  const extra = num(y.giftsExtra)
  const allGiftsGiven = y.gifts.length > 0 && y.gifts.every(g => g.given)
  const gifts = y.gifts.reduce((s, g) => s + num(g.price), 0) + extra
  const giftsGiven = y.gifts.filter(g => g.given).reduce((s, g) => s + num(g.price), 0) + (allGiftsGiven ? extra : 0)
  const others = y.others.reduce((s, o) => s + num(o.amount), 0)
  const othersPaid = y.others.filter(o => o.paid).reduce((s, o) => s + num(o.amount), 0)
  const grand = cash + gifts + others
  const done = cashGiven + giftsGiven + othersPaid
  return {
    cash,
    cashGiven,
    gifts,
    giftsGiven,
    others,
    othersPaid,
    grand,
    done,
    left: grand - done,
    groups,
    cashCount: groups.reduce((s, g) => s + g.counted, 0),
    cashGivenCount: groups.reduce((s, g) => s + g.givenCount, 0),
    giftCount: y.gifts.length,
    giftGivenCount: y.gifts.filter(g => g.given).length,
    boughtNotGiven: y.gifts.filter(g => g.bought && !g.given),
    noPrice: extra ? [] : y.gifts.filter(g => !num(g.price)),
    giftsExtra: extra,
    zeroPeople: y.people.filter(p => !num(p.amount))
  }
}

export const peso = (n: number, cents = false): string =>
  '₱' +
  n.toLocaleString('en-PH', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0
  })

/** Whole days from today to 25 December of `year`; negative once it has passed. */
export function daysToChristmas(year: number, today = new Date()): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const xmas = new Date(year, 11, 25)
  return Math.round((xmas.getTime() - start.getTime()) / 86400000)
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export interface YearRow {
  year: string
  cash: number
  gifts: number
  others: number
  grand: number
  budget: number
  people: number
}

/** One row per year, oldest first, for year-vs-year comparisons. */
export function yearRows(doc: Doc): YearRow[] {
  return Object.keys(doc.years)
    .sort()
    .map(year => {
      const y = doc.years[year]
      const t = totals(y)
      return { year, cash: t.cash, gifts: t.gifts, others: t.others, grand: t.grand, budget: num(y.budget), people: t.cashCount }
    })
}

/** Group totals for every year, matched by group name. */
export function groupsByYear(doc: Doc): { name: string; byYear: Record<string, number> }[] {
  const out = new Map<string, Record<string, number>>()
  for (const [year, y] of Object.entries(doc.years)) {
    for (const g of totals(y).groups) {
      const row = out.get(g.group.name) || {}
      row[year] = g.total
      out.set(g.group.name, row)
    }
  }
  return Array.from(out, ([name, byYear]) => ({ name, byYear }))
}

export interface TimelinePoint {
  /** Local day, YYYY-MM-DD. */
  day: string
  amount: number
  cumulative: number
  items: string[]
}

/**
 * When money went out: cash given, gifts given, shares paid — by the day each
 * box was ticked. Ticks imported from the sheet have no date and are counted
 * in `undated` instead.
 */
export function timeline(y: Year): { points: TimelinePoint[]; undated: number; undatedCount: number } {
  const events: { at: string; amount: number; label: string }[] = []
  let undated = 0
  let undatedCount = 0
  const add = (at: string | undefined, amount: number, label: string) => {
    if (!amount) return
    if (at) events.push({ at, amount, label })
    else {
      undated += amount
      undatedCount++
    }
  }
  y.people.forEach(p => p.given && add(p.givenAt, num(p.amount), p.name))
  y.gifts.forEach(g => g.given && add(g.givenAt, num(g.price), `Gift for ${g.recipient}`))
  y.others.forEach(o => o.paid && add(o.paidAt, num(o.amount), o.name))
  const byDay = new Map<string, { amount: number; items: string[] }>()
  for (const e of events) {
    const d = new Date(e.at)
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const row = byDay.get(day) || { amount: 0, items: [] }
    row.amount += e.amount
    row.items.push(e.label)
    byDay.set(day, row)
  }
  let cumulative = 0
  const points = Array.from(byDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, r]) => {
      cumulative += r.amount
      return { day, amount: r.amount, cumulative, items: r.items }
    })
  return { points, undated, undatedCount }
}

export interface PersonYear {
  year: string
  cash?: { amount: number; given: boolean; group: string }
  gifts: { gift: string; details?: string; price: number; given: boolean }[]
}

/** Every name that appears anywhere (cash or gifts), A–Z. */
export function allNames(doc: Doc): string[] {
  const names = new Set<string>()
  for (const y of Object.values(doc.years)) {
    y.people.forEach(p => names.add(p.name))
    y.gifts.forEach(g => names.add(g.recipient))
  }
  Object.keys(doc.profiles || {}).forEach(n => names.add(n))
  return Array.from(names).sort((a, b) => a.localeCompare(b))
}

/** One person's cash and gifts across all years, newest first. */
export function personHistory(doc: Doc, name: string): PersonYear[] {
  const key = name.trim().toLowerCase()
  return Object.keys(doc.years)
    .sort()
    .reverse()
    .map(year => {
      const y = doc.years[year]
      const p = y.people.find(x => x.name.trim().toLowerCase() === key)
      const group = p ? y.groups.find(g => g.id === p.groupId)?.name || '' : ''
      return {
        year,
        cash: p ? { amount: num(p.amount), given: p.given, group } : undefined,
        gifts: y.gifts
          .filter(g => g.recipient.trim().toLowerCase() === key)
          .map(g => ({ gift: g.gift, details: g.details, price: num(g.price), given: g.given }))
      }
    })
    .filter(r => r.cash || r.gifts.length)
}

// ---------------------------------------------------------------------------
// Cash withdrawal planner
// ---------------------------------------------------------------------------

/** Philippine bills and coins, largest first. */
export const DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 1] as const

/**
 * Splits an amount into the fewest bills, using only the denominations
 * allowed. ₱1 coins are always allowed so every amount can be made.
 */
export function breakdown(amount: number, allowed: readonly number[]): Map<number, number> {
  const out = new Map<number, number>()
  let left = Math.round(amount)
  const use = DENOMINATIONS.filter(d => d === 1 || allowed.includes(d))
  for (const d of use) {
    const n = Math.floor(left / d)
    if (n > 0) {
      out.set(d, n)
      left -= n * d
    }
  }
  return out
}
