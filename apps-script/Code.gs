/**
 * Christmas Tracker — the backend that lives in your Google Sheet.
 *
 * The web app talks only to this script. It keeps the app's data in a hidden
 * tab called "App Data" (as JSON), reads your existing "Christmas <year>" tabs
 * when you import them, and can rebuild a formatted "Christmas <year>" tab
 * from the app's data whenever you like.
 *
 * Setup (once): see README.md → "Connect your Google Sheet".
 *   1. Paste this file into Extensions → Apps Script of your sheet.
 *   2. Run setupChristmasApp() once and copy the app key it prints.
 *   3. Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone.
 *   4. Paste the Web app URL and the key into the app's Settings.
 *
 * "Anyone" means anyone who has the URL can reach this script — and every
 * request without the right key is refused before anything is read, so
 * keep the URL and key private, like a password.
 *
 * Every name here starts with "xt" (or is doGet/doPost), so this file can sit
 * in the same Apps Script project as your other scripts without clashing.
 */

const XT_DATA_TAB = 'App Data';
const XT_CHUNK = 45000; // characters per cell (a cell holds up to 50,000)

// ---------------------------------------------------------------------------
// Setup and entry points
// ---------------------------------------------------------------------------

/** Run this once from the editor. It creates the app key and shows it in the log. */
function setupChristmasApp() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('APP_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    props.setProperty('APP_KEY', key);
  }
  xtDataSheet_();
  Logger.log('Your app key (paste it into the app’s Settings):\n\n' + key + '\n');
}

/** Run this if the key ever leaks: makes a new one (re-enter it on each device). */
function resetChristmasAppKey() {
  PropertiesService.getScriptProperties().deleteProperty('APP_KEY');
  setupChristmasApp();
}

function doGet() {
  return ContentService.createTextOutput('The Christmas Tracker backend is running. Open the app to use it.');
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return xtJson_({ ok: false, error: 'Bad request.' });
  }
  const key = PropertiesService.getScriptProperties().getProperty('APP_KEY');
  if (!key) return xtJson_({ ok: false, error: 'Run setupChristmasApp() in the script editor first.' });
  if (!req || typeof req.key !== 'string' || req.key !== key) return xtJson_({ ok: false, error: 'bad-key' });

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    switch (req.action) {
      case 'load':
        return xtJson_({ ok: true, doc: xtReadDoc_() });
      case 'save':
        return xtJson_(xtSave_(req.doc, req.baseVersion));
      case 'import':
        return xtJson_(xtImportTabs_());
      case 'writeTab':
        return xtJson_({ ok: true, tab: xtWriteTab_(String(req.year), req.data) });
      default:
        return xtJson_({ ok: false, error: 'Unknown action.' });
    }
  } catch (err) {
    return xtJson_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function xtJson_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------------------
// Storage: the whole app document as JSON in the hidden "App Data" tab.
//   A1 = version, A2.. = the JSON in chunks.
// ---------------------------------------------------------------------------

function xtDataSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(XT_DATA_TAB);
  if (!sh) {
    sh = ss.insertSheet(XT_DATA_TAB, ss.getNumSheets());
    sh.getRange('A1').setValue(0);
    sh.getRange('B1').setValue('Data for the Christmas Tracker app. Please don’t edit this tab.');
    sh.hideSheet();
  }
  return sh;
}

function xtReadDoc_() {
  const sh = xtDataSheet_();
  const version = Number(sh.getRange('A1').getValue()) || 0;
  const last = sh.getLastRow();
  if (last < 2) return { version: version, years: {} };
  const text = sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0])).join('');
  if (!text) return { version: version, years: {} };
  const doc = JSON.parse(text);
  doc.version = version;
  if (!doc.years) doc.years = {};
  return doc;
}

function xtWriteDoc_(doc, version) {
  const sh = xtDataSheet_();
  doc.version = version;
  const text = JSON.stringify(doc);
  const chunks = [];
  for (let i = 0; i < text.length; i += XT_CHUNK) chunks.push([text.slice(i, i + XT_CHUNK)]);
  if (!chunks.length) chunks.push(['']);
  const last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).clearContent();
  sh.getRange(2, 1, chunks.length, 1).setNumberFormat('@').setValues(chunks);
  sh.getRange('A1').setValue(version);
  sh.getRange('C1').setValue('Last saved');
  sh.getRange('D1').setValue(new Date());
}

/** Saves only if nobody saved since the app last loaded; otherwise sends back the newer copy. */
function xtSave_(doc, baseVersion) {
  if (!doc || typeof doc !== 'object' || !doc.years) return { ok: false, error: 'Nothing to save.' };
  const current = xtReadDoc_();
  if (Number(baseVersion) !== current.version) return { ok: false, conflict: true, doc: current };
  const version = current.version + 1;
  doc.updatedAt = new Date().toISOString();
  xtWriteDoc_(doc, version);
  return { ok: true, version: version };
}

// ---------------------------------------------------------------------------
// Import: read "Christmas <year>" tabs into years the app doesn't have yet.
// ---------------------------------------------------------------------------

function xtId_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}

function xtImportTabs_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const doc = xtReadDoc_();
  const imported = [];
  ss.getSheets().forEach(sh => {
    const m = /^Christmas (\d{4})$/.exec(sh.getName());
    if (!m || doc.years[m[1]]) return;
    const year = xtReadTab_(sh);
    if (!year) return;
    doc.years[m[1]] = year;
    imported.push(m[1]);
  });
  imported.sort();
  if (imported.length) xtWriteDoc_(doc, doc.version + 1);
  return { ok: true, doc: xtReadDoc_(), imported: imported };
}

/** Reads a formatted Christmas tab (the layout buildChristmas() and xtWriteTab_() make). */
function xtReadTab_(sh) {
  if (sh.getLastRow() < 3) return null;
  const n = sh.getLastRow();
  const w = Math.min(sh.getMaxColumns(), 12);
  const vals = sh.getRange(1, 1, n, w).getValues();
  const fx = sh.getRange(1, 1, n, w).getFormulas();
  const T = (i, c) => (c < w ? String(vals[i][c]).trim() : '');
  const V = (i, c) => (c < w ? vals[i][c] : '');
  const N = v => (typeof v === 'number' && isFinite(v) ? v : Number(String(v).replace(/[^\d.]/g, '')) || 0);

  let cashRow = -1, giftRow = -1, personalRow = -1, grandRow = -1;
  for (let i = 0; i < n; i++) {
    if (T(i, 0) === 'CASH GIFTS') cashRow = i;
    if (T(i, 6) === 'PERSONAL GIFTS') giftRow = i;
    if (T(i, 6) === 'Personal Gifts Total') personalRow = i;
    if (T(i, 6) === 'GRAND TOTAL') grandRow = i;
  }
  if (cashRow < 0 && giftRow < 0) return null;

  const year = { groups: [], people: [], gifts: [], others: [] };
  if (cashRow >= 0) {
    let group = null;
    for (let i = cashRow + 2; i < n; i++) {
      const a = T(i, 0);
      if (String(fx[i][1]).indexOf('=SUM(') === 0) {
        group = { id: xtId_(), name: a };
        year.groups.push(group);
        continue;
      }
      if (!a || !group) continue;
      const note = T(i, 3);
      const p = { id: xtId_(), groupId: group.id, name: a, amount: N(V(i, 1)), given: V(i, 2) === true };
      if (note) p.note = note;
      year.people.push(p);
    }
  }
  if (giftRow >= 0) {
    for (let i = giftRow + 2; i < n; i++) {
      const who = T(i, 6);
      if (!who) continue;
      const g = {
        id: xtId_(), recipient: who, gift: T(i, 7), price: N(V(i, 9)),
        bought: V(i, 10) === true, given: V(i, 11) === true
      };
      const d = T(i, 8);
      if (d) g.details = d;
      year.gifts.push(g);
    }
  }
  // Shares and other expenses: the summary rows between "Personal Gifts Total" and "GRAND TOTAL".
  const counted = year.people.filter(p => p.amount > 0);
  const allGiven = counted.length > 0 && counted.every(p => p.given);
  if (personalRow >= 0 && grandRow > personalRow) {
    for (let i = personalRow + 1; i < grandRow; i++) {
      const name = T(i, 6);
      if (!name) continue;
      const paidCell = V(i, 9);
      year.others.push({
        id: xtId_(), name: name, amount: N(V(i, 8)),
        // Older tabs have no Paid box: a year whose cash gifts are all given counts as paid.
        paid: typeof paidCell === 'boolean' ? paidCell : allGiven
      });
    }
  }
  // A Personal Gifts Total typed in by hand (not added up from prices) is kept as a lump sum.
  if (personalRow >= 0) {
    const f = String(fx[personalRow][8]);
    const prices = year.gifts.reduce((s, g) => s + g.price, 0);
    let extra = 0;
    if (!f) extra = N(V(personalRow, 8)) - prices;
    else {
      const m = /\+\s*([\d.]+)\s*$/.exec(f);
      if (m) extra = Number(m[1]);
    }
    if (extra > 0) year.giftsExtra = extra;
  }
  return year;
}

// ---------------------------------------------------------------------------
// Write a formatted "Christmas <year>" tab from the app's data.
// Same look as before: cash gifts on the left, summary and personal gifts on the right.
// ---------------------------------------------------------------------------

function xtWriteTab_(yearName, y) {
  if (!/^\d{4}$/.test(yearName) || !y) throw new Error('Nothing to write.');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const TAB = 'Christmas ' + yearName;
  const PESO = '₱#,##0.00';
  const RED = '#990000', GREEN = '#38761d', HEAD = '#d9ead3', CAT = '#fff2cc',
        LABEL = '#f3f3f3', GRID = '#bfbfbf', DONE = '#d9ead3', BOUGHT = '#fff2cc';

  // Build in a temporary tab, then swap, so the sheet is never left without the tab.
  const old = ss.getSheetByName(TAB);
  const tmpName = TAB + ' (building)';
  const stale = ss.getSheetByName(tmpName);
  if (stale) ss.deleteSheet(stale);
  let pos = old ? old.getIndex() - 1 : 0;
  if (!old) {
    const after = ss.getSheets().find(s => /^Christmas \d{4}$/.test(s.getName()) && s.getName() < TAB);
    pos = after ? after.getIndex() - 1 : 0;
  }
  const sh = ss.insertSheet(tmpName, pos);

  const border = rng => rng.setBorder(true, true, true, true, true, true, GRID, SpreadsheetApp.BorderStyle.SOLID);
  const section = (row, col, width, text) =>
    sh.getRange(row, col, 1, width).merge().setValue(text).setBackground(GREEN)
      .setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
  const header = (row, col, labels) =>
    sh.getRange(row, col, 1, labels.length).setValues([labels])
      .setBackground(HEAD).setFontWeight('bold').setHorizontalAlignment('center');

  sh.getRange('A1:L1').merge().setValue(TAB)
    .setBackground(RED).setFontColor('#ffffff').setFontSize(16).setFontWeight('bold')
    .setHorizontalAlignment('center');
  sh.setRowHeight(1, 40);
  sh.setFrozenRows(1);

  // ----- Cash gifts -----
  section(3, 1, 5, 'CASH GIFTS');
  header(4, 1, ['Name', 'Amount', 'Given?', 'Notes', '']);
  sh.getRange('D4:E4').merge();
  let r = 5;
  const tStart = r, subtotals = [];
  (y.groups || []).forEach(g => {
    const people = (y.people || []).filter(p => p.groupId === g.id);
    const catRow = r++;
    sh.getRange(catRow, 1).setValue(g.name);
    sh.getRange(catRow, 1, 1, 5).setBackground(CAT).setFontWeight('bold');
    subtotals.push('B' + catRow);
    if (!people.length) {
      sh.getRange(catRow, 2).setValue(0);
      return;
    }
    const start = r, end = r + people.length - 1;
    sh.getRange(catRow, 2).setFormula('=SUM(B' + start + ':B' + end + ')');
    sh.getRange(start, 3, people.length, 1).insertCheckboxes();
    sh.getRange(start, 1, people.length, 3).setValues(people.map(p => [p.name, p.amount || 0, !!p.given]));
    people.forEach((p, i) => sh.getRange(start + i, 4, 1, 2).merge().setValue(p.note || ''));
    r = end + 1;
  });
  const tEnd = Math.max(r - 1, tStart);
  const cashNames = 'A' + tStart + ':A' + tEnd, cashAmt = 'B' + tStart + ':B' + tEnd, cashGiven = 'C' + tStart + ':C' + tEnd;
  sh.getRange(cashAmt).setNumberFormat(PESO).setHorizontalAlignment('right');
  sh.getRange(cashGiven).setHorizontalAlignment('center');
  sh.getRange('D' + tStart + ':E' + tEnd).setFontStyle('italic').setFontColor('#666666');
  border(sh.getRange(4, 1, tEnd - 3, 5));

  // ----- Summary: totals, then one row per share / other expense (with a Paid? box) -----
  const others = y.others || [];
  section(3, 7, 6, 'SUMMARY');
  const labels = ['Cash Gifts Total', 'Personal Gifts Total']
    .concat(others.map(o => o.name))
    .concat(['GRAND TOTAL', 'Given So Far', 'Still To Give', 'Cash Gifts Given', 'Personal Gifts Given']);
  labels.forEach((lbl, i) => sh.getRange(4 + i, 7, 1, 2).merge().setValue(lbl).setFontWeight('bold').setBackground(LABEL));
  border(sh.getRange(4, 7, labels.length, 3));
  const oStart = 6, oEnd = 5 + others.length;
  const grand = oEnd + 1;
  if (others.length) {
    sh.getRange(oStart, 9, others.length, 1).setValues(others.map(o => [o.amount || 0])).setBackground('#ffffff');
    sh.getRange(oStart, 10, others.length, 1).insertCheckboxes()
      .setValues(others.map(o => [!!o.paid])).setHorizontalAlignment('center');
    sh.getRange(oStart - 1, 10).setValue('Paid?').setFontWeight('bold').setFontSize(9)
      .setHorizontalAlignment('center').setFontColor('#666666');
  }

  // ----- Personal gifts -----
  const gTitle = grand + 7;
  section(gTitle, 7, 6, 'PERSONAL GIFTS');
  header(gTitle + 1, 7, ['Recipient', 'Gift', 'Details', 'Price', 'Bought?', 'Given?']);
  const gifts = y.gifts || [];
  const gStart = gTitle + 2, nG = Math.max(gifts.length, 1), gEnd = gStart + nG - 1;
  sh.getRange(gStart, 11, nG, 2).insertCheckboxes();
  if (gifts.length) {
    sh.getRange(gStart, 7, nG, 6).setValues(gifts.map(g =>
      [g.recipient, g.gift || '', [g.details, g.store].filter(Boolean).join(' · '), g.price || '', !!g.bought, !!g.given]));
  }
  sh.getRange(gStart, 7, nG, 1).setFontWeight('bold');
  sh.getRange(gStart, 10, nG, 1).setNumberFormat(PESO).setHorizontalAlignment('right');
  sh.getRange(gStart, 11, nG, 2).setHorizontalAlignment('center');
  border(sh.getRange(gTitle + 1, 7, nG + 1, 6));
  const gNames = 'G' + gStart + ':G' + gEnd, gPrice = 'J' + gStart + ':J' + gEnd,
        gGiven = 'L' + gStart + ':L' + gEnd;

  // ----- Summary formulas -----
  const extra = Number(y.giftsExtra) || 0;
  sh.getRange('I4').setFormula(subtotals.length ? '=' + subtotals.join('+') : '=0');
  sh.getRange('I5').setFormula('=SUM(' + gPrice + ')' + (extra ? '+' + extra : ''));
  if (extra) sh.getRange('I5').setNote('Includes a lump sum of ' + extra + ' typed in before gifts had prices.');
  const oRange = others.length ? 'I' + oStart + ':I' + oEnd : null;
  const pRange = others.length ? 'J' + oStart + ':J' + oEnd : null;
  sh.getRange('I' + grand).setFormula('=SUM(I4:I' + (grand - 1) + ')');
  const allGivenExtra = extra ? '+IF(AND(COUNTA(' + gNames + ')>0,COUNTIF(' + gGiven + ',TRUE)=COUNTA(' + gNames + ')),' + extra + ',0)' : '';
  sh.getRange('I' + (grand + 1)).setFormula(
    '=SUMIF(' + cashGiven + ',TRUE,' + cashAmt + ')+SUMIF(' + gGiven + ',TRUE,' + gPrice + ')' + allGivenExtra +
    (oRange ? '+SUMIF(' + pRange + ',TRUE,' + oRange + ')' : ''));
  sh.getRange('I' + (grand + 2)).setFormula('=I' + grand + '-I' + (grand + 1));
  sh.getRange('I' + (grand + 3)).setFormula(
    '=COUNTIF(' + cashGiven + ',TRUE)&" of "&COUNTIFS(' + cashNames + ',"<>",' + cashAmt + ',">0",' + cashGiven + ',"<>")');
  sh.getRange('I' + (grand + 4)).setFormula('=COUNTIF(' + gGiven + ',TRUE)&" of "&COUNTA(' + gNames + ')');
  sh.getRange('I4:I' + (grand + 2)).setNumberFormat(PESO);
  sh.getRange('I4:I' + (grand + 4)).setHorizontalAlignment('right').setFontWeight('bold');
  sh.getRange('G' + grand + ':I' + grand).setBackground('#ffff00').setFontSize(12);
  sh.getRange('G' + (grand + 6)).setValue('Built from the Christmas Tracker app on ' +
    Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'MMM d, yyyy h:mm a') +
    '. Changes made here are not read back into the app.').setFontColor('#888888').setFontStyle('italic').setFontSize(9);

  // ----- Colours -----
  const cashRows = sh.getRange('A' + tStart + ':E' + tEnd);
  const giftRows = sh.getRange(gStart, 7, nG, 6);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$C' + tStart + '=TRUE')
      .setBackground(DONE).setRanges([cashRows]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND(ISLOGICAL($C' + tStart + '),$A' + tStart + '<>"",$B' + tStart + '=0)')
      .setFontColor('#999999').setItalic(true).setRanges([cashRows]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$L' + gStart + '=TRUE')
      .setBackground(DONE).setRanges([giftRows]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($K' + gStart + '=TRUE,$L' + gStart + '=FALSE)')
      .setBackground(BOUGHT).setRanges([giftRows]).build()
  ]);

  const last = Math.max(tEnd, gEnd, grand + 6);
  [190, 100, 70, 120, 120, 24, 120, 110, 120, 100, 80, 80].forEach((wd, i) => sh.setColumnWidth(i + 1, wd));
  sh.getRange(1, 1, last, 12).setVerticalAlignment('middle').setFontFamily('Arial');
  sh.setHiddenGridlines(true);
  if (sh.getMaxColumns() > 12) sh.deleteColumns(13, sh.getMaxColumns() - 12);

  if (old) ss.deleteSheet(old);
  sh.setName(TAB);
  return TAB;
}
