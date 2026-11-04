const fs = require('fs');

let html = fs.readFileSync('Attendance_Report_October_2026.html', 'utf8');

// 1. Add Print Button to Header
const oldHeaderBadge = `<div class="header-badge">
      <div class="month">October 2026</div>
      <div class="meta">26 Working Days (Sat–Thu)</div>
      <div class="meta">13 Non-Admin Staff</div>
    </div>`;

const newHeaderBadge = `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:12px;">
      <div class="header-badge">
        <div class="month">October 2026</div>
        <div class="meta">26 Working Days (Sat–Thu)</div>
        <div class="meta">13 Non-Admin Staff</div>
      </div>
      <button class="btn-print-main no-print" onclick="printMainReport()" title="Print full monthly executive attendance report">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><path d="M6 9V2h12v7"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><path d="M6 14h12v8H6z"></path></svg>
        🖨️ Print Monthly Report
      </button>
    </div>`;

html = html.replace(oldHeaderBadge, newHeaderBadge);

// 2. Add Print button inside table-header-title
const oldTableTitle = `<div class="table-header-title">
      <h2>👥 Employee Monthly Performance & Compliance Master Table</h2>
      <input type="text" id="employeeFilter" class="search-input" placeholder="🔍 Search employee or department...">
    </div>`;

const newTableTitle = `<div class="table-header-title">
      <h2>👥 Employee Monthly Performance & Compliance Master Table</h2>
      <div style="display:flex; align-items:center; gap:12px;" class="no-print">
        <input type="text" id="employeeFilter" class="search-input" placeholder="🔍 Search employee or department...">
        <button class="btn-print-table" onclick="printMainReport()" title="Print / Export to PDF">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M6 9V2h12v7"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><path d="M6 14h12v8H6z"></path></svg>
          Print / Save PDF
        </button>
      </div>
    </div>`;

html = html.replace(oldTableTitle, newTableTitle);

// 3. Add Print Button inside Exceptions Modal Controls
const oldExNav = `<div class="nav-btn-group">
        <button class="nav-action-btn" id="btnSwitchToMonth" onclick="switchToFullMonthFromEx()">📅 View Full Month Data</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'ex')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'ex')">Next ▶</button>
      </div>`;

const newExNav = `<div class="nav-btn-group no-print">
        <button class="nav-action-btn btn-print-modal" onclick="printCurrentModal('ex')" title="Print this employee exceptions memo">🖨️ Print Exceptions</button>
        <button class="nav-action-btn" id="btnSwitchToMonth" onclick="switchToFullMonthFromEx()">📅 View Full Month Data</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'ex')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'ex')">Next ▶</button>
      </div>`;

html = html.replace(oldExNav, newExNav);

// 4. Add Print Button inside Full Month Modal Controls
const oldFmNav = `<div class="nav-btn-group">
        <button class="nav-action-btn" id="btnSwitchToEx" onclick="switchToExFromFullMonth()">⚠️ View Only Exceptions</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'fm')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'fm')">Next ▶</button>
      </div>`;

const newFmNav = `<div class="nav-btn-group no-print">
        <button class="nav-action-btn btn-print-modal" onclick="printCurrentModal('fm')" title="Print this employee monthly attendance sheet">🖨️ Print Timesheet</button>
        <button class="nav-action-btn" id="btnSwitchToEx" onclick="switchToExFromFullMonth()">⚠️ View Only Exceptions</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'fm')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'fm')">Next ▶</button>
      </div>`;

html = html.replace(oldFmNav, newFmNav);

// 5. Add Print CSS and Signature Block
const printStyles = `
  /* ── PRINT BUTTON STYLES ── */
  .btn-print-main {
    background: #ffffff;
    color: #0f172a;
    border: none;
    border-radius: 10px;
    padding: 10px 18px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    transition: all 0.2s ease;
  }
  .btn-print-main:hover {
    background: #f1f5f9;
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0,0,0,0.2);
  }

  .btn-print-table {
    background: #0f172a;
    color: white;
    border: none;
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    transition: background 0.15s ease;
  }
  .btn-print-table:hover { background: #1e293b; }

  .btn-print-modal {
    background: #0f172a !important;
    color: white !important;
    border: none !important;
  }
  .btn-print-modal:hover { background: #1e293b !important; }

  /* Formal Signatures on Print */
  .print-signatures {
    display: none;
    margin-top: 48px;
    padding-top: 24px;
    border-top: 1px solid #cbd5e1;
    justify-content: space-between;
  }
  .sig-block {
    text-align: center;
    width: 200px;
  }
  .sig-line {
    border-bottom: 1px solid #475569;
    margin-bottom: 6px;
    height: 40px;
  }
  .sig-title {
    font-size: 11px;
    font-weight: 700;
    color: #334155;
    text-transform: uppercase;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     PRINT MEDIA QUERY
     ═════════════════════════════════════════════════════════════════════════ */
  @media print {
    body {
      background: white !important;
      color: black !important;
      padding: 0 !important;
      margin: 12mm 15mm !important;
      font-size: 11px !important;
    }
    .no-print, .interactive-hint-bar, .modal-close-btn, .modal-tabs, .nav-btn-group, .search-input {
      display: none !important;
    }
    .header {
      background: none !important;
      color: black !important;
      padding: 0 0 16px 0 !important;
      border-bottom: 2px solid #0f172a !important;
      box-shadow: none !important;
      margin-bottom: 16px !important;
    }
    .header h1 { font-size: 22px !important; color: #0f172a !important; }
    .header p { color: #475569 !important; font-size: 11px !important; }
    .header-badge {
      border: 1px solid #cbd5e1 !important;
      background: #f8fafc !important;
      padding: 8px 14px !important;
    }
    .header-badge .month { color: #0f172a !important; font-size: 16px !important; }
    .header-badge .meta { color: #475569 !important; font-size: 10px !important; }
    .leave-policy-banner {
      background: #fafaf9 !important;
      border: 1px solid #d6d3d1 !important;
      color: #44403c !important;
      padding: 8px 12px !important;
      font-size: 10px !important;
      margin-bottom: 16px !important;
    }
    .policy-bar {
      border: 1px solid #e2e8f0 !important;
      padding: 8px 12px !important;
      font-size: 10px !important;
      margin-bottom: 16px !important;
    }
    .kpi-grid {
      grid-template-columns: repeat(6, 1fr) !important;
      gap: 8px !important;
      margin-bottom: 16px !important;
    }
    .kpi-card {
      padding: 10px 12px !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
    }
    .kpi-card .val { font-size: 18px !important; }
    .kpi-card .title { font-size: 9px !important; }
    .kpi-card .sub { display: none !important; }

    .table-card {
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
      margin-bottom: 20px !important;
      page-break-inside: avoid;
    }
    .table-header-title {
      background: #f8fafc !important;
      padding: 10px 14px !important;
    }
    .table-header-title h2 { font-size: 13px !important; }
    table { font-size: 10px !important; }
    thead th {
      background: #f1f5f9 !important;
      color: black !important;
      padding: 6px 8px !important;
      font-size: 9px !important;
    }
    tbody td {
      padding: 6px 8px !important;
      border-bottom: 1px solid #e2e8f0 !important;
    }
    tfoot td {
      background: #f8fafc !important;
      padding: 8px 8px !important;
      font-size: 10px !important;
    }
    .btn-emp-number {
      border: none !important;
      background: none !important;
      padding: 0 !important;
      font-weight: 700 !important;
      font-size: 10px !important;
    }
    .btn-emp-name {
      border: none !important;
      background: none !important;
      padding: 0 !important;
      font-weight: 700 !important;
      font-size: 10px !important;
    }
    .tag {
      padding: 1px 4px !important;
      font-size: 9px !important;
      border: 1px solid #cbd5e1 !important;
      background: none !important;
      color: black !important;
    }
    .print-signatures { display: flex !important; }

    /* When printing only modal content */
    body.print-modal-mode .container {
      display: none !important;
    }
    body.print-modal-mode .modal-overlay.active {
      display: block !important;
      position: static !important;
      background: none !important;
      backdrop-filter: none !important;
      padding: 0 !important;
    }
    body.print-modal-mode .modal-container {
      max-width: 100% !important;
      max-height: none !important;
      box-shadow: none !important;
      border: 1px solid #0f172a !important;
      border-radius: 0 !important;
    }
    body.print-modal-mode .modal-header {
      background: none !important;
      color: black !important;
      border-bottom: 2px solid #0f172a !important;
      padding: 12px 16px !important;
    }
    body.print-modal-mode .modal-header h3 { font-size: 18px !important; color: #0f172a !important; }
    body.print-modal-mode .modal-header p { color: #475569 !important; font-size: 11px !important; }
    body.print-modal-mode .modal-kpi-bar {
      background: #f8fafc !important;
      border-bottom: 1px solid #cbd5e1 !important;
      padding: 8px 16px !important;
    }
    body.print-modal-mode .modal-kpi-item {
      padding: 4px 8px !important;
      border: 1px solid #cbd5e1 !important;
    }
    body.print-modal-mode .modal-body {
      max-height: none !important;
      overflow: visible !important;
      padding: 12px 16px !important;
    }
    body.print-modal-mode .print-signatures { display: flex !important; }
  }
`;

html = html.replace('</style>', `${printStyles}\n</style>`);

// 6. Add Signature Block to HTML
const signatureHtml = `
  <!-- Formal Signature Lines for Printing -->
  <div class="print-signatures">
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Prepared By (HR)</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Verified By (Accounts)</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Approved By (Management)</div>
    </div>
  </div>
`;

// Insert signature block before </div> container and inside modals
html = html.replace('<!-- MODAL 1: EXCEPTIONS MODAL -->', `${signatureHtml}\n\n<!-- MODAL 1: EXCEPTIONS MODAL -->`);

const modalSigHtml = `
      <div class="print-signatures">
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Employee Signature</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">HR Verification</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Department Head</div></div>
      </div>
    </div>
  </div>
</div>`;

html = html.replace(/<\/div>\s+<\/div>\s+<\/div>\s+<!-- MODAL 2:/, `${modalSigHtml}\n\n<!-- MODAL 2:`);
html = html.replace(/<\/div>\s+<\/div>\s+<\/div>\s+<script>/, `${modalSigHtml}\n\n<script>`);

// 7. Add Print JavaScript helper functions
const printJs = `
  // Print functions
  function printMainReport() {
    document.body.classList.remove('print-modal-mode');
    window.print();
  }

  function printCurrentModal(type) {
    document.body.classList.add('print-modal-mode');
    window.print();
  }

  window.addEventListener('afterprint', function() {
    document.body.classList.remove('print-modal-mode');
  });
`;

html = html.replace('const EMPLOYEES_DATA =', `${printJs}\n  const EMPLOYEES_DATA =`);

fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Successfully injected Print buttons, Print CSS, and Signatures into Attendance_Report_October_2026.html');

