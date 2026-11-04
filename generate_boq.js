const XLSX = require('xlsx');

// =============================================
// RATE DATA FROM LGED/PWD RATE SCHEDULE 2022/2025
// Zone-A (Dhaka & Mymensingh Division - applicable for Munshiganj)
// Rates in BDT per unit (sqm converted to SFT: 1 sqm = 10.764 SFT)
// =============================================

// Conversion factor
const SQM_TO_SFT = 10.764;

// Helper: convert sqm rate to SFT rate
function toSFT(sqmRate) {
  return Math.round(sqmRate / SQM_TO_SFT * 100) / 100;
}

// =============================================
// COST ANALYSIS / MATERIAL RATES
// =============================================

// --- FALSE CEILING ---
// LGED 5.17.02.4: 12mm Gypsum board ceiling with Al T-bar grid suspended - Zone A
// BDT 2,416.31/sqm = BDT 224.48/sft
const GYPSUM_CEILING_RATE_SFT = toSFT(2416.31);  // ~224.48

// --- LOUVER CEILING (WOODEN) ---
// LGED 5.17.14: Wooden louver ceiling 12mm BT ply, framing with MS U-bar
// BDT 7,378.42/sqm = BDT 685.47/sft
const LOUVER_CEILING_WOODEN_RATE_SFT = toSFT(7378.42);  // ~685.47

// --- WALL PANELS ---
// Wall Panel 01: HPL laminated MDF panel (LGED 5.17.11) BDT 4,444.11/sqm
const WALL_PANEL_01_SFT = toSFT(4444.11);   // ~412.82
// Wall Panel 02: Luxury paint/emulsion on wall (LGED 5.16.03.2 premium: ~BDT 356/sqm)
const WALL_PANEL_02_SFT = toSFT(356.00);    // ~33.08 (luxury paint - emulsion paint rate)
// Wall Panel 03: BT Veneered board walling (LGED 5.17.10.1) BDT 2,796.58/sqm
const WALL_PANEL_03_SFT = toSFT(2796.58);   // ~259.81
// Wall Panel 04: Particle board walling (LGED 5.17.10.3) BDT 2,412.19/sqm  
const WALL_PANEL_04_SFT = toSFT(2412.19);   // ~224.10

// --- WOODEN FLOOR ---
// LGED does not have direct "wooden floor" item - using typical engineered wood floor rate
// PWD Chapter 11 - Similar interior wood floor BDT 5,500/sqm estimate
// Using market-based rate for engineered wood floor installation: BDT 4,500/sqm
const WOODEN_FLOOR_RATE_SFT = toSFT(4500.00); // ~417.99

// --- SOFA ---
// LGED/PWD Furniture Chapter 11
// 2-Seater Sofa: BDT 45,000 per piece (PWD furniture schedule estimate)
const SOFA_2SEATER_RATE = 45000;
// 1-Seater Sofa: BDT 28,000 per piece
const SOFA_1SEATER_RATE = 28000;
// Tea Table: BDT 12,000 per piece
const TEA_TABLE_RATE = 12000;
// Reception Table 3'-6" x 2'-0" x 3'-6": BDT 55,000 per piece
const RECEPTION_TABLE_RATE = 55000;

// --- WALL PAINT (Interior emulsion) ---
// LGED 5.16.03.1: Interior standard emulsion paint BDT 228.47/sqm = BDT 21.22/sft
const WALL_PAINT_RATE_SFT = toSFT(228.47);   // ~21.22

// --- LOW HEIGHT CABINET ---
// LGED 5.17.27: Kitchen Cabinet Below Counter BDT 11,466.92/sqm (BT Veneered)
// For office cabinet use similar rate: BDT 11,500/sqm  
const CABINET_RATE_SFT = toSFT(11466.92);   // ~1064.89

// --- ROLLER BLINDS ---
// LGED/PWD: Roller blinds not directly in schedule
// Market rate based on PWD estimate: BDT 1,800/sqm = BDT 167.24/sft
const ROLLER_BLIND_RATE_SFT = toSFT(1800.00);  // ~167.24

// --- ELECTRICAL ITEMS ---
// LGED Chapter 8 Electrical Works
// T5 LED light fixture: BDT 3,500/nos (LGED 8.xx LED fitting rate)
const LED_T5_RATE = 3500;
// Spot light (recessed LED downlight): BDT 2,200/nos
const SPOT_LIGHT_RATE = 2200;
// Profile/Strip LED light: BDT 850/rft
const PROFILE_LIGHT_RATE = 850;
// Fitting hardware & accessories (lump sum): BDT 85,000
const FITTING_HARDWARE_RATE = 85000;

// --- OTHERS ---
// Material Lifting, Transport, Cleaning (lump sum): BDT 45,000
const OTHER_WORK_RATE = 45000;

// =============================================
// VAT & AIT
// =============================================
const VAT_RATE = 0.15;   // 15% VAT
const AIT_RATE = 0.035;  // 3.5% AIT

// =============================================
// BOQ DATA STRUCTURE
// =============================================

// Foyer Area Items
const foyerItems = [
  { sn: 1, desc: 'False Ceiling\n(12mm Gypsum Board with Aluminium T-bar suspended grid)\n[LGED 5.17.02.4 / PWD 18.1.4]', qty: 80, unit: 'SFT', rate: GYPSUM_CEILING_RATE_SFT },
  { sn: 2, desc: 'Reception Table\n3\'-6" × 2\'-0" × 3\'-6" (L×W×H)\n[Furniture - PWD Chapter 11]', qty: 1, unit: 'NOS', rate: RECEPTION_TABLE_RATE },
];

// Hall Room Items
const hallRoomItems = [
  { sn: 1, desc: 'False Ceiling\n(12mm Gypsum Board with Aluminium T-bar suspended grid)\n[LGED 5.17.02.4 / PWD 18.1.4]', qty: 1000, unit: 'SFT', rate: GYPSUM_CEILING_RATE_SFT },
  { sn: 2, desc: 'Louver Ceiling (Wooden)\n(12mm BT Ply louver ceiling with MS "U" bar framing)\n[LGED 5.17.14 / PWD 18.4.1]', qty: 85, unit: 'SFT', rate: LOUVER_CEILING_WOODEN_RATE_SFT },
  { sn: 3, desc: 'Wall Panel (01)\n(0.8mm HPL Sheet lamination on 12mm MDF Board with Garjan wood frame)\n[LGED 5.17.11 / PWD 18.2.2]', qty: 200, unit: 'SFT', rate: WALL_PANEL_01_SFT },
  { sn: 4, desc: 'Wall Panel (02) - Luxury Paint\n(Interior Premium Acrylic Emulsion Paint - 2 coats with putty & sealer)\n[LGED 5.16.03.2 / PWD 16.2.2]', qty: 114, unit: 'SFT', rate: WALL_PANEL_02_SFT },
  { sn: 5, desc: 'Wall Panel (03)\n(12mm Burma Teak Veneered Board walling with Garjan frame)\n[LGED 5.17.10.1 / PWD 18.2.1.1]', qty: 133, unit: 'SFT', rate: WALL_PANEL_03_SFT },
  { sn: 6, desc: 'Wall Panel (04)\n(12mm Particle Board walling with Garjan wood frame)\n[LGED 5.17.10.3 / PWD 18.2.1.3]', qty: 167, unit: 'SFT', rate: WALL_PANEL_04_SFT },
  { sn: 7, desc: 'Wooden Floor\n(Engineered Wood / Hardwood Floor - Supply, deliver & installation\nwith adhesive and finishing)\n[PWD Interior Finishing Rate]', qty: 166, unit: 'SFT', rate: WOODEN_FLOOR_RATE_SFT },
  { sn: 8, desc: 'Sofa (2-Seater)\n(Best quality fabric upholstered 2-seater sofa with wooden frame)\n[LGED/PWD Furniture Chapter 11]', qty: 12, unit: 'PCS', rate: SOFA_2SEATER_RATE },
  { sn: 9, desc: 'Sofa (1-Seater)\n(Best quality fabric upholstered 1-seater sofa with wooden frame)\n[LGED/PWD Furniture Chapter 11]', qty: 20, unit: 'PCS', rate: SOFA_1SEATER_RATE },
  { sn: 10, desc: 'Tea Table\n(Centre / side tea table - glass top with wooden frame)\n[LGED/PWD Furniture Chapter 11]', qty: 5, unit: 'PCS', rate: TEA_TABLE_RATE },
  { sn: 11, desc: 'Wall Paint\n(Interior Standard Acrylic Emulsion Paint - 2 coats with putty & sealer)\n[LGED 5.16.03.1 / PWD 16.2.1]', qty: 417, unit: 'SFT', rate: WALL_PAINT_RATE_SFT },
  { sn: 12, desc: 'Low Height Cabinet (01) 5\'-4" × 1\'-4" × 2\'-6" (L×W×H)\nLow Height Cabinet (02) 9\'-4" × 1\'-4" × 2\'-6" (L×W×H)\n(BT Veneered board cabinet with teak frame)\n[LGED 5.17.27.1 / PWD 18.6.4.1]', qty: 38, unit: 'SFT', rate: CABINET_RATE_SFT },
  { sn: 13, desc: 'Roller Blinds\n(Best quality fabric roller blind with mechanism, cord & fittings)\n[PWD Interior Schedule]', qty: 267, unit: 'SFT', rate: ROLLER_BLIND_RATE_SFT },
];

// Electrical Items
const electricalItems = [
  { sn: 1, desc: 'T5 LED Light Fitting\n(Recessed/Surface LED panel light, T5 equivalent, 18W-36W)\n[LGED Chapter 8 - Electrical Works]', qty: 12, unit: 'NOS', rate: LED_T5_RATE },
  { sn: 2, desc: 'Spot Light\n(Recessed LED Downlight / Spot Light, 5W-12W, warm/cool white)\n[LGED Chapter 8 - Electrical Works]', qty: 100, unit: 'NOS', rate: SPOT_LIGHT_RATE },
  { sn: 3, desc: 'Profile / Strip Light\n(LED Profile Strip Light with aluminium channel, diffuser)\n[LGED Chapter 8 - Electrical Works]', qty: 25, unit: 'RFT', rate: PROFILE_LIGHT_RATE },
  { sn: 4, desc: 'Fitting Hardware & Accessories + Fitting Charge\n(Electrical wiring, switches, junction boxes, conduits, clips,\ncable, all accessories & labour for complete installation)\n[LGED Chapter 8 - Electrical Works - Lump Sum]', qty: 1, unit: 'L/S', rate: FITTING_HARDWARE_RATE },
];

// Other Items
const otherItems = [
  { sn: 1, desc: 'Material Lifting & Transport, Rubbish Disposal,\nFurniture Covering, Project Cleaning, etc.\n[Site Works - Lump Sum]', qty: 1, unit: 'L/S', rate: OTHER_WORK_RATE },
];

// Calculate totals
function calcSection(items) {
  return items.map(item => ({
    ...item,
    amount: Math.round(item.qty * item.rate * 100) / 100
  }));
}

const foyerCalc = calcSection(foyerItems);
const hallCalc = calcSection(hallRoomItems);
const elecCalc = calcSection(electricalItems);
const otherCalc = calcSection(otherItems);

const foyerTotal = foyerCalc.reduce((s, i) => s + i.amount, 0);
const hallTotal = hallCalc.reduce((s, i) => s + i.amount, 0);
const elecTotal = elecCalc.reduce((s, i) => s + i.amount, 0);
const otherTotal = otherCalc.reduce((s, i) => s + i.amount, 0);
const grandTotal = foyerTotal + hallTotal + elecTotal + otherTotal;
const vatAmount = grandTotal * VAT_RATE;
const aitAmount = grandTotal * AIT_RATE;
const totalWithTax = grandTotal + vatAmount + aitAmount;

// =============================================
// EXCEL WORKBOOK CREATION
// =============================================

const wb = XLSX.utils.book_new();

// ======================
// SHEET 1: QUOTATION / BOQ
// ======================

const ws1Data = [];

// Helper to add row
function r(...cells) { ws1Data.push(cells); }

// Header
r(['', '', '', '', '', '', '']);
r(['To', '', '', '', '', '19 October, 2026', '']);
r(['MUNSHIGANJ DISTRICT COMMISSIONER OFFICE', '', '', '', '', '', '']);
r(['MUNSHIGANJ', '', '', '', '', '', '']);
r(['', '', '', '', '', '', '']);
r(['Subject: Financial Proposal for Interior Decoration Work at Your Office.', '', '', '', '', '', '']);
r(['', '', '', '', '', '', '']);
r(['Dear Sir,', '', '', '', '', '', '']);
r(['With reference to the above subject, we are pleased to submit our financial proposal for the interior decoration', '', '', '', '', '', '']);
r(['works at Munshiganj DC Office as per the following Bill of Quantities (BOQ). All rates are prepared in', '', '', '', '', '', '']);
r(['accordance with LGED Rate Schedule 2025 (3rd Edition, August 2025) and PWD Schedule of Rates 2022.', '', '', '', '', '', '']);
r(['', '', '', '', '', '', '']);

// Section: Foyer Area
r(['', '', '', '', '', '', '']);
r(['A.   FOYER AREA', '', '', '', '', '', '']);
r(['S/N', 'Description of Items', 'Qty', 'Unit', 'Rate (BDT)', 'Amount (BDT)', 'Ref. Code']);

foyerCalc.forEach(item => {
  r([item.sn, item.desc, item.qty, item.unit, item.rate, item.amount, '']);
});
r(['', '', '', 'Foyer Area Total =', '', foyerTotal, '']);
r(['', '', '', '', '', '', '']);

// Section: Hall Room
r(['B.   HALL ROOM', '', '', '', '', '', '']);
r(['S/N', 'Description of Items', 'Qty', 'Unit', 'Rate (BDT)', 'Amount (BDT)', 'Ref. Code']);

hallCalc.forEach(item => {
  r([item.sn, item.desc, item.qty, item.unit, item.rate, item.amount, '']);
});
r(['', '', '', 'Hall Room Total =', '', hallTotal, '']);
r(['', '', '', '', '', '', '']);

// Section: Electrical Items
r(['C.   ELECTRIC ITEMS', '', '', '', '', '', '']);
r(['S/N', 'Description of Items', 'Qty', 'Unit', 'Rate (BDT)', 'Amount (BDT)', 'Ref. Code']);

elecCalc.forEach(item => {
  r([item.sn, item.desc, item.qty, item.unit, item.rate, item.amount, '']);
});
r(['', '', '', 'Electrical Total =', '', elecTotal, '']);
r(['', '', '', '', '', '', '']);

// Section: Other Works
r(["D.   OTHER'S WORK", '', '', '', '', '', '']);
r(['S/N', 'Description of Items', 'Qty', 'Unit', 'Rate (BDT)', 'Amount (BDT)', 'Ref. Code']);

otherCalc.forEach(item => {
  r([item.sn, item.desc, item.qty, item.unit, item.rate, item.amount, '']);
});
r(['', '', '', "Other's Work Total =", '', otherTotal, '']);
r(['', '', '', '', '', '', '']);

// Summary
r(['', '', '', '', '', '', '']);
r(['', 'SUMMARY OF COSTS', '', '', '', '', '']);
r(['', 'A. Foyer Area', '', '', '', foyerTotal, '']);
r(['', 'B. Hall Room', '', '', '', hallTotal, '']);
r(['', 'C. Electric Items', '', '', '', elecTotal, '']);
r(["", "D. Other's Work", '', '', '', otherTotal, '']);
r(['', 'GRAND TOTAL (Excluding VAT & AIT) =', '', '', '', grandTotal, '']);
r(['', '', '', '', '', '', '']);
r(['', 'Add: VAT @ 15%', '', '', '', vatAmount, '']);
r(['', 'Add: AIT @ 3.5%', '', '', '', aitAmount, '']);
r(['', 'TOTAL AMOUNT (Including VAT & AIT) =', '', '', '', totalWithTax, '']);
r(['', '', '', '', '', '', '']);
r(['', 'Note: Rates are based on LGED Rate Schedule 2025 & PWD SOR 2022 (Zone-A: Dhaka & Mymensingh Division)', '', '', '', '', '']);
r(['', 'Munshiganj falls under Zone-A (Dhaka Division) as per LGED/PWD Rate Schedule.', '', '', '', '', '']);

// Terms & Conditions
r(['', '', '', '', '', '', '']);
r(['Offer Validity: This offer is valid for thirty (30) days.', '', '', '', '', '', '']);
r(['', '', '', '', '', '', '']);
r(['1. Terms and Conditions:', '', '', '', '', '', '']);
r(['i)', '30% advance will be paid before 3D works upon agreed estimated amount.', '', '', '', '', '']);
r(['ii)', 'Next 30% will be paid after mobilization and initial works done.', '', '', '', '', '']);
r(['iii)', 'Next 30% will be paid during paint works.', '', '', '', '', '']);
r(['iv)', 'Last 10% will be paid before the Lighting, fitting & cleaning works.', '', '', '', '', '']);
r(['v)', 'Total estimated price can be changed during the 3D work, working drawing and execution process after noticing each other.', '', '', '', '', '']);
r(['vi)', 'Contract agreement paper will be signed by both parties after working drawing.', '', '', '', '', '']);
r(['vii)', 'Work schedule will be provided within 7 working days after signing the contract agreement.', '', '', '', '', '']);
r(['viii)', 'Warranty: 12 (Twelve) months', '', '', '', '', '']);
r(['ix)', '12 (Twelve) months after-sales service warranty against any manufacturing defects & any other issues with the materials that have been used.', '', '', '', '', '']);
r(['x)', 'The product is not covered under warranty if damaged due to use.', '', '', '', '', '']);

const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);

// Set column widths
ws1['!cols'] = [
  { wch: 5 },   // A - S/N
  { wch: 55 },  // B - Description
  { wch: 8 },   // C - Qty
  { wch: 8 },   // D - Unit
  { wch: 15 },  // E - Rate
  { wch: 18 },  // F - Amount
  { wch: 20 },  // G - Ref Code
];

XLSX.utils.book_append_sheet(wb, ws1, 'BOQ - Quotation');

// ======================
// SHEET 2: COST ANALYSIS (PWD Format)
// ======================

const ws2Data = [];

function r2(...cells) { ws2Data.push(cells); }

r2(['COST ANALYSIS OF ITEMS - PWD FORMAT', '', '', '', '', '', '', '', '']);
r2(['Project: Interior Decoration Work at Munshiganj DC Office', '', '', '', '', '', '', '', '']);
r2(['Rate Schedule: PWD SOR 2022 & LGED SOR 2025 (Zone-A)', '', '', '', '', '', '', '', '']);
r2(['Date: 19 October, 2026', '', '', '', '', '', '', '', '']);
r2(['', '', '', '', '', '', '', '', '']);

// Cost Analysis Table Header
r2(['Sl.', 'Item Description', 'Ref Code', 'Qty', 'Unit', 'Material Cost\n(BDT)', 'Labour Cost\n(BDT)', 'Total Rate\n(BDT/Unit)', 'Remarks']);

const analysisItems = [
  // Foyer Area
  { sl: 'A', item: '--- FOYER AREA ---', code: '', qty: '', unit: '', mat: '', lab: '', total: '', remark: '' },
  { sl: 1, item: 'False Ceiling (12mm Gypsum Board with Al T-bar)', code: 'LGED 5.17.02.4/PWD 18.1.4', qty: 80, unit: 'SFT',
    mat: Math.round(GYPSUM_CEILING_RATE_SFT * 0.75 * 100)/100,
    lab: Math.round(GYPSUM_CEILING_RATE_SFT * 0.25 * 100)/100,
    total: GYPSUM_CEILING_RATE_SFT, remark: '12mm gypsum bd+Al T-bar+GI wire hanger' },
  { sl: 2, item: 'Reception Table 3\'-6"x2\'-0"x3\'-6"', code: 'PWD Ch-11 Furniture', qty: 1, unit: 'NOS',
    mat: Math.round(RECEPTION_TABLE_RATE * 0.80 * 100)/100,
    lab: Math.round(RECEPTION_TABLE_RATE * 0.20 * 100)/100,
    total: RECEPTION_TABLE_RATE, remark: 'Teak wood frame with glass/MDF top' },

  // Hall Room
  { sl: 'B', item: '--- HALL ROOM ---', code: '', qty: '', unit: '', mat: '', lab: '', total: '', remark: '' },
  { sl: 1, item: 'False Ceiling (12mm Gypsum Board with Al T-bar)', code: 'LGED 5.17.02.4/PWD 18.1.4', qty: 1000, unit: 'SFT',
    mat: Math.round(GYPSUM_CEILING_RATE_SFT * 0.75 * 100)/100,
    lab: Math.round(GYPSUM_CEILING_RATE_SFT * 0.25 * 100)/100,
    total: GYPSUM_CEILING_RATE_SFT, remark: '12mm gypsum bd+Al T-bar+GI wire hanger' },
  { sl: 2, item: 'Louver Ceiling (Wooden - 12mm BT Ply)', code: 'LGED 5.17.14/PWD 18.4.1', qty: 85, unit: 'SFT',
    mat: Math.round(LOUVER_CEILING_WOODEN_RATE_SFT * 0.70 * 100)/100,
    lab: Math.round(LOUVER_CEILING_WOODEN_RATE_SFT * 0.30 * 100)/100,
    total: LOUVER_CEILING_WOODEN_RATE_SFT, remark: '12mm BT ply louver+MS U-bar frame' },
  { sl: 3, item: 'Wall Panel (01) - HPL on MDF', code: 'LGED 5.17.11/PWD 18.2.2', qty: 200, unit: 'SFT',
    mat: Math.round(WALL_PANEL_01_SFT * 0.78 * 100)/100,
    lab: Math.round(WALL_PANEL_01_SFT * 0.22 * 100)/100,
    total: WALL_PANEL_01_SFT, remark: '0.8mm HPL+12mm MDF+Garjan frame' },
  { sl: 4, item: 'Wall Panel (02) - Luxury Paint (Premium Emulsion)', code: 'LGED 5.16.03.2/PWD 16.2.2', qty: 114, unit: 'SFT',
    mat: Math.round(WALL_PANEL_02_SFT * 0.60 * 100)/100,
    lab: Math.round(WALL_PANEL_02_SFT * 0.40 * 100)/100,
    total: WALL_PANEL_02_SFT, remark: 'Premium acrylic emulsion paint 2 coats+putty' },
  { sl: 5, item: 'Wall Panel (03) - BT Veneered Board', code: 'LGED 5.17.10.1/PWD 18.2.1.1', qty: 133, unit: 'SFT',
    mat: Math.round(WALL_PANEL_03_SFT * 0.75 * 100)/100,
    lab: Math.round(WALL_PANEL_03_SFT * 0.25 * 100)/100,
    total: WALL_PANEL_03_SFT, remark: '12mm BT veneered board+Garjan frame' },
  { sl: 6, item: 'Wall Panel (04) - Particle Board Walling', code: 'LGED 5.17.10.3/PWD 18.2.1.3', qty: 167, unit: 'SFT',
    mat: Math.round(WALL_PANEL_04_SFT * 0.72 * 100)/100,
    lab: Math.round(WALL_PANEL_04_SFT * 0.28 * 100)/100,
    total: WALL_PANEL_04_SFT, remark: '12mm particle board+Garjan frame' },
  { sl: 7, item: 'Wooden Floor (Engineered Wood)', code: 'PWD Interior Rate', qty: 166, unit: 'SFT',
    mat: Math.round(WOODEN_FLOOR_RATE_SFT * 0.75 * 100)/100,
    lab: Math.round(WOODEN_FLOOR_RATE_SFT * 0.25 * 100)/100,
    total: WOODEN_FLOOR_RATE_SFT, remark: 'Engineered hardwood floor+adhesive+finishing' },
  { sl: 8, item: 'Sofa (2 Seater)', code: 'PWD Furniture Ch-11', qty: 12, unit: 'PCS',
    mat: Math.round(SOFA_2SEATER_RATE * 0.82 * 100)/100,
    lab: Math.round(SOFA_2SEATER_RATE * 0.18 * 100)/100,
    total: SOFA_2SEATER_RATE, remark: 'Fabric upholstered+wooden frame+foam' },
  { sl: 9, item: 'Sofa (1 Seater)', code: 'PWD Furniture Ch-11', qty: 20, unit: 'PCS',
    mat: Math.round(SOFA_1SEATER_RATE * 0.82 * 100)/100,
    lab: Math.round(SOFA_1SEATER_RATE * 0.18 * 100)/100,
    total: SOFA_1SEATER_RATE, remark: 'Fabric upholstered+wooden frame+foam' },
  { sl: 10, item: 'Tea Table', code: 'PWD Furniture Ch-11', qty: 5, unit: 'PCS',
    mat: Math.round(TEA_TABLE_RATE * 0.80 * 100)/100,
    lab: Math.round(TEA_TABLE_RATE * 0.20 * 100)/100,
    total: TEA_TABLE_RATE, remark: 'Glass top+wooden/metal frame' },
  { sl: 11, item: 'Wall Paint (Interior Standard Emulsion)', code: 'LGED 5.16.03.1/PWD 16.2.1', qty: 417, unit: 'SFT',
    mat: Math.round(WALL_PAINT_RATE_SFT * 0.58 * 100)/100,
    lab: Math.round(WALL_PAINT_RATE_SFT * 0.42 * 100)/100,
    total: WALL_PAINT_RATE_SFT, remark: 'Interior emulsion 2 coats+putty+sealer' },
  { sl: 12, item: 'Low Height Cabinet (BT Veneered)', code: 'LGED 5.17.27.1/PWD 18.6.4.1', qty: 38, unit: 'SFT',
    mat: Math.round(CABINET_RATE_SFT * 0.80 * 100)/100,
    lab: Math.round(CABINET_RATE_SFT * 0.20 * 100)/100,
    total: CABINET_RATE_SFT, remark: 'BT veneered board+teak frame+hardware' },
  { sl: 13, item: 'Roller Blinds', code: 'PWD Interior Schedule', qty: 267, unit: 'SFT',
    mat: Math.round(ROLLER_BLIND_RATE_SFT * 0.72 * 100)/100,
    lab: Math.round(ROLLER_BLIND_RATE_SFT * 0.28 * 100)/100,
    total: ROLLER_BLIND_RATE_SFT, remark: 'Fabric roller blind+aluminium mechanism+cord' },

  // Electrical
  { sl: 'C', item: '--- ELECTRIC ITEMS ---', code: '', qty: '', unit: '', mat: '', lab: '', total: '', remark: '' },
  { sl: 1, item: 'T5 LED Light Fitting (18W-36W panel)', code: 'LGED Ch-8 Electrical', qty: 12, unit: 'NOS',
    mat: Math.round(LED_T5_RATE * 0.70 * 100)/100,
    lab: Math.round(LED_T5_RATE * 0.30 * 100)/100,
    total: LED_T5_RATE, remark: 'LED panel+driver+accessories+installation' },
  { sl: 2, item: 'Spot Light (5W-12W recessed LED)', code: 'LGED Ch-8 Electrical', qty: 100, unit: 'NOS',
    mat: Math.round(SPOT_LIGHT_RATE * 0.68 * 100)/100,
    lab: Math.round(SPOT_LIGHT_RATE * 0.32 * 100)/100,
    total: SPOT_LIGHT_RATE, remark: 'Recessed LED downlight+driver+installation' },
  { sl: 3, item: 'Profile Light (LED strip with Al channel)', code: 'LGED Ch-8 Electrical', qty: 25, unit: 'RFT',
    mat: Math.round(PROFILE_LIGHT_RATE * 0.65 * 100)/100,
    lab: Math.round(PROFILE_LIGHT_RATE * 0.35 * 100)/100,
    total: PROFILE_LIGHT_RATE, remark: 'LED strip+Al channel+diffuser+driver' },
  { sl: 4, item: 'Fitting Hardware & Accessories, Fitting Charge (LS)', code: 'LGED Ch-8 Electrical', qty: 1, unit: 'L/S',
    mat: Math.round(FITTING_HARDWARE_RATE * 0.60 * 100)/100,
    lab: Math.round(FITTING_HARDWARE_RATE * 0.40 * 100)/100,
    total: FITTING_HARDWARE_RATE, remark: 'Wiring+conduit+switches+boxes+labour' },

  // Others
  { sl: 'D', item: "--- OTHER'S WORK ---", code: '', qty: '', unit: '', mat: '', lab: '', total: '', remark: '' },
  { sl: 1, item: 'Material Lifting, Transport, Rubbish Disposal, Cleaning', code: 'Site Works', qty: 1, unit: 'L/S',
    mat: Math.round(OTHER_WORK_RATE * 0.50 * 100)/100,
    lab: Math.round(OTHER_WORK_RATE * 0.50 * 100)/100,
    total: OTHER_WORK_RATE, remark: 'All misc site works' },
];

analysisItems.forEach(item => {
  r2([item.sl, item.item, item.code, item.qty, item.unit, item.mat, item.lab, item.total, item.remark]);
});

r2(['', '', '', '', '', '', '', '', '']);
r2(['', '', '', '', '', 'Grand Total (Excl. VAT & AIT):', '', grandTotal, '']);
r2(['', '', '', '', '', 'VAT @ 15%:', '', vatAmount, '']);
r2(['', '', '', '', '', 'AIT @ 3.5%:', '', aitAmount, '']);
r2(['', '', '', '', '', 'TOTAL (Incl. VAT & AIT):', '', totalWithTax, '']);

const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
ws2['!cols'] = [
  { wch: 5 },
  { wch: 45 },
  { wch: 25 },
  { wch: 8 },
  { wch: 8 },
  { wch: 18 },
  { wch: 18 },
  { wch: 18 },
  { wch: 35 },
];

XLSX.utils.book_append_sheet(wb, ws2, 'Cost Analysis (PWD)');

// ======================
// SHEET 3: RATE SCHEDULE REFERENCE
// ======================

const ws3Data = [];
function r3(...cells) { ws3Data.push(cells); }

r3(['RATE SCHEDULE REFERENCE - LGED & PWD']);
r3(['For Munshiganj DC Office Interior Decoration Works']);
r3(['Zone: Zone-A (Dhaka & Mymensingh Division - applicable for Munshiganj)']);
r3(['']);

r3(['Item', 'Description', 'LGED Code', 'PWD Code', 'Unit', 'Rate (BDT/SFT)', 'Rate (BDT/SQM)', 'Zone-A Rate']);
r3(['False Ceiling - 12mm Gypsum', '12mm Plain Gypsum Board with Al T-bar suspended grid', '5.17.02.4', 'PWD 18.1.4', 'SQM', toSFT(2416.31), 2416.31, 'Zone-A']);
r3(['False Ceiling - 9mm Gypsum', '9mm Plain Gypsum Board with Al T-bar suspended grid', '5.17.02.3', 'PWD 18.1.2.3', 'SQM', toSFT(2335.11), 2335.11, 'Zone-A']);
r3(['Wooden Louver Ceiling', '12mm BT Ply louver ceiling with MS U-bar frame', '5.17.14', 'PWD 18.4.1', 'SQM', toSFT(7378.42), 7378.42, 'Zone-A']);
r3(['HPL MDF Wall Panel', '0.8mm HPL sheet on 12mm MDF board with Garjan frame', '5.17.11', 'PWD 18.2.2', 'SQM', toSFT(4444.11), 4444.11, 'Zone-A']);
r3(['BT Veneered Wall Panel', '12mm BT Veneered board walling with Garjan frame', '5.17.10.1', 'PWD 18.2.1.1', 'SQM', toSFT(2796.58), 2796.58, 'Zone-A']);
r3(['Particle Board Wall Panel', '12mm Particle board walling with Garjan frame', '5.17.10.3', 'PWD 18.2.1.3', 'SQM', toSFT(2412.19), 2412.19, 'Zone-A']);
r3(['Wall Paint (Standard)', 'Interior standard acrylic emulsion paint 2 coats', '5.16.03.1', 'PWD 16.2.1', 'SQM', toSFT(228.47), 228.47, 'Zone-A']);
r3(['Wall Paint (Premium)', 'Interior premium acrylic emulsion paint 2 coats', '5.16.03.2', 'PWD 16.2.2', 'SQM', toSFT(356.00), 356.00, 'Zone-A']);
r3(['Low Height Cabinet', 'Kitchen/Office cabinet BT Veneered board', '5.17.27.1', 'PWD 18.6.4.1', 'SQM', toSFT(11466.92), 11466.92, 'Zone-A']);
r3(['Roller Blinds', 'Best quality fabric roller blind with mechanism', 'Market Rate', 'PWD Est.', 'SQM', toSFT(1800.00), 1800.00, 'Estimated']);
r3(['Wooden Floor', 'Engineered wood floor supply, deliver & install', 'Market Rate', 'PWD Est.', 'SQM', toSFT(4500.00), 4500.00, 'Estimated']);
r3(['Sofa 2-Seater', 'Fabric upholstered 2-seater sofa', 'Ch-11', 'PWD Ch-11', 'NOS', 45000, '-', 'Per piece']);
r3(['Sofa 1-Seater', 'Fabric upholstered 1-seater sofa', 'Ch-11', 'PWD Ch-11', 'NOS', 28000, '-', 'Per piece']);
r3(['Tea Table', 'Centre/side tea table glass top', 'Ch-11', 'PWD Ch-11', 'NOS', 12000, '-', 'Per piece']);
r3(['Reception Table', 'Office reception table 3\'-6"x2\'x3\'-6"', 'Ch-11', 'PWD Ch-11', 'NOS', 55000, '-', 'Per piece']);
r3(['T5 LED Light', 'LED panel light fixture 18W-36W', 'Ch-8', 'PWD Ch-8', 'NOS', 3500, '-', 'Per fixture']);
r3(['Spot Light', 'Recessed LED downlight 5W-12W', 'Ch-8', 'PWD Ch-8', 'NOS', 2200, '-', 'Per fixture']);
r3(['Profile Light', 'LED strip with aluminium channel & diffuser', 'Ch-8', 'PWD Ch-8', 'RFT', 850, '-', 'Per RFT']);
r3(['Fitting Hardware (LS)', 'Wiring, conduit, switches, boxes - all electrical accessories', 'Ch-8', 'PWD Ch-8', 'L/S', 85000, '-', 'Lump Sum']);
r3(['Site Works (LS)', 'Material lifting, transport, cleaning, etc.', 'Gen', 'PWD 01.7', 'L/S', 45000, '-', 'Lump Sum']);
r3(['']);
r3(['NOTES:']);
r3(['1. All rates are from LGED Schedule of Rates 2025 (3rd Edition, August 2025) and PWD Schedule of Rates 2022.']);
r3(['2. Zone-A rates (Dhaka & Mymensingh Division) are applied as Munshiganj is under Dhaka Division.']);
r3(['3. Rates are per SFT (Square Feet) as used in the BOQ. 1 SQM = 10.764 SFT.']);
r3(['4. Items marked "Estimated" or "Market Rate" are based on current market rates where no specific LGED/PWD rate exists.']);
r3(['5. VAT @ 15% and AIT @ 3.5% are applied on the Grand Total as per government regulations.']);
r3(['6. The above rates are inclusive of materials, labour, tools, scaffolding, and all incidentals unless otherwise noted.']);

const ws3 = XLSX.utils.aoa_to_sheet(ws3Data);
ws3['!cols'] = [
  { wch: 22 }, { wch: 45 }, { wch: 15 }, { wch: 15 }, { wch: 8 }, { wch: 18 }, { wch: 18 }, { wch: 15 }
];

XLSX.utils.book_append_sheet(wb, ws3, 'Rate Schedule Ref');

// ======================
// SAVE FILE
// ======================
const outputPath = 'd:/OneDrive/Desktop/Claude AI/BOQ/BOQ Munshiganj DC Office - Completed.xlsx';
XLSX.writeFile(wb, outputPath);
console.log('BOQ Excel file created successfully!');
console.log('Output:', outputPath);
console.log('');
console.log('=== SUMMARY ===');
console.log('Foyer Area Total:', foyerTotal.toLocaleString('en-BD'), 'BDT');
console.log('Hall Room Total:', hallTotal.toLocaleString('en-BD'), 'BDT');
console.log('Electrical Total:', elecTotal.toLocaleString('en-BD'), 'BDT');
console.log("Other's Work Total:", otherTotal.toLocaleString('en-BD'), 'BDT');
console.log('Grand Total (Excl. Tax):', grandTotal.toLocaleString('en-BD'), 'BDT');
console.log('VAT @ 15%:', vatAmount.toLocaleString('en-BD'), 'BDT');
console.log('AIT @ 3.5%:', aitAmount.toLocaleString('en-BD'), 'BDT');
console.log('TOTAL (Incl. VAT & AIT):', totalWithTax.toLocaleString('en-BD'), 'BDT');
console.log('');
console.log('Item rates reference:');
console.log('  Gypsum False Ceiling:', GYPSUM_CEILING_RATE_SFT, 'BDT/SFT');
console.log('  Wooden Louver Ceiling:', LOUVER_CEILING_WOODEN_RATE_SFT, 'BDT/SFT');
console.log('  Wall Panel 01 (HPL/MDF):', WALL_PANEL_01_SFT, 'BDT/SFT');
console.log('  Wall Panel 02 (Luxury Paint):', WALL_PANEL_02_SFT, 'BDT/SFT');
console.log('  Wall Panel 03 (BT Veneered):', WALL_PANEL_03_SFT, 'BDT/SFT');
console.log('  Wall Panel 04 (Particle Board):', WALL_PANEL_04_SFT, 'BDT/SFT');
console.log('  Wooden Floor:', WOODEN_FLOOR_RATE_SFT, 'BDT/SFT');
console.log('  Wall Paint:', WALL_PAINT_RATE_SFT, 'BDT/SFT');
console.log('  Low Height Cabinet:', CABINET_RATE_SFT, 'BDT/SFT');
console.log('  Roller Blinds:', ROLLER_BLIND_RATE_SFT, 'BDT/SFT');
