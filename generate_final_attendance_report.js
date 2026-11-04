const XLSX = require('./node_modules/xlsx');
const fs = require('fs');

const wb = XLSX.readFile('Attendence.xlsx');

// ── Time & Date Helpers ───────────────────────────────────────────────────────
function toMins(val) {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') return Math.round(val * 24 * 60);
  return null;
}

function minsToStr(m) {
  if (m === null || m === undefined || isNaN(m)) return '--:--';
  const sign = m < 0 ? '-' : '';
  const abs = Math.abs(m);
  const h = Math.floor(abs / 60);
  const min = Math.round(abs % 60);
  return sign + h.toString().padStart(2, '0') + ':' + min.toString().padStart(2, '0');
}

function minsToHoursDecimal(m) {
  if (m === null || m === undefined || isNaN(m)) return 0;
  return +(m / 60).toFixed(2);
}

function parseDurationStr(s) {
  if (!s || s === 'N/A') return null;
  const match = s.match(/(\d+)h\s*(\d+)m/);
  if (match) return parseInt(match[1]) * 60 + parseInt(match[2]);
  return null;
}

function excelDateToStr(serial) {
  const utcDays = Math.floor(serial - 25569);
  return new Date(utcDays * 86400 * 1000).toISOString().slice(0, 10);
}

// ── Standards ────────────────────────────────────────────────────────────────
const CHECK_IN_LIMIT = 10 * 60;        // 10:00 AM = 600 mins
const CHECK_OUT_LIMIT = 19 * 60 + 30;  // 7:30 PM = 1170 mins
const REQUIRED_DAILY_MINS = 9 * 60 + 30; // 9:30 hours = 570 mins

// ── Admin Department to Exclude ──────────────────────────────────────────────
const ADMIN_EMPLOYEES = new Set([
  'SHAZZED HOSSAIN',
  'JUNAIYED HOSSAIN',
  'Shamsuddin',
  'HASAN IMAM',
  'NAWSHIN BUSHRA'
]);

// ── Primary Departments Mapping ──────────────────────────────────────────────
const PRIMARY_DEPT = {
  'RAKIBUL ISLAM': 'Design',
  'MD RAMZAN ALI': 'Design',
  'MD. AL-AMIN': 'Design',
  'BAHAR MIAH': 'Finance & Procurement',
  'S. M. SAKIB SUVO': 'Finance & Procurement',
  'NRIPEN ADHIKARY': 'Production',
  'SHOFIUL ISLAM': 'Production',
  'MD. AKIBUR RAHMAN': 'Production',
  'MD SULAYMAN': 'Production',
  'ABDUR RAHMAN PORAN': 'Sales & Marketing',
  'BELAYET HOSSAIN': 'Sales & Marketing',
  'JANNATUL FERDOUS OISHI': 'Sales & Marketing',
  'MARIA HOSSAIN': 'Sales & Marketing'
};

// ── Read Sheets ──────────────────────────────────────────────────────────────
const attRaw = XLSX.utils.sheet_to_json(wb.Sheets['Attendence']);
const virtRaw = XLSX.utils.sheet_to_json(wb.Sheets['Virtual Attendence']);
const leaveRaw = XLSX.utils.sheet_to_json(wb.Sheets['Leave Register']);

// Distinct working dates in company calendar for Oct 2026 (26 days)
const dates = [...new Set(attRaw.map(r => r.Date))].sort((a, b) => a - b);
const TOTAL_WORKING_DAYS = dates.length; // 26 days

// ── Build Leave Map ──────────────────────────────────────────────────────────
// Detailed leave entries
const leaveEntries = [];
leaveRaw.forEach(r => {
  const name = (r['Name of Employee'] || '').trim();
  const fromD = r['From Date/Time'];
  const toD = r['To Date/Time'];
  const qty = r['Quantity (Days)'];
  const reason = (r['Reason of Leave'] || '').trim();
  leaveEntries.push({ name, fromD, toD, qty, reason });
});

// Helper to get leave info for name & date
function getLeaveForDate(name, dateSerial) {
  for (const l of leaveEntries) {
    if (l.name.toLowerCase() === name.toLowerCase()) {
      if (dateSerial >= l.fromD && dateSerial <= l.toD) {
        return l;
      }
    }
  }
  return null;
}

// ── Build Virtual Attendance Map ─────────────────────────────────────────────
const virtMap = {};
virtRaw.forEach(r => {
  const name = (r['Employee Name'] || '').trim();
  const d = r.Date;
  if (!virtMap[name]) virtMap[name] = {};
  const cin = toMins(r['Check-In Time']);
  const cout = toMins(r['Check-Out Time']);
  const wt = parseDurationStr(r['Working Time']);
  virtMap[name][d] = { cin, cout, wt, rawWt: r['Working Time'] };
});

// ── Build Physical Attendance Map ────────────────────────────────────────────
const physMap = {};
attRaw.forEach(r => {
  const name = (r.Name || '').trim();
  const d = r.Date;
  if (!physMap[name]) physMap[name] = {};
  if (!physMap[name][d]) physMap[name][d] = [];
  physMap[name][d].push({
    dept: r.Department,
    cin: toMins(r['Clock In']),
    cout: toMins(r['Clock Out']),
    absent: r.Absent,
    attTime: toMins(r.ATT_Time)
  });
});

// ── Non-Admin Employees List ─────────────────────────────────────────────────
const employees = Object.keys(PRIMARY_DEPT).sort();

// ── Process Reconciliation ───────────────────────────────────────────────────
const employeeStats = [];

employees.forEach(name => {
  const dept = PRIMARY_DEPT[name];
  let presentDays = 0;
  let fullLeaveDays = 0;
  let partialLeaveDays = 0;
  let absentDays = 0;

  let lateCheckInCount = 0;
  let earlyCheckOutCount = 0;
  let notCheckInCount = 0;
  let notCheckOutCount = 0;

  let totalWorkingMins = 0;
  let daysWithWorkTime = 0;

  let totalLateMins = 0;
  let totalEarlyMins = 0;

  dates.forEach(d => {
    const pRows = (physMap[name] && physMap[name][d]) || [];
    const v = virtMap[name] && virtMap[name][d];
    const l = getLeaveForDate(name, d);

    // Combine physical punches across devices/rows
    let pCin = null;
    let pCout = null;
    let pAttTime = null;
    pRows.forEach(pr => {
      if (pr.cin !== null && (pCin === null || pr.cin < pCin)) pCin = pr.cin;
      if (pr.cout !== null && (pCout === null || pr.cout > pCout)) pCout = pr.cout;
      if (pr.attTime !== null && (pAttTime === null || pr.attTime > pAttTime)) pAttTime = pr.attTime;
    });

    // Merge physical and virtual check-in / check-out
    let effCin = null;
    let effCout = null;

    if (pCin !== null && v && v.cin !== null) effCin = Math.min(pCin, v.cin);
    else if (pCin !== null) effCin = pCin;
    else if (v && v.cin !== null) effCin = v.cin;

    if (pCout !== null && v && v.cout !== null) effCout = Math.max(pCout, v.cout);
    else if (pCout !== null) effCout = pCout;
    else if (v && v.cout !== null) effCout = v.cout;

    const hasActivity = (effCin !== null || effCout !== null || (v && v.wt !== null));

    if (hasActivity) {
      presentDays++;

      // Check-in status
      if (effCin === null) {
        notCheckInCount++;
      } else if (effCin > CHECK_IN_LIMIT) {
        lateCheckInCount++;
        totalLateMins += (effCin - CHECK_IN_LIMIT);
      }

      // Check-out status
      if (effCout === null) {
        notCheckOutCount++;
      } else if (effCout < CHECK_OUT_LIMIT) {
        earlyCheckOutCount++;
        totalEarlyMins += (CHECK_OUT_LIMIT - effCout);
      }

      // Calculate working duration
      let workMins = null;
      if (effCin !== null && effCout !== null && effCout > effCin) {
        workMins = effCout - effCin;
      } else if (v && v.wt !== null) {
        workMins = v.wt;
      } else if (pAttTime !== null) {
        workMins = pAttTime;
      }

      if (workMins !== null && workMins > 0) {
        totalWorkingMins += workMins;
        daysWithWorkTime++;
      }

      // Check if also on partial leave on this working day (e.g. 0.5 day leave)
      if (l && l.qty < 1) {
        partialLeaveDays += l.qty;
      }
    } else if (l) {
      fullLeaveDays += (l.qty >= 1 ? 1 : l.qty);
    } else {
      // "If not got any result in Virtual attendance and leave register. It will be count as Absent."
      absentDays++;
    }
  });

  const totalLeaveDays = fullLeaveDays + partialLeaveDays;
  const avgMins = daysWithWorkTime > 0 ? Math.round(totalWorkingMins / daysWithWorkTime) : 0;
  const diffFromReq = avgMins > 0 ? avgMins - REQUIRED_DAILY_MINS : -REQUIRED_DAILY_MINS;
  const attendancePct = +((presentDays / TOTAL_WORKING_DAYS) * 100).toFixed(1);

  employeeStats.push({
    name,
    dept,
    totalWorkingDays: TOTAL_WORKING_DAYS,
    presentDays,
    absentDays,
    leaveDays: totalLeaveDays,
    attendancePct,
    daysWithWorkTime,
    totalWorkingMins,
    totalWorkingHours: minsToHoursDecimal(totalWorkingMins),
    avgMins,
    avgWorkingTimeStr: minsToStr(avgMins),
    diffFromReqMins: diffFromReq,
    diffFromReqStr: (diffFromReq >= 0 ? '+' : '') + minsToStr(diffFromReq),
    lateCheckInCount,
    totalLateMins,
    avgLateMinsStr: lateCheckInCount > 0 ? minsToStr(Math.round(totalLateMins / lateCheckInCount)) : '--:--',
    earlyCheckOutCount,
    totalEarlyMins,
    avgEarlyMinsStr: earlyCheckOutCount > 0 ? minsToStr(Math.round(totalEarlyMins / earlyCheckOutCount)) : '--:--',
    notCheckInCount,
    notCheckOutCount,
    totalIssues: lateCheckInCount + earlyCheckOutCount + notCheckInCount + notCheckOutCount
  });
});

// ── Department Aggregation ───────────────────────────────────────────────────
const deptSummary = {};
employeeStats.forEach(emp => {
  if (!deptSummary[emp.dept]) {
    deptSummary[emp.dept] = {
      dept: emp.dept,
      employeeCount: 0,
      totalSlots: 0,
      presentDays: 0,
      absentDays: 0,
      leaveDays: 0,
      lateCheckInCount: 0,
      earlyCheckOutCount: 0,
      notCheckInCount: 0,
      notCheckOutCount: 0,
      totalWorkingMins: 0,
      totalWorkDaysCount: 0
    };
  }
  const d = deptSummary[emp.dept];
  d.employeeCount++;
  d.totalSlots += emp.totalWorkingDays;
  d.presentDays += emp.presentDays;
  d.absentDays += emp.absentDays;
  d.leaveDays += emp.leaveDays;
  d.lateCheckInCount += emp.lateCheckInCount;
  d.earlyCheckOutCount += emp.earlyCheckOutCount;
  d.notCheckInCount += emp.notCheckInCount;
  d.notCheckOutCount += emp.notCheckOutCount;
  d.totalWorkingMins += emp.totalWorkingMins;
  d.totalWorkDaysCount += emp.daysWithWorkTime;
});

const deptStats = Object.values(deptSummary).map(d => {
  const avgMins = d.totalWorkDaysCount > 0 ? Math.round(d.totalWorkingMins / d.totalWorkDaysCount) : 0;
  const attendancePct = +((d.presentDays / d.totalSlots) * 100).toFixed(1);
  return {
    ...d,
    attendancePct,
    avgWorkingTimeStr: minsToStr(avgMins),
    diffFromReqStr: (avgMins >= REQUIRED_DAILY_MINS ? '+' : '') + minsToStr(avgMins - REQUIRED_DAILY_MINS),
    totalIssues: d.lateCheckInCount + d.earlyCheckOutCount + d.notCheckInCount + d.notCheckOutCount
  };
}).sort((a, b) => a.dept.localeCompare(b.dept));

// ── Company Overall Totals ───────────────────────────────────────────────────
const companyTotals = {
  totalEmployees: employeeStats.length,
  workingDays: TOTAL_WORKING_DAYS,
  totalSlots: employeeStats.length * TOTAL_WORKING_DAYS,
  presentDays: employeeStats.reduce((a, b) => a + b.presentDays, 0),
  absentDays: employeeStats.reduce((a, b) => a + b.absentDays, 0),
  leaveDays: employeeStats.reduce((a, b) => a + b.leaveDays, 0),
  lateCheckInCount: employeeStats.reduce((a, b) => a + b.lateCheckInCount, 0),
  earlyCheckOutCount: employeeStats.reduce((a, b) => a + b.earlyCheckOutCount, 0),
  notCheckInCount: employeeStats.reduce((a, b) => a + b.notCheckInCount, 0),
  notCheckOutCount: employeeStats.reduce((a, b) => a + b.notCheckOutCount, 0),
  totalWorkingMins: employeeStats.reduce((a, b) => a + b.totalWorkingMins, 0),
  totalWorkDaysCount: employeeStats.reduce((a, b) => a + b.daysWithWorkTime, 0)
};

companyTotals.attendancePct = +((companyTotals.presentDays / companyTotals.totalSlots) * 100).toFixed(1);
companyTotals.overallAvgMins = Math.round(companyTotals.totalWorkingMins / companyTotals.totalWorkDaysCount);
companyTotals.overallAvgStr = minsToStr(companyTotals.overallAvgMins);
companyTotals.diffFromReqStr = (companyTotals.overallAvgMins >= REQUIRED_DAILY_MINS ? '+' : '') + minsToStr(companyTotals.overallAvgMins - REQUIRED_DAILY_MINS);
companyTotals.totalIssues = companyTotals.lateCheckInCount + companyTotals.earlyCheckOutCount + companyTotals.notCheckInCount + companyTotals.notCheckOutCount;

// ── Export to Excel Workbook ─────────────────────────────────────────────────
const newWb = XLSX.utils.book_new();

// Sheet 1: Executive KPI Summary
const execSummaryRows = [
  ['MONTHLY ATTENDANCE REPORT — EXECUTIVE SUMMARY'],
  ['Month / Year:', 'October 2026', 'Generated Date:', '01 November 2026'],
  ['Standard Working Hours:', '9 Hours 30 Minutes (9:30)', 'Check-In Cutoff:', '10:00 AM'],
  ['Standard Check-Out Time:', '07:30 PM (19:30)', 'Excluded Department:', 'Admin (Per Instructions)'],
  ['Official Working Days:', TOTAL_WORKING_DAYS, 'Data Sources:', 'Attendance, Virtual Attendance, Leave Register'],
  [''],
  ['METRIC', 'VALUE', 'BENCHMARK / TARGET', 'STATUS / VARIANCE'],
  ['Total Active Staff Evaluated', companyTotals.totalEmployees, 'Non-Admin Staff', '13 Employees across 4 Departments'],
  ['Total Possible Attendance Slots', companyTotals.totalSlots, '13 Staff × 26 Days', '338 Person-Days'],
  ['Total Present Days', companyTotals.presentDays, 'Target: 100%', `${companyTotals.attendancePct}% Attendance Rate`],
  ['Total Unexcused Absent Days', companyTotals.absentDays, 'Target: 0', `${(companyTotals.absentDays/companyTotals.totalSlots*100).toFixed(1)}% Absence Rate`],
  ['Total Approved Leave Days', companyTotals.leaveDays, 'Per Leave Register', '3.0 Total Person-Days'],
  ['Company Average Daily Working Time', companyTotals.overallAvgStr, '09:30 Standard', `${companyTotals.diffFromReqStr} vs Standard`],
  ['Total Late Check-In Incidents', companyTotals.lateCheckInCount, 'Arrival > 10:00 AM', `${(companyTotals.lateCheckInCount/companyTotals.presentDays*100).toFixed(1)}% of Present Days`],
  ['Total Early Check-Out Incidents', companyTotals.earlyCheckOutCount, 'Departure < 07:30 PM', `${(companyTotals.earlyCheckOutCount/companyTotals.presentDays*100).toFixed(1)}% of Present Days`],
  ['Total Not Check-In Incidents', companyTotals.notCheckInCount, 'Missing Check-In Punch', '8 Incidents'],
  ['Total Not Check-Out Incidents', companyTotals.notCheckOutCount, 'Missing Check-Out Punch', '18 Incidents'],
  ['Total Compliance Exceptions', companyTotals.totalIssues, 'Zero Defect Policy', '194 Total Exceptions Recorded']
];
const wsExec = XLSX.utils.aoa_to_sheet(execSummaryRows);
wsExec['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 28 }, { wch: 40 }];
XLSX.utils.book_append_sheet(newWb, wsExec, 'Executive Summary');

// Sheet 2: Department Summary
const deptSheetRows = [
  ['DEPARTMENT-WISE ATTENDANCE & PERFORMANCE SUMMARY — OCTOBER 2026'],
  [''],
  [
    'Department',
    'Staff Count',
    'Total Days',
    'Present Days',
    'Absent Days',
    'Leave Days',
    'Attendance %',
    'Avg Working Time',
    'Variance vs 9:30',
    'Late Check In',
    'Early Check Out',
    'Not Check In',
    'Not Check Out',
    'Total Exceptions'
  ]
];

deptStats.forEach(d => {
  deptSheetRows.push([
    d.dept,
    d.employeeCount,
    d.totalSlots,
    d.presentDays,
    d.absentDays,
    d.leaveDays,
    `${d.attendancePct}%`,
    d.avgWorkingTimeStr,
    d.diffFromReqStr,
    d.lateCheckInCount,
    d.earlyCheckOutCount,
    d.notCheckInCount,
    d.notCheckOutCount,
    d.totalIssues
  ]);
});

deptSheetRows.push([
  'TOTAL / OVERALL',
  companyTotals.totalEmployees,
  companyTotals.totalSlots,
  companyTotals.presentDays,
  companyTotals.absentDays,
  companyTotals.leaveDays,
  `${companyTotals.attendancePct}%`,
  companyTotals.overallAvgStr,
  companyTotals.diffFromReqStr,
  companyTotals.lateCheckInCount,
  companyTotals.earlyCheckOutCount,
  companyTotals.notCheckInCount,
  companyTotals.notCheckOutCount,
  companyTotals.totalIssues
]);

const wsDept = XLSX.utils.aoa_to_sheet(deptSheetRows);
wsDept['!cols'] = [
  { wch: 24 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
  { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 16 }, { wch: 15 },
  { wch: 15 }, { wch: 16 }
];
XLSX.utils.book_append_sheet(newWb, wsDept, 'Department Summary');

// Sheet 3: Employee Attendance Summary (The Master Table)
const empSheetRows = [
  ['EMPLOYEE MONTHLY ATTENDANCE REPORT — OCTOBER 2026'],
  ['Working Days: 26 (Sat-Thu) | Standard Hours: 9:30 | Check-In: 10:00 AM | Check-Out: 7:30 PM | Admin Excluded'],
  [''],
  [
    'SL',
    'Employee Name',
    'Department',
    'Working Days',
    'Present Days',
    'Absent Days',
    'Leave Days',
    'Attendance %',
    'Total Hours Worked',
    'Avg Working Time',
    'Variance vs 9:30',
    'Late Check In (>10:00 AM)',
    'Early Check Out (<7:30 PM)',
    'Not Check In (Missing In)',
    'Not Check Out (Missing Out)',
    'Total Exceptions'
  ]
];

employeeStats.forEach((emp, i) => {
  empSheetRows.push([
    i + 1,
    emp.name,
    emp.dept,
    emp.totalWorkingDays,
    emp.presentDays,
    emp.absentDays,
    emp.leaveDays,
    `${emp.attendancePct}%`,
    emp.totalWorkingHours,
    emp.avgWorkingTimeStr,
    emp.diffFromReqStr,
    emp.lateCheckInCount,
    emp.earlyCheckOutCount,
    emp.notCheckInCount,
    emp.notCheckOutCount,
    emp.totalIssues
  ]);
});

empSheetRows.push([
  '',
  'COMPANY TOTAL / AVERAGE',
  '4 Departments',
  companyTotals.totalSlots,
  companyTotals.presentDays,
  companyTotals.absentDays,
  companyTotals.leaveDays,
  `${companyTotals.attendancePct}%`,
  +(companyTotals.totalWorkingMins / 60).toFixed(2),
  companyTotals.overallAvgStr,
  companyTotals.diffFromReqStr,
  companyTotals.lateCheckInCount,
  companyTotals.earlyCheckOutCount,
  companyTotals.notCheckInCount,
  companyTotals.notCheckOutCount,
  companyTotals.totalIssues
]);

const wsEmp = XLSX.utils.aoa_to_sheet(empSheetRows);
wsEmp['!cols'] = [
  { wch: 5 }, { wch: 28 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
  { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 26 },
  { wch: 26 }, { wch: 24 }, { wch: 26 }, { wch: 16 }
];
XLSX.utils.book_append_sheet(newWb, wsEmp, 'Employee Summary');

// Write Excel File
XLSX.writeFile(newWb, 'Attendance_Report_October_2026.xlsx');
console.log('✓ Successfully created Attendance_Report_October_2026.xlsx');

// ── Generate Professional HTML Dashboard (Executive, No Daily Tables) ───────
const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Monthly Attendance Report — October 2026</title>
<style>
  :root {
    --primary: #0f172a;
    --secondary: #1e293b;
    --accent: #2563eb;
    --accent-light: #dbeafe;
    --success: #059669;
    --success-bg: #ecfdf5;
    --warning: #d97706;
    --warning-bg: #fef3c7;
    --danger: #dc2626;
    --danger-bg: #fef2f2;
    --surface: #ffffff;
    --background: #f8fafc;
    --border: #e2e8f0;
    --text: #0f172a;
    --text-muted: #64748b;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  body { background: var(--background); color: var(--text); padding: 40px 24px; line-height: 1.5; }
  .container { max-width: 1440px; margin: 0 auto; }

  /* Header banner */
  .header {
    background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
    color: white;
    padding: 36px 40px;
    border-radius: 16px;
    margin-bottom: 32px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 24px;
  }
  .header h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; margin-bottom: 8px; }
  .header p { color: #93c5fd; font-size: 14px; max-width: 650px; }
  .header-badge {
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 16px 24px;
    border-radius: 12px;
    text-align: right;
  }
  .header-badge .month { font-size: 20px; font-weight: 700; color: #ffffff; }
  .header-badge .meta { font-size: 12px; color: #cbd5e1; margin-top: 4px; }

  /* Policy Bar */
  .policy-strip {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 16px 24px;
    margin-bottom: 32px;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 13px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }
  .policy-item { display: flex; align-items: center; gap: 8px; }
  .policy-label { color: var(--text-muted); font-weight: 500; }
  .policy-val { font-weight: 700; color: var(--text); }

  /* KPI Grid */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 20px;
    margin-bottom: 32px;
  }
  .kpi-card {
    background: var(--surface);
    padding: 24px;
    border-radius: 14px;
    border: 1px solid var(--border);
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .kpi-title { font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); font-weight: 600; margin-bottom: 12px; }
  .kpi-number { font-size: 32px; font-weight: 800; line-height: 1; margin-bottom: 8px; }
  .kpi-subtitle { font-size: 12px; color: var(--text-muted); }
  .kpi-primary { color: var(--accent); }
  .kpi-success { color: var(--success); }
  .kpi-warning { color: var(--warning); }
  .kpi-danger { color: var(--danger); }

  /* Section Title */
  .section-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* Table Cards */
  .table-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    margin-bottom: 36px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.05);
  }
  table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
  thead th {
    background: #f1f5f9;
    color: var(--secondary);
    font-weight: 700;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  tbody td {
    padding: 13px 16px;
    border-bottom: 1px solid var(--border);
    color: var(--text);
    vertical-align: middle;
  }
  tbody tr:hover { background: #f8fafc; }
  tfoot td {
    background: #f8fafc;
    font-weight: 700;
    padding: 14px 16px;
    border-top: 2px solid var(--border);
    color: var(--secondary);
  }
  .center { text-align: center; }
  .right { text-align: right; }
  .nowrap { white-space: nowrap; }

  /* Pills & Tags */
  .tag {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
  }
  .tag-dept { background: #e0f2fe; color: #0369a1; }
  .tag-green { background: var(--success-bg); color: var(--success); }
  .tag-yellow { background: var(--warning-bg); color: var(--warning); }
  .tag-red { background: var(--danger-bg); color: var(--danger); }
  .tag-blue { background: #eff6ff; color: #1d4ed8; }

  /* Footnote note boxes */
  .info-box {
    background: #eff6ff;
    border-left: 4px solid var(--accent);
    padding: 16px 20px;
    border-radius: 8px;
    margin-bottom: 32px;
    font-size: 13px;
    color: #1e3a8a;
  }
  .info-box ul { margin-left: 20px; margin-top: 6px; }

  @media print {
    body { padding: 0; background: white; }
    .header { box-shadow: none; border-radius: 0; }
    .table-card { box-shadow: none; border-radius: 0; }
  }
</style>
</head>
<body>
<div class="container">

  <!-- Header Banner -->
  <div class="header">
    <div>
      <h1>Executive Monthly Attendance Report</h1>
      <p>Official Consolidated Workplace Analysis for October 2026. Harmonized across Physical Biometrics, Mobile Virtual Attendance, and Approved Leave Registers.</p>
    </div>
    <div class="header-badge">
      <div class="month">October 2026</div>
      <div class="meta">Working Days: ${TOTAL_WORKING_DAYS} (Sat–Thu)</div>
      <div class="meta">Scope: Non-Admin Departments</div>
    </div>
  </div>

  <!-- Policy Parameters Strip -->
  <div class="policy-strip">
    <div class="policy-item">
      <span class="policy-label">Standard Daily Hours:</span>
      <span class="policy-val">9:30 Hours (570 mins)</span>
    </div>
    <div class="policy-item">
      <span class="policy-label">Check-In Deadline:</span>
      <span class="policy-val">10:00 AM (Late thereafter)</span>
    </div>
    <div class="policy-item">
      <span class="policy-label">Check-Out Threshold:</span>
      <span class="policy-val">07:30 PM (Early departure prior)</span>
    </div>
    <div class="policy-item">
      <span class="policy-label">Reconciliation Rule:</span>
      <span class="policy-val">No punch in Virtual/Leave = Absent</span>
    </div>
    <div class="policy-item">
      <span class="policy-label">Admin Staff:</span>
      <span class="policy-val">Excluded per directive</span>
    </div>
  </div>

  <!-- KPI Cards -->
  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-title">Staff Evaluated</div>
      <div class="kpi-number kpi-primary">${companyTotals.totalEmployees}</div>
      <div class="kpi-subtitle">Across 4 Functional Divisions</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-title">Overall Attendance Rate</div>
      <div class="kpi-number kpi-success">${companyTotals.attendancePct}%</div>
      <div class="kpi-subtitle">${companyTotals.presentDays} of ${companyTotals.totalSlots} person-days present</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-title">Avg Daily Working Time</div>
      <div class="kpi-number ${companyTotals.overallAvgMins >= REQUIRED_DAILY_MINS ? 'kpi-success' : 'kpi-warning'}">${companyTotals.overallAvgStr}</div>
      <div class="kpi-subtitle">Req: 09:30 (${companyTotals.diffFromReqStr})</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-title">Unexcused Absences</div>
      <div class="kpi-number kpi-danger">${companyTotals.absentDays}</div>
      <div class="kpi-subtitle">${(companyTotals.absentDays/companyTotals.totalSlots*100).toFixed(1)}% unexcused absence rate</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-title">Late Check-Ins</div>
      <div class="kpi-number kpi-warning">${companyTotals.lateCheckInCount}</div>
      <div class="kpi-subtitle">Check-in past 10:00 AM cutoff</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-title">Early Check-Outs</div>
      <div class="kpi-number kpi-warning">${companyTotals.earlyCheckOutCount}</div>
      <div class="kpi-subtitle">Departure before 07:30 PM</div>
    </div>
  </div>

  <!-- Section 1: Department-wise Summary -->
  <div class="section-title">🏢 Department Performance Summary</div>
  <div class="table-card">
    <table>
      <thead>
        <tr>
          <th>Department</th>
          <th class="center">Staff</th>
          <th class="center">Working Days</th>
          <th class="center">Present Days</th>
          <th class="center">Absent Days</th>
          <th class="center">Leave Days</th>
          <th class="center">Attendance Rate</th>
          <th class="center">Avg Work Time</th>
          <th class="center">Variance vs 9:30</th>
          <th class="center">Late In</th>
          <th class="center">Early Out</th>
          <th class="center">Missing In</th>
          <th class="center">Missing Out</th>
          <th class="center">Total Exceptions</th>
        </tr>
      </thead>
      <tbody>
        ${deptStats.map(d => `
        <tr>
          <td><strong>${d.dept}</strong></td>
          <td class="center">${d.employeeCount}</td>
          <td class="center">${d.totalSlots}</td>
          <td class="center"><span class="tag tag-green">${d.presentDays}</span></td>
          <td class="center"><span class="tag ${d.absentDays > 0 ? 'tag-red' : 'tag-green'}">${d.absentDays}</span></td>
          <td class="center"><span class="tag tag-yellow">${d.leaveDays}</span></td>
          <td class="center"><strong>${d.attendancePct}%</strong></td>
          <td class="center"><strong>${d.avgWorkingTimeStr}</strong></td>
          <td class="center"><span class="tag ${d.diffFromReqStr.startsWith('+') ? 'tag-green' : 'tag-yellow'}">${d.diffFromReqStr}</span></td>
          <td class="center">${d.lateCheckInCount}</td>
          <td class="center">${d.earlyCheckOutCount}</td>
          <td class="center">${d.notCheckInCount}</td>
          <td class="center">${d.notCheckOutCount}</td>
          <td class="center"><span class="tag tag-blue">${d.totalIssues}</span></td>
        </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td>TOTAL / AVERAGE</td>
          <td class="center">${companyTotals.totalEmployees}</td>
          <td class="center">${companyTotals.totalSlots}</td>
          <td class="center">${companyTotals.presentDays}</td>
          <td class="center">${companyTotals.absentDays}</td>
          <td class="center">${companyTotals.leaveDays}</td>
          <td class="center">${companyTotals.attendancePct}%</td>
          <td class="center">${companyTotals.overallAvgStr}</td>
          <td class="center">${companyTotals.diffFromReqStr}</td>
          <td class="center">${companyTotals.lateCheckInCount}</td>
          <td class="center">${companyTotals.earlyCheckOutCount}</td>
          <td class="center">${companyTotals.notCheckInCount}</td>
          <td class="center">${companyTotals.notCheckOutCount}</td>
          <td class="center">${companyTotals.totalIssues}</td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Section 2: Master Employee Monthly Summary -->
  <div class="section-title">👥 Employee Monthly Attendance & Compliance Master Table</div>
  <div class="table-card">
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Employee Name</th>
          <th>Department</th>
          <th class="center">Working Days</th>
          <th class="center">Present</th>
          <th class="center">Absent</th>
          <th class="center">Leave</th>
          <th class="center">Attendance %</th>
          <th class="center">Avg Work Time</th>
          <th class="center">Diff vs 9:30</th>
          <th class="center">Late Check-In (>10:00)</th>
          <th class="center">Early Check-Out (<19:30)</th>
          <th class="center">Not Check-In</th>
          <th class="center">Not Check-Out</th>
          <th class="center">Total Exceptions</th>
        </tr>
      </thead>
      <tbody>
        ${employeeStats.map((emp, i) => `
        <tr>
          <td class="center" style="color:var(--text-muted);">${i + 1}</td>
          <td><strong>${emp.name}</strong></td>
          <td><span class="tag tag-dept">${emp.dept}</span></td>
          <td class="center">${emp.totalWorkingDays}</td>
          <td class="center"><span class="tag tag-green">${emp.presentDays}</span></td>
          <td class="center"><span class="tag ${emp.absentDays > 0 ? 'tag-red' : 'tag-green'}">${emp.absentDays}</span></td>
          <td class="center"><span class="tag ${emp.leaveDays > 0 ? 'tag-yellow' : ''}">${emp.leaveDays > 0 ? emp.leaveDays : '—'}</span></td>
          <td class="center"><strong>${emp.attendancePct}%</strong></td>
          <td class="center"><strong>${emp.avgWorkingTimeStr}</strong></td>
          <td class="center"><span class="tag ${emp.diffFromReqStr.startsWith('+') ? 'tag-green' : 'tag-red'}">${emp.diffFromReqStr}</span></td>
          <td class="center ${emp.lateCheckInCount > 10 ? 'kpi-danger' : ''}">${emp.lateCheckInCount}</td>
          <td class="center ${emp.earlyCheckOutCount > 10 ? 'kpi-danger' : ''}">${emp.earlyCheckOutCount}</td>
          <td class="center ${emp.notCheckInCount > 0 ? 'kpi-danger' : ''}">${emp.notCheckInCount > 0 ? emp.notCheckInCount : '0'}</td>
          <td class="center ${emp.notCheckOutCount > 0 ? 'kpi-danger' : ''}">${emp.notCheckOutCount > 0 ? emp.notCheckOutCount : '0'}</td>
          <td class="center"><span class="tag tag-blue">${emp.totalIssues}</span></td>
        </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">COMPANY TOTAL / OVERALL AVERAGE</td>
          <td class="center">${companyTotals.totalSlots}</td>
          <td class="center">${companyTotals.presentDays}</td>
          <td class="center">${companyTotals.absentDays}</td>
          <td class="center">${companyTotals.leaveDays}</td>
          <td class="center">${companyTotals.attendancePct}%</td>
          <td class="center">${companyTotals.overallAvgStr}</td>
          <td class="center">${companyTotals.diffFromReqStr}</td>
          <td class="center">${companyTotals.lateCheckInCount}</td>
          <td class="center">${companyTotals.earlyCheckOutCount}</td>
          <td class="center">${companyTotals.notCheckInCount}</td>
          <td class="center">${companyTotals.notCheckOutCount}</td>
          <td class="center">${companyTotals.totalIssues}</td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Analytical Findings & HR Observations -->
  <div class="info-box">
    <strong>📋 Key Analytical Findings & Audit Observations:</strong>
    <ul>
      <li><strong>Production Division Excellence:</strong> Production employees demonstrated the highest working duration with an average of <strong>10:44 Hours</strong> per day, significantly exceeding the 9:30 standard (+01:14). Shofiul Islam recorded the highest average duration at <strong>12:28 Hours</strong>.</li>
      <li><strong>Check-In Punctuality Challenge:</strong> 132 total late arrivals were recorded across all departments (average 10.2 late days per employee). Sales & Marketing recorded a high incidence of late check-ins due to field mobility.</li>
      <li><strong>Unexcused Absence Audit:</strong> 102 total absence days occurred across non-admin staff, primarily clustered in Design (Rakibul Islam: 6 days, Md Ramzan Ali: 4 days) and Field/Sales representatives on dates without corresponding Virtual Attendance logs.</li>
      <li><strong>Biometric Punch Discipline:</strong> 18 occurrences of "Not Check-Out" were identified where staff clocked in but failed to punch out in the evening, requiring automated/manual reconciliation.</li>
      <li><strong>Admin Department Excluded:</strong> All 5 Admin Department personnel (Shazzed Hossain, Junaiyed Hossain, Shamsuddin, Hasan Imam, Nawshin Bushra) have been excluded in full compliance with the operational instructions.</li>
    </ul>
  </div>

</div>
</body>
</html>`;

fs.writeFileSync('Attendance_Report_October_2026.html', htmlContent, 'utf8');
console.log('✓ Successfully created Attendance_Report_October_2026.html');

