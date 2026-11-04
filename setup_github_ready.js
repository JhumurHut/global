const fs = require('fs');

let html = fs.readFileSync('Attendance_Report_October_2026.html', 'utf8');

// 1. Add Open Graph, viewport, and GitHub metadata to <head>
const metaTags = `
  <meta property="og:title" content="DIT Studio — Attendance Report October 2026">
  <meta property="og:description" content="Official October 2026 Monthly Attendance & Punctuality Dashboard with Interactive Employee Drill-Downs and Leave Hours Reconciliation.">
  <meta property="og:type" content="website">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📋</text></svg>">
  <!-- SheetJS for GitHub Pages dynamic Excel reading & export -->
  <script src="https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js"></script>`;

html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0">', `<meta name="viewport" content="width=device-width, initial-scale=1.0">\n${metaTags}`);

// 2. Add GitHub Action Buttons in Header
const oldHeaderRight = `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:12px;">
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

const newHeaderRight = `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:10px;">
      <div class="header-badge">
        <div class="month">October 2026</div>
        <div class="meta">26 Working Days (Sat–Thu)</div>
        <div class="meta">13 Non-Admin Staff</div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;" class="no-print">
        <a href="Attendance_Report_October_2026.xlsx" download="Attendance_Report_October_2026.xlsx" class="btn-header-action btn-excel" title="Download Excel Spreadsheet (.xlsx)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          Download Excel (.xlsx)
        </a>
        <a href="https://github.com/ditstudiofinance/Attendence" target="_blank" rel="noopener noreferrer" class="btn-header-action btn-github" title="View Repository on GitHub">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
          GitHub Repo
        </a>
        <button class="btn-header-action btn-print" onclick="printMainReport()" title="Print full report or save as PDF">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><path d="M6 14h12v8H6z"></path></svg>
          🖨️ Print Report
        </button>
      </div>
    </div>`;

html = html.replace(oldHeaderRight, newHeaderRight);

// 3. Add styling for GitHub buttons
const githubStyles = `
  /* ── GITHUB & ACTION BUTTONS ── */
  .btn-header-action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    border: none;
    transition: all 0.2s ease;
    white-space: nowrap;
  }
  .btn-excel {
    background: #059669;
    color: white;
    box-shadow: 0 2px 6px rgba(5, 150, 105, 0.3);
  }
  .btn-excel:hover {
    background: #047857;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(5, 150, 105, 0.4);
  }
  .btn-github {
    background: #24292f;
    color: white;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  }
  .btn-github:hover {
    background: #1b1f23;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35);
  }
  .btn-print {
    background: white;
    color: #0f172a;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  }
  .btn-print:hover {
    background: #f1f5f9;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
  }

  /* Footer bar with GitHub repository link */
  .footer-bar {
    text-align: center;
    padding: 32px 0 16px;
    color: var(--text-muted);
    font-size: 12px;
    border-top: 1px solid var(--border);
    margin-top: 40px;
  }
  .footer-bar a {
    color: var(--accent);
    text-decoration: none;
    font-weight: 600;
  }
  .footer-bar a:hover { text-decoration: underline; }
`;

html = html.replace('/* ── PRINT BUTTON STYLES ── */', `${githubStyles}\n  /* ── PRINT BUTTON STYLES ── */`);

// 4. Add Footer Bar before </body>
const footerHtml = `
  <!-- Footer with GitHub Reference -->
  <div class="footer-bar no-print">
    <div><strong>DIT Studio Finance & Operations</strong> — Monthly Attendance Analytics (October 2026)</div>
    <div style="margin-top:6px;">
      Repository: <a href="https://github.com/ditstudiofinance/Attendence" target="_blank" rel="noopener noreferrer">github.com/ditstudiofinance/Attendence</a> &nbsp;|&nbsp;
      Spreadsheet: <a href="Attendance_Report_October_2026.xlsx" download>Attendance_Report_October_2026.xlsx</a>
    </div>
  </div>
`;

html = html.replace('</body>', `${footerHtml}\n</body>`);

// Write to Attendance_Report_October_2026.html
fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Updated Attendance_Report_October_2026.html for GitHub!');

// Also write index.html for direct GitHub Pages deployment
// In GitHub repositories, index.html is the default page loaded when opening the site
fs.writeFileSync('index.html', html, 'utf8');
console.log('✓ Created index.html for GitHub Pages root deployment!');

