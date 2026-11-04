const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function searchSpecific(filePath, label, keywords) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const p = new PDFParse({ data, verbosity: 0 });
  const result = await p.getText({});
  
  console.log(`\n=== ${label} (${result.total} pages) ===`);
  
  const foundPages = [];
  for (const page of result.pages) {
    const text = (page.text || '').toLowerCase();
    const hasKeyword = keywords.some(kw => text.includes(kw.toLowerCase()));
    if (hasKeyword) {
      const fullText = page.text || '';
      foundPages.push({ page: page.num || page.pageNumber, text: fullText });
    }
  }
  
  console.log(`Found ${foundPages.length} relevant pages`);
  foundPages.slice(0, 20).forEach(pg => {
    console.log(`\n--- Page ${pg.page} ---`);
    // Extract lines with numbers that look like rates
    const lines = pg.text.split('\n').filter(l => l.trim());
    lines.forEach(l => console.log(l));
  });
}

const interiorKeywords = [
  'false ceiling', 'gypsum board', 'pvc ceiling', 'armstrong',
  'wall panel', 'wooden floor', 'hardwood floor', 'vinyl floor',
  'roller blind', 'venetian blind', 'window blind',
  'spot light', 'led light', 'profile light', 'LED',
  'interior', 'decoration', 'furnishing',
  'paint', 'emulsion', 'distemper', 'oil bound',
  'enamel paint', 'plastic paint',
  'sofa', 'chair', 'table', 'furniture',
  'partition', 'modular', 'workstation'
];

(async () => {
  try {
    await searchSpecific(
      'd:/OneDrive/Desktop/Claude AI/BOQ/PWD Rate Schedule.pdf',
      'PWD Rate Schedule',
      interiorKeywords
    );
  } catch(e) {
    console.log('PWD Error:', e.message);
  }
})();
