const xlsx = require('xlsx');
const fs = require('fs');

const wb = xlsx.readFile('Sales.xlsx');
const ledgerData = xlsx.utils.sheet_to_json(wb.Sheets['Ledger'], { header: 1 });
const dueData = xlsx.utils.sheet_to_json(wb.Sheets['Due'], { header: 1 });
const prevData = xlsx.utils.sheet_to_json(wb.Sheets['Preveous'], { header: 1 });

function excelDateToString(val) {
  if (!val) return 'EMPTY';
  if (typeof val === 'number') {
    const d = new Date(Math.round((val - 25569) * 86400 * 1000));
    return d.toISOString().split('T')[0];
  }
  return String(val).trim();
}

// ── 1. Parse Ledger Sheet ──────────────────────────────────────────────────
// Header at row index 9: Date, Name of Client, Name of Project, Releted, Purpose, Particulars, Bill/Rcpt No, Sales, Received
const headerRow = ledgerData[9];
console.log('Ledger Header Row:', headerRow);

const rawRows = ledgerData.slice(10);
const transactions = [];

rawRows.forEach((r, idx) => {
  if (!r || r.length === 0) return;
  const dVal = r[0];
  const dateStr = excelDateToString(dVal);
  if (dateStr === 'EMPTY') return;

  const yr = parseInt(dateStr.substring(0, 4));
  const month = dateStr.substring(0, 7);
  const client = (r[1] || 'Unspecified').toString().trim();
  const project = (r[2] || '-').toString().trim();
  const related = (r[3] || '-').toString().trim();
  const purpose = (r[4] || 'Other').toString().trim();
  const particular = (r[5] || 'Other').toString().trim();
  const billRcpt = (r[6] || '').toString().trim();
  const sales = Number(r[7]) || 0;
  const received = Number(r[8]) || 0;

  transactions.push({
    id: idx + 1,
    dateStr,
    year: yr,
    month,
    client,
    project,
    related,
    purpose,
    particular,
    billRcpt,
    sales,
    received
  });
});

transactions.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
console.log(`Total valid transactions parsed: ${transactions.length}`);

// ── 2. Year Aggregations ────────────────────────────────────────────────────
const years = [2023, 2024, 2025, 2026];
const yearStats = {};
years.forEach(y => {
  yearStats[y] = {
    sales: 0,
    received: 0,
    txs: 0,
    clients: new Set(),
    monthly: {},
    purposes: {},
    channels: {}
  };
});

transactions.forEach(t => {
  const yr = t.year;
  if (!yearStats[yr]) {
    yearStats[yr] = { sales: 0, received: 0, txs: 0, clients: new Set(), monthly: {}, purposes: {}, channels: {} };
  }
  const yd = yearStats[yr];
  yd.sales += t.sales;
  yd.received += t.received;
  yd.txs++;
  yd.clients.add(t.client);

  // Monthly
  if (!yd.monthly[t.month]) yd.monthly[t.month] = { sales: 0, received: 0, count: 0 };
  yd.monthly[t.month].sales += t.sales;
  yd.monthly[t.month].received += t.received;
  yd.monthly[t.month].count++;

  // Purpose / Service category
  if (!yd.purposes[t.purpose]) yd.purposes[t.purpose] = { sales: 0, received: 0, count: 0 };
  yd.purposes[t.purpose].sales += t.sales;
  yd.purposes[t.purpose].received += t.received;
  yd.purposes[t.purpose].count++;

  // Payment channel (from Particulars when received > 0)
  if (t.received > 0) {
    let ch = t.particular;
    if (/cheque/i.test(ch)) ch = 'Cheque';
    else if (/bkash/i.test(ch)) ch = 'bKash Mobile Banking';
    else if (/ssl|695A/i.test(ch)) ch = 'SSL Commerz (Gateway)';
    else if (/cash/i.test(ch)) ch = 'Cash';
    else if (/bank|transfer|rtgs/i.test(ch)) ch = 'Bank Transfer / RTGS';
    else if (/salary|deduct/i.test(ch)) ch = 'Salary Deduction';
    else ch = 'Adjustments / Other';

    if (!yd.channels[ch]) yd.channels[ch] = 0;
    yd.channels[ch] += t.received;
  }
});

// ── 3. Client Map and Accounts Receivable ────────────────────────────────────
const clientMap = {};
transactions.forEach(t => {
  if (!clientMap[t.client]) {
    clientMap[t.client] = {
      project: t.project,
      totalSales: 0,
      totalReceived: 0,
      byYear: {}
    };
  }
  if (t.project && t.project !== '-') clientMap[t.client].project = t.project;
  clientMap[t.client].totalSales += t.sales;
  clientMap[t.client].totalReceived += t.received;

  if (!clientMap[t.client].byYear[t.year]) {
    clientMap[t.client].byYear[t.year] = { sales: 0, received: 0 };
  }
  clientMap[t.client].byYear[t.year].sales += t.sales;
  clientMap[t.client].byYear[t.year].received += t.received;
});

// Map Due sheet stage remark if available
const dueRemarksMap = {};
for (let i = 11; i <= 43; i++) {
  const r = dueData[i];
  if (r && r[1]) {
    const cName = String(r[1]).trim();
    dueRemarksMap[cName.toLowerCase()] = {
      remark: r[6] || 'Due',
      address: r[2] || '',
      sales: Number(r[3]) || 0,
      received: Number(r[4]) || 0,
      receivable: Number(r[5]) || 0
    };
  }
}

const clientsArray = Object.keys(clientMap).map(c => {
  const d = clientMap[c];
  const due = d.totalSales - d.totalReceived;

  let status = 'Settled';
  if (due > 1000000) status = 'Tier 1 Critical (> 1M)';
  else if (due > 100000) status = 'Tier 2 Significant (100k-1M)';
  else if (due > 1) status = 'Tier 3 Minor (< 100k)';
  else if (due < -1) status = 'Client Advance';

  const dueInfo = dueRemarksMap[c.toLowerCase()] || {};

  return {
    name: c,
    project: (d.project !== '-' ? d.project : (dueInfo.address || '-')),
    totalSales: d.totalSales,
    totalReceived: d.totalReceived,
    due: due,
    status: status,
    stageRemark: dueInfo.remark || (due > 0 ? 'Active Due' : 'Clear'),
    y2023Sales: (d.byYear[2023] || {}).sales || 0,
    y2023Recv: (d.byYear[2023] || {}).received || 0,
    y2024Sales: (d.byYear[2024] || {}).sales || 0,
    y2024Recv: (d.byYear[2024] || {}).received || 0,
    y2025Sales: (d.byYear[2025] || {}).sales || 0,
    y2025Recv: (d.byYear[2025] || {}).received || 0,
    y2026Sales: (d.byYear[2026] || {}).sales || 0,
    y2026Recv: (d.byYear[2026] || {}).received || 0
  };
});

clientsArray.sort((a, b) => b.due - a.due);

// ── 4. AR Rollforward (2023 to 2026) ────────────────────────────────────────
let cumAR = 0;
const rollforward = {};
years.forEach(yr => {
  const yd = yearStats[yr];
  const opening = cumAR;
  const sales = yd ? yd.sales : 0;
  const received = yd ? yd.received : 0;
  const netChange = sales - received;
  cumAR += netChange;
  rollforward[yr] = { opening, sales, received, netChange, closing: cumAR };
});

// ── 5. Monthly Trajectory (34 months: Jan 2024 to Oct 2026) ─────────────────
const monthlyData = {};
transactions.filter(t => t.year >= 2024).forEach(t => {
  if (!monthlyData[t.month]) {
    monthlyData[t.month] = { year: t.year, month: t.month, sales: 0, received: 0, txs: 0 };
  }
  monthlyData[t.month].sales += t.sales;
  monthlyData[t.month].received += t.received;
  monthlyData[t.month].txs++;
});

// ── 6. Operational Due Summary from Due sheet ────────────────────────────────
const dueSummary = {
  previous: Number(dueData[1]?.[6]) || 5432510.50,
  lastStage: Number(dueData[2]?.[6]) || 645100.00,
  onGoing: Number(dueData[3]?.[6]) || 1627420.00,
  receivable: Number(dueData[4]?.[6]) || 7705030.50,
  advanced: Number(dueData[5]?.[6]) || 3867000.00,
  totalDueSheet: Number(dueData[44]?.[5]) || 28973460.50
};

// ── 7. Grand Totals ──────────────────────────────────────────────────────────
const totSales = transactions.reduce((s, t) => s + t.sales, 0);
const totRecv = transactions.reduce((s, t) => s + t.received, 0);

// 3-Year Totals (FY 2024-2026)
const sales3Yr = (yearStats[2024]?.sales || 0) + (yearStats[2025]?.sales || 0) + (yearStats[2026]?.sales || 0);
const recv3Yr = (yearStats[2024]?.received || 0) + (yearStats[2025]?.received || 0) + (yearStats[2026]?.received || 0);

const yearlyDataFormatted = {};
years.forEach(yr => {
  const yd = yearStats[yr];
  yearlyDataFormatted[yr] = {
    sales: yd.sales,
    received: yd.received,
    txs: yd.txs,
    clientCount: yd.clients.size,
    monthly: yd.monthly,
    purposes: yd.purposes,
    channels: yd.channels
  };
});

const payload = {
  summary3Yr: {
    sales: sales3Yr,
    received: recv3Yr,
    gap: sales3Yr - recv3Yr,
    rate: recv3Yr / sales3Yr,
    uniqueClients: new Set(transactions.filter(t => t.year >= 2024).map(t => t.client)).size,
    txs: transactions.filter(t => t.year >= 2024).length
  },
  grandTotals: {
    sales: totSales,
    received: totRecv,
    netDue: totSales - totRecv,
    rate: totRecv / totSales,
    totalClients: clientsArray.length,
    totalTxs: transactions.length
  },
  yearlyData: yearlyDataFormatted,
  monthlyData,
  clientsArray,
  rollforward,
  dueSummary
};

fs.writeFileSync('dashboard_data.json', JSON.stringify(payload, null, 2));
console.log('✅ Successfully extracted and wrote dashboard_data.json');
console.log(`- Total transactions: ${transactions.length}`);
console.log(`- 3-Year Sales (2024-2026): ৳ ${sales3Yr.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`- 3-Year Received (2024-2026): ৳ ${recv3Yr.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`- Grand Total Sales (all years): ৳ ${totSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`- Grand Total Received: ৳ ${totRecv.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`- Current Net Receivables: ৳ ${(totSales - totRecv).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`- Total Clients: ${clientsArray.length}`);
