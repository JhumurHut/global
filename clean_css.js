const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf8');

// Remove leftover print styles mentioning those banners
html = html.replace('.no-print, .interactive-hint-bar,', '.no-print,');
html = html.replace(/\.leave-policy-banner\s*\{[\s\S]*?margin-bottom:\s*16px\s*!important;\s*\}/, '');

fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Cleaned leftover CSS rules');

