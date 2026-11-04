const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function searchRateSchedule(filePath, label, keywords) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const result = await p.getText({});
  
  console.log(`\n=== ${label} (${result.total} pages) ===`);
  
  const foundPages = [];
  for (const page of result.pages) {
    const text = page.text || '';
    const hasKeyword = keywords.some(kw => text.toLowerCase().includes(kw.toLowerCase()));
    if (hasKeyword) {
      foundPages.push({ page: page.num || page.pageNumber, text: text.substring(0, 2000) });
    }
  }
  
  console.log(`Found ${foundPages.length} relevant pages`);
  foundPages.slice(0, 15).forEach(pg => {
    console.log(`\n--- Page ${pg.page} ---`);
    console.log(pg.text);
  });
}

const keywords = [
  'false ceiling', 'false sealing', 'gypsum', 'ceiling board',
  'wall panel', 'wooden floor', 'sofa', 'roller blind', 
  'LED light', 'spot light', 'profile light', 'paint', 'luxury paint',
  'reception table', 'cabinet', 'interior', 'decoration',
  'false ceiling', 'Armstrong', 'PVC ceiling'
];

(async () => {
  try {
    await searchRateSchedule(
      'd:/OneDrive/Desktop/Claude AI/BOQ/LGED Rate Schedule.pdf',
      'LGED Rate Schedule',
      keywords
    );
  } catch(e) {
    console.log('LGED Error:', e.message);
  }
  
  try {
    await searchRateSchedule(
      'd:/OneDrive/Desktop/Claude AI/BOQ/PWD Rate Schedule.pdf',
      'PWD Rate Schedule',
      keywords
    );
  } catch(e) {
    console.log('PWD Error:', e.message);
  }
})();
