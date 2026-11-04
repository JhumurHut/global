const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function extractPages(filePath, label, pageNums) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const result = await p.getText({ partial: pageNums });
  
  console.log(`\n=== ${label} - Selected Pages ===`);
  result.pages.forEach(pg => {
    if (pg.text && pg.text.trim()) {
      console.log(`\n--- Page ${pg.num} ---`);
      console.log(pg.text);
    }
  });
}

async function findChapters(filePath, label) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const result = await p.getText({ first: 15 });
  
  console.log(`\n=== ${label} - Table of Contents ===`);
  result.pages.forEach(pg => {
    const text = pg.text || '';
    if (text.includes('Chapter') || text.includes('CHAPTER') || text.includes('Contents') || text.includes('CONTENTS') || text.includes('index') || text.includes('INDEX') || text.includes('Annexure') || text.includes('Paint') || text.includes('Interior') || text.includes('Ceiling') || text.includes('Woodwork') || text.includes('Finishing')) {
      console.log(`\n--- Page ${pg.num} ---`);
      console.log(text);
    }
  });
}

(async () => {
  // Get PWD table of contents - it's a large document, find chapters about finishing
  await findChapters('d:/OneDrive/Desktop/Claude AI/BOQ/PWD Rate Schedule.pdf', 'PWD');
  await findChapters('d:/OneDrive/Desktop/Claude AI/BOQ/LGED Rate Schedule.pdf', 'LGED');
})();
