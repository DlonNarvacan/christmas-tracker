import type { Page } from '../App'
import { Icon } from '../ui'

const ITEMS: { page: Page; icon: string; title: string; text: string }[] = [
  { page: 'people', icon: 'people', title: 'People', text: 'History across years, sizes and gift ideas' },
  { page: 'planner', icon: 'cash', title: 'Cash planner', text: 'Which bills to withdraw for the envelopes' },
  { page: 'labels', icon: 'label', title: 'Envelope labels', text: 'Print a label for every cash gift' },
  { page: 'settings', icon: 'settings', title: 'Settings', text: 'Google Sheet, years, theme, Home Screen' }
]

export function More({ go }: { go: (p: Page) => void }) {
  return (
    <div className="stack">
      <div className="page-head">
        <h1>More</h1>
      </div>
      <div className="card">
        <div className="list">
          {ITEMS.map(i => (
            <button
              key={i.page}
              className="item"
              style={{ background: 'none', border: 0, borderTop: '1px solid var(--c-line)', width: '100%', textAlign: 'left' }}
              onClick={() => go(i.page)}
            >
              <span className="more-icon">
                <Icon name={i.icon} />
              </span>
              <span className="main-tap" style={{ pointerEvents: 'none' }}>
                <span className="name">{i.title}</span>
                <span className="sub">{i.text}</span>
              </span>
              <Icon name="chevron" className="chev" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
