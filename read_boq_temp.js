const XLSX = require('xlsx');

const wb = XLSX.readFile('d:/OneDrive/Desktop/Claude AI/BOQ/BOQ For Munsigang DC Office.xlsx');
console.log('Sheets:', wb.SheetNames);

wb.SheetNames.forEach(name => {
  console.log('\n=== SHEET:', name, '===');
  const ws = wb.Sheets[name];
  const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  data.forEach((row, i) => {
    console.log('Row ' + (i+1) + ':', JSON.stringify(row));
  });
});
