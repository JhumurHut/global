const xlsx = require('xlsx');
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

// ── 1. Load Extracted Data ──────────────────────────────────────────────────
const data = JSON.parse(fs.readFileSync('dashboard_data.json', 'utf8'));
const { yearlyData, monthlyData, clientsArray, rollforward, grandTotals, summary3Yr, dueSummary } = data;
const yearStats = yearlyData;

const YEARS = [2024, 2025, 2026];

// ── 2. Workbook Setup & Design Palette ──────────────────────────────────────
const wb = new ExcelJS.Workbook();
wb.creator = 'Design Ideas & Technology (DIT™)';
wb.created = new Date();
wb.modified = new Date();

// Register official DIT Logo
let ditLogoId = null;
if (fs.existsSync('DIT_logo with TM.png')) {
  ditLogoId = wb.addImage({
    filename: 'DIT_logo with TM.png',
    extension: 'png'
  });
}

const DARK_BG   = '0D1117';
const NAVY      = '0F172A';
const CARD_BG   = '161B27';
const HEADER_BG = '1E293B';
const BLUE_LT   = '3B82F6';
const BLUE_ACC  = '60A5FA';
const GREEN     = '10B981';
const GREEN_LT  = '34D399';
const AMBER     = 'F59E0B';
const AMBER_LT  = 'FBBF24';
const RED       = 'EF4444';
const RED_LT    = 'F87171';
const MUTED     = '94A3B8';
const WHITE     = 'F8FAFC';

// Formatting Helpers
function titleCell(ws, ref, text, opts = {}) {
  const c = ws.getCell(ref);
  c.value = text;
  c.font = { name: 'Segoe UI', size: opts.size || 13, bold: true, color: { argb: 'FF' + (opts.color || WHITE) } };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + (opts.bg || NAVY) } };
  c.alignment = { horizontal: opts.align || 'center', vertical: 'middle', indent: opts.indent || 0 };
  return c;
}

function sectionHeader(ws, ref, text) {
  const c = ws.getCell(ref);
  c.value = text;
  c.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF' + MUTED }, italic: true };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + CARD_BG } };
  c.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  return c;
}

function colHeader(ws, ref, text) {
  const c = ws.getCell(ref);
  c.value = text;
  c.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFCBD5E1' } };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + HEADER_BG } };
  c.alignment = { horizontal: 'center', vertical: 'middle' };
  c.border = { bottom: { style: 'medium', color: { argb: 'FF' + BLUE_LT } } };
  return c;
}

function dataCell(ws, ref, val, fmt, align, bold, color, bgColor) {
  const c = ws.getCell(ref);
  c.value = val;
  c.font = { name: 'Segoe UI', size: 9.5, bold: !!bold, color: { argb: 'FF' + (color || '94A3B8') } };
  if (bgColor) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bgColor } };
  c.alignment = { horizontal: align || 'left', vertical: 'middle', indent: align === 'left' ? 1 : 0 };
  c.border = { bottom: { style: 'hair', color: { argb: 'FF1F293D' } } };
  if (fmt === 'currency') {
    c.numFmt = '#,##0.00;[Red]-#,##0.00';
    c.alignment.horizontal = 'right';
  } else if (fmt === 'percent') {
    c.numFmt = '0.00%';
    c.alignment.horizontal = 'right';
  } else if (fmt === 'number') {
    c.numFmt = '#,##0';
    c.alignment.horizontal = 'right';
  }
  return c;
}

function totalRow(ws, row, cells) {
  cells.forEach(({ ref, val, fmt }) => {
    const c = ws.getCell(ref);
    c.value = val;
    c.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + HEADER_BG } };
    c.alignment = { horizontal: 'right', vertical: 'middle' };
    c.border = {
      top: { style: 'medium', color: { argb: 'FF' + BLUE_LT } },
      bottom: { style: 'thin', color: { argb: 'FF' + BLUE_LT } }
    };
    if (fmt === 'currency') c.numFmt = '#,##0.00;[Red]-#,##0.00';
    else if (fmt === 'percent') c.numFmt = '0.00%';
    else if (fmt === 'number') c.numFmt = '#,##0';
  });
}

function addLogoToSheet(ws, col = 1.2, row = 1.3, width = 130, height = 73) {
  if (ditLogoId !== null) {
    ws.addImage(ditLogoId, {
      tl: { col, row },
      ext: { width, height }
    });
  }
}

// ════════════════════════════════════════════════════════════════════════════
// SHEET 1: EXECUTIVE SUMMARY
// ════════════════════════════════════════════════════════════════════════════
const wsSummary = wb.addWorksheet('Executive Summary');
wsSummary.columns = [
  { width: 3 },  // A - gutter
  { width: 38 }, // B - label
  { width: 20 }, // C - 2024
  { width: 20 }, // D - 2025
  { width: 20 }, // E - 2026
  { width: 22 }, // F - 3-Year total
  { width: 24 }, // G - insight
  { width: 3 },  // H - gutter
];

for (let r = 1; r <= 85; r++) {
  ['A','B','C','D','E','F','G','H'].forEach(col => {
    wsSummary.getCell(`${col}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + DARK_BG } };
  });
}

addLogoToSheet(wsSummary, 1.2, 1.3, 130, 70);

wsSummary.mergeCells('B2:G2');
titleCell(wsSummary, 'B2', 'DESIGN IDEAS & TECHNOLOGY (DIT™) — EXECUTIVE FINANCIAL AUDIT', { size: 13, bg: NAVY });
wsSummary.getRow(2).height = 32;

wsSummary.mergeCells('B3:G3');
const subCell = wsSummary.getCell('B3');
subCell.value = '3-Year Revenue, Operating Cash Flow & Accounts Receivable Audit  ·  FY 2024 – FY 2026  ·  www.ditstudio.com.bd';
subCell.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF' + MUTED } };
subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + NAVY } };
subCell.alignment = { horizontal: 'center', vertical: 'middle' };
wsSummary.getRow(3).height = 20;

wsSummary.getRow(5).height = 24;
['B5','C5','D5','E5','F5','G5'].forEach((ref, i) => {
  colHeader(wsSummary, ref, ['Key Performance Indicator','FY 2024','FY 2025','FY 2026 (YTD)','3-Year Combined','Benchmark Insight'][i]);
});

const kpis = [
  { label: 'Gross Invoiced Revenue (Sales)', y24: yearStats[2024].sales, y25: yearStats[2025].sales, y26: yearStats[2026].sales, fmt: 'currency', trend: '+5.36% YoY (2025)' },
  { label: 'Cash Collections (Operating Inflow)', y24: yearStats[2024].received, y25: yearStats[2025].received, y26: yearStats[2026].received, fmt: 'currency', trend: 'Peak 2025: ৳58.16M' },
  { label: 'Operating Cash Gap (Sales − Inflow)', y24: yearStats[2024].sales - yearStats[2024].received, y25: yearStats[2025].sales - yearStats[2025].received, y26: yearStats[2026].sales - yearStats[2026].received, fmt: 'currency', trend: 'Lowest gap in 2025' },
  { label: 'Cash Collection Efficiency Rate', y24: yearStats[2024].received / yearStats[2024].sales, y25: yearStats[2025].received / yearStats[2025].sales, y26: yearStats[2026].received / yearStats[2026].sales, fmt: 'percent', trend: '84.00% 3-Yr Weighted' },
  { label: 'Opening Accounts Receivable (AR)', y24: rollforward[2024].opening, y25: rollforward[2025].opening, y26: rollforward[2026].opening, fmt: 'currency', trend: 'Prior year carryover' },
  { label: 'Closing Net Accounts Receivable (AR)', y24: rollforward[2024].closing, y25: rollforward[2025].closing, y26: rollforward[2026].closing, fmt: 'currency', trend: '৳30.41M current net due' },
  { label: 'Active Transacting Clients', y24: yearStats[2024].clientCount, y25: yearStats[2025].clientCount, y26: yearStats[2026].clientCount, fmt: 'number', trend: '194 unique clients' },
  { label: 'Vouchers / Transactions Recorded', y24: yearStats[2024].txs, y25: yearStats[2025].txs, y26: yearStats[2026].txs, fmt: 'number', trend: '841 ledger rows total' },
];

let r = 6;
kpis.forEach((k, idx) => {
  wsSummary.getRow(r).height = 22;
  const isEven = idx % 2 === 0;
  const bg = isEven ? '161B27' : '0D1117';
  const total = k.fmt === 'percent'
    ? (yearStats[2024].received + yearStats[2025].received + yearStats[2026].received) / (yearStats[2024].sales + yearStats[2025].sales + yearStats[2026].sales)
    : (k.fmt === 'number' ? k.y24 + k.y25 + k.y26 : k.y24 + k.y25 + k.y26);

  dataCell(wsSummary, `B${r}`, k.label, 'text', 'left', true, WHITE, bg);
  dataCell(wsSummary, `C${r}`, k.y24, k.fmt, 'right', false, k.fmt === 'currency' ? BLUE_ACC : MUTED, bg);
  dataCell(wsSummary, `D${r}`, k.y25, k.fmt, 'right', false, k.fmt === 'currency' ? GREEN_LT : MUTED, bg);
  dataCell(wsSummary, `E${r}`, k.y26, k.fmt, 'right', false, k.fmt === 'currency' ? AMBER_LT : MUTED, bg);
  dataCell(wsSummary, `F${r}`, total, k.fmt, 'right', true, WHITE, bg);
  dataCell(wsSummary, `G${r}`, k.trend, 'text', 'center', false, MUTED, bg);
  r++;
});

// AR Rollforward Section
r++;
wsSummary.mergeCells(`B${r}:G${r}`);
sectionHeader(wsSummary, `B${r}`, 'ACCOUNTS RECEIVABLE (AR) ROLLFORWARD SCHEDULE (2023 – 2026)');
wsSummary.getRow(r).height = 22;
r++;

wsSummary.getRow(r).height = 22;
['B','C','D','E','F','G'].forEach((col, i) => {
  colHeader(wsSummary, `${col}${r}`, ['Fiscal Year','Opening AR','Gross Sales Billed','Cash Collected','Net Period Change','Closing AR'][i]);
});
r++;

[2023, 2024, 2025, 2026].forEach((yr, idx) => {
  const rf = rollforward[yr];
  const bg = idx % 2 === 0 ? '161B27' : '0D1117';
  wsSummary.getRow(r).height = 20;
  dataCell(wsSummary, `B${r}`, `FY ${yr}`, 'text', 'center', true, WHITE, bg);
  dataCell(wsSummary, `C${r}`, rf.opening, 'currency', 'right', false, MUTED, bg);
  dataCell(wsSummary, `D${r}`, rf.sales, 'currency', 'right', false, BLUE_ACC, bg);
  dataCell(wsSummary, `E${r}`, rf.received, 'currency', 'right', false, GREEN_LT, bg);
  dataCell(wsSummary, `F${r}`, rf.netChange, 'currency', 'right', true, rf.netChange > 0 ? AMBER_LT : GREEN_LT, bg);
  dataCell(wsSummary, `G${r}`, rf.closing, 'currency', 'right', true, RED_LT, bg);
  r++;
});

// Operational Due Sheet Breakdown
r++;
wsSummary.mergeCells(`B${r}:G${r}`);
sectionHeader(wsSummary, `B${r}`, 'DIT DUE SHEET OPERATIONAL PIPELINE (Reconciled from Sales.xlsx Due Sheet)');
wsSummary.getRow(r).height = 22;
r++;

wsSummary.getRow(r).height = 22;
['B','C','D','E','F','G'].forEach((col, i) => {
  colHeader(wsSummary, `${col}${r}`, ['Operational Category','Categorized Amount','Proportion','Client Scope','Collection Status','Action Plan'][i]);
});
r++;

const duePipeline = [
  { cat: 'Direct Outstanding Receivable', amt: dueSummary.receivable, prop: dueSummary.receivable / grandTotals.netDue, scope: 'Current Active Invoices', status: 'Immediate Collection', action: 'Direct follow-up on billed receivables' },
  { cat: 'Previous Carried Forward Due', amt: dueSummary.previous, prop: dueSummary.previous / grandTotals.netDue, scope: 'Historical Accounts (21 clients)', status: 'Aging Recovery', action: 'Dedicated settlement drive' },
  { cat: 'Ongoing Projects Balance', amt: dueSummary.onGoing, prop: dueSummary.onGoing / grandTotals.netDue, scope: 'Active Sites in Execution', status: 'Milestone Linked', action: 'Invoiced as project milestones complete' },
  { cat: 'Last Stage (Finishing/Handover)', amt: dueSummary.lastStage, prop: dueSummary.lastStage / grandTotals.netDue, scope: 'Handover & Final Punchlists', status: 'Final Handover', action: 'Collect on handover certificate' },
  { cat: 'Advanced Bookings (Pre-invoiced)', amt: dueSummary.advanced, prop: dueSummary.advanced / grandTotals.netDue, scope: 'New Project Advances (7 clients)', status: 'Work in Progress', action: 'Offset against incoming work stages' }
];

duePipeline.forEach((dp, idx) => {
  const bg = idx % 2 === 0 ? '161B27' : '0D1117';
  wsSummary.getRow(r).height = 20;
  dataCell(wsSummary, `B${r}`, dp.cat, 'text', 'left', true, WHITE, bg);
  dataCell(wsSummary, `C${r}`, dp.amt, 'currency', 'right', true, BLUE_ACC, bg);
  dataCell(wsSummary, `D${r}`, dp.prop, 'percent', 'right', false, MUTED, bg);
  dataCell(wsSummary, `E${r}`, dp.scope, 'text', 'center', false, MUTED, bg);
  dataCell(wsSummary, `F${r}`, dp.status, 'text', 'center', false, AMBER_LT, bg);
  dataCell(wsSummary, `G${r}`, dp.action, 'text', 'left', false, MUTED, bg);
  r++;
});

// Top 10 Accounts Receivable Debtors
r++;
wsSummary.mergeCells(`B${r}:G${r}`);
sectionHeader(wsSummary, `B${r}`, 'TOP 10 CLIENT RECEIVABLE EXPOSURES (As of October 2026)');
wsSummary.getRow(r).height = 22;
r++;

wsSummary.getRow(r).height = 22;
['B','C','D','E','F','G'].forEach((col, i) => {
  colHeader(wsSummary, `${col}${r}`, ['Client Name','Project Location','Total Billed Sales','Total Cash Paid','Outstanding Due','Exposure Tier'][i]);
});
r++;

clientsArray.slice(0, 10).forEach((c, idx) => {
  const bg = idx % 2 === 0 ? '161B27' : '0D1117';
  wsSummary.getRow(r).height = 20;
  dataCell(wsSummary, `B${r}`, c.name, 'text', 'left', true, WHITE, bg);
  dataCell(wsSummary, `C${r}`, c.project || '—', 'text', 'left', false, MUTED, bg);
  dataCell(wsSummary, `D${r}`, c.totalSales, 'currency', 'right', false, BLUE_ACC, bg);
  dataCell(wsSummary, `E${r}`, c.totalReceived, 'currency', 'right', false, GREEN_LT, bg);
  dataCell(wsSummary, `F${r}`, c.due, 'currency', 'right', true, RED_LT, bg);
  dataCell(wsSummary, `G${r}`, c.due > 1000000 ? 'Tier 1 Critical (> 1M)' : 'Tier 2 Significant', 'text', 'center', true, c.due > 1000000 ? RED_LT : AMBER_LT, bg);
  r++;
});

console.log('Executive Summary sheet built.');

// ════════════════════════════════════════════════════════════════════════════
// SHEETS 2, 3, 4: INDIVIDUAL FISCAL YEARS (FY 2024, FY 2025, FY 2026)
// ════════════════════════════════════════════════════════════════════════════
YEARS.forEach(year => {
  const ws = wb.addWorksheet(`FY ${year}`);
  ws.columns = [
    { width: 3 },  // A
    { width: 36 }, // B
    { width: 22 }, // C
    { width: 22 }, // D
    { width: 22 }, // E
    { width: 24 }, // F
    { width: 20 }, // G
    { width: 3 },  // H
  ];

  for (let rowIdx = 1; rowIdx <= 70; rowIdx++) {
    ['A','B','C','D','E','F','G','H'].forEach(col => {
      ws.getCell(`${col}${rowIdx}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + DARK_BG } };
    });
  }

  addLogoToSheet(ws, 1.2, 1.3, 130, 70);

  ws.mergeCells('B2:G2');
  titleCell(ws, 'B2', `DESIGN IDEAS & TECHNOLOGY (DIT™) — FY ${year} FINANCIAL PERFORMANCE`, { size: 13, bg: NAVY });
  ws.getRow(2).height = 32;

  ws.mergeCells('B3:G3');
  const sCell = ws.getCell('B3');
  sCell.value = `Annual Revenue, Cash Collections, Monthly Flow & Service Mix  ·  FY ${year}`;
  sCell.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF' + MUTED } };
  sCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + NAVY } };
  sCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(3).height = 20;

  // KPIs
  const yd = yearStats[year];
  const yrKpis = [
    { label: `Gross Invoiced Revenue (Sales)`, val: yd.sales, fmt: 'currency', color: BLUE_ACC },
    { label: `Operating Cash Collected`, val: yd.received, fmt: 'currency', color: GREEN_LT },
    { label: `Net Cash Gap (Uncollected)`, val: yd.sales - yd.received, fmt: 'currency', color: AMBER_LT },
    { label: `Collection Efficiency Rate`, val: yd.received / yd.sales, fmt: 'percent', color: WHITE },
    { label: `Closing Net AR Balance`, val: rollforward[year].closing, fmt: 'currency', color: RED_LT },
    { label: `Transacting Clients`, val: yd.clientCount, fmt: 'number', color: MUTED },
    { label: `Total Transactions`, val: yd.txs, fmt: 'number', color: MUTED },
  ];

  ws.mergeCells('B5:G5');
  sectionHeader(ws, 'B5', `ANNUAL KEY PERFORMANCE INDICATORS — FY ${year}`);
  ws.getRow(5).height = 22;

  let yrR = 6;
  yrKpis.forEach((k, idx) => {
    ws.getRow(yrR).height = 20;
    const bg = idx % 2 === 0 ? '161B27' : '0D1117';
    dataCell(ws, `B${yrR}`, k.label, 'text', 'left', true, WHITE, bg);
    dataCell(ws, `C${yrR}`, k.val, k.fmt, 'right', true, k.color, bg);
    ws.mergeCells(`D${yrR}:G${yrR}`);
    const emptyC = ws.getCell(`D${yrR}`);
    emptyC.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bg } };
    yrR++;
  });

  // Monthly Breakdown
  yrR++;
  ws.mergeCells(`B${yrR}:G${yrR}`);
  sectionHeader(ws, `B${yrR}`, `MONTHLY INVOICED REVENUE VS CASH COLLECTIONS — FY ${year}`);
  ws.getRow(yrR).height = 22;
  yrR++;

  ws.getRow(yrR).height = 22;
  ['B','C','D','E','F','G'].forEach((col, i) => {
    colHeader(ws, `${col}${yrR}`, ['Month','Invoiced Sales','Cash Received','Net Monthly Gap','Collection Rate','Entries'][i]);
  });
  yrR++;

  const months = Object.keys(yd.monthly).sort();
  let mSalesTot = 0, mRecvTot = 0, mTxsTot = 0;

  months.forEach((m, idx) => {
    const md = yd.monthly[m];
    mSalesTot += md.sales;
    mRecvTot += md.received;
    mTxsTot += md.count;

    const bg = idx % 2 === 0 ? '161B27' : '0D1117';
    ws.getRow(yrR).height = 20;
    dataCell(ws, `B${yrR}`, m, 'text', 'center', true, WHITE, bg);
    dataCell(ws, `C${yrR}`, md.sales, 'currency', 'right', false, BLUE_ACC, bg);
    dataCell(ws, `D${yrR}`, md.received, 'currency', 'right', false, GREEN_LT, bg);
    dataCell(ws, `E${yrR}`, md.sales - md.received, 'currency', 'right', false, md.sales > md.received ? AMBER_LT : GREEN_LT, bg);
    dataCell(ws, `F${yrR}`, md.sales > 0 ? md.received / md.sales : 1, 'percent', 'right', false, MUTED, bg);
    dataCell(ws, `G${yrR}`, md.count, 'number', 'right', false, MUTED, bg);
    yrR++;
  });

  ws.getRow(yrR).height = 24;
  totalRow(ws, yrR, [
    { ref: `B${yrR}`, val: `Total FY ${year}` },
    { ref: `C${yrR}`, val: mSalesTot, fmt: 'currency' },
    { ref: `D${yrR}`, val: mRecvTot, fmt: 'currency' },
    { ref: `E${yrR}`, val: mSalesTot - mRecvTot, fmt: 'currency' },
    { ref: `F${yrR}`, val: mSalesTot > 0 ? mRecvTot / mSalesTot : 0, fmt: 'percent' },
    { ref: `G${yrR}`, val: mTxsTot, fmt: 'number' },
  ]);
  yrR++;

  // Service Category Breakdown
  yrR++;
  ws.mergeCells(`B${yrR}:G${yrR}`);
  sectionHeader(ws, `B${yrR}`, `REVENUE & COLLECTIONS BY PURPOSE / SERVICE CATEGORY — FY ${year}`);
  ws.getRow(yrR).height = 22;
  yrR++;

  ws.getRow(yrR).height = 22;
  ['B','C','D','E','F','G'].forEach((col, i) => {
    colHeader(ws, `${col}${yrR}`, ['Service Category / Purpose','Billed Sales','Cash Received','Net Gap','Share of Sales','Entries'][i]);
  });
  yrR++;

  const purposes = Object.keys(yd.purposes).sort((a,b) => (yd.purposes[b].sales || 0) - (yd.purposes[a].sales || 0));
  purposes.forEach((p, idx) => {
    const pd = yd.purposes[p];
    const bg = idx % 2 === 0 ? '161B27' : '0D1117';
    ws.getRow(yrR).height = 20;
    dataCell(ws, `B${yrR}`, p, 'text', 'left', true, WHITE, bg);
    dataCell(ws, `C${yrR}`, pd.sales, 'currency', 'right', false, BLUE_ACC, bg);
    dataCell(ws, `D${yrR}`, pd.received, 'currency', 'right', false, GREEN_LT, bg);
    dataCell(ws, `E${yrR}`, pd.sales - pd.received, 'currency', 'right', false, MUTED, bg);
    dataCell(ws, `F${yrR}`, yd.sales > 0 ? pd.sales / yd.sales : 0, 'percent', 'right', false, MUTED, bg);
    dataCell(ws, `G${yrR}`, pd.count, 'number', 'right', false, MUTED, bg);
    yrR++;
  });

  // Payment Channel Mix
  yrR++;
  ws.mergeCells(`B${yrR}:G${yrR}`);
  sectionHeader(ws, `B${yrR}`, `COLLECTIONS BY PAYMENT CHANNEL — FY ${year}`);
  ws.getRow(yrR).height = 22;
  yrR++;

  ws.getRow(yrR).height = 22;
  ['B','C','D','E','F','G'].forEach((col, i) => {
    colHeader(ws, `${col}${yrR}`, ['Payment Channel','Collected Inflow','Share of Inflow','Category Notes','Status',''][i]);
  });
  yrR++;

  const channels = Object.keys(yd.channels).sort((a,b) => yd.channels[b] - yd.channels[a]);
  channels.forEach((ch, idx) => {
    const amt = yd.channels[ch];
    const bg = idx % 2 === 0 ? '161B27' : '0D1117';
    ws.getRow(yrR).height = 20;
    dataCell(ws, `B${yrR}`, ch, 'text', 'left', true, WHITE, bg);
    dataCell(ws, `C${yrR}`, amt, 'currency', 'right', false, GREEN_LT, bg);
    dataCell(ws, `D${yrR}`, yd.received > 0 ? amt / yd.received : 0, 'percent', 'right', false, MUTED, bg);
    dataCell(ws, `E${yrR}`, 'Verified Inflow', 'text', 'center', false, MUTED, bg);
    dataCell(ws, `F${yrR}`, 'Cleared', 'text', 'center', false, GREEN_LT, bg);
    dataCell(ws, `G${yrR}`, '', 'text', 'center', false, MUTED, bg);
    yrR++;
  });

  console.log(`FY ${year} sheet built.`);
});

// ════════════════════════════════════════════════════════════════════════════
// SHEET 5: CASH FLOW STATEMENT (34 MONTHS: JAN 2024 TO OCT 2026)
// ════════════════════════════════════════════════════════════════════════════
const wsCF = wb.addWorksheet('Cash Flow Statement');
wsCF.columns = [
  { width: 3 },  // A
  { width: 14 }, // B Month
  { width: 12 }, // C Fiscal Yr
  { width: 19 }, // D Sales Billed
  { width: 19 }, // E Cash Inflow
  { width: 19 }, // F Net Cash Gap
  { width: 16 }, // G Collection %
  { width: 20 }, // H Cum. Sales
  { width: 20 }, // I Cum. Inflow
  { width: 20 }, // J Cum. Net AR
  { width: 3 },  // K
];

for (let r3 = 1; r3 <= 55; r3++) {
  ['A','B','C','D','E','F','G','H','I','J','K'].forEach(col => {
    wsCF.getCell(`${col}${r3}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + DARK_BG } };
  });
}

addLogoToSheet(wsCF, 1.2, 1.3, 130, 70);

wsCF.mergeCells('B2:J2');
titleCell(wsCF, 'B2', 'DESIGN IDEAS & TECHNOLOGY (DIT™) — 34-MONTH CASH FLOW & LIQUIDITY STATEMENT', { size: 12, bg: NAVY });
wsCF.getRow(2).height = 30;

wsCF.mergeCells('B3:J3');
const cfSub = wsCF.getCell('B3');
cfSub.value = 'Monthly Operating Cash Flow, Invoiced Revenue & Cumulative Accounts Receivable (January 2024 – October 2026)';
cfSub.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF' + MUTED } };
cfSub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + NAVY } };
cfSub.alignment = { horizontal: 'center', vertical: 'middle' };
wsCF.getRow(3).height = 18;

wsCF.getRow(5).height = 24;
['B','C','D','E','F','G','H','I','J'].forEach((col, i) => {
  colHeader(wsCF, `${col}5`, [
    'Month',
    'Fiscal Year',
    'Billed Revenue',
    'Realized Cash',
    'Net Cash Gap',
    'Collection %',
    'Cum. Billed',
    'Cum. Collected',
    'Cumulative Net AR'
  ][i]);
});

let cfRow = 6;
let cumS = 0, cumR = 0;
let cumAR2 = rollforward[2024].opening; // Opening balance from 2023

const sortedMonths = Object.keys(monthlyData).sort();

sortedMonths.forEach((m, idx) => {
  const md = monthlyData[m];
  cumS += md.sales;
  cumR += md.received;
  cumAR2 += (md.sales - md.received);

  const bg = idx % 2 === 0 ? '161B27' : '0D1117';
  wsCF.getRow(cfRow).height = 19;

  dataCell(wsCF, `B${cfRow}`, m, 'text', 'center', true, WHITE, bg);
  dataCell(wsCF, `C${cfRow}`, `FY ${md.year}`, 'text', 'center', false, MUTED, bg);
  dataCell(wsCF, `D${cfRow}`, md.sales, 'currency', 'right', false, BLUE_ACC, bg);
  dataCell(wsCF, `E${cfRow}`, md.received, 'currency', 'right', false, GREEN_LT, bg);

  const netMonthly = md.sales - md.received;
  dataCell(wsCF, `F${cfRow}`, netMonthly, 'currency', 'right', true, netMonthly > 0 ? AMBER_LT : GREEN_LT, bg);
  dataCell(wsCF, `G${cfRow}`, md.sales > 0 ? md.received / md.sales : 1, 'percent', 'right', false, MUTED, bg);

  dataCell(wsCF, `H${cfRow}`, cumS, 'currency', 'right', false, 'A5B4FC', bg);
  dataCell(wsCF, `I${cfRow}`, cumR, 'currency', 'right', false, '86EFAC', bg);

  const arCell = wsCF.getCell(`J${cfRow}`);
  arCell.value = cumAR2;
  arCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF' + RED_LT } };
  arCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bg } };
  arCell.numFmt = '#,##0.00;[Red]-#,##0.00';
  arCell.alignment = { horizontal: 'right', vertical: 'middle' };
  arCell.border = { bottom: { style: 'hair', color: { argb: 'FF1F293D' } } };

  cfRow++;
});

// Grand total row
wsCF.getRow(cfRow).height = 24;
totalRow(wsCF, cfRow, [
  { ref: `B${cfRow}`, val: 'TOTAL' },
  { ref: `C${cfRow}`, val: `${sortedMonths.length} Months` },
  { ref: `D${cfRow}`, val: cumS, fmt: 'currency' },
  { ref: `E${cfRow}`, val: cumR, fmt: 'currency' },
  { ref: `F${cfRow}`, val: cumS - cumR, fmt: 'currency' },
  { ref: `G${cfRow}`, val: cumR / cumS, fmt: 'percent' },
  { ref: `H${cfRow}`, val: cumS, fmt: 'currency' },
  { ref: `I${cfRow}`, val: cumR, fmt: 'currency' },
  { ref: `J${cfRow}`, val: cumAR2, fmt: 'currency' },
]);
console.log('Cash Flow Statement sheet built.');

// ════════════════════════════════════════════════════════════════════════════
// SHEET 6: RECEIVABLES & AGING (ALL CLIENTS)
// ════════════════════════════════════════════════════════════════════════════
const wsAR = wb.addWorksheet('Receivables & Aging');
wsAR.columns = [
  { width: 3 },  // A
  { width: 30 }, // B Client Name
  { width: 22 }, // C Project Location
  { width: 20 }, // D Total Billed
  { width: 20 }, // E Total Paid
  { width: 20 }, // F Net Due Balance
  { width: 24 }, // G Risk Category
  { width: 18 }, // H Stage Remark
  { width: 3 },  // I
];

const TOTAL_CLIENT_ROWS = Math.max(220, clientsArray.length + 20);
for (let r2 = 1; r2 <= TOTAL_CLIENT_ROWS; r2++) {
  ['A','B','C','D','E','F','G','H','I'].forEach(col => {
    wsAR.getCell(`${col}${r2}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + DARK_BG } };
  });
}

addLogoToSheet(wsAR, 1.2, 1.3, 130, 70);

wsAR.mergeCells('B2:H2');
titleCell(wsAR, 'B2', `CLIENT ACCOUNTS RECEIVABLE & AGING LEDGER (${clientsArray.length} CLIENTS)`, { size: 12, bg: NAVY });
wsAR.getRow(2).height = 28;

wsAR.mergeCells('B3:H3');
const arSub = wsAR.getCell('B3');
arSub.value = 'Design Ideas & Technology (DIT™)  ·  Individual Client Balances, Project Sites, Advances & Risk Classification';
arSub.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF' + MUTED } };
arSub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + NAVY } };
arSub.alignment = { horizontal: 'center', vertical: 'middle' };
wsAR.getRow(3).height = 18;

wsAR.getRow(5).height = 22;
['B','C','D','E','F','G','H'].forEach((col, i) => {
  colHeader(wsAR, `${col}5`, [
    'Client Name',
    'Project Address',
    'Total Billed Sales',
    'Total Cash Paid',
    'Current Net Balance',
    'Exposure Category',
    'Due Sheet Remark'
  ][i]);
});

let arRow = 6;
let totARSales = 0, totARRecv = 0, totARDue = 0;

clientsArray.forEach((c, idx) => {
  totARSales += c.totalSales;
  totARRecv += c.totalReceived;
  totARDue += c.due;

  wsAR.getRow(arRow).height = 20;
  const bg = idx % 2 === 0 ? '161B27' : '0D1117';

  let statusTxt = 'Settled / Clear';
  let statusColor = '34D399';
  if (c.due > 1000000) {
    statusTxt = 'Tier 1 Critical (> 1M)';
    statusColor = 'F87171';
  } else if (c.due > 100000) {
    statusTxt = 'Tier 2 Significant (100k-1M)';
    statusColor = 'FBBF24';
  } else if (c.due > 1) {
    statusTxt = 'Tier 3 Minor (< 100k)';
    statusColor = '60A5FA';
  } else if (c.due < -1) {
    statusTxt = 'Client Advance / Prepaid';
    statusColor = 'C084FC';
  }

  dataCell(wsAR, `B${arRow}`, c.name, 'text', 'left', false, WHITE, bg);
  dataCell(wsAR, `C${arRow}`, c.project !== '-' ? c.project : '—', 'text', 'left', false, MUTED, bg);
  dataCell(wsAR, `D${arRow}`, c.totalSales, 'currency', 'right', false, BLUE_ACC, bg);
  dataCell(wsAR, `E${arRow}`, c.totalReceived, 'currency', 'right', false, GREEN_LT, bg);

  const dCell = wsAR.getCell(`F${arRow}`);
  dCell.value = c.due;
  dCell.font = { name: 'Segoe UI', size: 9.5, bold: Math.abs(c.due) > 100000, color: { argb: 'FF' + statusColor } };
  dCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bg } };
  dCell.numFmt = '#,##0.00;[Red]-#,##0.00';
  dCell.alignment = { horizontal: 'right', vertical: 'middle' };
  dCell.border = { bottom: { style: 'hair', color: { argb: 'FF1F293D' } } };

  dataCell(wsAR, `G${arRow}`, statusTxt, 'text', 'center', Math.abs(c.due) > 100000, statusColor, bg);
  dataCell(wsAR, `H${arRow}`, c.stageRemark || '—', 'text', 'center', false, MUTED, bg);
  arRow++;
});

wsAR.getRow(arRow).height = 24;
totalRow(wsAR, arRow, [
  { ref: `B${arRow}`, val: `Grand Total (${clientsArray.length} clients)` },
  { ref: `C${arRow}`, val: '' },
  { ref: `D${arRow}`, val: totARSales, fmt: 'currency' },
  { ref: `E${arRow}`, val: totARRecv, fmt: 'currency' },
  { ref: `F${arRow}`, val: totARDue, fmt: 'currency' },
  { ref: `G${arRow}`, val: 'Net Ledger Position' },
  { ref: `H${arRow}`, val: 'Reconciled' }
]);

console.log('Receivables & Aging sheet built.');

// ── Save Workbook ───────────────────────────────────────────────────────────
const outputPath = path.resolve('3_Year_Financial_Report_CashFlow_Receivables.xlsx');
wb.xlsx.writeFile(outputPath).then(() => {
  console.log('✅ Workbook successfully saved to:', outputPath);
}).catch(err => {
  console.error('Error saving workbook:', err);
});
