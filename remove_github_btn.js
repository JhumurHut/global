const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// 1. Remove GitHub button from the header action buttons
const oldBtnRegex = /<a href="https:\/\/github\.com\/ditstudiofinance\/Attendence"[^>]*>[\s\S]*?<\/a>\s*/g;
html = html.replace(oldBtnRegex, '');

// 2. Clean up footer bar to remove the GitHub repository link
const oldFooterRegex = /<!-- Footer with GitHub Reference -->[\s\S]*?<\/div>\s*<\/div>/;
const newFooter = `<div class="footer-bar no-print">
    <div><strong>DIT Studio Finance & Operations</strong> — Monthly Attendance Analytics (October 2026)</div>
    <div style="margin-top:6px;">
      Standard Hours: 9:30 | Check-In: 10:00 AM | Check-Out: 7:30 PM &nbsp;|&nbsp;
      Spreadsheet: <a href="Attendance_Report_October_2026.xlsx" download>Attendance_Report_October_2026.xlsx</a>
    </div>
  </div>`;

if (oldFooterRegex.test(html)) {
  html = html.replace(oldFooterRegex, newFooter);
}

// 3. Remove .btn-github CSS rules
html = html.replace(/\.btn-github\s*\{[\s\S]*?\}\s*\.btn-github:hover\s*\{[\s\S]*?\}/, '');

// Write to both index.html and Attendance_Report_October_2026.html
fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Successfully removed GitHub button from both index.html and Attendance_Report_October_2026.html');

