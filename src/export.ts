import { type Doc, totals } from './data/model'

/* ---- CSV --------------------------------------------------------------------- */

const cell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : String(v)
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

const date = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-PH') : '')

/** Every line of the chosen years, one row each, ready for Excel or Sheets. */
export function toCSV(doc: Doc, years: string[]): string {
  const rows: unknown[][] = [['Year', 'Type', 'Group', 'Name', 'Item', 'Details', 'Amount', 'Bought', 'Given / Paid', 'Date given / paid', 'Note']]
  for (const year of years) {
    const y = doc.years[year]
    if (!y) continue
    for (const g of y.groups) {
      for (const p of y.people.filter(x => x.groupId === g.id)) {
        rows.push([year, 'Cash gift', g.name, p.name, '', '', p.amount, '', p.given ? 'Yes' : 'No', date(p.givenAt), p.note || ''])
      }
    }
    for (const g of y.gifts) {
      rows.push([year, 'Personal gift', '', g.recipient, g.gift, [g.details, g.store].filter(Boolean).join(' · '), g.price, g.bought ? 'Yes' : 'No', g.given ? 'Yes' : 'No', date(g.givenAt), ''])
    }
    if (y.giftsExtra) rows.push([year, 'Personal gift', '', '(lump sum from sheet)', '', '', y.giftsExtra, '', '', '', ''])
    for (const o of y.others) {
      rows.push([year, 'Share / other', '', o.name, '', '', o.amount, '', o.paid ? 'Yes' : 'No', date(o.paidAt), o.note || ''])
    }
    const t = totals(y)
    rows.push([year, 'TOTAL', '', '', '', '', t.grand, '', '', '', `Given & paid ${t.done}; still to give ${t.left}`])
  }
  // A byte-order mark so Excel reads the peso sign and names correctly.
  return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')
}

export function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadCSV(doc: Doc, years: string[]): void {
  const name = years.length === 1 ? `christmas-${years[0]}.csv` : `christmas-${years[0]}-${years[years.length - 1]}.csv`
  download(name, new Blob([toCSV(doc, years)], { type: 'text/csv;charset=utf-8' }))
}

/* ---- image --------------------------------------------------------------------- */

/** Turns an element into a PNG, then opens the share sheet (phones) or downloads it. */
export async function shareImage(el: HTMLElement, name: string): Promise<'shared' | 'downloaded'> {
  const { toBlob } = await import('html-to-image')
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--x-bg').trim() || '#000'
  const blob = await toBlob(el, { pixelRatio: 2, backgroundColor: bg, cacheBust: true })
  if (!blob) throw new Error('Could not make the image.')
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared'
    }
  }
  download(name, blob)
  return 'downloaded'
}
