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
  
  // LGED Chapter 5.17: False Ceiling, Wall Paneling & Acoustic - TOC says page 228 in doc
  // PDF page = doc page + some offset. Let's try around pages 228-245
  console.log('=== EXTRACTING LGED FALSE CEILING & WALL PANEL SECTION ===');
  await extractPageRange(lgedFile, 'LGED False Ceiling & Panel', 228, 245);
  
  console.log('\n=== EXTRACTING LGED PAINTING SECTION (5.16, p222) ===');
  await extractPageRange(lgedFile, 'LGED Painting', 222, 228);
  
  console.log('\n=== EXTRACTING LGED FURNITURE & FIXTURES (Chapter 11, p394) ===');
  await extractPageRange(lgedFile, 'LGED Furniture', 394, 415);
  
  console.log('\n=== EXTRACTING LGED ELECTRICAL (Chapter 8, p343) ===');
  await extractPageRange(lgedFile, 'LGED Electrical', 343, 360);
})();
