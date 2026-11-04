const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function extractSpecificSection(filePath, label, sectionKeywords, maxPages = 20) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const result = await p.getText({});
  
  let collecting = false;
  let collectedPages = [];
  
  for (const pg of result.pages) {
    const text = (pg.text || '').toLowerCase();
    const startMatch = sectionKeywords.start.some(kw => text.includes(kw.toLowerCase()));
    const stopMatch = sectionKeywords.stop && sectionKeywords.stop.some(kw => text.includes(kw.toLowerCase()));
    
    if (startMatch) collecting = true;
    if (collecting) {
      collectedPages.push(pg);
      if (collectedPages.length >= maxPages) break;
    }
    if (stopMatch && collecting && collectedPages.length > 2) break;
  }
  
  console.log(`\n=== ${label} (${collectedPages.length} pages found) ===`);
  collectedPages.forEach(pg => {
    if (pg.text && pg.text.trim()) {
      console.log(`\n--- Page ${pg.num} ---`);
      console.log(pg.text);
    }
  });
}

(async () => {
  const lgedFile = 'd:/OneDrive/Desktop/Claude AI/BOQ/LGED Rate Schedule.pdf';
  
  // Section 5.17: False Ceiling, Wall Paneling & Acoustic Items
  await extractSpecificSection(lgedFile, 'LGED - False Ceiling & Wall Paneling (5.17)', {
    start: ['5.17', 'false ceiling', 'wall panel'],
    stop: ['5.18', 'collapsible gate']
  }, 15);
  
  // Section 5.16: Painting
  await extractSpecificSection(lgedFile, 'LGED - Painting (5.16)', {
    start: ['5.16', 'painting and polishing'],
    stop: ['5.17', 'false ceiling']
  }, 10);
  
  // Chapter 11: Furniture and Fixtures
  await extractSpecificSection(lgedFile, 'LGED - Furniture & Fixtures (Chapter 11)', {
    start: ['chapter - 11', '11.00 furniture', '11.01'],
    stop: ['chapter - 12', '12.00']
  }, 25);
  
  // Chapter 8: Electrical Works
  await extractSpecificSection(lgedFile, 'LGED - Electrical Works (Chapter 8)', {
    start: ['chapter - 8', '8.00 electrical', '8.01'],
    stop: ['chapter - 9', '9.00']
  }, 35);
})();
