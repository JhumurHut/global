const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function extractPageRange(filePath, label, startPage, endPage) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const pages = [];
  for (let i = startPage; i <= endPage; i++) pages.push(i);
  const result = await p.getText({ partial: pages });
  
  console.log(`\n=== ${label} Pages ${startPage}-${endPage} ===`);
  result.pages.forEach(pg => {
    if (pg.text && pg.text.trim()) {
      console.log(`\n--- Page ${pg.num} ---`);
      console.log(pg.text);
    }
  });
}

(async () => {
  const lgedFile = 'd:/OneDrive/Desktop/Claude AI/BOQ/LGED Rate Schedule.pdf';
  const pwdFile = 'd:/OneDrive/Desktop/Claude AI/BOQ/PWD Rate Schedule.pdf';
  
  // LGED Chapter 5.17: False Ceiling, Wall Paneling & Acoustic - pages around 228
  await extractPageRange(lgedFile, 'LGED - False Ceiling & Wall Panel', 240, 260);
})();
