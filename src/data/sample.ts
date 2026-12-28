import { type Doc, type Year, newId } from './model'

/**
 * Made-up data for trying the app before it is connected to your sheet.
 * Your real names and amounts never live in the code: they come from your
 * Google Sheet once connected (Settings → Connect).
 */
export function sampleDoc(year: number): Doc {
  const y: Year = { groups: [], people: [], gifts: [], others: [] }
  const group = (name: string, list: [string, number][]) => {
    const id = newId()
    y.groups.push({ id, name })
    for (const [n, a] of list) y.people.push({ id: newId(), groupId: id, name: n, amount: a, given: false })
  }
  group('Godchildren', [['Sample Godchild A', 200], ['Sample Godchild B', 200], ['Sample Godchild C', 200]])
  group('Cousins', [['Sample Cousin A', 300], ['Sample Cousin B', 0]])
  group('Special', [['Sample Parent', 5000]])
  y.people[0].given = true
  y.people[0].givenAt = new Date().toISOString()
  y.gifts.push(
    { id: newId(), recipient: 'Sample Godchild A', gift: 'Shoes', details: 'Size 22', price: 1500, bought: true, given: false },
    { id: newId(), recipient: 'Sample Cousin A', gift: 'Keyboard', price: 0, bought: false, given: false }
  )
  y.others.push(
    { id: newId(), name: 'Christmas Share', amount: 3000, paid: false },
    { id: newId(), name: 'New Year Share', amount: 3000, paid: false }
  )
  return { version: 0, years: { [String(year)]: y } }
}
