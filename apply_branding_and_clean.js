const fs = require('fs');

const logoBase64 = fs.readFileSync('DIT_logo with TM.png').toString('base64');
let html = fs.readFileSync('index.html', 'utf8');

// 1. Remove the marked area:
// Remove .leave-policy-banner
html = html.replace(/<!-- Leave Credit Policy Highlight -->\s*<div class="leave-policy-banner">[\s\S]*?<\/div>\s*/, '');
// If without comment
html = html.replace(/<div class="leave-policy-banner">[\s\S]*?<\/div>\s*/, '');

// Remove .interactive-hint-bar
html = html.replace(/<!-- Interactive Instruction Banner -->\s*<div class="interactive-hint-bar">[\s\S]*?<\/div>\s*/, '');
// If without comment
html = html.replace(/<div class="interactive-hint-bar">[\s\S]*?<\/div>\s*/, '');

// 2. Update Header with DIT Logo and Executive Branding
const oldHeaderLeft = `<div class="header">
    <div>
      <h1>Attendance & Punctuality Dashboard</h1>
      <p>October 2026 Consolidated Analysis across Physical Biometrics, Virtual App, and Leave Records. Excludes Admin staff.</p>
    </div>`;

const newHeaderLeft = `<div class="header">
    <div class="header-brand-wrap">
      <div class="logo-capsule">
        <img src="data:image/png;base64,${logoBase64}" alt="DIT™ Logo">
      </div>
      <div class="header-titles">
        <div class="brand-tag">DESIGN IDEAS &amp; TECHNOLOGY (DIT™) &bull; OPERATIONS &amp; FINANCE</div>
        <h1>Attendance &amp; Punctuality Dashboard</h1>
        <p>October 2026 Consolidated Analysis across Physical Biometrics, Virtual App, and Leave Records. Non-Admin Staff.</p>
      </div>
    </div>`;

html = html.replace(oldHeaderLeft, newHeaderLeft);

// 3. Add Branding CSS
const brandingStyles = `
  /* ── BRANDING & LOGO STYLES ── */
  .header-brand-wrap {
    display: flex;
    align-items: center;
    gap: 18px;
    flex-wrap: wrap;
  }
  .logo-capsule {
    background: #ffffff;
    padding: 8px 16px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
    border: 1px solid rgba(255, 255, 255, 0.4);
    flex-shrink: 0;
  }
  .logo-capsule img {
    height: 42px;
    width: auto;
    display: block;
    object-fit: contain;
  }
  .header-titles h1 {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.5px;
    margin-bottom: 4px;
    line-height: 1.2;
  }
  .header-titles p {
    color: #93c5fd;
    font-size: 13px;
    max-width: 650px;
    line-height: 1.4;
  }
  .brand-tag {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.8px;
    color: #60a5fa;
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  /* Modals Header Branding */
  .modal-brand-badge {
    display: inline-block;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.5px;
    color: #93c5fd;
    text-transform: uppercase;
    margin-bottom: 2px;
  }
`;

html = html.replace('/* ── GITHUB & ACTION BUTTONS ── */', `${brandingStyles}\n  /* ── GITHUB & ACTION BUTTONS ── */`);

// 4. Update Print Header to include logo
const oldPrintHeader = `.header {
      background: none !important;
      color: black !important;
      padding: 0 0 16px 0 !important;
      border-bottom: 2px solid #0f172a !important;
      box-shadow: none !important;
      margin-bottom: 16px !important;
    }`;

const newPrintHeader = `.header {
      background: none !important;
      color: black !important;
      padding: 0 0 16px 0 !important;
      border-bottom: 2px solid #0f172a !important;
      box-shadow: none !important;
      margin-bottom: 16px !important;
    }
    .logo-capsule {
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
      padding: 4px 10px !important;
    }
    .logo-capsule img {
      height: 32px !important;
    }
    .brand-tag { color: #475569 !important; font-size: 9px !important; }`;

html = html.replace(oldPrintHeader, newPrintHeader);

// Write to index.html and Attendance_Report_October_2026.html
fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Successfully removed marked banners and injected DIT™ branding logo into index.html and Attendance_Report_October_2026.html');

