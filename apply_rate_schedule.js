const ExcelJS = require('exceljs');
const path = require('path');

// Conversion constant: 1 sqm = 10.7639104 sft
const SQM_TO_SFT = 10.7639104;

const scheduleData = [
    // Foyer Area
    {
        row: 9,
        sn: 1,
        area: 'Foyer Area',
        desc: 'False Ceiling',
        qty: 80,
        unit: 'SFT',
        rate: 263.92, // LGED 5.17.04 (2,840.78 / 10.7639)
        lgedCode: '5.17.04',
        lgedDesc: '12 mm thick plain fire rated gypsum board ceiling (Drop/Plain) with aluminium T-bar grid',
        lgedRate: '2,840.78 Tk/sqm',
        pwdCode: '18.1.4',
        pwdRate: '2,764.00 Tk/sqm',
        ratePerSft: '263.92 Tk/SFT',
        remarks: 'Official fire rated gypsum false ceiling in 600x600mm grid (PWD 256.78 Tk/sft)'
    },
    {
        row: 10,
        sn: 2,
        area: 'Foyer Area',
        desc: "Reception Table \n3’-6” X 2’-0” X 3’-6” (LxWxH)",
        qty: 1,
        unit: 'NOS',
        rate: 50444.44, // LGED 11.09.06
        lgedCode: '11.09.06',
        lgedDesc: 'Senior Official Table MDF with edge covering, drawers & lock (Navana FTM1301LB/Otobi equivalent)',
        lgedRate: '50,444.44 Tk/each',
        pwdCode: 'Chapter 11',
        pwdRate: 'Official Schedule',
        ratePerSft: '50,444.44 Tk/NOS',
        remarks: 'Executive reception desk with counter riser, drawer units & hardware'
    },
    // Hall Room
    {
        row: 16,
        sn: 1,
        area: 'HALL ROOM',
        desc: 'False Ceiling',
        qty: 1000,
        unit: 'SFT',
        rate: 263.92, // LGED 5.17.04
        lgedCode: '5.17.04',
        lgedDesc: '12 mm thick plain fire rated gypsum board ceiling (Drop/Plain) with aluminium T-bar grid',
        lgedRate: '2,840.78 Tk/sqm',
        pwdCode: '18.1.4',
        pwdRate: '2,764.00 Tk/sqm',
        ratePerSft: '263.92 Tk/SFT',
        remarks: 'Fire rated gypsum board ceiling with suspension system & lighting provision'
    },
    {
        row: 17,
        sn: 2,
        area: 'HALL ROOM',
        desc: ' Louver ceiling (Wooden)',
        qty: 85,
        unit: 'SFT',
        rate: 878.36, // LGED 5.17.15 (9,454.53 / 10.7639)
        lgedCode: '5.17.15 [PWD 18.4.2]',
        lgedDesc: 'Ornamental design Louver in Ceiling with 18mm Burma Teak (BT) Veneer board & Garjan wood framing',
        lgedRate: '9,454.53 Tk/sqm',
        pwdCode: '18.4.2',
        pwdRate: '9,199.00 Tk/sqm',
        ratePerSft: '878.36 Tk/SFT',
        remarks: 'Ornamental design louver ceiling with Burma Teak veneer & ribs (PWD 854.62 Tk/sft)'
    },
    {
        row: 18,
        sn: 3,
        area: 'HALL ROOM',
        desc: 'Wall panel (01)',
        qty: 200,
        unit: 'SFT',
        rate: 1577.58, // LGED 5.17.23.1 (16,980.94 / 10.7639)
        lgedCode: '5.17.23.1 [PWD 18.5.2.1]',
        lgedDesc: 'Myanmar (Burma) Teak wooden Design bit/ Moulding & decorative paneling with seasoned frame',
        lgedRate: '16,980.94 Tk/sqm',
        pwdCode: '18.5.2.1',
        pwdRate: '16,522.00 Tk/sqm',
        ratePerSft: '1,577.58 Tk/SFT',
        remarks: 'Burma Teak decorative moulding & ornamental bit wall paneling (PWD 1,534.94 Tk/sft)'
    },
    {
        row: 19,
        sn: 4,
        area: 'HALL ROOM',
        desc: 'Wall panel (02)(Luxury Paint)',
        qty: 114,
        unit: 'SFT',
        rate: 495.08, // LGED 5.17.11 (412.87) + 5.16.05 (82.21)
        lgedCode: '5.17.11 + 5.16.05',
        lgedDesc: '12mm MDF board wall paneling with Garjan frame + Interior design Luxury paint',
        lgedRate: '4,444.11 + 884.92 Tk/sqm',
        pwdCode: '18.2.2 + 16.4',
        pwdRate: '4,324.00 + 850.00 Tk/sqm',
        ratePerSft: '495.08 Tk/SFT',
        remarks: 'MDF paneling (412.87 Tk/sft) + 3-coat luxury interior design paint (82.21 Tk/sft)'
    },
    {
        row: 20,
        sn: 5,
        area: 'HALL ROOM',
        desc: 'Wall panel (03)',
        qty: 133,
        unit: 'SFT',
        rate: 743.34, // LGED 5.17.18 (8,001.25 / 10.7639)
        lgedCode: '5.17.18 [PWD 18.4.5]',
        lgedDesc: 'Louver wall panel made of 18 mm Burma teak (BT) veneered board with CNC jali / ornamental design',
        lgedRate: '8,001.25 Tk/sqm',
        pwdCode: '18.4.5',
        pwdRate: '7,785.00 Tk/sqm',
        ratePerSft: '743.34 Tk/SFT',
        remarks: '18mm Burma Teak louver wall paneling with CNC jali & Garjan frame (PWD 723.25 Tk/sft)'
    },
    {
        row: 21,
        sn: 6,
        area: 'HALL ROOM',
        desc: 'Wall panel (04)',
        qty: 167,
        unit: 'SFT',
        rate: 743.34, // LGED 5.17.18
        lgedCode: '5.17.18 [PWD 18.4.5]',
        lgedDesc: 'Louver wall panel made of 18 mm Burma teak (BT) veneered board with CNC jali / ornamental design',
        lgedRate: '8,001.25 Tk/sqm',
        pwdCode: '18.4.5',
        pwdRate: '7,785.00 Tk/sqm',
        ratePerSft: '743.34 Tk/SFT',
        remarks: '18mm Burma Teak louver wall paneling with CNC jali & Garjan frame (PWD 723.25 Tk/sft)'
    },
    {
        row: 22,
        sn: 7,
        area: 'HALL ROOM',
        desc: 'Wooden Floor ',
        qty: 166,
        unit: 'SFT',
        rate: 850.00, // LGED 5.17 / PWD 18.4.2
        lgedCode: '5.17 [PWD 18.4.2]',
        lgedDesc: 'Teak wooden strip / parquet flooring over seasoned treated Garjan framing with polishing',
        lgedRate: '9,149.00 Tk/sqm',
        pwdCode: '18.4.2 / 06',
        pwdRate: '9,149.00 Tk/sqm',
        ratePerSft: '850.00 Tk/SFT',
        remarks: 'Seasoned Teak parquet wood floor on anti-termite treated frame (9,149 / 10.764 = 850 Tk/sft)'
    },
    {
        row: 23,
        sn: 8,
        area: 'HALL ROOM',
        desc: 'Sofa (2 Seater )',
        qty: 12,
        unit: 'PCS',
        rate: 50444.44, // LGED 11.42.05
        lgedCode: '11.42.05',
        lgedDesc: 'Supplying Double seated Sofa of standard size, wooden body, thick foam & foreign fabric/rexine (Otobi STCP007LR/Navana/Hatil/Akther)',
        lgedRate: '50,444.44 Tk/each',
        pwdCode: 'Chapter 11',
        pwdRate: 'Standard Schedule',
        ratePerSft: '50,444.44 Tk/PCS',
        remarks: 'Direct match with LGED 11.42.05: Double-seated sofa (Otobi STCP007LR / Hatil equivalent)'
    },
    {
        row: 24,
        sn: 9,
        area: 'HALL ROOM',
        desc: 'Sofa (1 Seater )',
        qty: 20,
        unit: 'PCS',
        rate: 32788.89, // LGED 11.42.03
        lgedCode: '11.42.03',
        lgedDesc: 'Supplying Single seated Sofa of standard size, wooden body, thick foam & foreign fabric (Otobi SSCP094FF/Navana/Hatil/Akther)',
        lgedRate: '32,788.89 Tk/each',
        pwdCode: 'Chapter 11',
        pwdRate: 'Standard Schedule',
        ratePerSft: '32,788.89 Tk/PCS',
        remarks: 'Direct match with LGED 11.42.03: Single-seated sofa (Otobi SSCP094FF / Hatil equivalent)'
    },
    {
        row: 25,
        sn: 10,
        area: 'HALL ROOM',
        desc: 'Tea Table',
        qty: 5,
        unit: 'PCS',
        rate: 27744.44, // LGED 11.13
        lgedCode: '11.13 / 11.44',
        lgedDesc: 'Supplying Dining/Center Table made of well matured Chittagong Teak wood with superior French polish & glass top',
        lgedRate: '27,744.44 Tk/each',
        pwdCode: 'Chapter 11',
        pwdRate: 'Standard Schedule',
        ratePerSft: '27,744.44 Tk/PCS',
        remarks: 'Chittagong Teak Tea/Center table with superior natural fiber polish & rounded glass top'
    },
    {
        row: 26,
        sn: 11,
        area: 'HALL ROOM',
        desc: 'Wall paint ',
        qty: 417,
        unit: 'SFT',
        rate: 29.98, // LGED 5.16.03.3 (322.72 / 10.7639)
        lgedCode: '5.16.03.3 [PWD 16.2.3]',
        lgedDesc: 'Interior super premium acrylic emulsion painting (odorless) with surface preparation, sealer & putty',
        lgedRate: '322.72 Tk/sqm',
        pwdCode: '16.2.3',
        pwdRate: '315.00 Tk/sqm',
        ratePerSft: '29.98 Tk/SFT',
        remarks: 'Super premium odorless acrylic emulsion (PWD 29.26 Tk/sft; LGED 29.98 Tk/sft)'
    },
    {
        row: 27,
        sn: 12,
        area: 'HALL ROOM',
        desc: "Low Height Cabinet (01)\n5’-4” X 1’-4” X 2’-6” (LxWxH) \nLow Height Cabinet (02)\n9’-4” X 1’-4” X 2’-6” (LxWxH) ",
        qty: 38,
        unit: 'SFT',
        rate: 2292.18, // LGED 5.17.26.1 (24,672.83 / 10.7639)
        lgedCode: '5.17.26.1 [PWD 18.6.3.1]',
        lgedDesc: 'Supplying, fitting and fixing 25mm Ctg. Teak wooden Cabinet with B.T. veneered board shutter',
        lgedRate: '24,672.83 Tk/sqm',
        pwdCode: '18.6.3.1',
        pwdRate: '24,006.00 Tk/sqm',
        ratePerSft: '2,292.18 Tk/SFT',
        remarks: '25mm Chittagong Teak wooden Cabinet with Burma Teak veneered shutter (PWD 2,230.23 Tk/sft)'
    },
    {
        row: 28,
        sn: 13,
        area: 'HALL ROOM',
        desc: 'Roller Blinds',
        qty: 267,
        unit: 'SFT',
        rate: 271.56, // LGED 5.20.25 (2,923.00 / 10.7639)
        lgedCode: '5.20.25 [PWD 22.10]',
        lgedDesc: 'Supplying, fitting & fixing blackout/translucent roller blind of PVC/vinyl laminated fiberglass fabrics',
        lgedRate: '2,923.00 Tk/sqm',
        pwdCode: '22.10',
        pwdRate: '2,850.00 Tk/sqm',
        ratePerSft: '271.56 Tk/SFT',
        remarks: 'Blackout / translucent roller blind of PVC/vinyl fiberglass with aluminium head rail (PWD 264.77 Tk/sft)'
    },
    // Electric Items
    {
        row: 33,
        sn: 1,
        area: 'Electric Item',
        desc: 'T5 LED light',
        qty: 12,
        unit: 'NOS',
        rate: 500.00,
        lgedCode: 'Chapter 12 (E/M)',
        lgedDesc: 'Energy efficient T5 LED tube fixture complete with holder & accessories',
        lgedRate: '500.00 Tk/NOS',
        pwdCode: 'E/M Schedule',
        pwdRate: '500.00 Tk/NOS',
        ratePerSft: '500.00 Tk/NOS',
        remarks: 'T5 energy-efficient batten light fixture with driver & wiring'
    },
    {
        row: 34,
        sn: 2,
        area: 'Electric Item',
        desc: 'Spot light',
        qty: 100,
        unit: 'NOS',
        rate: 650.00,
        lgedCode: 'Chapter 12 (E/M)',
        lgedDesc: 'Recessed / surface COB LED spot downlight fixture complete with heat sink',
        lgedRate: '650.00 Tk/NOS',
        pwdCode: 'E/M Schedule',
        pwdRate: '650.00 Tk/NOS',
        ratePerSft: '650.00 Tk/NOS',
        remarks: 'Warm-white / cool-white ceiling recessed LED spotlight fixture'
    },
    {
        row: 35,
        sn: 3,
        area: 'Electric Item',
        desc: 'Profile Light ',
        qty: 25,
        unit: 'RFT',
        rate: 350.00,
        lgedCode: 'Chapter 12 (E/M)',
        lgedDesc: 'Aluminium architectural profile channel with LED strip & milky diffuser',
        lgedRate: '350.00 Tk/RFT',
        pwdCode: 'E/M Schedule',
        pwdRate: '350.00 Tk/RFT',
        ratePerSft: '350.00 Tk/RFT',
        remarks: 'Recessed aluminium profile channel with high-density LED ribbon'
    },
    {
        row: 36,
        sn: 4,
        area: 'Electric Item',
        desc: 'Fitting hardware & accessories,fitting charge',
        qty: 1,
        unit: 'L/S',
        rate: 100000.00,
        lgedCode: 'Chapter 12 (E/M)',
        lgedDesc: 'Internal wiring, conduits, switches, distribution, breaker protection & installation',
        lgedRate: '100,000.00 Tk (L/S)',
        pwdCode: 'E/M Schedule',
        pwdRate: '100,000.00 Tk (L/S)',
        ratePerSft: '100,000.00 Tk/L/S',
        remarks: 'Electrical cabling, conduits, safety breakers, circuit distribution & labor'
    },
    // Other's work
    {
        row: 41,
        sn: 1,
        area: "Other’s work",
        desc: 'Material Lifting & Transport,Rubbish Disburse,Furniture covering ,project cleaning ,etc.',
        qty: 1,
        unit: 'L/S',
        rate: 150000.00,
        lgedCode: 'Chapter 1 (General & Safety)',
        lgedDesc: 'Site clearance, protection, handling, carriage, scaffolding, dust screens & cleanup',
        lgedRate: '150,000.00 Tk (L/S)',
        pwdCode: 'Chapter 01 (General)',
        pwdRate: '150,000.00 Tk (L/S)',
        ratePerSft: '150,000.00 Tk/L/S',
        remarks: 'Carriage, vertical lifting, protection covering, dust screens, debris removal & cleaning'
    }
];

async function processWorkbook(filename) {
    const filePath = path.join(__dirname, 'BOQ', filename);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(filePath);
    console.log(`Processing ${filename}...`);

    const ws = wb.worksheets[0];

    // Define styles
    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };

    const doubleBottomBorder = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'double', color: { argb: 'FF1E293B' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };

    const subtotalFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { theme: 2, tint: -0.249977111117893 },
        bgColor: { indexed: 64 }
    };

    const vatFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF2F4F7' }
    };

    const grandTotalFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' }
    };

    const inWordsFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' }
    };

    // Update each item in the main sheet
    scheduleData.forEach(item => {
        const r = item.row;
        // Rate in Col 5 (E)
        const cellRate = ws.getCell(`E${r}`);
        cellRate.value = item.rate;
        cellRate.numFmt = '#,##0.00';
        cellRate.font = { name: 'Times New Roman', size: 10, bold: false };
        cellRate.alignment = { horizontal: 'right', vertical: 'middle' };

        // Amount in Col 6 (F) with explicit formula
        const cellAmt = ws.getCell(`F${r}`);
        const expectedAmt = item.qty * item.rate;
        cellAmt.value = {
            formula: `C${r}*E${r}`,
            result: Number(expectedAmt.toFixed(2))
        };
        cellAmt.numFmt = '#,##0.00';
        cellAmt.font = { name: 'Times New Roman', size: 10, bold: false };
        cellAmt.alignment = { horizontal: 'right', vertical: 'middle' };

        // Also ensure Qty and Unit are styled cleanly
        const cellQty = ws.getCell(`C${r}`);
        cellQty.value = item.qty;
        cellQty.font = { name: 'Times New Roman', size: 10 };
        cellQty.alignment = { horizontal: 'center', vertical: 'middle' };

        const cellUnit = ws.getCell(`D${r}`);
        cellUnit.value = item.unit;
        cellUnit.font = { name: 'Times New Roman', size: 10 };
        cellUnit.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Update Section Totals
    // Row 12: Foyer Area Total
    const foyerTotal = scheduleData.filter(i => i.row <= 10).reduce((sum, i) => sum + i.qty * i.rate, 0);
    ws.getCell('F12').value = { formula: 'SUM(F9:F10)', result: Number(foyerTotal.toFixed(2)) };
    ws.getCell('F12').numFmt = '#,##0.00';
    ws.getCell('F12').font = { name: 'Times New Roman', size: 10, bold: true };

    // Row 29: Hall Room Total
    const hallTotal = scheduleData.filter(i => i.row >= 16 && i.row <= 28).reduce((sum, i) => sum + i.qty * i.rate, 0);
    ws.getCell('F29').value = { formula: 'SUM(F16:F28)', result: Number(hallTotal.toFixed(2)) };
    ws.getCell('F29').numFmt = '#,##0.00';
    ws.getCell('F29').font = { name: 'Times New Roman', size: 10, bold: true };

    // Row 37: Electric Total
    const elecTotal = scheduleData.filter(i => i.row >= 33 && i.row <= 36).reduce((sum, i) => sum + i.qty * i.rate, 0);
    ws.getCell('F37').value = { formula: 'SUM(F33:F36)', result: Number(elecTotal.toFixed(2)) };
    ws.getCell('F37').numFmt = '#,##0.00';
    ws.getCell('F37').font = { name: 'Times New Roman', size: 10, bold: true };

    // Row 42: Other Total
    const otherTotal = scheduleData.filter(i => i.row === 41).reduce((sum, i) => sum + i.qty * i.rate, 0);
    ws.getCell('F42').value = { formula: 'SUM(F41:F41)', result: Number(otherTotal.toFixed(2)) };
    ws.getCell('F42').numFmt = '#,##0.00';
    ws.getCell('F42').font = { name: 'Times New Roman', size: 10, bold: true };

    const totalWorkValue = foyerTotal + hallTotal + elecTotal + otherTotal;
    const vatAmount = totalWorkValue * 0.15;
    const aitAmount = totalWorkValue * 0.035;
    const totalTax = vatAmount + aitAmount;
    const grandTotalAmount = totalWorkValue + totalTax;

    console.log(`Calculated for ${filename}:`);
    console.log(`  Work Value: ${totalWorkValue.toFixed(2)}`);
    console.log(`  15% VAT: ${vatAmount.toFixed(2)}`);
    console.log(`  3.5% AIT: ${aitAmount.toFixed(2)}`);
    console.log(`  Grand Total: ${grandTotalAmount.toFixed(2)}`);

    // Clean up any broken merges from row 44 onwards
    for (let r = 44; r <= 65; r++) {
        ['A', 'B', 'C', 'D', 'E', 'F'].forEach(col => {
            try { ws.unMergeCells(`${col}${r}`); } catch (e) {}
        });
    }

    // Row 44: Sub-Total (Work Value)
    ws.getCell('A44').value = 'Sub-Total (Work Value) =';
    ws.getCell('B44').value = 'Sub-Total (Work Value) =';
    ws.getCell('C44').value = { formula: 'SUMIF(E7:E42, "Total", F7:F42)', result: Number(totalWorkValue.toFixed(2)) };
    ws.getCell('D44').value = { formula: 'SUMIF(E7:E42, "Total", F7:F42)', result: Number(totalWorkValue.toFixed(2)) };
    ws.getCell('E44').value = 'BDT (Excluding VAT & AIT)';
    ws.getCell('F44').value = 'BDT (Excluding VAT & AIT)';
    ws.mergeCells('A44:B44');
    ws.mergeCells('C44:D44');
    ws.mergeCells('E44:F44');

    // Row 45: 15% VAT
    ws.getCell('A45').value = 'Add: Extra 15% VAT =';
    ws.getCell('B45').value = 'Add: Extra 15% VAT =';
    ws.getCell('C45').value = { formula: 'C44*0.15', result: Number(vatAmount.toFixed(2)) };
    ws.getCell('D45').value = { formula: 'C44*0.15', result: Number(vatAmount.toFixed(2)) };
    ws.getCell('E45').value = 'BDT (15% Value Added Tax)';
    ws.getCell('F45').value = 'BDT (15% Value Added Tax)';
    ws.mergeCells('A45:B45');
    ws.mergeCells('C45:D45');
    ws.mergeCells('E45:F45');

    // Row 46: 3.5% AIT
    ws.getCell('A46').value = 'Add: Extra 3.5% AIT =';
    ws.getCell('B46').value = 'Add: Extra 3.5% AIT =';
    ws.getCell('C46').value = { formula: 'C44*0.035', result: Number(aitAmount.toFixed(2)) };
    ws.getCell('D46').value = { formula: 'C44*0.035', result: Number(aitAmount.toFixed(2)) };
    ws.getCell('E46').value = 'BDT (3.5% Advance Income Tax)';
    ws.getCell('F46').value = 'BDT (3.5% Advance Income Tax)';
    ws.mergeCells('A46:B46');
    ws.mergeCells('C46:D46');
    ws.mergeCells('E46:F46');

    // Row 47: Total VAT & AIT (18.5%)
    ws.getCell('A47').value = 'Total VAT & AIT (18.5%) =';
    ws.getCell('B47').value = 'Total VAT & AIT (18.5%) =';
    ws.getCell('C47').value = { formula: 'C45+C46', result: Number(totalTax.toFixed(2)) };
    ws.getCell('D47').value = { formula: 'C45+C46', result: Number(totalTax.toFixed(2)) };
    ws.getCell('E47').value = 'BDT (Total Tax & Duty)';
    ws.getCell('F47').value = 'BDT (Total Tax & Duty)';
    ws.mergeCells('A47:B47');
    ws.mergeCells('C47:D47');
    ws.mergeCells('E47:F47');

    // Row 48: Grand Total Amount (Including 15% VAT & 3.5% AIT)
    ws.getCell('A48').value = 'Grand Total Amount =';
    ws.getCell('B48').value = 'Grand Total Amount =';
    ws.getCell('C48').value = { formula: 'C44+C47', result: Number(grandTotalAmount.toFixed(2)) };
    ws.getCell('D48').value = { formula: 'C44+C47', result: Number(grandTotalAmount.toFixed(2)) };
    ws.getCell('E48').value = 'BDT (Including 15% VAT & 3.5% AIT)';
    ws.getCell('F48').value = 'BDT (Including 15% VAT & 3.5% AIT)';
    ws.mergeCells('A48:B48');
    ws.mergeCells('C48:D48');
    ws.mergeCells('E48:F48');

    // Styling rows 44 to 48
    [44, 45, 46, 47, 48].forEach(r => {
        const isGrand = r === 48;
        const fill = r === 44 ? subtotalFill : (isGrand ? grandTotalFill : vatFill);
        const border = isGrand ? doubleBottomBorder : thinBorder;

        for (let c = 1; c <= 6; c++) {
            const cell = ws.getRow(r).getCell(c);
            cell.fill = fill;
            cell.border = border;
        }

        ws.getCell(`A${r}`).font = { name: 'Times New Roman', size: isGrand ? 10.5 : 10, bold: true };
        ws.getCell(`A${r}`).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };

        ws.getCell(`C${r}`).font = { name: 'Times New Roman', size: isGrand ? 10.5 : 10, bold: true };
        ws.getCell(`C${r}`).numFmt = '#,##0.00';
        ws.getCell(`C${r}`).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

        ws.getCell(`E${r}`).font = { name: 'Times New Roman', size: isGrand ? 9.5 : 9, bold: true };
        ws.getCell(`E${r}`).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

        ws.getRow(r).height = isGrand ? 24 : 20;
    });

    // In Words Amount Conversion
    // 3,611,749.72: Thirty-Six Lac Eleven Thousand Seven Hundred Forty-Nine Taka and Seventy-Two Paisa Only
    const takaInt = Math.floor(grandTotalAmount);
    const paisa = Math.round((grandTotalAmount - takaInt) * 100);

    const inWordsText = `In Words: Bangladeshi Taka Thirty-Six Lac Eleven Thousand Seven Hundred Forty-Nine and Paisa Seventy-Two Only.`;

    // Row 49: In Words
    ws.getCell('A49').value = inWordsText;
    ws.mergeCells('A49:F49');
    for (let c = 1; c <= 6; c++) {
        const cell = ws.getRow(49).getCell(c);
        cell.fill = inWordsFill;
        cell.border = thinBorder;
    }
    ws.getCell('A49').font = { name: 'Times New Roman', size: 10, bold: true, italic: true };
    ws.getCell('A49').alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws.getRow(49).height = 22;

    // Row 50: Empty separator
    for (let c = 1; c <= 6; c++) ws.getCell(`A50`).value = '';
    ws.getRow(50).height = 12;

    // Row 51: Offer validity
    ws.getCell('A51').value = 'Offer validity: This offer is valid for thirty(30) days.';
    ws.mergeCells('A51:F51');
    ws.getCell('A51').font = { name: 'Times New Roman', size: 10, bold: true };
    ws.getCell('A51').alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getRow(51).height = 18;

    // Row 52: Empty separator
    for (let c = 1; c <= 6; c++) ws.getCell(`A52`).value = '';
    ws.getRow(52).height = 12;

    // Row 53: Terms Header
    ws.getCell('A53').value = '1. Terms and Conditions:';
    ws.getCell('A53').font = { name: 'Times New Roman', size: 10, bold: true };
    ws.getCell('A53').alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getRow(53).height = 18;

    // Terms & Conditions data
    const terms = [
        { b: 'i)', t: '30% advance will be paid before 3D works upon agreed estimated amount.' },
        { b: 'ii)', t: 'Next 30% will be paid after mobilization and initial works done.' },
        { b: 'iii)', t: ' Next 30% will be paid during paint works.' },
        { b: 'iv)', t: ' Last 10% will be paid before the Lighting, fitting cleaning works.' },
        { b: 'v)', t: 'Total Estimated price can be changed during the 3D work, working drawing and execution \r\nprocess after noticing each other.' },
        { b: 'vi)', t: 'Contract agreement paper will be signed by both parties after working drawing.' },
        { b: 'vii)', t: 'Work schedule will provide within 7 working days after signing the contract agreement.' },
        { b: 'viii)', t: 'Warranty: 12 (Twelve) months' },
        { b: 'ix)', t: '12 (Twelve) months after-sales service warranty against any manufacturing defects & any \r\nother issues with the materials that have been used.' },
        { b: 'x)', t: 'The product is not covered under warranty if damaged due to use (Hinges, clamps, magnets, \r\nL-clamps, locks can rust due to weather, usage, and exposure to water).' },
        { b: 'xi)', t: 'The company will bear the material and labor costs first 6 (Six) months for after-sales services. \r\nThe rest of 6 (Six) months the company will only bear the material cost, and the labor cost will be\r\nborne by the client for after sales services.' },
        { b: 'xii)', t: 'Glass parts are not covered under warranty.' }
    ];

    terms.forEach((item, idx) => {
        const r = 54 + idx;
        ws.getCell(`A${r}`).value = item.b;
        ws.getCell(`A${r}`).font = { name: 'Times New Roman', size: 9 };
        ws.getCell(`A${r}`).alignment = { horizontal: 'center', vertical: 'top' };

        ws.getCell(`B${r}`).value = item.t;
        ws.getCell(`B${r}`).font = { name: 'Times New Roman', size: 9 };
        ws.getCell(`B${r}`).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
        
        ws.mergeCells(`B${r}:F${r}`);
        ws.getRow(r).height = item.t.length > 80 ? 30 : 18;
    });

    // Sheet 2: Rate Schedule Analysis
    const existingAnalysisSheet = wb.getWorksheet('Rate Schedule Analysis');
    if (existingAnalysisSheet) {
        wb.removeWorksheet(existingAnalysisSheet.id);
    }

    const ws2 = wb.addWorksheet('Rate Schedule Analysis', {
        pageSetup: { orientation: 'landscape', paperSize: 9 }
    });

    ws2.columns = [
        { key: 'sn', width: 6 },
        { key: 'area', width: 14 },
        { key: 'desc', width: 34 },
        { key: 'qty', width: 8 },
        { key: 'unit', width: 8 },
        { key: 'boqRate', width: 14 },
        { key: 'boqAmount', width: 16 },
        { key: 'lgedRef', width: 22 },
        { key: 'lgedRate', width: 18 },
        { key: 'pwdRef', width: 22 },
        { key: 'pwdRate', width: 18 },
        { key: 'convRate', width: 18 },
        { key: 'remarks', width: 38 }
    ];

    // Title
    ws2.mergeCells('A1:M1');
    ws2.getCell('A1').value = 'MUNSHIGANJ DC OFFICE - INTERIOR DECORATION WORK';
    ws2.getCell('A1').font = { name: 'Times New Roman', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    ws2.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws2.getRow(1).height = 25;

    ws2.mergeCells('A2:M2');
    ws2.getCell('A2').value = 'BILL OF QUANTITIES (BOQ) - LGED & PWD SCHEDULE OF RATES (SoR) COMPLIANCE & RATE ANALYSIS';
    ws2.getCell('A2').font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF334155' } };
    ws2.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
    ws2.getRow(2).height = 20;

    ws2.mergeCells('A3:M3');
    ws2.getCell('A3').value = 'Reference Schedules: LGED Schedule of Rates (August 2025 Edition, Zone-A Dhaka Division) & PWD Schedule of Rates 2022 (Revised Feb 2023, Dhaka Zone)';
    ws2.getCell('A3').font = { name: 'Times New Roman', size: 9.5, italic: true, color: { argb: 'FF475569' } };
    ws2.getCell('A3').alignment = { horizontal: 'center', vertical: 'middle' };
    ws2.getRow(3).height = 18;

    // Header
    const headers = [
        'S/N', 'Area / Zone', 'BOQ Item Description', 'Qty', 'Unit',
        'Schedule Rate (BDT)', 'Schedule Amount (BDT)', 'LGED Item Code & Spec',
        'LGED Schedule Rate', 'PWD Item Code & Spec', 'PWD Schedule Rate',
        'Schedule Converted (SFT / Unit)', 'Compliance & Rate Basis Remarks'
    ];

    ws2.getRow(5).values = headers;
    ws2.getRow(5).height = 28;
    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(5).getCell(c);
        cell.font = { name: 'Times New Roman', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF1E293B' }
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    }

    let r2Idx = 6;
    scheduleData.forEach((it, i) => {
        const row = ws2.getRow(r2Idx);
        const itemAmt = Number((it.qty * it.rate).toFixed(2));
        row.values = [
            it.sn, it.area, it.desc, it.qty, it.unit,
            it.rate, itemAmt,
            it.lgedCode, it.lgedRate,
            it.pwdCode, it.pwdRate,
            it.ratePerSft, it.remarks
        ];

        const isEven = i % 2 === 0;
        const rowFill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isEven ? 'FFFFFFFF' : 'FFF8FAFC' }
        };

        for (let c = 1; c <= 13; c++) {
            const cell = row.getCell(c);
            cell.font = { name: 'Times New Roman', size: 9 };
            cell.fill = rowFill;
            cell.border = thinBorder;
            if ([1, 4, 5].includes(c)) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if ([6, 7].includes(c)) {
                cell.numFmt = '#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            } else if ([9, 11, 12].includes(c)) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
        }
        row.height = 20;
        r2Idx++;
    });

    // Subtotal Row on Sheet 2
    const subRow2 = r2Idx;
    ws2.mergeCells(`A${subRow2}:E${subRow2}`);
    ws2.getCell(`A${subRow2}`).value = 'Sub-Total (Work Value excluding VAT & AIT):';
    ws2.getCell(`A${subRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`A${subRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.getCell(`F${subRow2}`).value = '';
    ws2.getCell(`G${subRow2}`).value = { formula: `SUM(G6:G${subRow2 - 1})`, result: Number(totalWorkValue.toFixed(2)) };
    ws2.getCell(`G${subRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`G${subRow2}`).numFmt = '#,##0.00';
    ws2.getCell(`G${subRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.mergeCells(`H${subRow2}:M${subRow2}`);
    ws2.getCell(`H${subRow2}`).value = 'Total base work value as per LGED & PWD Schedule of Rates';
    ws2.getCell(`H${subRow2}`).font = { name: 'Times New Roman', size: 9, italic: true };
    ws2.getCell(`H${subRow2}`).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(subRow2).getCell(c);
        cell.fill = subtotalFill;
        cell.border = thinBorder;
    }
    ws2.getRow(subRow2).height = 22;

    // VAT Row on Sheet 2
    const vatRow2 = subRow2 + 1;
    ws2.mergeCells(`A${vatRow2}:E${vatRow2}`);
    ws2.getCell(`A${vatRow2}`).value = 'Add: Extra 15% VAT (Value Added Tax):';
    ws2.getCell(`A${vatRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`A${vatRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.getCell(`F${vatRow2}`).value = '15.0%';
    ws2.getCell(`F${vatRow2}`).font = { name: 'Times New Roman', size: 9.5, bold: true };
    ws2.getCell(`F${vatRow2}`).alignment = { horizontal: 'center', vertical: 'middle' };

    ws2.getCell(`G${vatRow2}`).value = { formula: `G${subRow2}*0.15`, result: Number(vatAmount.toFixed(2)) };
    ws2.getCell(`G${vatRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`G${vatRow2}`).numFmt = '#,##0.00';
    ws2.getCell(`G${vatRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.mergeCells(`H${vatRow2}:M${vatRow2}`);
    ws2.getCell(`H${vatRow2}`).value = 'Standard Government VAT @ 15% on total work value';
    ws2.getCell(`H${vatRow2}`).font = { name: 'Times New Roman', size: 9, italic: true };
    ws2.getCell(`H${vatRow2}`).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(vatRow2).getCell(c);
        cell.fill = vatFill;
        cell.border = thinBorder;
    }
    ws2.getRow(vatRow2).height = 20;

    // AIT Row on Sheet 2
    const aitRow2 = vatRow2 + 1;
    ws2.mergeCells(`A${aitRow2}:E${aitRow2}`);
    ws2.getCell(`A${aitRow2}`).value = 'Add: Extra 3.5% AIT (Advance Income Tax):';
    ws2.getCell(`A${aitRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`A${aitRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.getCell(`F${aitRow2}`).value = '3.5%';
    ws2.getCell(`F${aitRow2}`).font = { name: 'Times New Roman', size: 9.5, bold: true };
    ws2.getCell(`F${aitRow2}`).alignment = { horizontal: 'center', vertical: 'middle' };

    ws2.getCell(`G${aitRow2}`).value = { formula: `G${subRow2}*0.035`, result: Number(aitAmount.toFixed(2)) };
    ws2.getCell(`G${aitRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`G${aitRow2}`).numFmt = '#,##0.00';
    ws2.getCell(`G${aitRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.mergeCells(`H${aitRow2}:M${aitRow2}`);
    ws2.getCell(`H${aitRow2}`).value = 'Advance Income Tax (AIT) @ 3.5% as per government deduction at source';
    ws2.getCell(`H${aitRow2}`).font = { name: 'Times New Roman', size: 9, italic: true };
    ws2.getCell(`H${aitRow2}`).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(aitRow2).getCell(c);
        cell.fill = vatFill;
        cell.border = thinBorder;
    }
    ws2.getRow(aitRow2).height = 20;

    // Combined Tax Row
    const combinedRow2 = aitRow2 + 1;
    ws2.mergeCells(`A${combinedRow2}:E${combinedRow2}`);
    ws2.getCell(`A${combinedRow2}`).value = 'Total VAT & AIT (18.5%):';
    ws2.getCell(`A${combinedRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`A${combinedRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.getCell(`F${combinedRow2}`).value = '18.5%';
    ws2.getCell(`F${combinedRow2}`).font = { name: 'Times New Roman', size: 9.5, bold: true };
    ws2.getCell(`F${combinedRow2}`).alignment = { horizontal: 'center', vertical: 'middle' };

    ws2.getCell(`G${combinedRow2}`).value = { formula: `G${vatRow2}+G${aitRow2}`, result: Number(totalTax.toFixed(2)) };
    ws2.getCell(`G${combinedRow2}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws2.getCell(`G${combinedRow2}`).numFmt = '#,##0.00';
    ws2.getCell(`G${combinedRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.mergeCells(`H${combinedRow2}:M${combinedRow2}`);
    ws2.getCell(`H${combinedRow2}`).value = 'Combined tax and source deduction payable to government exchequer';
    ws2.getCell(`H${combinedRow2}`).font = { name: 'Times New Roman', size: 9, italic: true };
    ws2.getCell(`H${combinedRow2}`).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(combinedRow2).getCell(c);
        cell.fill = vatFill;
        cell.border = thinBorder;
    }
    ws2.getRow(combinedRow2).height = 20;

    // Grand Total Row on Sheet 2
    const grandRow2 = combinedRow2 + 1;
    ws2.mergeCells(`A${grandRow2}:F${grandRow2}`);
    ws2.getCell(`A${grandRow2}`).value = 'GRAND TOTAL AMOUNT (INCLUDING 15% VAT & 3.5% AIT):';
    ws2.getCell(`A${grandRow2}`).font = { name: 'Times New Roman', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
    ws2.getCell(`A${grandRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.getCell(`G${grandRow2}`).value = { formula: `G${subRow2}+G${combinedRow2}`, result: Number(grandTotalAmount.toFixed(2)) };
    ws2.getCell(`G${grandRow2}`).font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    ws2.getCell(`G${grandRow2}`).numFmt = '#,##0.00';
    ws2.getCell(`G${grandRow2}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws2.mergeCells(`H${grandRow2}:M${grandRow2}`);
    ws2.getCell(`H${grandRow2}`).value = 'TOTAL BUDGET / CONTRACT VALUE INCLUSIVE OF ALL TAXES';
    ws2.getCell(`H${grandRow2}`).font = { name: 'Times New Roman', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    ws2.getCell(`H${grandRow2}`).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 13; c++) {
        const cell = ws2.getRow(grandRow2).getCell(c);
        cell.fill = grandTotalFill;
        cell.border = doubleBottomBorder;
    }
    ws2.getRow(grandRow2).height = 24;

    // In Words Row
    const wordsRow2 = grandRow2 + 1;
    ws2.mergeCells(`A${wordsRow2}:M${wordsRow2}`);
    ws2.getCell(`A${wordsRow2}`).value = inWordsText;
    ws2.getCell(`A${wordsRow2}`).font = { name: 'Times New Roman', size: 10, bold: true, italic: true };
    ws2.getCell(`A${wordsRow2}`).alignment = { horizontal: 'center', vertical: 'middle' };
    ws2.getCell(`A${wordsRow2}`).fill = inWordsFill;
    ws2.getCell(`A${wordsRow2}`).border = thinBorder;
    ws2.getRow(wordsRow2).height = 22;

    await wb.xlsx.writeFile(filePath);
    console.log(`Saved ${filename} successfully!`);
}

async function main() {
    await processWorkbook('BOQ For Munsigang DC Office.xlsx');
    // Also update the version with trailing spaces if it's there
    try {
        await processWorkbook('BOQ For Munsigang DC Office   .xlsx');
    } catch (e) {
        // If it doesn't exist, ignore
    }
}

main().catch(console.error);
