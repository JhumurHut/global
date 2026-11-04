const pdfParse = require('pdf-parse');
const fs = require('fs');

async function readPDF(filePath, label) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer, { max: 10 }); // first 10 pages
    console.log('\n=== ' + label + ' (first 10 pages) ===');
    console.log('Total pages:', data.numpages);
    console.log(data.text.substring(0, 8000));
  } catch(e) {
    console.log('Error reading ' + label + ':', e.message);
  }
}

(async () => {
  await readPDF('d:/OneDrive/Desktop/Claude AI/BOQ/LGED Rate Schedule.pdf', 'LGED Rate Schedule');
  await readPDF('d:/OneDrive/Desktop/Claude AI/BOQ/PWD Rate Schedule.pdf', 'PWD Rate Schedule');
})();
