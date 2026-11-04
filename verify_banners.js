const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// Check if divs exist
const hasLeaveDiv = html.includes('leave-policy-banner');
const hasHintDiv = html.includes('interactive-hint-bar');

console.log('leave-policy-banner exists:', hasLeaveDiv);
console.log('interactive-hint-bar exists:', hasHintDiv);

// Let's strip any remaining markup or CSS for those two banners cleanly
html = html.replace(/\/\* Leave Policy Highlight Banner \*\/[\s\S]*?\.leave-policy-badge\s*\{[\s\S]*?\}/g, '');
html = html.replace(/\/\* Interactive Instructions Banner \*\/[\s\S]*?\.hint-name\s*\{[\s\S]*?\}/g, '');

// Also ensure any leftover HTML markup for them is removed
html = html.replace(/<div class="leave-policy-banner"[\s\S]*?<\/div>/g, '');
html = html.replace(/<div class="interactive-hint-bar"[\s\S]*?<\/div>\s*<\/div>/g, '');

fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');

// Recheck
const updated = fs.readFileSync('index.html', 'utf8');
console.log('After clean:');
console.log('leave-policy-banner exists:', updated.includes('leave-policy-banner'));
console.log('interactive-hint-bar exists:', updated.includes('interactive-hint-bar'));
console.log('logo-capsule exists:', updated.includes('logo-capsule'));

