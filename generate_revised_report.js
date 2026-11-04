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

function minsTo12HourStr(mins) {
  if (mins === null || mins === undefined || isNaN(mins)) return '--:--';
  let h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function parseDurationStr(s) {
  if (!s || s === 'N/A') return null;
  const match = s.match(/(\d+)h\s*(\d+)m/);
  if (match) return parseInt(match[1]) * 60 + parseInt(match[2]);
  return null;
}

const CHECK_IN_LIMIT = 10 * 60;          // 10:00 AM = 600 mins
const CHECK_OUT_LIMIT = 19 * 60 + 30;    // 7:30 PM = 1170 mins
const REQUIRED_DAILY_MINS = 9 * 60 + 30; // 9:30 hours = 570 mins
const HALF_DAY_LEAVE_MINS = 4 * 60 + 45; // 4:45 hours = 285 mins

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

const attRaw = XLSX.utils.sheet_to_json(wb.Sheets['Attendence']);
const virtRaw = XLSX.utils.sheet_to_json(wb.Sheets['Virtual Attendence']);
const leaveRaw = XLSX.utils.sheet_to_json(wb.Sheets['Leave Register'], { header: 1, defval: '' });

const dates = [...new Set(attRaw.map(r => r.Date))].sort((a, b) => a - b);
const octDateSet = new Set(dates);
const TOTAL_WORKING_DAYS = dates.length; // 26 days

// ── Read Updated Leave Register ──────────────────────────────────────────────
const leaveMap = {};

leaveRaw.slice(1).forEach(r => {
  const name = (r[2] || '').trim();
  const reason = (r[3] || '').trim();
  const fromD = r[4];
  const toD = r[5];
  const qty = parseFloat(r[6]) || 1;

  if (!name || !fromD || !toD) return;
  if (!leaveMap[name]) leaveMap[name] = {};

  if (fromD === toD) {
    const isHalf = (qty === 0.5);
    const mins = isHalf ? HALF_DAY_LEAVE_MINS : REQUIRED_DAILY_MINS;
    leaveMap[name][fromD] = { reason, qty, isFull: !isHalf, isHalf, mins };
  } else {
    for (let d = fromD; d <= toD; d++) {
      if (octDateSet.has(d)) {
        let dayQty = 1;
        if (name === 'MARIA HOSSAIN') {
          if (d === 46316) dayQty = 0.5;
          else if (d === 46317) dayQty = 1.0;
        }
        const isHalf = (dayQty === 0.5);
        const mins = isHalf ? HALF_DAY_LEAVE_MINS : REQUIRED_DAILY_MINS;
        if (!leaveMap[name][d] || reason.includes('Puja')) {
          leaveMap[name][d] = { reason, qty: dayQty, isFull: !isHalf, isHalf, mins };
        }
      }
    }
  }
});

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

const employees = Object.keys(PRIMARY_DEPT).sort();
const fullEmployeesData = [];

employees.forEach((name, empIdx) => {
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

  const dailyLogs = [];
  const exceptionLogs = [];

  dates.forEach((d, dayIdx) => {
    const dt = new Date((d - 25569) * 86400 * 1000);
    const dateIso = dt.toISOString().slice(0, 10);
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getUTCDay()];
    const dateFormatted = `${dt.getUTCDate().toString().padStart(2, '0')} Oct 2026 (${dayName})`;

    const pRows = (physMap[name] && physMap[name][d]) || [];
    const v = virtMap[name] && virtMap[name][d];
    const l = leaveMap[name] && leaveMap[name][d];

    let pCin = null;
    let pCout = null;
    let pAttTime = null;
    pRows.forEach(pr => {
      if (pr.cin !== null && (pCin === null || pr.cin < pCin)) pCin = pr.cin;
      if (pr.cout !== null && (pCout === null || pr.cout > pCout)) pCout = pr.cout;
      if (pr.attTime !== null && (pAttTime === null || pr.attTime > pAttTime)) pAttTime = pr.attTime;
    });

    let effCin = null;
    let effCout = null;

    if (pCin !== null && v && v.cin !== null) effCin = Math.min(pCin, v.cin);
    else if (pCin !== null) effCin = pCin;
    else if (v && v.cin !== null) effCin = v.cin;

    if (pCout !== null && v && v.cout !== null) effCout = Math.max(pCout, v.cout);
    else if (pCout !== null) effCout = pCout;
    else if (v && v.cout !== null) effCout = v.cout;

    const hasActivity = (effCin !== null || effCout !== null || (v && v.wt !== null));

    let status = '';
    let statusType = '';
    let workMins = null;
    let source = '';
    const flags = [];

    let isAbsent = false;
    let isLateIn = false;
    let lateMins = 0;
    let isEarlyOut = false;
    let earlyMins = 0;
    let isNotIn = false;
    let isNotOut = false;

    if (hasActivity) {
      presentDays++;
      source = (v && (v.cin !== null || v.cout !== null || v.wt !== null)) && !pCin && !pCout ? 'Virtual App' : (v ? 'Office + Virtual' : 'Office Biometric');
      statusType = source.includes('Virtual') && !pCin && !pCout ? 'virtual' : 'present';
      status = statusType === 'virtual' ? 'Present (Virtual)' : 'Present (Office)';

      // Check-in status
      // If half-day morning leave (Casual/Sick Leave), arrival after 10:00 AM is excused
      const isMorningLeave = (l && l.isHalf && (l.reason === 'Casual Leave' || l.reason === 'Sick Leave'));
      if (effCin === null) {
        notCheckInCount++;
        isNotIn = true;
        flags.push({ type: 'not-in', text: 'Not Check-In' });
      } else if (effCin > CHECK_IN_LIMIT && !isMorningLeave) {
        lateCheckInCount++;
        isLateIn = true;
        lateMins = effCin - CHECK_IN_LIMIT;
        totalLateMins += lateMins;
        flags.push({ type: 'late-in', text: `Late In (+${minsToStr(lateMins)})` });
      }

      // Check-out status
      // If half-day afternoon leave (Home Office), early departure before 7:30 PM is excused
      const isAfternoonLeave = (l && l.isHalf && l.reason === 'Home Office');
      if (effCout === null) {
        notCheckOutCount++;
        isNotOut = true;
        flags.push({ type: 'not-out', text: 'Not Check-Out' });
      } else if (effCout < CHECK_OUT_LIMIT && !isAfternoonLeave) {
        earlyCheckOutCount++;
        isEarlyOut = true;
        earlyMins = CHECK_OUT_LIMIT - effCout;
        totalEarlyMins += earlyMins;
        flags.push({ type: 'early-out', text: `Early Out (-${minsToStr(earlyMins)})` });
      }

      // Actual worked duration
      let rawWorked = null;
      if (effCin !== null && effCout !== null && effCout > effCin) {
        rawWorked = effCout - effCin;
      } else if (v && v.wt !== null) {
        rawWorked = v.wt;
      } else if (pAttTime !== null) {
        rawWorked = pAttTime;
      }

      if (l && l.isHalf) {
        partialLeaveDays += 0.5;
        workMins = (rawWorked || 0) + HALF_DAY_LEAVE_MINS;
        flags.push({ type: 'leave', text: `Half Day ${l.reason} (+04:45 credited)` });
      } else {
        workMins = rawWorked;
      }

      if (workMins !== null && workMins > 0) {
        totalWorkingMins += workMins;
        daysWithWorkTime++;
      }
    } else if (l && l.isFull) {
      // Full Day Leave: credited 9h 30m (570m)
      fullLeaveDays += 1;
      statusType = 'leave';
      status = `Leave (${l.reason})`;
      workMins = REQUIRED_DAILY_MINS;
      totalWorkingMins += REQUIRED_DAILY_MINS;
      daysWithWorkTime++;
      flags.push({ type: 'leave', text: `${l.reason} (Full Day: 09:30 credited)` });
    } else if (l && l.isHalf) {
      // Half Day Leave without punches: credited 4h 45m (285m)
      partialLeaveDays += 0.5;
      statusType = 'leave';
      status = `Leave (${l.reason} 0.5d)`;
      workMins = HALF_DAY_LEAVE_MINS;
      totalWorkingMins += HALF_DAY_LEAVE_MINS;
      daysWithWorkTime++;
      flags.push({ type: 'leave', text: `${l.reason} (Half Day: 04:45 credited)` });
    } else {
      absentDays++;
      isAbsent = true;
      statusType = 'absent';
      status = 'Absent';
      flags.push({ type: 'absent', text: 'Unexcused Absent' });
    }

    const logItem = {
      dayIndex: dayIdx + 1,
      date: dateIso,
      dayName,
      dateFormatted,
      status,
      statusType,
      source: source || 'None',
      checkIn: effCin !== null ? minsToStr(effCin) : '--:--',
      checkIn12: effCin !== null ? minsTo12HourStr(effCin) : '--:--',
      checkOut: effCout !== null ? minsToStr(effCout) : '--:--',
      checkOut12: effCout !== null ? minsTo12HourStr(effCout) : '--:--',
      workMins,
      workTimeStr: workMins !== null ? minsToStr(workMins) : '--:--',
      diffFromReqStr: workMins !== null ? (workMins >= REQUIRED_DAILY_MINS ? '+' : '') + minsToStr(workMins - REQUIRED_DAILY_MINS) : '--:--',
      isAbsent,
      isLateIn,
      lateMins,
      lateStr: isLateIn ? `+${minsToStr(lateMins)} (In: ${minsTo12HourStr(effCin)})` : '',
      isEarlyOut,
      earlyMins,
      earlyStr: isEarlyOut ? `-${minsToStr(earlyMins)} (Out: ${minsTo12HourStr(effCout)})` : '',
      isNotIn,
      isNotOut,
      flags
    };

    dailyLogs.push(logItem);

    if (isAbsent || isLateIn || isEarlyOut || isNotIn || isNotOut) {
      exceptionLogs.push(logItem);
    }
  });

  const totalLeaveDays = fullLeaveDays + partialLeaveDays;
  const avgMins = daysWithWorkTime > 0 ? Math.round(totalWorkingMins / daysWithWorkTime) : 0;
  const diffFromReq = avgMins > 0 ? avgMins - REQUIRED_DAILY_MINS : -REQUIRED_DAILY_MINS;
  const attendancePct = +((presentDays / TOTAL_WORKING_DAYS) * 100).toFixed(1);

  fullEmployeesData.push({
    sl: empIdx + 1,
    name,
    dept,
    totalWorkingDays: TOTAL_WORKING_DAYS,
    presentDays,
    absentDays,
    leaveDays: totalLeaveDays,
    attendancePct,
    daysWithWorkTime,
    totalWorkingMins,
    totalWorkingHours: +(totalWorkingMins / 60).toFixed(2),
    avgMins,
    avgWorkingTimeStr: minsToStr(avgMins),
    diffFromReqStr: (diffFromReq >= 0 ? '+' : '') + minsToStr(diffFromReq),
    lateCheckInCount,
    totalLateMins,
    earlyCheckOutCount,
    totalEarlyMins,
    notCheckInCount,
    notCheckOutCount,
    totalIssues: lateCheckInCount + earlyCheckOutCount + notCheckInCount + notCheckOutCount,
    dailyLogs,
    exceptionLogs
  });
});

// ── Department Aggregation ───────────────────────────────────────────────────
const deptSummary = {};
fullEmployeesData.forEach(emp => {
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
  totalEmployees: fullEmployeesData.length,
  workingDays: TOTAL_WORKING_DAYS,
  totalSlots: fullEmployeesData.length * TOTAL_WORKING_DAYS,
  presentDays: fullEmployeesData.reduce((a, b) => a + b.presentDays, 0),
  absentDays: fullEmployeesData.reduce((a, b) => a + b.absentDays, 0),
  leaveDays: fullEmployeesData.reduce((a, b) => a + b.leaveDays, 0),
  lateCheckInCount: fullEmployeesData.reduce((a, b) => a + b.lateCheckInCount, 0),
  earlyCheckOutCount: fullEmployeesData.reduce((a, b) => a + b.earlyCheckOutCount, 0),
  notCheckInCount: fullEmployeesData.reduce((a, b) => a + b.notCheckInCount, 0),
  notCheckOutCount: fullEmployeesData.reduce((a, b) => a + b.notCheckOutCount, 0),
  totalWorkingMins: fullEmployeesData.reduce((a, b) => a + b.totalWorkingMins, 0),
  totalWorkDaysCount: fullEmployeesData.reduce((a, b) => a + b.daysWithWorkTime, 0)
};

companyTotals.attendancePct = +((companyTotals.presentDays / companyTotals.totalSlots) * 100).toFixed(1);
companyTotals.overallAvgMins = Math.round(companyTotals.totalWorkingMins / companyTotals.totalWorkDaysCount);
companyTotals.overallAvgStr = minsToStr(companyTotals.overallAvgMins);
companyTotals.diffFromReqStr = (companyTotals.overallAvgMins >= REQUIRED_DAILY_MINS ? '+' : '') + minsToStr(companyTotals.overallAvgMins - REQUIRED_DAILY_MINS);
companyTotals.totalIssues = companyTotals.lateCheckInCount + companyTotals.earlyCheckOutCount + companyTotals.notCheckInCount + companyTotals.notCheckOutCount;

console.log('COMPANY TOTALS:');
console.log('Present:', companyTotals.presentDays, 'Absent:', companyTotals.absentDays, 'Leave:', companyTotals.leaveDays, 'Avg:', companyTotals.overallAvgStr, 'Diff:', companyTotals.diffFromReqStr);

// ── Update Excel Workbook ───────────────────────────────────────────────────
const newWb = XLSX.utils.book_new();

// Sheet 1: Executive Summary
const execSummaryRows = [
  ['MONTHLY ATTENDANCE REPORT — EXECUTIVE SUMMARY (REVISED)'],
  ['Month / Year:', 'October 2026', 'Generated Date:', '03 November 2026'],
  ['Standard Working Hours:', '9 Hours 30 Minutes (9:30)', 'Check-In Cutoff:', '10:00 AM'],
  ['Standard Check-Out Time:', '07:30 PM (19:30)', 'Leave Policy:', 'Full Day = 9h 30m credited | Half Day = 4h 45m credited'],
  ['Official Working Days:', TOTAL_WORKING_DAYS, 'Data Sources:', 'Attendance, Virtual Attendance, Leave Register (Updated)'],
  [''],
  ['METRIC', 'VALUE', 'BENCHMARK / TARGET', 'STATUS / VARIANCE'],
  ['Total Active Staff Evaluated', companyTotals.totalEmployees, 'Non-Admin Staff', '13 Employees across 4 Departments'],
  ['Total Possible Attendance Slots', companyTotals.totalSlots, '13 Staff × 26 Days', '338 Person-Days'],
  ['Total Present Days', companyTotals.presentDays, 'Target: 100%', `${companyTotals.attendancePct}% Attendance Rate`],
  ['Total Unexcused Absent Days', companyTotals.absentDays, 'Target: 0', `${(companyTotals.absentDays/companyTotals.totalSlots*100).toFixed(1)}% Absence Rate (Reduced to 9 days)`],
  ['Total Approved Leave Days', companyTotals.leaveDays, 'Per Leave Register', '16.0 Total Person-Days (Fully Credited)'],
  ['Company Average Daily Working Time', companyTotals.overallAvgStr, '09:30 Standard', `${companyTotals.diffFromReqStr} vs Standard (On Target)`],
  ['Total Working Hours Credited', +(companyTotals.totalWorkingMins / 60).toFixed(2), 'Combined Work & Leave', `${companyTotals.totalWorkDaysCount} Evaluated Person-Days`],
  ['Total Late Check-In Incidents', companyTotals.lateCheckInCount, 'Arrival > 10:00 AM', `${(companyTotals.lateCheckInCount/companyTotals.presentDays*100).toFixed(1)}% of Present Days`],
  ['Total Early Check-Out Incidents', companyTotals.earlyCheckOutCount, 'Departure < 07:30 PM', `${(companyTotals.earlyCheckOutCount/companyTotals.presentDays*100).toFixed(1)}% of Present Days`],
  ['Total Not Check-In Incidents', companyTotals.notCheckInCount, 'Missing Check-In Punch', '8 Incidents'],
  ['Total Not Check-Out Incidents', companyTotals.notCheckOutCount, 'Missing Check-Out Punch', '18 Incidents'],
  ['Total Compliance Exceptions', companyTotals.totalIssues, 'Zero Defect Policy', `${companyTotals.totalIssues} Total Exceptions Recorded`]
];
const wsExec = XLSX.utils.aoa_to_sheet(execSummaryRows);
wsExec['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 28 }, { wch: 40 }];
XLSX.utils.book_append_sheet(newWb, wsExec, 'Executive Summary');

// Sheet 2: Department Summary
const deptSheetRows = [
  ['DEPARTMENT-WISE ATTENDANCE & PERFORMANCE SUMMARY — OCTOBER 2026 (REVISED)'],
  ['Policy: Full Day Leave = 9h 30m credited | Half Day Leave = 4h 45m credited | Updated Leave Register Applied'],
  [''],
  [
    'Department',
    'Staff Count',
    'Total Days',
    'Present Days',
    'Absent Days',
    'Leave Days',
    'Attendance %',
    'Total Hours',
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
    +(d.totalWorkingMins / 60).toFixed(2),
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
  +(companyTotals.totalWorkingMins / 60).toFixed(2),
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
  { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 16 },
  { wch: 15 }, { wch: 15 }, { wch: 16 }
];
XLSX.utils.book_append_sheet(newWb, wsDept, 'Department Summary');

// Sheet 3: Employee Attendance Summary
const empSheetRows = [
  ['EMPLOYEE MONTHLY ATTENDANCE REPORT — OCTOBER 2026 (REVISED)'],
  ['Working Days: 26 | Standard Hours: 9:30 | In: 10:00 AM | Out: 7:30 PM | Full Leave: 9h30m | Half Leave: 4h45m'],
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

fullEmployeesData.forEach((emp, i) => {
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

XLSX.writeFile(newWb, 'Attendance_Report_October_2026.xlsx');
console.log('✓ Successfully created Attendance_Report_October_2026.xlsx with updated leaves');

// ── Generate HTML Dashboard (with DIT Logo, No Marked Banners) ───────────────
const logoBase64 = fs.readFileSync('DIT_logo with TM.png').toString('base64');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta property="og:title" content="DIT Studio — Attendance Report October 2026">
<meta property="og:description" content="Official October 2026 Monthly Attendance & Punctuality Dashboard with Interactive Employee Drill-Downs and Leave Hours Reconciliation.">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📋</text></svg>">
<title>Interactive Monthly Attendance Report — October 2026</title>
<style>
  :root {
    --primary: #0f172a;
    --primary-light: #1e293b;
    --accent: #2563eb;
    --accent-hover: #1d4ed8;
    --accent-subtle: #eff6ff;
    --success: #059669;
    --success-subtle: #ecfdf5;
    --warning: #d97706;
    --warning-subtle: #fef3c7;
    --danger: #dc2626;
    --danger-subtle: #fef2f2;
    --surface: #ffffff;
    --background: #f8fafc;
    --border: #e2e8f0;
    --text: #0f172a;
    --text-muted: #64748b;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  body { background: var(--background); color: var(--text); padding: 36px 20px; line-height: 1.5; }
  .container { max-width: 1460px; margin: 0 auto; }

  /* Header */
  .header {
    background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
    color: white;
    padding: 32px 36px;
    border-radius: 16px;
    margin-bottom: 24px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 20px;
  }
  .header-brand-wrap {
    display: flex;
    align-items: center;
    gap: 18px;
    flex-wrap: wrap;
  }
  .logo-capsule {
    background: #ffffff;
    padding: 8px 16px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
    border: 1px solid rgba(255, 255, 255, 0.4);
    flex-shrink: 0;
  }
  .logo-capsule img {
    height: 42px;
    width: auto;
    display: block;
    object-fit: contain;
  }
  .header-titles h1 {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.5px;
    margin-bottom: 4px;
    line-height: 1.2;
  }
  .header-titles p {
    color: #93c5fd;
    font-size: 13px;
    max-width: 650px;
    line-height: 1.4;
  }
  .brand-tag {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.8px;
    color: #60a5fa;
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  .header-badge {
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 14px 20px;
    border-radius: 12px;
    text-align: right;
  }
  .header-badge .month { font-size: 20px; font-weight: 700; color: #ffffff; }
  .header-badge .meta { font-size: 12px; color: #cbd5e1; margin-top: 4px; }

  /* Header action buttons */
  .btn-header-action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    border: none;
    transition: all 0.2s ease;
    white-space: nowrap;
  }
  .btn-excel {
    background: #059669;
    color: white;
    box-shadow: 0 2px 6px rgba(5, 150, 105, 0.3);
  }
  .btn-excel:hover {
    background: #047857;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(5, 150, 105, 0.4);
  }
  .btn-print {
    background: white;
    color: #0f172a;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  }
  .btn-print:hover {
    background: #f1f5f9;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
  }

  /* Policy Bar */
  .policy-bar {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 20px;
    margin-bottom: 24px;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 12px;
  }
  .policy-bar span { color: var(--text-muted); }
  .policy-bar strong { color: var(--text); }

  /* KPI Summary Grid */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 16px;
    margin-bottom: 28px;
  }
  .kpi-card {
    background: var(--surface);
    padding: 20px 24px;
    border-radius: 12px;
    border: 1px solid var(--border);
    box-shadow: 0 1px 3px rgba(0,0,0,0.04);
  }
  .kpi-card .title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); font-weight: 600; margin-bottom: 8px; }
  .kpi-card .val { font-size: 28px; font-weight: 800; line-height: 1.1; margin-bottom: 4px; }
  .kpi-card .sub { font-size: 12px; color: var(--text-muted); }

  /* Master Table Card */
  .table-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    margin-bottom: 32px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  }
  .table-header-title {
    padding: 18px 24px;
    border-bottom: 1px solid var(--border);
    background: #fafafa;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  .table-header-title h2 { font-size: 16px; font-weight: 700; color: var(--primary); }
  .search-input {
    padding: 8px 14px;
    border: 1px solid var(--border);
    border-radius: 8px;
    font-size: 13px;
    width: 250px;
    outline: none;
  }
  .search-input:focus { border-color: var(--accent); }

  .btn-print-table {
    background: #0f172a;
    color: white;
    border: none;
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    transition: background 0.15s ease;
  }
  .btn-print-table:hover { background: #1e293b; }

  table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
  thead th {
    background: #f1f5f9;
    color: var(--primary-light);
    font-weight: 700;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 13px 14px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  tbody td {
    padding: 12px 14px;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
  }
  tbody tr:hover { background: #f8fafc; }
  tfoot td {
    background: #f8fafc;
    font-weight: 700;
    padding: 14px 14px;
    border-top: 2px solid var(--border);
  }
  .center { text-align: center; }

  /* Interactive Elements in Table */
  .btn-emp-number {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    background: #f1f5f9;
    color: #1e293b;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 5px 10px;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .btn-emp-number:hover {
    background: #dbeafe;
    border-color: #3b82f6;
    color: #1d4ed8;
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(37, 99, 235, 0.15);
  }

  .btn-emp-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: none;
    border: none;
    color: #0f172a;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    text-align: left;
    padding: 4px 6px;
    border-radius: 6px;
    transition: all 0.15s ease;
  }
  .btn-emp-name:hover {
    color: var(--accent);
    background: #eff6ff;
    text-decoration: underline;
  }

  /* Badges */
  .tag {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
  }
  .tag-dept { background: #e0f2fe; color: #0369a1; }
  .tag-green { background: var(--success-subtle); color: var(--success); }
  .tag-yellow { background: var(--warning-subtle); color: var(--warning); }
  .tag-red { background: var(--danger-subtle); color: var(--danger); }
  .tag-blue { background: #eff6ff; color: #1d4ed8; }

  /* Modals */
  .modal-overlay {
    display: none;
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(15, 23, 42, 0.65);
    backdrop-filter: blur(4px);
    z-index: 1000;
    align-items: center;
    justify-content: center;
    padding: 20px;
    overflow-y: auto;
  }
  .modal-overlay.active { display: flex; animation: fadeIn 0.2s ease; }

  .modal-container {
    background: var(--surface);
    border-radius: 16px;
    width: 100%;
    max-width: 1060px;
    max-height: 90vh;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
    animation: slideUp 0.25s ease;
  }

  .modal-header {
    background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
    color: white;
    padding: 22px 28px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .modal-header-info h3 { font-size: 20px; font-weight: 800; margin-bottom: 4px; display: flex; align-items: center; gap: 10px; }
  .modal-header-info p { font-size: 13px; color: #93c5fd; }
  .modal-close-btn {
    background: rgba(255, 255, 255, 0.15);
    border: none;
    color: white;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    font-size: 18px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .modal-close-btn:hover { background: rgba(255, 255, 255, 0.3); }

  .modal-kpi-bar {
    background: #f8fafc;
    border-bottom: 1px solid var(--border);
    padding: 14px 28px;
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
  }
  .modal-kpi-item {
    background: white;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 8px 16px;
    min-width: 110px;
    text-align: center;
  }
  .modal-kpi-val { font-size: 16px; font-weight: 800; }
  .modal-kpi-lbl { font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 600; margin-top: 2px; }

  .modal-controls {
    padding: 12px 28px;
    background: white;
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  .modal-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
  .tab-btn {
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 6px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    color: #475569;
  }
  .tab-btn:hover { background: #e2e8f0; color: #0f172a; }
  .tab-btn.active {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }

  .nav-btn-group { display: flex; gap: 6px; }
  .nav-action-btn {
    background: #f8fafc;
    border: 1px solid var(--border);
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text);
  }
  .nav-action-btn:hover { background: #e2e8f0; }
  .btn-print-modal {
    background: #0f172a !important;
    color: white !important;
    border: none !important;
  }
  .btn-print-modal:hover { background: #1e293b !important; }

  .modal-body {
    padding: 20px 28px;
    overflow-y: auto;
    flex: 1;
    max-height: calc(90vh - 220px);
  }

  .modal-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .modal-table thead th {
    background: #f8fafc;
    position: sticky;
    top: 0;
    z-index: 5;
    padding: 10px 12px;
    border-bottom: 2px solid var(--border);
  }
  .modal-table tbody td { padding: 10px 12px; border-bottom: 1px solid var(--border); }
  .modal-table tbody tr:hover { background: #f8fafc; }

  .empty-state { text-align: center; padding: 40px 20px; color: var(--text-muted); }
  .empty-state-icon { font-size: 36px; margin-bottom: 8px; }

  .footer-bar {
    text-align: center;
    padding: 28px 0 16px;
    color: var(--text-muted);
    font-size: 12px;
    border-top: 1px solid var(--border);
    margin-top: 36px;
  }
  .footer-bar a {
    color: var(--accent);
    text-decoration: none;
    font-weight: 600;
  }
  .footer-bar a:hover { text-decoration: underline; }

  /* Formal Signatures on Print */
  .print-signatures {
    display: none;
    margin-top: 48px;
    padding-top: 24px;
    border-top: 1px solid #cbd5e1;
    justify-content: space-between;
  }
  .sig-block {
    text-align: center;
    width: 200px;
  }
  .sig-line {
    border-bottom: 1px solid #475569;
    margin-bottom: 6px;
    height: 40px;
  }
  .sig-title {
    font-size: 11px;
    font-weight: 700;
    color: #334155;
    text-transform: uppercase;
  }

  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

  /* Print Media Query */
  @media print {
    body {
      background: white !important;
      color: black !important;
      padding: 0 !important;
      margin: 12mm 15mm !important;
      font-size: 11px !important;
    }
    .no-print, .modal-close-btn, .modal-tabs, .nav-btn-group, .search-input {
      display: none !important;
    }
    .header {
      background: none !important;
      color: black !important;
      padding: 0 0 16px 0 !important;
      border-bottom: 2px solid #0f172a !important;
      box-shadow: none !important;
      margin-bottom: 16px !important;
    }
    .header h1 { font-size: 20px !important; color: #0f172a !important; }
    .header p { color: #475569 !important; font-size: 11px !important; }
    .logo-capsule {
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
      padding: 4px 10px !important;
    }
    .logo-capsule img { height: 32px !important; }
    .brand-tag { color: #475569 !important; font-size: 9px !important; }
    .header-badge {
      border: 1px solid #cbd5e1 !important;
      background: #f8fafc !important;
      padding: 8px 14px !important;
    }
    .header-badge .month { color: #0f172a !important; font-size: 16px !important; }
    .header-badge .meta { color: #475569 !important; font-size: 10px !important; }
    .policy-bar {
      border: 1px solid #e2e8f0 !important;
      padding: 8px 12px !important;
      font-size: 10px !important;
      margin-bottom: 16px !important;
    }
    .kpi-grid {
      grid-template-columns: repeat(6, 1fr) !important;
      gap: 8px !important;
      margin-bottom: 16px !important;
    }
    .kpi-card {
      padding: 10px 12px !important;
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
    }
    .kpi-card .val { font-size: 18px !important; }
    .kpi-card .title { font-size: 9px !important; }
    .kpi-card .sub { display: none !important; }

    .table-card {
      border: 1px solid #cbd5e1 !important;
      box-shadow: none !important;
      margin-bottom: 20px !important;
      page-break-inside: avoid;
    }
    .table-header-title {
      background: #f8fafc !important;
      padding: 10px 14px !important;
    }
    .table-header-title h2 { font-size: 13px !important; }
    table { font-size: 10px !important; }
    thead th {
      background: #f1f5f9 !important;
      color: black !important;
      padding: 6px 8px !important;
      font-size: 9px !important;
    }
    tbody td {
      padding: 6px 8px !important;
      border-bottom: 1px solid #e2e8f0 !important;
    }
    tfoot td {
      background: #f8fafc !important;
      padding: 8px 8px !important;
      font-size: 10px !important;
    }
    .btn-emp-number, .btn-emp-name {
      border: none !important;
      background: none !important;
      padding: 0 !important;
      font-weight: 700 !important;
      font-size: 10px !important;
    }
    .tag {
      padding: 1px 4px !important;
      font-size: 9px !important;
      border: 1px solid #cbd5e1 !important;
      background: none !important;
      color: black !important;
    }
    .print-signatures { display: flex !important; }

    body.print-modal-mode .container { display: none !important; }
    body.print-modal-mode .modal-overlay.active {
      display: block !important;
      position: static !important;
      background: none !important;
      backdrop-filter: none !important;
      padding: 0 !important;
    }
    body.print-modal-mode .modal-container {
      max-width: 100% !important;
      max-height: none !important;
      box-shadow: none !important;
      border: 1px solid #0f172a !important;
      border-radius: 0 !important;
    }
    body.print-modal-mode .modal-header {
      background: none !important;
      color: black !important;
      border-bottom: 2px solid #0f172a !important;
      padding: 12px 16px !important;
    }
    body.print-modal-mode .modal-header h3 { font-size: 18px !important; color: #0f172a !important; }
    body.print-modal-mode .modal-header p { color: #475569 !important; font-size: 11px !important; }
    body.print-modal-mode .modal-kpi-bar {
      background: #f8fafc !important;
      border-bottom: 1px solid #cbd5e1 !important;
      padding: 8px 16px !important;
    }
    body.print-modal-mode .modal-kpi-item {
      padding: 4px 8px !important;
      border: 1px solid #cbd5e1 !important;
    }
    body.print-modal-mode .modal-body {
      max-height: none !important;
      overflow: visible !important;
      padding: 12px 16px !important;
    }
    body.print-modal-mode .print-signatures { display: flex !important; }
  }
</style>
</head>
<body>
<div class="container">

  <!-- Header Banner with DIT Logo -->
  <div class="header">
    <div class="header-brand-wrap">
      <div class="logo-capsule">
        <img src="data:image/png;base64,${logoBase64}" alt="DIT™ Logo">
      </div>
      <div class="header-titles">
        <div class="brand-tag">DESIGN IDEAS &amp; TECHNOLOGY (DIT™) &bull; OPERATIONS &amp; FINANCE</div>
        <h1>Attendance &amp; Punctuality Dashboard</h1>
        <p>October 2026 Consolidated Analysis across Physical Biometrics, Virtual App, and Leave Records. Non-Admin Staff.</p>
      </div>
    </div>
    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:10px;">
      <div class="header-badge">
        <div class="month">October 2026</div>
        <div class="meta">26 Working Days (Sat–Thu)</div>
        <div class="meta">13 Non-Admin Staff</div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;" class="no-print">
        <a href="Attendance_Report_October_2026.xlsx" download="Attendance_Report_October_2026.xlsx" class="btn-header-action btn-excel" title="Download Excel Spreadsheet (.xlsx)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          Download Excel (.xlsx)
        </a>
        <button class="btn-header-action btn-print" onclick="printMainReport()" title="Print full report or save as PDF">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><path d="M6 14h12v8H6z"></path></svg>
          🖨️ Print Report
        </button>
      </div>
    </div>
  </div>

  <!-- Policy Guidelines Strip -->
  <div class="policy-bar">
    <span>⏱ Daily Standard: <strong>9:30 Hours (570m)</strong></span>
    <span>🕙 Check-In Cutoff: <strong>10:00 AM</strong></span>
    <span>🕖 Check-Out Cutoff: <strong>07:30 PM (19:30)</strong></span>
    <span>🏖 Full Leave: <strong>09:30 Credited</strong></span>
    <span>⛅ Half Leave: <strong>04:45 Credited</strong></span>
  </div>

  <!-- KPI Overview -->
  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="title">Staff Evaluated</div>
      <div class="val" style="color:var(--accent);">${companyTotals.totalEmployees}</div>
      <div class="sub">Across 4 Departments</div>
    </div>
    <div class="kpi-card">
      <div class="title">Attendance Rate</div>
      <div class="val" style="color:var(--success);">${companyTotals.attendancePct}%</div>
      <div class="sub">${companyTotals.presentDays} / ${companyTotals.totalSlots} Person-Days</div>
    </div>
    <div class="kpi-card">
      <div class="title">Avg Daily Working Time</div>
      <div class="val" style="color:var(--primary);">${companyTotals.overallAvgStr}</div>
      <div class="sub">Standard: 09:30 (${companyTotals.diffFromReqStr})</div>
    </div>
    <div class="kpi-card">
      <div class="title">Approved Leave Credit</div>
      <div class="val" style="color:var(--warning);">${companyTotals.leaveDays}d</div>
      <div class="sub">16.0 person-days credited</div>
    </div>
    <div class="kpi-card">
      <div class="title">Late Check-Ins</div>
      <div class="val" style="color:var(--warning);">${companyTotals.lateCheckInCount}</div>
      <div class="sub">Arrival past 10:00 AM cutoff</div>
    </div>
    <div class="kpi-card">
      <div class="title">Early Check-Outs</div>
      <div class="val" style="color:var(--warning);">${companyTotals.earlyCheckOutCount}</div>
      <div class="sub">Departure before 07:30 PM</div>
    </div>
  </div>

  <!-- Master Interactive Employee Table -->
  <div class="table-card">
    <div class="table-header-title">
      <h2>👥 Employee Monthly Performance & Compliance Master Table</h2>
      <div style="display:flex; align-items:center; gap:12px;" class="no-print">
        <input type="text" id="employeeFilter" class="search-input" placeholder="🔍 Search employee or department...">
        <button class="btn-print-table" onclick="printMainReport()" title="Print / Export to PDF">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M6 9V2h12v7"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><path d="M6 14h12v8H6z"></path></svg>
          Print / Save PDF
        </button>
      </div>
    </div>
    <table id="masterEmpTable">
      <thead>
        <tr>
          <th class="center" title="Click number to view Absent, Late In & Early Out">Click # for Exceptions</th>
          <th title="Click name to view Full Month 26-Day Record">Click Name for Full Month</th>
          <th>Department</th>
          <th class="center">Days</th>
          <th class="center">Present</th>
          <th class="center">Absent</th>
          <th class="center">Leave</th>
          <th class="center">Rate %</th>
          <th class="center">Total Hours</th>
          <th class="center">Avg Work Time</th>
          <th class="center">Diff vs 9:30</th>
          <th class="center">Late In (>10:00)</th>
          <th class="center">Early Out (<19:30)</th>
          <th class="center">Not In</th>
          <th class="center">Not Out</th>
          <th class="center">Exceptions</th>
        </tr>
      </thead>
      <tbody>
        ${fullEmployeesData.map((emp, idx) => `
        <tr data-emp-idx="${idx}" class="emp-row">
          <td class="center">
            <button class="btn-emp-number" onclick="openExceptionsModal(${idx})" title="Click to view Absent, Late Check-In & Early Check-Out breakdown for ${emp.name}">
              ⚠️ #${emp.sl.toString().padStart(2, '0')}
            </button>
          </td>
          <td>
            <button class="btn-emp-name" onclick="openFullMonthModal(${idx})" title="Click to view Full Month Attendance Log for ${emp.name}">
              📅 ${emp.name}
            </button>
          </td>
          <td><span class="tag tag-dept">${emp.dept}</span></td>
          <td class="center">${emp.totalWorkingDays}</td>
          <td class="center"><span class="tag tag-green">${emp.presentDays}</span></td>
          <td class="center"><span class="tag ${emp.absentDays > 0 ? 'tag-red' : 'tag-green'}">${emp.absentDays}</span></td>
          <td class="center">${emp.leaveDays > 0 ? `<span class="tag tag-yellow">${emp.leaveDays}</span>` : '—'}</td>
          <td class="center"><strong>${emp.attendancePct}%</strong></td>
          <td class="center"><strong>${emp.totalWorkingHours} hrs</strong></td>
          <td class="center"><strong>${emp.avgWorkingTimeStr}</strong></td>
          <td class="center"><span class="tag ${emp.diffFromReqStr.startsWith('+') ? 'tag-green' : 'tag-yellow'}">${emp.diffFromReqStr}</span></td>
          <td class="center ${emp.lateCheckInCount > 10 ? 'tag-red' : ''}"><strong>${emp.lateCheckInCount}</strong></td>
          <td class="center ${emp.earlyCheckOutCount > 10 ? 'tag-red' : ''}"><strong>${emp.earlyCheckOutCount}</strong></td>
          <td class="center">${emp.notCheckInCount > 0 ? `<span class="tag tag-red">${emp.notCheckInCount}</span>` : '0'}</td>
          <td class="center">${emp.notCheckOutCount > 0 ? `<span class="tag tag-red">${emp.notCheckOutCount}</span>` : '0'}</td>
          <td class="center"><span class="tag tag-blue">${emp.totalIssues}</span></td>
        </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">COMPANY TOTAL / OVERALL AVERAGE</td>
          <td class="center">338</td>
          <td class="center">312</td>
          <td class="center">${companyTotals.absentDays}</td>
          <td class="center">${companyTotals.leaveDays}</td>
          <td class="center">92.3%</td>
          <td class="center">${+(companyTotals.totalWorkingMins / 60).toFixed(2)} hrs</td>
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

  <!-- Formal Signature Lines for Printing -->
  <div class="print-signatures">
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Prepared By (HR)</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Verified By (Accounts)</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-title">Approved By (Management)</div>
    </div>
  </div>

  <!-- Footer with Corporate Reference -->
  <div class="footer-bar no-print">
    <div><strong>Design Ideas &amp; Technology (DIT™)</strong> — Monthly Attendance Analytics (October 2026)</div>
    <div style="margin-top:6px;">
      Standard Hours: 9:30 | Check-In: 10:00 AM | Check-Out: 7:30 PM &nbsp;|&nbsp;
      Spreadsheet: <a href="Attendance_Report_October_2026.xlsx" download>Attendance_Report_October_2026.xlsx</a>
    </div>
  </div>

</div>

<!-- MODAL 1: EXCEPTIONS MODAL -->
<div id="modalExceptions" class="modal-overlay" onclick="handleBackdropClick(event, 'modalExceptions')">
  <div class="modal-container">
    <div class="modal-header">
      <div class="modal-header-info">
        <h3 id="exModalTitle">⚠️ Employee Exceptions Breakdown</h3>
        <p id="exModalSubtitle">Absent Days, Late Check-Ins (>10:00 AM) and Early Check-Outs (<07:30 PM)</p>
      </div>
      <button class="modal-close-btn" onclick="closeModal('modalExceptions')">&times;</button>
    </div>
    <div class="modal-kpi-bar" id="exModalKpis"></div>
    <div class="modal-controls">
      <div class="modal-tabs">
        <button class="tab-btn active" onclick="filterExceptions('all', this)">All Exceptions</button>
        <button class="tab-btn" onclick="filterExceptions('absent', this)">🔴 Absent Only</button>
        <button class="tab-btn" onclick="filterExceptions('late', this)">🟠 Late Check-In</button>
        <button class="tab-btn" onclick="filterExceptions('early', this)">🟡 Early Check-Out</button>
        <button class="tab-btn" onclick="filterExceptions('missing', this)">⚪ Missing Punch</button>
      </div>
      <div class="nav-btn-group no-print">
        <button class="nav-action-btn btn-print-modal" onclick="printCurrentModal('ex')" title="Print this employee exceptions memo">🖨️ Print Exceptions</button>
        <button class="nav-action-btn" id="btnSwitchToMonth" onclick="switchToFullMonthFromEx()">📅 View Full Month Data</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'ex')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'ex')">Next ▶</button>
      </div>
    </div>
    <div class="modal-body">
      <table class="modal-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Exception Type</th>
            <th>Recorded Check-In</th>
            <th>Recorded Check-Out</th>
            <th>Work Duration</th>
            <th>Infraction Details / Deviation</th>
          </tr>
        </thead>
        <tbody id="exModalTableBody"></tbody>
      </table>
      <div id="exEmptyState" class="empty-state" style="display:none;">
        <div class="empty-state-icon">🎉</div>
        <h4>No exceptions in this category!</h4>
      </div>
      <div class="print-signatures">
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Employee Signature</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">HR Verification</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Department Head</div></div>
      </div>
    </div>
  </div>
</div>

<!-- MODAL 2: FULL MONTH DATA MODAL -->
<div id="modalFullMonth" class="modal-overlay" onclick="handleBackdropClick(event, 'modalFullMonth')">
  <div class="modal-container">
    <div class="modal-header">
      <div class="modal-header-info">
        <h3 id="fmModalTitle">📅 Full Month Attendance Record — October 2026</h3>
        <p id="fmModalSubtitle">Comprehensive 26-Day Biometric & Virtual Attendance Log</p>
      </div>
      <button class="modal-close-btn" onclick="closeModal('modalFullMonth')">&times;</button>
    </div>
    <div class="modal-kpi-bar" id="fmModalKpis"></div>
    <div class="modal-controls">
      <div class="modal-tabs">
        <button class="tab-btn active" onclick="filterFullMonth('all', this)">All 26 Days</button>
        <button class="tab-btn" onclick="filterFullMonth('present', this)">✅ Present Days</button>
        <button class="tab-btn" onclick="filterFullMonth('exceptions', this)">⚠️ Exceptions Only</button>
        <button class="tab-btn" onclick="filterFullMonth('absent-leave', this)">⛔ Absent / Leave</button>
      </div>
      <div class="nav-btn-group no-print">
        <button class="nav-action-btn btn-print-modal" onclick="printCurrentModal('fm')" title="Print this employee monthly attendance sheet">🖨️ Print Timesheet</button>
        <button class="nav-action-btn" id="btnSwitchToEx" onclick="switchToExFromFullMonth()">⚠️ View Only Exceptions</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'fm')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'fm')">Next ▶</button>
      </div>
    </div>
    <div class="modal-body">
      <table class="modal-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Date & Day</th>
            <th>Attendance Status</th>
            <th>Source</th>
            <th>Check-In (10:00 AM)</th>
            <th>Check-Out (7:30 PM)</th>
            <th>Work Duration</th>
            <th>Variance vs 9:30</th>
            <th>Remarks & Compliance Flags</th>
          </tr>
        </thead>
        <tbody id="fmModalTableBody"></tbody>
      </table>
      <div id="fmEmptyState" class="empty-state" style="display:none;">
        <div class="empty-state-icon">📋</div>
        <h4>No days match this filter!</h4>
      </div>
      <div class="print-signatures">
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Employee Signature</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">HR Verification</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-title">Department Head</div></div>
      </div>
    </div>
  </div>
</div>

<script>
  function printMainReport() {
    document.body.classList.remove('print-modal-mode');
    window.print();
  }

  function printCurrentModal(type) {
    document.body.classList.add('print-modal-mode');
    window.print();
  }

  window.addEventListener('afterprint', function() {
    document.body.classList.remove('print-modal-mode');
  });

  const EMPLOYEES_DATA = ${JSON.stringify(fullEmployeesData)};

  let currentEmpIndex = 0;
  let currentExFilter = 'all';
  let currentFmFilter = 'all';

  function openExceptionsModal(empIdx) {
    currentEmpIndex = empIdx;
    currentExFilter = 'all';
    const emp = EMPLOYEES_DATA[empIdx];

    document.getElementById('exModalTitle').innerHTML = '⚠️ #' + emp.sl.toString().padStart(2,'0') + ' — ' + emp.name + ' <span class=\"tag tag-dept\">' + emp.dept + '</span>';
    document.getElementById('exModalSubtitle').textContent = 'Punctuality Exceptions: Absent Days, Late Check-Ins (>10:00 AM) & Early Check-Outs (<7:30 PM)';

    document.querySelectorAll('#modalExceptions .tab-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === 0);
    });

    document.getElementById('exModalKpis').innerHTML = [
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--danger);\">' + emp.absentDays + '</div><div class=\"modal-kpi-lbl\">Absent Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--warning);\">' + emp.lateCheckInCount + '</div><div class=\"modal-kpi-lbl\">Late In (>10:00)</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--warning);\">' + emp.earlyCheckOutCount + '</div><div class=\"modal-kpi-lbl\">Early Out (<19:30)</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:#dc2626;\">' + emp.notCheckInCount + '</div><div class=\"modal-kpi-lbl\">Not Check-In</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:#dc2626;\">' + emp.notCheckOutCount + '</div><div class=\"modal-kpi-lbl\">Not Check-Out</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--accent);\">' + emp.totalIssues + '</div><div class=\"modal-kpi-lbl\">Total Exceptions</div></div>'
    ].join('');

    renderExceptionsTable();
    openModal('modalExceptions');
  }

  function renderExceptionsTable() {
    const emp = EMPLOYEES_DATA[currentEmpIndex];
    const tbody = document.getElementById('exModalTableBody');
    const emptyState = document.getElementById('exEmptyState');
    tbody.innerHTML = '';

    let list = emp.exceptionLogs;
    if (currentExFilter === 'absent') {
      list = list.filter(item => item.isAbsent);
    } else if (currentExFilter === 'late') {
      list = list.filter(item => item.isLateIn);
    } else if (currentExFilter === 'early') {
      list = list.filter(item => item.isEarlyOut);
    } else if (currentExFilter === 'missing') {
      list = list.filter(item => item.isNotIn || item.isNotOut);
    }

    if (list.length === 0) {
      emptyState.style.display = 'block';
      return;
    }
    emptyState.style.display = 'none';

    list.forEach(item => {
      const tr = document.createElement('tr');
      let typeBadges = '';
      let deviationDetails = [];

      if (item.isAbsent) {
        typeBadges += '<span class=\"tag tag-red\">Absent</span> ';
        deviationDetails.push('Unexcused absence (No record in Biometric, Virtual App, or Leave Register)');
      }
      if (item.isLateIn) {
        typeBadges += '<span class=\"tag tag-yellow\">Late In</span> ';
        deviationDetails.push('Arrived at <strong>' + item.checkIn12 + '</strong> (' + item.lateMins + ' mins past 10:00 AM cutoff)');
      }
      if (item.isEarlyOut) {
        typeBadges += '<span class=\"tag tag-yellow\">Early Out</span> ';
        deviationDetails.push('Departed at <strong>' + item.checkOut12 + '</strong> (' + item.earlyMins + ' mins before 07:30 PM threshold)');
      }
      if (item.isNotIn) {
        typeBadges += '<span class=\"tag tag-red\">Not Check-In</span> ';
        deviationDetails.push('Missing morning check-in punch');
      }
      if (item.isNotOut) {
        typeBadges += '<span class=\"tag tag-red\">Not Check-Out</span> ';
        deviationDetails.push('Missing evening check-out punch');
      }

      tr.innerHTML = [
        '<td><strong>' + item.dateFormatted + '</strong></td>',
        '<td>' + typeBadges + '</td>',
        '<td>' + (item.checkIn !== '--:--' ? item.checkIn12 : '<span style=\"color:#cbd5e1;\">—</span>') + '</td>',
        '<td>' + (item.checkOut !== '--:--' ? item.checkOut12 : '<span style=\"color:#cbd5e1;\">—</span>') + '</td>',
        '<td><strong>' + item.workTimeStr + '</strong></td>',
        '<td>' + deviationDetails.join('<br>') + '</td>'
      ].join('');
      tbody.appendChild(tr);
    });
  }

  function filterExceptions(filter, btn) {
    currentExFilter = filter;
    document.querySelectorAll('#modalExceptions .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderExceptionsTable();
  }

  function openFullMonthModal(empIdx) {
    currentEmpIndex = empIdx;
    currentFmFilter = 'all';
    const emp = EMPLOYEES_DATA[empIdx];

    document.getElementById('fmModalTitle').innerHTML = '📅 ' + emp.name + ' — October 2026 Full Month Attendance Log';
    document.getElementById('fmModalSubtitle').textContent = 'Department: ' + emp.dept + ' | 26 Working Days Record (Saturdays through Thursdays)';

    document.querySelectorAll('#modalFullMonth .tab-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === 0);
    });

    document.getElementById('fmModalKpis').innerHTML = [
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--accent);\">' + emp.totalWorkingDays + '</div><div class=\"modal-kpi-lbl\">Total Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--success);\">' + emp.presentDays + '</div><div class=\"modal-kpi-lbl\">Present Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--danger);\">' + emp.absentDays + '</div><div class=\"modal-kpi-lbl\">Absent Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--warning);\">' + emp.leaveDays + '</div><div class=\"modal-kpi-lbl\">Leave Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\">' + emp.attendancePct + '%</div><div class=\"modal-kpi-lbl\">Attendance %</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:' + (emp.avgMins >= 570 ? 'var(--success)' : 'var(--warning)') + ';\">' + emp.avgWorkingTimeStr + '</div><div class=\"modal-kpi-lbl\">Avg Work Time (' + emp.diffFromReqStr + ')</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--accent);\">' + emp.totalWorkingHours + ' hrs</div><div class=\"modal-kpi-lbl\">Total Credited</div></div>'
    ].join('');

    renderFullMonthTable();
    openModal('modalFullMonth');
  }

  function renderFullMonthTable() {
    const emp = EMPLOYEES_DATA[currentEmpIndex];
    const tbody = document.getElementById('fmModalTableBody');
    const emptyState = document.getElementById('fmEmptyState');
    tbody.innerHTML = '';

    let list = emp.dailyLogs;
    if (currentFmFilter === 'present') {
      list = list.filter(item => item.statusType === 'present' || item.statusType === 'virtual');
    } else if (currentFmFilter === 'exceptions') {
      list = list.filter(item => item.isAbsent || item.isLateIn || item.isEarlyOut || item.isNotIn || item.isNotOut);
    } else if (currentFmFilter === 'absent-leave') {
      list = list.filter(item => item.statusType === 'absent' || item.statusType === 'leave');
    }

    if (list.length === 0) {
      emptyState.style.display = 'block';
      return;
    }
    emptyState.style.display = 'none';

    list.forEach(item => {
      const tr = document.createElement('tr');
      let statusBadge = '<span class=\"tag tag-green\">' + item.status + '</span>';
      if (item.statusType === 'virtual') statusBadge = '<span class=\"tag tag-blue\">' + item.status + '</span>';
      else if (item.statusType === 'leave') statusBadge = '<span class=\"tag tag-yellow\">' + item.status + '</span>';
      else if (item.statusType === 'absent') statusBadge = '<span class=\"tag tag-red\">' + item.status + '</span>';

      const flagsHtml = item.flags.map(f => {
        let cls = 'tag-yellow';
        if (f.type === 'absent' || f.type === 'not-in' || f.type === 'not-out') cls = 'tag-red';
        else if (f.type === 'leave') cls = 'tag-yellow';
        return '<span class=\"tag ' + cls + '\">' + f.text + '</span>';
      }).join(' ');

      tr.innerHTML = [
        '<td class=\"center\" style=\"color:var(--text-muted);\">' + item.dayIndex + '</td>',
        '<td><strong>' + item.dateFormatted + '</strong></td>',
        '<td>' + statusBadge + '</td>',
        '<td><span style=\"font-size:12px;color:var(--text-muted);\">' + item.source + '</span></td>',
        '<td>' + (item.checkIn !== '--:--' ? item.checkIn12 : '<span style=\"color:#cbd5e1;\">—</span>') + '</td>',
        '<td>' + (item.checkOut !== '--:--' ? item.checkOut12 : '<span style=\"color:#cbd5e1;\">—</span>') + '</td>',
        '<td><strong>' + item.workTimeStr + '</strong></td>',
        '<td><span class=\"tag ' + (item.diffFromReqStr.startsWith('+') ? 'tag-green' : (item.diffFromReqStr !== '--:--' ? 'tag-yellow' : '')) + '\">' + item.diffFromReqStr + '</span></td>',
        '<td>' + (flagsHtml || '<span style=\"color:#94a3b8;font-size:11px;\">Compliant</span>') + '</td>'
      ].join('');
      tbody.appendChild(tr);
    });
  }

  function filterFullMonth(filter, btn) {
    currentFmFilter = filter;
    document.querySelectorAll('#modalFullMonth .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderFullMonthTable();
  }

  function switchToFullMonthFromEx() {
    closeModal('modalExceptions');
    openFullMonthModal(currentEmpIndex);
  }

  function switchToExFromFullMonth() {
    closeModal('modalFullMonth');
    openExceptionsModal(currentEmpIndex);
  }

  function navEmployee(delta, modalType) {
    currentEmpIndex = (currentEmpIndex + delta + EMPLOYEES_DATA.length) % EMPLOYEES_DATA.length;
    if (modalType === 'ex') {
      openExceptionsModal(currentEmpIndex);
    } else {
      openFullMonthModal(currentEmpIndex);
    }
  }

  function openModal(id) {
    document.getElementById(id).classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    document.body.style.overflow = 'auto';
  }

  function handleBackdropClick(e, id) {
    if (e.target.id === id) {
      closeModal(id);
    }
  }

  window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeModal('modalExceptions');
      closeModal('modalFullMonth');
    }
  });

  document.getElementById('employeeFilter').addEventListener('input', function(e) {
    const q = e.target.value.toLowerCase().trim();
    document.querySelectorAll('.emp-row').forEach(row => {
      const idx = row.getAttribute('data-emp-idx');
      const emp = EMPLOYEES_DATA[idx];
      const match = emp.name.toLowerCase().includes(q) || emp.dept.toLowerCase().includes(q) || emp.sl.toString().includes(q);
      row.style.display = match ? '' : 'none';
    });
  });
</script>
</body>
</html>`;

fs.writeFileSync('Attendance_Report_October_2026.html', htmlContent, 'utf8');
fs.writeFileSync('index.html', htmlContent, 'utf8');
console.log('✓ Successfully created Attendance_Report_October_2026.html and index.html');

