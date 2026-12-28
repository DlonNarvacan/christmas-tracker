# Christmas Tracker

A phone-first web app for Christmas cash gifts, personal gifts and shares, with a
summary of everything you spend. Your Google Sheet stores the data, so the same list
shows up on your phone, tablet and computer.

- **Summary**: grand total, given so far, still to give, a progress ring, days to
  Christmas, where the money goes (cash / gifts / shares), what needs attention, and
  a card for each group.
- **Cash**: groups and people, with a one-tap Given box. You can add, edit, reorder
  and remove people, mark a whole group given, and search by name.
- **Gifts**: recipient, gift, details or size, price, store or link, and Bought and
  Given boxes.
- **Shares**: Christmas Share, New Year Share, and anything else, each with a Paid box.
- **Reports**:
  - **Budget**: one for the whole year and one per group, with over/under shown.
  - **Year vs year**: a chart, plus a group-by-group table with the change.
  - **Timeline**: when money went out, by the day each box was ticked.
  - **Export**: PDF report (print, or Save as PDF), a summary image to share, and
    CSV for one year or all years.
- **People** (under More): each person's cash and gifts across every year, plus
  their sizes, gift ideas and notes.
- **Cash planner** (under More): which bills to withdraw, and what goes in each
  envelope. You can switch off bills you can't get.
- **Envelope labels** (under More): print a label for every cash gift, with an
  optional amount, greeting and "from".
- **Years**: switch years, or start next year from this one (same people and amounts,
  every tick cleared). It also imports your existing `Christmas 2026` and
  `Christmas 2027` tabs.
- **Undo** for every change. The app works offline and syncs when you're back online.
  When two devices edit at the same time, both edits are kept.
- **Themes**: the AM Asset families (Obsidian/Ivory, Midnight/Daylight,
  Amethyst/Lavender, Charcoal/Linen), plus a Christmas family (Noel/Snow). Auto
  switches to the Christmas theme in December.

The code holds **no personal data**. Your names and amounts live only in your Google
Sheet and in each device's own copy. Until you connect a sheet, the app shows made-up
sample data.

---

## 1. Connect your Google Sheet (once, about 10 minutes)

1. Open your Tracker sheet and go to **Extensions → Apps Script**.
2. Click **+** next to Files, choose **Script**, and name it `ChristmasApp`. Paste in
   all of [`apps-script/Code.gs`](apps-script/Code.gs) and save. (Your existing
   `Christmas.gs` can stay as it is.)
3. Choose **setupChristmasApp** in the function dropdown and click **Run**. Allow access when
   Google asks. Then open **View → Logs** (or the Execution log) and copy the
   **app key** shown there.
4. Click **Deploy → New deployment**. Next to "Select type", click the gear and choose
   **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
5. Open the app, go to **Settings**, paste the URL and the key, and tap **Connect**.
   The first time, it imports your `Christmas YYYY` tabs automatically.
6. On each of your other devices, open the app and enter the same URL and key once.

> **Keep the URL and key private.** Treat them like a password. "Anyone" lets the
> app reach the script without a Google sign-in, but the script refuses any request
> that doesn't carry your key. If the key ever leaks, run `resetChristmasAppKey` in the script
> editor and enter the new key on each device.

**After you change `Code.gs`:** go to Deploy → Manage deployments → ✏️ → Version: **New
version** → Deploy. The URL stays the same.

### What it changes in your sheet

- It adds a hidden tab, **App Data**, which holds the app's data. Don't edit it by hand.
- **Settings → Write "Christmas YYYY" tab** rebuilds that formatted tab from the app's
  data, in the same layout as before. Edits you make in that tab are *not* read back
  into the app; the app is the master copy now.
- **Import Christmas tabs** only adds years the app doesn't have yet, so it never
  overwrites anything.

## 2. Put the app online (GitHub Pages, free)

1. In the GitHub repo, go to **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
2. Push to `main`. The **Deploy to GitHub Pages** workflow builds the site and
   publishes it at `https://<your-username>.github.io/christmas-tracker/`.

GitHub Pages is free for public repos. A private repo needs a paid GitHub plan for
Pages. Either way the site holds no data, and nothing loads without your sheet's URL
and key.

## 3. Add to Home Screen

- **iPhone / iPad**: open the site in Safari → Share → **Add to Home Screen**.
- **Android**: Chrome → ⋮ → **Add to Home screen** / **Install app**.
- **Computer**: Chrome or Edge → the install icon in the address bar.

---

## Working on the code

```bash
npm install
npm run dev      # http://localhost:5173/christmas-tracker/
npm run build    # type-check + production build into dist/
```

| Where | What |
| --- | --- |
| `src/data/model.ts` | The data, every change (`Op`) and `applyOp`, and all the totals the Summary shows |
| `src/data/store.ts` | Sync engine: instant local changes, a queued save, replay on conflict, offline retry |
| `src/data/api.ts` | Calls to the Apps Script (`load`, `save`, `import`, `writeTab`) |
| `src/pages/*` | Summary, Cash, Gifts, Shares, Reports, People, Planner, Labels, More, Settings |
| `src/charts.tsx` | The charts (stacked bars, timeline, budget bars) with tooltips and table views |
| `src/print.tsx`, `src/export.ts` | Printed report and labels; CSV and image export |
| `src/styles/themes.css` | AM Asset theme colours plus Noel/Snow; all other colours derive from them |
| `apps-script/Code.gs` | The backend that runs inside your Google Sheet |

## Notes

- Ticks imported from the old sheet have no date, so the Timeline counts them
  separately as "No date". Every box ticked in the app records its day.
- Budgets, sizes and gift ideas live only in the app (in the hidden App Data tab).
  The formatted "Christmas YYYY" tab shows budgets in the printed report only.
