const fs = require('fs');
const path = require('path');

// ── 1. Load Data and Assets ─────────────────────────────────────────────────
const data = JSON.parse(fs.readFileSync('dashboard_data.json', 'utf8'));

const ditLogoB64 = fs.readFileSync('Dit Logo.png').toString('base64');
const ditLogoTMB64 = fs.readFileSync('DIT_logo with TM.png').toString('base64');

const ditLogoUri = `data:image/png;base64,${ditLogoB64}`;
const ditLogoTMUri = `data:image/png;base64,${ditLogoTMB64}`;

const Y24 = data.yearlyData[2024];
const Y25 = data.yearlyData[2025];
const Y26 = data.yearlyData[2026];

const RF = data.rollforward;
const clients = data.clientsArray;
const dueSum = data.dueSummary;
const grandTot = data.grandTotals;
const sum3Yr = data.summary3Yr;

// Format numbers
function fmtM(n) {
  return '৳ ' + (n / 1e6).toFixed(2) + 'M';
}
function fmtCurr(n) {
  return '৳ ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtPct(n) {
  return (n * 100).toFixed(2) + '%';
}

const inlinePayload = JSON.stringify({
  yearlyData: data.yearlyData,
  monthlyData: data.monthlyData,
  rollforward: RF,
  clients: clients,
  grandTotals: grandTot,
  summary3Yr: sum3Yr,
  dueSummary: dueSum
});

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DIT™ — 3-Year Executive Financial & Cash Flow Report (2024–2026)</title>
  <meta name="description" content="Design Ideas & Technology (DIT™) executive financial report: 3-year revenue, operating cash flow, receivables aging and project audit.">
  <link rel="icon" type="image/png" href="${ditLogoUri}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <style>
    :root{
      --c-bg: #070d18;
      --c-surface: #0c1626;
      --c-card: #101e33;
      --c-card2: #14253d;
      --c-border: #1a2e4a;
      --c-border2: #243c5e;
      --c-text: #f1f5f9;
      --c-text-sub: #cbd5e1;
      --c-muted: #64748b;
      --c-muted2: #94a3b8;
      --c-blue: #2563eb;
      --c-blue-lt: #3b82f6;
      --c-blue-acc: #60a5fa;
      --c-green: #10b981;
      --c-green-lt: #34d399;
      --c-amber: #f59e0b;
      --c-amber-lt: #fbbf24;
      --c-red: #ef4444;
      --c-red-lt: #f87171;
      --c-purple: #8b5cf6;
      --c-purple-lt: #a78bfa;
      --c-cyan: #06b6d4;
      --radius: 14px;
      --radius-sm: 8px;
      --shadow: 0 8px 32px rgba(0,0,0,0.45);
    }
    *{box-sizing:border-box;margin:0;padding:0}
    html{scroll-behavior:smooth}
    body{
      font-family:'Inter',system-ui,-apple-system,BlinkMacSystemFont,sans-serif;
      background:var(--c-bg);
      color:var(--c-text);
      line-height:1.6;
      font-size:14px;
      padding-bottom:90px;
      overflow-x:hidden;
    }

    /* ── TOPBAR ───────────────────────────────────────────────────────────── */
    .topbar{
      position:sticky;top:0;z-index:200;
      background:rgba(7,13,24,0.92);
      backdrop-filter:blur(24px);
      -webkit-backdrop-filter:blur(24px);
      border-bottom:1px solid var(--c-border);
      padding:0 28px;
      display:flex;align-items:center;justify-content:space-between;
      height:68px;
      transition:all .2s;
    }
    .topbar-brand{display:flex;align-items:center;gap:14px}
    .logo-capsule{
      background:#ffffff;
      padding:4px 12px;
      border-radius:10px;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      box-shadow:0 2px 10px rgba(0,0,0,0.3);
      border:1px solid rgba(255,255,255,0.4);
    }
    .logo-capsule img{
      height:36px;
      width:auto;
      display:block;
    }
    .topbar-meta{display:flex;flex-direction:column}
    .topbar-title{
      font-size:15px;
      font-weight:800;
      color:#ffffff;
      letter-spacing:-.01em;
      display:flex;
      align-items:center;
      gap:8px;
    }
    .tm-badge{
      font-size:10px;
      background:rgba(239,68,68,0.18);
      color:#f87171;
      border:1px solid rgba(239,68,68,0.35);
      padding:1px 6px;
      border-radius:4px;
      font-weight:700;
      letter-spacing:.4px;
    }
    .topbar-sub{
      font-size:11.5px;
      color:var(--c-muted2);
      margin-top:1px;
    }
    .topbar-actions{display:flex;gap:10px;align-items:center}
    .btn{
      display:inline-flex;align-items:center;gap:7px;
      padding:8px 16px;border-radius:var(--radius-sm);
      font-family:inherit;font-size:12.5px;font-weight:600;
      cursor:pointer;transition:all .18s ease;text-decoration:none;
      border:none;white-space:nowrap;
    }
    .btn-primary{
      background:linear-gradient(135deg,#1d4ed8,#3b82f6);
      color:#ffffff;
      box-shadow:0 4px 14px rgba(59,130,246,.35);
    }
    .btn-primary:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(59,130,246,.5)}
    .btn-ghost{
      background:rgba(16,30,51,0.8);
      color:var(--c-text-sub);
      border:1px solid var(--c-border2);
    }
    .btn-ghost:hover{background:var(--c-card2);color:#fff}

    /* ── HERO ────────────────────────────────────────────────────────────── */
    .hero{
      background:radial-gradient(ellipse 70% 50% at 50% 0%, rgba(37,99,235,0.18) 0%, transparent 70%);
      padding:44px 28px 24px;
      text-align:center;
      border-bottom:1px solid var(--c-border);
      position:relative;
    }
    .hero-eyebrow{
      display:inline-flex;
      align-items:center;
      gap:8px;
      background:rgba(37,99,235,0.12);
      border:1px solid rgba(59,130,246,0.3);
      color:var(--c-blue-acc);
      padding:5px 14px;
      border-radius:20px;
      font-size:11px;
      font-weight:700;
      letter-spacing:.8px;
      text-transform:uppercase;
      margin-bottom:18px;
    }
    .live-dot{
      width:7px;height:7px;border-radius:50%;background:#10b981;
      box-shadow:0 0 8px #10b981;
      animation:pulse 2s infinite;
    }
    @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.85)}}

    /* Corporate Identity Card */
    .hero-brand-card{
      display:flex;
      align-items:center;
      justify-content:center;
      gap:24px;
      background:rgba(16,30,51,0.75);
      backdrop-filter:blur(16px);
      border:1px solid var(--c-border2);
      border-radius:18px;
      padding:22px 30px;
      max-width:920px;
      margin:0 auto 28px;
      box-shadow:0 12px 36px rgba(0,0,0,0.4);
      flex-wrap:wrap;
    }
    .hero-logos-box{
      display:flex;
      align-items:center;
      gap:14px;
    }
    .logo-card-square{
      background:#ffffff;
      padding:6px;
      border-radius:12px;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 4px 14px rgba(0,0,0,0.25);
      border:1px solid rgba(255,255,255,0.4);
      width:68px;height:68px;
    }
    .logo-card-square img{
      width:56px;height:56px;object-fit:contain;
    }
    .logo-card-banner{
      background:#ffffff;
      padding:6px 14px;
      border-radius:12px;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 4px 14px rgba(0,0,0,0.25);
      border:1px solid rgba(255,255,255,0.4);
      height:68px;
    }
    .logo-card-banner img{
      height:52px;width:auto;object-fit:contain;
    }
    .hero-brand-info{
      text-align:left;
      border-left:1px solid var(--c-border2);
      padding-left:22px;
    }
    @media(max-width:768px){
      .hero-brand-info{border-left:none;padding-left:0;text-align:center}
      .hero-brand-card{flex-direction:column}
    }
    .hero-co-name{
      font-size:18px;
      font-weight:900;
      color:#ffffff;
      letter-spacing:-.01em;
    }
    .hero-co-tagline{
      font-size:12px;
      color:var(--c-blue-acc);
      font-weight:600;
      margin-top:2px;
    }
    .hero-co-address{
      font-size:11.5px;
      color:var(--c-muted2);
      margin-top:4px;
      line-height:1.4;
    }
    .hero-co-link{
      display:inline-flex;
      align-items:center;
      gap:5px;
      color:var(--c-text-sub);
      font-size:11px;
      text-decoration:none;
      margin-top:4px;
      transition:color .15s;
    }
    .hero-co-link:hover{color:var(--c-blue-acc)}

    .hero h1{
      font-size:32px;
      font-weight:900;
      letter-spacing:-.025em;
      color:#ffffff;
      margin-bottom:10px;
    }
    .hero h1 span{
      background:linear-gradient(135deg,#60a5fa,#3b82f6);
      -webkit-background-clip:text;
      -webkit-text-fill-color:transparent;
    }
    .hero-sub{
      color:var(--c-muted2);
      font-size:14px;
      max-width:680px;
      margin:0 auto 24px;
    }

    /* ── GLOBAL KPI GRID ──────────────────────────────────────────────────── */
    .kpi-grid{
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(210px,1fr));
      gap:1px;
      background:var(--c-border);
      border:1px solid var(--c-border);
      border-radius:var(--radius);
      overflow:hidden;
      margin:0 28px 24px;
      box-shadow:var(--shadow);
    }
    .kpi-card{
      background:var(--c-card);
      padding:22px 20px;
      position:relative;
      overflow:hidden;
      transition:all .2s;
    }
    .kpi-card:hover{background:var(--c-card2);transform:translateY(-1px)}
    .kpi-card::after{
      content:'';position:absolute;inset:0 0 auto 0;height:3px;
      background:var(--kpi-color, var(--c-blue));
    }
    .kpi-label{font-size:11px;font-weight:700;color:var(--c-muted);text-transform:uppercase;letter-spacing:.6px;margin-bottom:8px}
    .kpi-value{font-size:22px;font-weight:900;color:#f8fafc;font-variant-numeric:tabular-nums;letter-spacing:-.02em;line-height:1.1;margin-bottom:8px}
    .kpi-badge{
      display:inline-flex;align-items:center;gap:5px;
      padding:3px 9px;border-radius:20px;font-size:10.5px;font-weight:700;
    }
    .badge-green{background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.3)}
    .badge-blue{background:rgba(59,130,246,.15);color:#60a5fa;border:1px solid rgba(59,130,246,.3)}
    .badge-amber{background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.3)}
    .badge-red{background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(239,68,68,.3)}
    .badge-purple{background:rgba(139,92,246,.15);color:#a78bfa;border:1px solid rgba(139,92,246,.3)}
    .badge-muted{background:rgba(100,116,139,.12);color:#94a3b8;border:1px solid rgba(100,116,139,.25)}

    /* ── NAV TABS ────────────────────────────────────────────────────────── */
    .nav-tabs{
      display:flex;gap:6px;
      padding:0 28px;
      border-bottom:1px solid var(--c-border);
      background:var(--c-surface);
      overflow-x:auto;
      scrollbar-width:none;
    }
    .nav-tabs::-webkit-scrollbar{display:none}
    .tab-btn{
      display:flex;align-items:center;gap:8px;
      padding:14px 18px;
      background:none;border:none;border-bottom:3px solid transparent;
      color:var(--c-muted2);font-family:inherit;font-size:13px;font-weight:600;
      cursor:pointer;white-space:nowrap;transition:all .18s ease;
      margin-bottom:-1px;
    }
    .tab-btn:hover{color:var(--c-text);background:rgba(255,255,255,0.02)}
    .tab-btn.active{
      color:var(--c-blue-acc);
      border-bottom-color:var(--c-blue-lt);
      background:rgba(37,99,235,0.06);
    }
    .tab-icon{font-size:15px}

    /* ── MAIN ────────────────────────────────────────────────────────────── */
    .main{max-width:1440px;margin:0 auto;padding:28px}
    .tab-panel{display:none;animation:fadeUp .22s ease forwards}
    .tab-panel.active{display:block}
    @keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}

    /* ── CARDS & GRIDS ───────────────────────────────────────────────────── */
    .card{
      background:var(--c-card);
      border:1px solid var(--c-border);
      border-radius:var(--radius);
      padding:22px 24px;
      margin-bottom:22px;
      box-shadow:0 4px 20px rgba(0,0,0,0.25);
    }
    .card-head{
      display:flex;justify-content:space-between;align-items:center;
      padding-bottom:14px;border-bottom:1px solid var(--c-border);
      margin-bottom:18px;flex-wrap:wrap;gap:8px;
    }
    .card-title{font-size:14.5px;font-weight:800;color:#f8fafc;display:flex;align-items:center;gap:8px}
    .card-sub{font-size:12px;color:var(--c-muted);margin-top:2px}
    .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-bottom:22px}
    .grid-3-1{display:grid;grid-template-columns:2fr 1fr;gap:22px;margin-bottom:22px}
    @media(max-width:1024px){.grid-2,.grid-3-1{grid-template-columns:1fr}}
    .chart-wrap{position:relative;height:310px}

    /* ── YEAR PANEL KPIS ─────────────────────────────────────────────────── */
    .year-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:22px}
    @media(max-width:960px){.year-kpis{grid-template-columns:repeat(2,1fr)}}
    .ykpi{
      background:var(--c-card);border:1px solid var(--c-border);
      border-radius:var(--radius-sm);padding:18px;
      position:relative;overflow:hidden;
    }
    .ykpi::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--ykpi-color,var(--c-blue))}
    .ykpi-label{font-size:10.5px;font-weight:700;color:var(--c-muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px}
    .ykpi-value{font-size:20px;font-weight:900;color:#ffffff;letter-spacing:-.02em}
    .ykpi-sub{font-size:11px;color:var(--c-muted);margin-top:4px}

    /* ── TABLES ──────────────────────────────────────────────────────────── */
    .tbl-wrap{overflow-x:auto;border-radius:var(--radius-sm);border:1px solid var(--c-border)}
    table{width:100%;border-collapse:collapse;font-size:12.5px}
    thead th{
      background:#091222;color:var(--c-muted2);font-weight:700;font-size:11px;
      letter-spacing:.5px;text-transform:uppercase;padding:12px 14px;
      border-bottom:1px solid var(--c-border2);white-space:nowrap;
    }
    tbody tr{transition:background .12s}
    tbody tr:hover td{background:rgba(30,46,78,.45)}
    tbody td{
      padding:11px 14px;
      border-bottom:1px solid rgba(26,46,74,.6);
      color:#94a3b8;
    }
    .td-mono{font-family:'JetBrains Mono',monospace;text-align:right;font-size:12px}
    tr.tbl-total td{
      background:#091426;font-weight:800;color:#ffffff;
      border-top:2px solid var(--c-blue-lt);border-bottom:none;
    }
    .pill{
      display:inline-block;padding:3px 9px;border-radius:20px;
      font-size:10.5px;font-weight:700;white-space:nowrap;
    }
    .pill-red{background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(239,68,68,.3)}
    .pill-amber{background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.3)}
    .pill-blue{background:rgba(59,130,246,.15);color:#60a5fa;border:1px solid rgba(59,130,246,.3)}
    .pill-purple{background:rgba(139,92,246,.15);color:#c084fc;border:1px solid rgba(139,92,246,.3)}
    .pill-green{background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.3)}

    /* ── SEARCH & FILTER CONTROLS ────────────────────────────────────────── */
    .filter-bar{display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;align-items:center}
    .filter-input{
      flex:1;min-width:240px;
      background:var(--c-surface);border:1px solid var(--c-border2);color:#ffffff;
      padding:10px 16px;border-radius:var(--radius-sm);font-family:inherit;font-size:13px;
      transition:border-color .15s;
    }
    .filter-input:focus{outline:none;border-color:var(--c-blue-lt)}
    .filter-select{
      background:var(--c-surface);border:1px solid var(--c-border2);color:var(--c-text);
      padding:10px 16px;border-radius:var(--radius-sm);font-family:inherit;font-size:13px;cursor:pointer;
    }
    .filter-count{font-size:12px;color:var(--c-muted2);font-weight:600}

    /* ── OPERATIONAL PIPELINE CARDS ──────────────────────────────────────── */
    .pipeline-grid{
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
      gap:14px;
      margin-bottom:22px;
    }
    .pipe-card{
      background:var(--c-surface);
      border:1px solid var(--c-border);
      border-radius:var(--radius-sm);
      padding:16px;
      position:relative;
    }
    .pipe-badge{
      font-size:10px;font-weight:700;text-transform:uppercase;
      padding:2px 8px;border-radius:12px;display:inline-block;margin-bottom:8px;
    }
    .pipe-val{font-size:18px;font-weight:800;color:#fff;font-family:'JetBrains Mono',monospace}
    .pipe-sub{font-size:11px;color:var(--c-muted);margin-top:4px}

    /* ── FOOTER ──────────────────────────────────────────────────────────── */
    .footer{
      max-width:1440px;margin:30px auto 0;padding:24px 28px;
      border-top:1px solid var(--c-border);
      display:flex;align-items:center;justify-content:space-between;
      color:var(--c-muted);font-size:11.5px;flex-wrap:wrap;gap:14px;
    }
    .footer-left{display:flex;align-items:center;gap:12px}

    /* ── PRINT STYLES ────────────────────────────────────────────────────── */
    @media print{
      .topbar,.nav-tabs,.filter-bar,.topbar-actions,.btn,.hero-eyebrow{display:none!important}
      body{background:#fff!important;color:#000!important;padding:0}
      .tab-panel{display:block!important;page-break-after:always}
      .card{background:#fff!important;border:1px solid #ccc!important;box-shadow:none!important;margin-bottom:20px}
      .chart-wrap{height:250px}
      th{background:#eee!important;color:#000!important}
      td{color:#222!important}
      .logo-capsule,.logo-card-square,.logo-card-banner{box-shadow:none!important;border:1px solid #ddd!important}
    }
  </style>
</head>
<body>

<!-- ── STICKY TOPBAR ──────────────────────────────────────────────────────── -->
<header class="topbar">
  <div class="topbar-brand">
    <div class="logo-capsule">
      <img src="${ditLogoTMUri}" alt="DIT™ Design Ideas & Technology">
    </div>
    <div class="topbar-meta">
      <div class="topbar-title">
        Design Ideas & Technology <span class="tm-badge">TM REGISTERED</span>
      </div>
      <div class="topbar-sub">Executive Financial Audit · Cash Flow & Receivables · FY 2024–2026</div>
    </div>
  </div>
  <div class="topbar-actions">
    <a href="3_Year_Financial_Report_CashFlow_Receivables.xlsx" download class="btn btn-primary" title="Download formatted Excel workbook">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      Download Excel (.xlsx)
    </a>
    <button onclick="window.print()" class="btn btn-ghost" title="Print or save as PDF">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
      Print / PDF
    </button>
  </div>
</header>

<!-- ── HERO SECTION WITH DIT LOGOS ─────────────────────────────────────────── -->
<section class="hero">
  <div class="hero-eyebrow">
    <span class="live-dot"></span> Reconciled & Revised · October 2026 · ${grandTot.totalTxs} Transactions Audited
  </div>

  <div class="hero-brand-card">
    <div class="hero-logos-box">
      <div class="logo-card-square" title="DIT Official Emblem">
        <img src="${ditLogoUri}" alt="DIT Logo">
      </div>
      <div class="logo-card-banner" title="DIT Registered Trademark Logo">
        <img src="${ditLogoTMUri}" alt="DIT Logo with TM">
      </div>
    </div>
    <div class="hero-brand-info">
      <div class="hero-co-name">DESIGN IDEAS & TECHNOLOGY (DIT™)</div>
      <div class="hero-co-tagline">Architectural & Interior Design Consultancy · Engineering Solutions</div>
      <div class="hero-co-address">House # B-127, Road # 5, Mohakhali DOHS (New), Mohakhali, Dhaka-1206, Bangladesh</div>
      <a href="http://www.ditstudio.com.bd" target="_blank" class="hero-co-link">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        www.ditstudio.com.bd
      </a>
    </div>
  </div>

  <h1>3-Year Executive <span>Financial Performance</span> Report</h1>
  <p class="hero-sub">Complete audit of invoiced sales, operating cash collections, liquidity gap, accounts receivable rollforward, and client risk aging across FY 2024, FY 2025, and FY 2026 (YTD).</p>
</section>

<!-- ── GLOBAL EXECUTIVE KPI STRIP ─────────────────────────────────────────── -->
<div class="kpi-grid">
  <div class="kpi-card" style="--kpi-color:#3b82f6">
    <div class="kpi-label">3-Year Invoiced Revenue</div>
    <div class="kpi-value">${fmtM(sum3Yr.sales)}</div>
    <span class="kpi-badge badge-blue">FY 2024–2026 (34 Mo.)</span>
  </div>
  <div class="kpi-card" style="--kpi-color:#10b981">
    <div class="kpi-label">3-Year Cash Realized</div>
    <div class="kpi-value">${fmtM(sum3Yr.received)}</div>
    <span class="kpi-badge badge-green">${fmtPct(sum3Yr.rate)} Inflow Efficiency</span>
  </div>
  <div class="kpi-card" style="--kpi-color:#f59e0b">
    <div class="kpi-label">3-Year Operating Cash Gap</div>
    <div class="kpi-value">${fmtM(sum3Yr.gap)}</div>
    <span class="kpi-badge badge-amber">Uncollected Sales</span>
  </div>
  <div class="kpi-card" style="--kpi-color:#ef4444">
    <div class="kpi-label">Current Net Receivables</div>
    <div class="kpi-value">${fmtM(grandTot.netDue)}</div>
    <span class="kpi-badge badge-red">Total Closing Net AR</span>
  </div>
  <div class="kpi-card" style="--kpi-color:#8b5cf6">
    <div class="kpi-label">Active Client Portfolio</div>
    <div class="kpi-value">${grandTot.totalClients} Clients</div>
    <span class="kpi-badge badge-purple">${grandTot.totalTxs} Vouchers Audited</span>
  </div>
  <div class="kpi-card" style="--kpi-color:#06b6d4">
    <div class="kpi-label">Peak Collection Year</div>
    <div class="kpi-value">FY 2025</div>
    <span class="kpi-badge badge-green">${fmtPct(Y25.received / Y25.sales)} Realization</span>
  </div>
</div>

<!-- ── NAVIGATION TABS ─────────────────────────────────────────────────────── -->
<nav class="nav-tabs">
  <button class="tab-btn active" onclick="switchTab('overview',this)"><span class="tab-icon">📊</span> 3-Year Overview</button>
  <button class="tab-btn" onclick="switchTab('y2024',this)"><span class="tab-icon">📁</span> FY 2024 Report</button>
  <button class="tab-btn" onclick="switchTab('y2025',this)"><span class="tab-icon">📁</span> FY 2025 Report</button>
  <button class="tab-btn" onclick="switchTab('y2026',this)"><span class="tab-icon">📁</span> FY 2026 (YTD)</button>
  <button class="tab-btn" onclick="switchTab('cashflow',this)"><span class="tab-icon">💵</span> 34-Month Cash Flow</button>
  <button class="tab-btn" onclick="switchTab('receivables',this)"><span class="tab-icon">👥</span> Client Receivables</button>
  <button class="tab-btn" onclick="switchTab('pipeline',this)"><span class="tab-icon">🎯</span> Due Sheet Pipeline</button>
</nav>

<div class="main">

  <!-- ════════════════════════════════════════════════════════════════════════
       TAB 1: 3-YEAR OVERVIEW
  ════════════════════════════════════════════════════════════════════════ -->
  <section id="tab-overview" class="tab-panel active">
    <div class="grid-3-1">
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Annual Invoiced Sales vs Realized Cash Collections</div>
            <div class="card-sub">Comparison of gross billed revenue and actual cash inflow across fiscal years</div>
          </div>
        </div>
        <div class="chart-wrap"><canvas id="chart-overview-bar"></canvas></div>
      </div>
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Accounts Receivable Rollforward</div>
            <div class="card-sub">Year-end opening to closing cumulative AR</div>
          </div>
        </div>
        <div class="chart-wrap"><canvas id="chart-ar-rollforward"></canvas></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Revenue by Service Category (3-Year Mix)</div>
            <div class="card-sub">Distribution of invoiced sales across Interior Works, Design, Appliances, etc.</div>
          </div>
        </div>
        <div class="chart-wrap"><canvas id="chart-services"></canvas></div>
      </div>
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Realized Inflow Payment Channels (3-Year Mix)</div>
            <div class="card-sub">Collection share across Cheque, Bank Transfer, Cash, SSL Commerz, bKash</div>
          </div>
        </div>
        <div class="chart-wrap"><canvas id="chart-channels"></canvas></div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">3-Year Comparative Performance Matrix (FY 2024 – 2026)</div>
          <div class="card-sub">Audited year-over-year operational indicators and cumulative 3-year performance</div>
        </div>
      </div>
      <div class="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Performance Indicator</th>
              <th class="td-mono" style="color:var(--c-blue-acc)">FY 2024</th>
              <th class="td-mono" style="color:var(--c-green-lt)">FY 2025</th>
              <th class="td-mono" style="color:var(--c-amber-lt)">FY 2026 (YTD)</th>
              <th class="td-mono" style="color:#ffffff">3-Year Combined</th>
              <th>Performance Insight</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Gross Invoiced Revenue (Sales)</td>
              <td class="td-mono" style="color:var(--c-blue-acc)">${fmtCurr(Y24.sales)}</td>
              <td class="td-mono" style="color:var(--c-green-lt)">${fmtCurr(Y25.sales)}</td>
              <td class="td-mono" style="color:var(--c-amber-lt)">${fmtCurr(Y26.sales)}</td>
              <td class="td-mono" style="font-weight:800;color:#ffffff">${fmtCurr(sum3Yr.sales)}</td>
              <td>+5.36% YoY growth in FY25; robust project execution</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Cash Collections (Realized Inflow)</td>
              <td class="td-mono" style="color:var(--c-blue-acc)">${fmtCurr(Y24.received)}</td>
              <td class="td-mono" style="color:var(--c-green-lt)">${fmtCurr(Y25.received)}</td>
              <td class="td-mono" style="color:var(--c-amber-lt)">${fmtCurr(Y26.received)}</td>
              <td class="td-mono" style="font-weight:800;color:#ffffff">${fmtCurr(sum3Yr.received)}</td>
              <td>Record collections in FY25 (৳ 58.16M cash realized)</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Net Operating Cash Gap (Sales − Inflow)</td>
              <td class="td-mono" style="color:var(--c-amber-lt)">${fmtCurr(Y24.sales - Y24.received)}</td>
              <td class="td-mono" style="color:var(--c-green-lt)">${fmtCurr(Y25.sales - Y25.received)}</td>
              <td class="td-mono" style="color:var(--c-amber-lt)">${fmtCurr(Y26.sales - Y26.received)}</td>
              <td class="td-mono" style="font-weight:800;color:var(--c-amber-lt)">${fmtCurr(sum3Yr.gap)}</td>
              <td>FY25 achieved lowest gap (৳ 3.27M); FY24 had highest uncollected</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Collection Realization Rate</td>
              <td class="td-mono">${fmtPct(Y24.received / Y24.sales)}</td>
              <td class="td-mono" style="color:var(--c-green-lt);font-weight:700">${fmtPct(Y25.received / Y25.sales)}</td>
              <td class="td-mono">${fmtPct(Y26.received / Y26.sales)}</td>
              <td class="td-mono" style="font-weight:800;color:#ffffff">${fmtPct(sum3Yr.rate)}</td>
              <td>Peak realization efficiency in 2025 at 94.68%</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Opening Accounts Receivable (AR)</td>
              <td class="td-mono">${fmtCurr(RF[2024].opening)}</td>
              <td class="td-mono">${fmtCurr(RF[2025].opening)}</td>
              <td class="td-mono">${fmtCurr(RF[2026].opening)}</td>
              <td class="td-mono">${fmtCurr(RF[2024].opening)}</td>
              <td>Carried forward from FY 2023 closing balance</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Closing Net Accounts Receivable (AR)</td>
              <td class="td-mono" style="color:var(--c-red-lt)">${fmtCurr(RF[2024].closing)}</td>
              <td class="td-mono" style="color:var(--c-red-lt)">${fmtCurr(RF[2025].closing)}</td>
              <td class="td-mono" style="font-weight:800;color:var(--c-red-lt)">${fmtCurr(RF[2026].closing)}</td>
              <td class="td-mono" style="font-weight:800;color:var(--c-red-lt)">${fmtCurr(RF[2026].closing)}</td>
              <td>Reconciled ending AR of ৳ 30.41M as of October 2026</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#f8fafc">Active Transacting Clients</td>
              <td class="td-mono">${Y24.clientCount} Clients</td>
              <td class="td-mono">${Y25.clientCount} Clients</td>
              <td class="td-mono">${Y26.clientCount} Clients</td>
              <td class="td-mono" style="font-weight:800;color:#ffffff">${sum3Yr.uniqueClients} Clients</td>
              <td>Portfolio reached 100 concurrent clients in FY 2025</td>
            </tr>
            <tr class="tbl-total">
              <td>Total Transactions Audited</td>
              <td class="td-mono">${Y24.txs}</td>
              <td class="td-mono">${Y25.txs}</td>
              <td class="td-mono">${Y26.txs}</td>
              <td class="td-mono">${sum3Yr.txs} entries</td>
              <td>Complete 3-year audit (841 entries incl. 2023)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ════════════════════════════════════════════════════════════════════════
       TABS 2, 3, 4: INDIVIDUAL FISCAL YEARS (2024, 2025, 2026)
  ════════════════════════════════════════════════════════════════════════ -->
  ${[2024, 2025, 2026].map(year => {
    const yd = data.yearlyData[year];
    const rf = data.rollforward[year];
    const mKeys = Object.keys(yd.monthly).sort();
    return `
    <section id="tab-y${year}" class="tab-panel">
      <div class="year-kpis">
        <div class="ykpi" style="--ykpi-color:#3b82f6">
          <div class="ykpi-label">FY ${year} Invoiced Sales</div>
          <div class="ykpi-value">${fmtM(yd.sales)}</div>
          <div class="ykpi-sub">${fmtCurr(yd.sales)} billed</div>
        </div>
        <div class="ykpi" style="--ykpi-color:#10b981">
          <div class="ykpi-label">FY ${year} Cash Collections</div>
          <div class="ykpi-value">${fmtM(yd.received)}</div>
          <div class="ykpi-sub">${fmtPct(yd.received / yd.sales)} efficiency</div>
        </div>
        <div class="ykpi" style="--ykpi-color:#f59e0b">
          <div class="ykpi-label">FY ${year} Net Cash Gap</div>
          <div class="ykpi-value">${fmtM(yd.sales - yd.received)}</div>
          <div class="ykpi-sub">${yd.sales > yd.received ? 'Uncollected balance' : 'Surplus collection'}</div>
        </div>
        <div class="ykpi" style="--ykpi-color:#ef4444">
          <div class="ykpi-label">Closing Net AR</div>
          <div class="ykpi-value">${fmtM(rf.closing)}</div>
          <div class="ykpi-sub">Cumulative outstanding</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">FY ${year} Monthly Sales vs Cash Collections</div>
              <div class="card-sub">Month-by-month billing and realization trajectory</div>
            </div>
          </div>
          <div class="chart-wrap"><canvas id="chart-y${year}-monthly"></canvas></div>
        </div>
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">FY ${year} Revenue by Service Category</div>
              <div class="card-sub">Billed revenue composition across work types</div>
            </div>
          </div>
          <div class="chart-wrap"><canvas id="chart-y${year}-purposes"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">FY ${year} Monthly Breakdown Ledger</div>
            <div class="card-sub">Exact audited figures per month for fiscal year ${year}</div>
          </div>
        </div>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th class="td-mono">Billed Sales</th>
                <th class="td-mono">Cash Collected</th>
                <th class="td-mono">Net Gap</th>
                <th class="td-mono">Collection Rate</th>
                <th class="td-mono">Vouchers</th>
              </tr>
            </thead>
            <tbody>
              ${mKeys.map(m => {
                const md = yd.monthly[m];
                const gap = md.sales - md.received;
                return `
                <tr>
                  <td style="font-weight:700;color:#fff">${m}</td>
                  <td class="td-mono" style="color:var(--c-blue-acc)">${fmtCurr(md.sales)}</td>
                  <td class="td-mono" style="color:var(--c-green-lt)">${fmtCurr(md.received)}</td>
                  <td class="td-mono" style="color:${gap > 0 ? 'var(--c-amber-lt)' : 'var(--c-green-lt)'}">${fmtCurr(gap)}</td>
                  <td class="td-mono">${md.sales > 0 ? fmtPct(md.received / md.sales) : '100.00%'}</td>
                  <td class="td-mono">${md.count}</td>
                </tr>`;
              }).join('')}
              <tr class="tbl-total">
                <td>Total FY ${year}</td>
                <td class="td-mono">${fmtCurr(yd.sales)}</td>
                <td class="td-mono">${fmtCurr(yd.received)}</td>
                <td class="td-mono">${fmtCurr(yd.sales - yd.received)}</td>
                <td class="td-mono">${fmtPct(yd.received / yd.sales)}</td>
                <td class="td-mono">${yd.txs}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>`;
  }).join('')}

  <!-- ════════════════════════════════════════════════════════════════════════
       TAB 5: 34-MONTH CASH FLOW STATEMENT
  ════════════════════════════════════════════════════════════════════════ -->
  <section id="tab-cashflow" class="tab-panel">
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">34-Month Cumulative Revenue, Cash & Net Receivables Trajectory</div>
          <div class="card-sub">Invoiced sales, cumulative cash realization, and outstanding AR curve from January 2024 to October 2026</div>
        </div>
      </div>
      <div class="chart-wrap" style="height:360px"><canvas id="chart-cashflow-cum"></canvas></div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Complete 34-Month Cash Flow Audit Table</div>
          <div class="card-sub">Audited chronological cash flow data with cumulative trajectory metrics</div>
        </div>
      </div>
      <div class="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>Year</th>
              <th class="td-mono">Billed Sales</th>
              <th class="td-mono">Cash Collected</th>
              <th class="td-mono">Net Gap</th>
              <th class="td-mono">Collection %</th>
              <th class="td-mono">Cum. Sales</th>
              <th class="td-mono">Cum. Inflow</th>
              <th class="td-mono">Closing AR</th>
            </tr>
          </thead>
          <tbody id="cashflow-table-body"></tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ════════════════════════════════════════════════════════════════════════
       TAB 6: CLIENT RECEIVABLES & AGING LEDGER
  ════════════════════════════════════════════════════════════════════════ -->
  <section id="tab-receivables" class="tab-panel">
    <div class="grid-2" style="margin-bottom:20px">
      <div class="card" style="margin-bottom:0">
        <div class="card-head">
          <div>
            <div class="card-title">Accounts Receivable Risk Exposure Tiers</div>
            <div class="card-sub">Portfolio concentration by risk exposure category</div>
          </div>
        </div>
        <div class="chart-wrap" style="height:260px"><canvas id="chart-ar-tiers"></canvas></div>
      </div>

      <div class="card" style="margin-bottom:0;display:flex;flex-direction:column;justify-content:center">
        <div class="card-title" style="margin-bottom:14px">Accounts Receivable Portfolio Summary</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div style="background:var(--c-surface);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--c-border)">
            <div style="font-size:11px;color:var(--c-muted);text-transform:uppercase;font-weight:700">Tier 1 Critical (> 1M)</div>
            <div style="font-size:18px;font-weight:900;color:var(--c-red-lt);margin-top:2px" id="tier1-stat">—</div>
            <div style="font-size:11px;color:var(--c-muted2)" id="tier1-count">—</div>
          </div>
          <div style="background:var(--c-surface);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--c-border)">
            <div style="font-size:11px;color:var(--c-muted);text-transform:uppercase;font-weight:700">Tier 2 Significant (100k–1M)</div>
            <div style="font-size:18px;font-weight:900;color:var(--c-amber-lt);margin-top:2px" id="tier2-stat">—</div>
            <div style="font-size:11px;color:var(--c-muted2)" id="tier2-count">—</div>
          </div>
          <div style="background:var(--c-surface);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--c-border)">
            <div style="font-size:11px;color:var(--c-muted);text-transform:uppercase;font-weight:700">Client Advances / Prepaid</div>
            <div style="font-size:18px;font-weight:900;color:var(--c-purple-lt);margin-top:2px" id="advance-stat">—</div>
            <div style="font-size:11px;color:var(--c-muted2)" id="advance-count">—</div>
          </div>
          <div style="background:var(--c-surface);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--c-border)">
            <div style="font-size:11px;color:var(--c-muted);text-transform:uppercase;font-weight:700">Net Ledger Balance</div>
            <div style="font-size:18px;font-weight:900;color:#ffffff;margin-top:2px">${fmtM(grandTot.netDue)}</div>
            <div style="font-size:11px;color:var(--c-muted2)">194 Total Accounts</div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Client Accounts Receivable Ledger & Aging Database</div>
          <div class="card-sub">Search, filter, and inspect outstanding dues across all 194 client accounts</div>
        </div>
      </div>

      <div class="filter-bar">
        <input type="text" id="clientSearch" class="filter-input" placeholder="🔍 Search client name or project location..." oninput="filterClients()">
        <select id="tierFilter" class="filter-select" onchange="filterClients()">
          <option value="all">All Risk Categories</option>
          <option value="Tier 1">Tier 1 Critical (> 1M Due)</option>
          <option value="Tier 2">Tier 2 Significant (100k–1M)</option>
          <option value="Tier 3">Tier 3 Minor (< 100k)</option>
          <option value="Advance">Client Advances / Prepaid</option>
          <option value="Settled">Settled / Clear Accounts</option>
        </select>
        <span class="filter-count" id="clientFilteredCount">Showing 194 clients</span>
      </div>

      <div class="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Project Address</th>
              <th class="td-mono">Total Billed</th>
              <th class="td-mono">Total Paid</th>
              <th class="td-mono">Net Due Balance</th>
              <th class="td-mono">FY 2024</th>
              <th class="td-mono">FY 2025</th>
              <th class="td-mono">FY 2026</th>
              <th>Risk Tier</th>
              <th>Due Remark</th>
            </tr>
          </thead>
          <tbody id="clientsTableBody"></tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ════════════════════════════════════════════════════════════════════════
       TAB 7: DUE SHEET OPERATIONAL PIPELINE
  ════════════════════════════════════════════════════════════════════════ -->
  <section id="tab-pipeline" class="tab-panel">
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Operational Receivables Pipeline (Reconciled with Sales.xlsx Due Sheet)</div>
          <div class="card-sub">Classification of outstanding dues by operational recovery stage</div>
        </div>
      </div>

      <div class="pipeline-grid">
        <div class="pipe-card" style="border-top:3px solid var(--c-blue-lt)">
          <span class="pipe-badge" style="background:rgba(59,130,246,.15);color:var(--c-blue-acc)">Active Direct</span>
          <div class="pipe-val">${fmtCurr(dueSum.receivable)}</div>
          <div class="pipe-sub">Direct billed receivables ready for immediate collection</div>
        </div>
        <div class="pipe-card" style="border-top:3px solid var(--c-amber-lt)">
          <span class="pipe-badge" style="background:rgba(245,158,11,.15);color:var(--c-amber-lt)">Previous Due</span>
          <div class="pipe-val">${fmtCurr(dueSum.previous)}</div>
          <div class="pipe-sub">Historical carried forward balances across 21 client projects</div>
        </div>
        <div class="pipe-card" style="border-top:3px solid var(--c-cyan)">
          <span class="pipe-badge" style="background:rgba(6,182,212,.15);color:#22d3ee">Ongoing Projects</span>
          <div class="pipe-val">${fmtCurr(dueSum.onGoing)}</div>
          <div class="pipe-sub">Active project balances tied to ongoing site milestones</div>
        </div>
        <div class="pipe-card" style="border-top:3px solid var(--c-purple-lt)">
          <span class="pipe-badge" style="background:rgba(139,92,246,.15);color:var(--c-purple-lt)">Advanced Bookings</span>
          <div class="pipe-val">${fmtCurr(dueSum.advanced)}</div>
          <div class="pipe-sub">Pre-invoiced advances for upcoming work stages (7 clients)</div>
        </div>
        <div class="pipe-card" style="border-top:3px solid var(--c-green-lt)">
          <span class="pipe-badge" style="background:rgba(16,185,129,.15);color:var(--c-green-lt)">Last Stage</span>
          <div class="pipe-val">${fmtCurr(dueSum.lastStage)}</div>
          <div class="pipe-sub">Handover stage & final bill adjustments pending completion</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Categorized Project Dues (Due Sheet Roster)</div>
          <div class="card-sub">33 Key project accounts tracked in the Sales.xlsx Due worksheet</div>
        </div>
      </div>
      <div class="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Client Name</th>
              <th>Project Address</th>
              <th class="td-mono">Final / Billed</th>
              <th class="td-mono">Payment Received</th>
              <th class="td-mono">Outstanding Receivable</th>
              <th>Stage Classification</th>
            </tr>
          </thead>
          <tbody id="dueSheetTableBody"></tbody>
        </table>
      </div>
    </div>
  </section>

</div>

<!-- ── FOOTER ─────────────────────────────────────────────────────────────── -->
<footer class="footer">
  <div class="footer-left">
    <div class="logo-capsule" style="padding:3px 8px">
      <img src="${ditLogoTMUri}" alt="DIT Logo" style="height:24px">
    </div>
    <div>
      <strong>Design Ideas & Technology (DIT™)</strong> · Architecture & Interior Consultancy
    </div>
  </div>
  <div>
    House # B-127, Road # 5, Mohakhali DOHS (New), Dhaka-1206 · <a href="http://www.ditstudio.com.bd" target="_blank" style="color:var(--c-blue-acc);text-decoration:none">www.ditstudio.com.bd</a>
  </div>
  <div>
    Updated October 2026 · Confidential Executive Document
  </div>
</footer>

<script>
const D = ${inlinePayload};

// Format utilities
function fmtC(n){
  return '৳ ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtCompact(n){
  if (Math.abs(n) >= 1e6) return '৳ ' + (n/1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e3) return '৳ ' + (n/1e3).toFixed(1) + 'k';
  return '৳ ' + Number(n).toLocaleString('en-US');
}

// Tab switcher
function switchTab(tabId, btn){
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const target = document.getElementById('tab-' + tabId);
  if (target) target.classList.add('active');
  if (btn) btn.classList.add('active');
}

// Populate Cash Flow Table
function renderCashflowTable(){
  const tbody = document.getElementById('cashflow-table-body');
  if (!tbody) return;
  const mKeys = Object.keys(D.monthlyData).sort();
  let cumS = 0, cumR = 0;
  let cumAR = D.rollforward[2024].opening;

  let html = '';
  mKeys.forEach(m => {
    const md = D.monthlyData[m];
    cumS += md.sales;
    cumR += md.received;
    const gap = md.sales - md.received;
    cumAR += gap;
    const rate = md.sales > 0 ? (md.received / md.sales * 100).toFixed(2) + '%' : '100.00%';

    html += '<tr>' +
      '<td style="font-weight:700;color:#fff">' + m + '</td>' +
      '<td>FY ' + md.year + '</td>' +
      '<td class="td-mono" style="color:var(--c-blue-acc)">' + fmtC(md.sales) + '</td>' +
      '<td class="td-mono" style="color:var(--c-green-lt)">' + fmtC(md.received) + '</td>' +
      '<td class="td-mono" style="color:' + (gap > 0 ? 'var(--c-amber-lt)' : 'var(--c-green-lt)') + '">' + fmtC(gap) + '</td>' +
      '<td class="td-mono">' + rate + '</td>' +
      '<td class="td-mono" style="color:#a5b4fc">' + fmtC(cumS) + '</td>' +
      '<td class="td-mono" style="color:#86efac">' + fmtC(cumR) + '</td>' +
      '<td class="td-mono" style="color:var(--c-red-lt);font-weight:700">' + fmtC(cumAR) + '</td>' +
      '</tr>';
  });

  html += '<tr class="tbl-total">' +
    '<td>TOTAL</td>' +
    '<td>' + mKeys.length + ' Months</td>' +
    '<td class="td-mono">' + fmtC(cumS) + '</td>' +
    '<td class="td-mono">' + fmtC(cumR) + '</td>' +
    '<td class="td-mono">' + fmtC(cumS - cumR) + '</td>' +
    '<td class="td-mono">' + (cumR / cumS * 100).toFixed(2) + '%</td>' +
    '<td class="td-mono">' + fmtC(cumS) + '</td>' +
    '<td class="td-mono">' + fmtC(cumR) + '</td>' +
    '<td class="td-mono">' + fmtC(cumAR) + '</td>' +
    '</tr>';

  tbody.innerHTML = html;
}

// Filter Clients Table
function filterClients(){
  const search = (document.getElementById('clientSearch')?.value || '').toLowerCase();
  const tier = document.getElementById('tierFilter')?.value || 'all';
  const tbody = document.getElementById('clientsTableBody');
  const countEl = document.getElementById('clientFilteredCount');

  const filtered = D.clients.filter(c => {
    const matchSearch = c.name.toLowerCase().includes(search) || (c.project && c.project.toLowerCase().includes(search));
    let matchTier = true;
    if (tier === 'Tier 1') matchTier = c.status.includes('Tier 1');
    else if (tier === 'Tier 2') matchTier = c.status.includes('Tier 2');
    else if (tier === 'Tier 3') matchTier = c.status.includes('Tier 3');
    else if (tier === 'Advance') matchTier = c.status.includes('Advance');
    else if (tier === 'Settled') matchTier = c.status.includes('Settled');
    return matchSearch && matchTier;
  });

  if (countEl) countEl.textContent = 'Showing ' + filtered.length + ' of ' + D.clients.length + ' clients';

  let html = '';
  filtered.forEach(c => {
    let pillClass = 'pill-green';
    if (c.due > 1000000) pillClass = 'pill-red';
    else if (c.due > 100000) pillClass = 'pill-amber';
    else if (c.due > 1) pillClass = 'pill-blue';
    else if (c.due < -1) pillClass = 'pill-purple';

    const y24 = (c.y2024Sales || 0) > 0 ? fmtCompact(c.y2024Sales) : '—';
    const y25 = (c.y2025Sales || 0) > 0 ? fmtCompact(c.y2025Sales) : '—';
    const y26 = (c.y2026Sales || 0) > 0 ? fmtCompact(c.y2026Sales) : '—';

    html += '<tr>' +
      '<td style="font-weight:700;color:#fff">' + c.name + '</td>' +
      '<td>' + (c.project !== '-' ? c.project : '—') + '</td>' +
      '<td class="td-mono" style="color:var(--c-blue-acc)">' + fmtC(c.totalSales) + '</td>' +
      '<td class="td-mono" style="color:var(--c-green-lt)">' + fmtC(c.totalReceived) + '</td>' +
      '<td class="td-mono" style="font-weight:700;color:' + (c.due > 0 ? 'var(--c-red-lt)' : (c.due < 0 ? 'var(--c-purple-lt)' : 'var(--c-green-lt)')) + '">' + fmtC(c.due) + '</td>' +
      '<td class="td-mono">' + y24 + '</td>' +
      '<td class="td-mono">' + y25 + '</td>' +
      '<td class="td-mono">' + y26 + '</td>' +
      '<td><span class="pill ' + pillClass + '">' + c.status + '</span></td>' +
      '<td style="font-size:11px;color:var(--c-muted2)">' + (c.stageRemark || '—') + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

// Render Due Sheet Table
function renderDueSheetTable(){
  const tbody = document.getElementById('dueSheetTableBody');
  if (!tbody) return;
  // Get clients that have a stageRemark or are in Due sheet
  const dueClients = D.clients.filter(c => c.stageRemark && c.stageRemark !== 'Clear' && c.stageRemark !== 'Active Due');
  let html = '';
  dueClients.forEach(c => {
    let pillClass = 'pill-blue';
    if (c.stageRemark === 'Previous') pillClass = 'pill-amber';
    else if (c.stageRemark === 'Last Stage') pillClass = 'pill-green';
    else if (c.stageRemark === 'On Going') pillClass = 'pill-blue';
    else if (c.stageRemark === 'Advanced') pillClass = 'pill-purple';

    html += '<tr>' +
      '<td style="font-weight:700;color:#fff">' + c.name + '</td>' +
      '<td>' + (c.project !== '-' ? c.project : '—') + '</td>' +
      '<td class="td-mono" style="color:var(--c-blue-acc)">' + fmtC(c.totalSales) + '</td>' +
      '<td class="td-mono" style="color:var(--c-green-lt)">' + fmtC(c.totalReceived) + '</td>' +
      '<td class="td-mono" style="font-weight:700;color:var(--c-red-lt)">' + fmtC(c.due) + '</td>' +
      '<td><span class="pill ' + pillClass + '">' + c.stageRemark + '</span></td>' +
      '</tr>';
  });
  tbody.innerHTML = html;
}

// Initialize Statistics
function initStats(){
  const t1 = D.clients.filter(c => c.due > 1000000);
  const t2 = D.clients.filter(c => c.due > 100000 && c.due <= 1000000);
  const adv = D.clients.filter(c => c.due < -1);

  const t1Sum = t1.reduce((s,c) => s + c.due, 0);
  const t2Sum = t2.reduce((s,c) => s + c.due, 0);
  const advSum = adv.reduce((s,c) => s + c.due, 0);

  const t1El = document.getElementById('tier1-stat');
  if (t1El) t1El.textContent = fmtCompact(t1Sum);
  const t1Cnt = document.getElementById('tier1-count');
  if (t1Cnt) t1Cnt.textContent = t1.length + ' Critical Accounts';

  const t2El = document.getElementById('tier2-stat');
  if (t2El) t2El.textContent = fmtCompact(t2Sum);
  const t2Cnt = document.getElementById('tier2-count');
  if (t2Cnt) t2Cnt.textContent = t2.length + ' Key Accounts';

  const advEl = document.getElementById('advance-stat');
  if (advEl) advEl.textContent = fmtCompact(advSum);
  const advCnt = document.getElementById('advance-count');
  if (advCnt) advCnt.textContent = adv.length + ' Advance Balances';
}

// ── CHARTS INITIALIZATION ──────────────────────────────────────────────────
function initCharts(){
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 11;

  // 1. Overview Bar Chart
  const ctxOverview = document.getElementById('chart-overview-bar')?.getContext('2d');
  if (ctxOverview) {
    new Chart(ctxOverview, {
      type: 'bar',
      data: {
        labels: ['FY 2024', 'FY 2025', 'FY 2026 (YTD)'],
        datasets: [
          {
            label: 'Invoiced Sales',
            data: [D.yearlyData[2024].sales, D.yearlyData[2025].sales, D.yearlyData[2026].sales],
            backgroundColor: '#3b82f6',
            borderRadius: 6,
          },
          {
            label: 'Cash Collected',
            data: [D.yearlyData[2024].received, D.yearlyData[2025].received, D.yearlyData[2026].received],
            backgroundColor: '#10b981',
            borderRadius: 6,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { weight: 600 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => ctx.dataset.label + ': ' + fmtC(ctx.raw)
            }
          }
        },
        scales: {
          y: {
            grid: { color: 'rgba(26,46,74,0.6)' },
            ticks: { callback: (v) => '৳ ' + (v / 1e6).toFixed(0) + 'M' }
          },
          x: { grid: { display: false } }
        }
      }
    });
  }

  // 2. AR Rollforward Bar
  const ctxRF = document.getElementById('chart-ar-rollforward')?.getContext('2d');
  if (ctxRF) {
    new Chart(ctxRF, {
      type: 'bar',
      data: {
        labels: ['2023 Close', '2024 Close', '2025 Close', '2026 Close'],
        datasets: [{
          label: 'Cumulative Net AR',
          data: [D.rollforward[2023].closing, D.rollforward[2024].closing, D.rollforward[2025].closing, D.rollforward[2026].closing],
          backgroundColor: ['#60a5fa', '#f59e0b', '#f97316', '#ef4444'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => 'Net AR: ' + fmtC(ctx.raw) } }
        },
        scales: {
          y: {
            grid: { color: 'rgba(26,46,74,0.6)' },
            ticks: { callback: (v) => '৳ ' + (v / 1e6).toFixed(1) + 'M' }
          },
          x: { grid: { display: false } }
        }
      }
    });
  }

  // 3. Service Category Donut
  const ctxServ = document.getElementById('chart-services')?.getContext('2d');
  if (ctxServ) {
    const servs = {};
    [2024, 2025, 2026].forEach(yr => {
      const p = D.yearlyData[yr].purposes;
      Object.keys(p).forEach(k => {
        servs[k] = (servs[k] || 0) + p[k].sales;
      });
    });
    const sKeys = Object.keys(servs).sort((a,b) => servs[b] - servs[a]).slice(0, 7);
    new Chart(ctxServ, {
      type: 'doughnut',
      data: {
        labels: sKeys,
        datasets: [{
          data: sKeys.map(k => servs[k]),
          backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#64748b'],
          borderWidth: 2,
          borderColor: '#101e33'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 12 } },
          tooltip: { callbacks: { label: (ctx) => ctx.label + ': ' + fmtC(ctx.raw) } }
        }
      }
    });
  }

  // 4. Payment Channels Donut
  const ctxChan = document.getElementById('chart-channels')?.getContext('2d');
  if (ctxChan) {
    const chans = {};
    [2024, 2025, 2026].forEach(yr => {
      const c = D.yearlyData[yr].channels;
      Object.keys(c).forEach(k => {
        chans[k] = (chans[k] || 0) + c[k];
      });
    });
    const cKeys = Object.keys(chans).sort((a,b) => chans[b] - chans[a]);
    new Chart(ctxChan, {
      type: 'doughnut',
      data: {
        labels: cKeys,
        datasets: [{
          data: cKeys.map(k => chans[k]),
          backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'],
          borderWidth: 2,
          borderColor: '#101e33'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 12 } },
          tooltip: { callbacks: { label: (ctx) => ctx.label + ': ' + fmtC(ctx.raw) } }
        }
      }
    });
  }

  // 5. Year Specific Monthly Charts
  [2024, 2025, 2026].forEach(yr => {
    const ctxM = document.getElementById('chart-y' + yr + '-monthly')?.getContext('2d');
    if (ctxM) {
      const yd = D.yearlyData[yr];
      const ms = Object.keys(yd.monthly).sort();
      new Chart(ctxM, {
        type: 'bar',
        data: {
          labels: ms.map(m => m.split('-')[1]),
          datasets: [
            { label: 'Billed Sales', data: ms.map(m => yd.monthly[m].sales), backgroundColor: '#3b82f6', borderRadius: 4 },
            { label: 'Cash Inflow', data: ms.map(m => yd.monthly[m].received), backgroundColor: '#10b981', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10 } },
            tooltip: { callbacks: { label: (ctx) => ctx.dataset.label + ': ' + fmtC(ctx.raw) } }
          },
          scales: {
            y: { grid: { color: 'rgba(26,46,74,0.6)' }, ticks: { callback: (v) => '৳ ' + (v/1e6).toFixed(1) + 'M' } },
            x: { grid: { display: false } }
          }
        }
      });
    }

    const ctxP = document.getElementById('chart-y' + yr + '-purposes')?.getContext('2d');
    if (ctxP) {
      const yd = D.yearlyData[yr];
      const pKeys = Object.keys(yd.purposes).sort((a,b) => (yd.purposes[b].sales || 0) - (yd.purposes[a].sales || 0)).slice(0, 6);
      new Chart(ctxP, {
        type: 'pie',
        data: {
          labels: pKeys,
          datasets: [{
            data: pKeys.map(k => yd.purposes[k].sales),
            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#64748b'],
            borderWidth: 2,
            borderColor: '#101e33'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { boxWidth: 10 } },
            tooltip: { callbacks: { label: (ctx) => ctx.label + ': ' + fmtC(ctx.raw) } }
          }
        }
      });
    }
  });

  // 6. 34-Month Cumulative Trajectory
  const ctxCF = document.getElementById('chart-cashflow-cum')?.getContext('2d');
  if (ctxCF) {
    const ms = Object.keys(D.monthlyData).sort();
    let cs = 0, cr = 0, cAR = D.rollforward[2024].opening;
    const cumSales = [], cumRecv = [], cumNetAR = [], monthlySales = [];

    ms.forEach(m => {
      const md = D.monthlyData[m];
      cs += md.sales;
      cr += md.received;
      cAR += (md.sales - md.received);
      cumSales.push(cs);
      cumRecv.push(cr);
      cumNetAR.push(cAR);
      monthlySales.push(md.sales);
    });

    new Chart(ctxCF, {
      type: 'line',
      data: {
        labels: ms,
        datasets: [
          {
            label: 'Cumulative Billed Revenue',
            data: cumSales,
            borderColor: '#60a5fa',
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 2
          },
          {
            label: 'Cumulative Cash Collections',
            data: cumRecv,
            borderColor: '#34d399',
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 2
          },
          {
            label: 'Cumulative Net Accounts Receivable',
            data: cumNetAR,
            borderColor: '#f87171',
            backgroundColor: 'rgba(239,68,68,0.1)',
            fill: true,
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { weight: 600 } } },
          tooltip: { callbacks: { label: (ctx) => ctx.dataset.label + ': ' + fmtC(ctx.raw) } }
        },
        scales: {
          y: {
            grid: { color: 'rgba(26,46,74,0.6)' },
            ticks: { callback: (v) => '৳ ' + (v / 1e6).toFixed(0) + 'M' }
          },
          x: {
            grid: { display: false },
            ticks: { maxTicksLimit: 12 }
          }
        }
      }
    });
  }

  // 7. AR Tiers Chart
  const ctxTiers = document.getElementById('chart-ar-tiers')?.getContext('2d');
  if (ctxTiers) {
    const t1 = D.clients.filter(c => c.due > 1000000).reduce((s,c) => s + c.due, 0);
    const t2 = D.clients.filter(c => c.due > 100000 && c.due <= 1000000).reduce((s,c) => s + c.due, 0);
    const t3 = D.clients.filter(c => c.due > 1 && c.due <= 100000).reduce((s,c) => s + c.due, 0);
    new Chart(ctxTiers, {
      type: 'doughnut',
      data: {
        labels: ['Tier 1 (> 1M)', 'Tier 2 (100k–1M)', 'Tier 3 (< 100k)'],
        datasets: [{
          data: [t1, t2, t3],
          backgroundColor: ['#ef4444', '#f59e0b', '#3b82f6'],
          borderWidth: 2,
          borderColor: '#101e33'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 10 } },
          tooltip: { callbacks: { label: (ctx) => ctx.label + ': ' + fmtC(ctx.raw) } }
        }
      }
    });
  }
}

// ── BOOTSTRAP ───────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  renderCashflowTable();
  filterClients();
  renderDueSheetTable();
  initStats();
  initCharts();
});
</script>
</body>
</html>`;

fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('financial_report_dashboard.html', html, 'utf8');
console.log('✅ Generated index.html and financial_report_dashboard.html successfully!');
console.log(`- File size: ${(html.length / 1024).toFixed(1)} KB`);
console.log('- Both DIT Logo and DIT Logo with TM embedded as high-res Base64');
