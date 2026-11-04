const XLSX = require('./node_modules/xlsx');
const fs = require('fs');

const wb = XLSX.readFile('Attendence.xlsx');

// ── helpers ──────────────────────────────────────────────────────────────────
function excelDateToJS(serial) {
  const utcDays = Math.floor(serial - 25569);
  return new Date(utcDays * 86400 * 1000);
}
function excelDateToStr(serial) {
  if (!serial || typeof serial !== 'number') return '';
  return excelDateToJS(serial).toISOString().split('T')[0];
}
function excelTimeToMins(t) {
  if (t === '' || t === null || t === undefined || typeof t !== 'number') return null;
  return Math.round(t * 24 * 60);
}
function minsToHHMM(mins) {
  if (mins === null || mins === undefined || isNaN(mins)) return '--:--';
  const h = Math.floor(mins / 60);
  const m = Math.abs(mins % 60);
  return h.toString().padStart(2, '0') + ':' + m.toString().padStart(2, '0');
}
function parseDurationStr(s) {
  // e.g. "9h 26m", "N/A"
  if (!s || s === 'N/A') return null;
  const match = s.match(/(\d+)h\s*(\d+)m/);
  if (match) return parseInt(match[1]) * 60 + parseInt(match[2]);
  return null;
}
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// ── config ───────────────────────────────────────────────────────────────────
const CHECK_IN_LIMIT  = 10 * 60;        // 10:00 AM in mins
const CHECK_OUT_LIMIT = 19 * 60 + 30;   // 7:30 PM in mins
const REQUIRED_MINS   = 9 * 60 + 30;    // 9h 30m required working time

// ── October 2026 working days (Mon-Fri, known dates from data) ───────────────
// Generate all weekdays in October 2026
const WORKING_DAYS = [];
for (let d = 1; d <= 31; d++) {
  const dt = new Date(Date.UTC(2026, 9, d)); // Month is 0-indexed
  const dow = dt.getUTCDay();
  if (dow !== 0 && dow !== 6) { // Not Sunday(0) or Saturday(6)
    WORKING_DAYS.push(`2026-10-${d.toString().padStart(2,'0')}`);
  }
}

// ── Read Attendance sheet ────────────────────────────────────────────────────
const ws1 = wb.Sheets['Attendence'];
const attRaw = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: '' });

// Build map: { name -> { date -> { clockIn, clockOut, absent, dept, attTime } } }
const attMap = {};
const deptMap = {};

attRaw.slice(1).forEach(row => {
  const name = (row[0] || '').trim();
  const dateSerial = row[1];
  const clockInRaw = row[2];
  const clockOutRaw = row[3];
  const absentRaw = row[4];
  const dept = (row[5] || '').trim();
  const attTimeRaw = row[6];

  if (!name || !dateSerial) return;

  const dateStr = excelDateToStr(dateSerial);
  if (!dateStr.startsWith('2026-10')) return; // Only October 2026

  if (!attMap[name]) attMap[name] = {};
  deptMap[name] = dept;

  const clockInMins  = excelTimeToMins(clockInRaw);
  const clockOutMins = excelTimeToMins(clockOutRaw);
  const attTimeMins  = excelTimeToMins(attTimeRaw);

  attMap[name][dateStr] = {
    clockIn:  clockInMins,
    clockOut: clockOutMins,
    absent:   absentRaw === 'True' || absentRaw === true,
    dept,
    attTime:  attTimeMins,
  };
});

// ── Read Virtual Attendance sheet ────────────────────────────────────────────
const ws2 = wb.Sheets['Virtual Attendence'];
const virtRaw = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: '' });

// Build map: { name -> { date -> { checkIn, checkOut, workTime } } }
const virtMap = {};
virtRaw.slice(1).forEach(row => {
  const dateSerial = row[0];
  const name = (row[1] || '').trim();
  const checkInRaw  = row[2];
  const checkOutRaw = row[4];
  const workTimeStr = row[6];

  if (!name || !dateSerial) return;
  const dateStr = excelDateToStr(dateSerial);
  if (!dateStr.startsWith('2026-10')) return;

  if (!virtMap[name]) virtMap[name] = {};

  const checkInMins  = excelTimeToMins(checkInRaw);
  const checkOutMins = excelTimeToMins(checkOutRaw);
  const workTimeMins = parseDurationStr(workTimeStr);

  // Merge if multiple entries for same name/date (take earliest in, latest out)
  if (virtMap[name][dateStr]) {
    const existing = virtMap[name][dateStr];
    if (checkInMins !== null && (existing.checkIn === null || checkInMins < existing.checkIn))
      existing.checkIn = checkInMins;
    if (checkOutMins !== null && (existing.checkOut === null || checkOutMins > existing.checkOut))
      existing.checkOut = checkOutMins;
    if (workTimeMins !== null && (existing.workTime === null || workTimeMins > existing.workTime))
      existing.workTime = workTimeMins;
  } else {
    virtMap[name][dateStr] = {
      checkIn:  checkInMins,
      checkOut: checkOutMins,
      workTime: workTimeMins,
    };
  }
});

// ── Read Leave Register sheet ────────────────────────────────────────────────
const ws3 = wb.Sheets['Leave Register'];
const leaveRaw = XLSX.utils.sheet_to_json(ws3, { header: 1, defval: '' });

// Build set of { name -> { date -> reason } }
const leaveMap = {};
leaveRaw.slice(1).forEach(row => {
  const name   = (row[2] || '').trim();
  const reason = (row[3] || '').trim();
  const fromSerial = row[4];
  const toSerial   = row[5];

  if (!name || !fromSerial || !toSerial) return;

  const fromDate = excelDateToJS(fromSerial);
  const toDate   = excelDateToJS(toSerial);

  for (let d = new Date(fromDate); d <= toDate; d.setUTCDate(d.getUTCDate() + 1)) {
    const dateStr = d.toISOString().split('T')[0];
    if (!dateStr.startsWith('2026-10')) continue;
    if (!leaveMap[name]) leaveMap[name] = {};
    leaveMap[name][dateStr] = reason;
  }
});

// ── Admin department employees (to exclude) ──────────────────────────────────
const ADMIN_DEPT = 'Admin';
const adminEmployees = new Set(Object.entries(deptMap)
  .filter(([n, d]) => d === ADMIN_DEPT)
  .map(([n]) => n));

// ── Process each employee ────────────────────────────────────────────────────
const report = [];

const allEmployees = Object.keys(attMap).filter(name => !adminEmployees.has(name));

// Helper to normalize name for leave/virtual lookup (case-insensitive, trim spaces)
function normName(n) { return n.toLowerCase().replace(/\s+/g,' ').trim(); }

// Build normalized lookup maps
const leaveMapNorm = {};
Object.entries(leaveMap).forEach(([n, v]) => { leaveMapNorm[normName(n)] = v; });
const virtMapNorm = {};
Object.entries(virtMap).forEach(([n, v]) => { virtMapNorm[normName(n)] = v; });

for (const empName of allEmployees.sort()) {
  const dept = deptMap[empName];
  const normEmp = normName(empName);

  const empLeave  = leaveMapNorm[normEmp] || {};
  const empVirt   = virtMapNorm[normEmp]  || {};
  const empAtt    = attMap[empName]        || {};

  const stats = {
    name: empName,
    dept,
    totalWorkingDays: WORKING_DAYS.length,
    present: 0,
    absent: 0,
    onLeave: 0,
    virtualPresent: 0,
    lateCheckIn: 0,
    earlyCheckOut: 0,
    notCheckIn: 0,
    notCheckOut: 0,
    totalWorkMins: 0,
    workingDaysCount: 0, // days with actual work time recorded
    dailyDetails: [],
  };

  for (const date of WORKING_DAYS) {
    const physRec = empAtt[date] || null;
    const virtRec = empVirt[date] || null;
    const leaveReason = empLeave[date] || null;

    let status = '';
    let checkIn = null;
    let checkOut = null;
    let workMins = null;
    let source = '';
    let flags = [];

    // Determine effective check-in/out and source
    if (physRec && !physRec.absent) {
      // Physical attendance present
      checkIn   = physRec.clockIn;
      checkOut  = physRec.clockOut;
      workMins  = physRec.attTime;
      source    = 'Office';
      status    = 'Present';
      stats.present++;
    } else if (virtRec && (virtRec.checkIn !== null || virtRec.checkOut !== null)) {
      // Virtual attendance present
      checkIn   = virtRec.checkIn;
      checkOut  = virtRec.checkOut;
      workMins  = virtRec.workTime;
      source    = 'Virtual';
      status    = 'Present (Virtual)';
      stats.present++;
      stats.virtualPresent++;
    } else if (leaveReason) {
      // On leave
      status = `Leave (${leaveReason})`;
      stats.onLeave++;
    } else {
      // Absent
      status = 'Absent';
      stats.absent++;
    }

    // Analyze check-in/out issues (only for present days)
    if (status.startsWith('Present')) {
      if (checkIn === null) {
        flags.push('Not Check In');
        stats.notCheckIn++;
      } else if (checkIn > CHECK_IN_LIMIT) {
        const lateBy = checkIn - CHECK_IN_LIMIT;
        flags.push(`Late Check In (+${minsToHHMM(lateBy)})`);
        stats.lateCheckIn++;
      }

      if (checkOut === null) {
        flags.push('Not Check Out');
        stats.notCheckOut++;
      } else if (checkOut < CHECK_OUT_LIMIT) {
        const earlyBy = CHECK_OUT_LIMIT - checkOut;
        flags.push(`Early Check Out (-${minsToHHMM(earlyBy)})`);
        stats.earlyCheckOut++;
      }

      if (workMins !== null && !isNaN(workMins) && workMins > 0) {
        stats.totalWorkMins += workMins;
        stats.workingDaysCount++;
      }
    }

    stats.dailyDetails.push({
      date,
      status,
      source,
      checkIn:  checkIn !== null ? minsToHHMM(checkIn) : '--:--',
      checkOut: checkOut !== null ? minsToHHMM(checkOut) : '--:--',
      workTime: workMins !== null ? minsToHHMM(workMins) : '--:--',
      flags,
    });
  }

  stats.avgWorkMins = stats.workingDaysCount > 0
    ? Math.round(stats.totalWorkMins / stats.workingDaysCount)
    : 0;

  report.push(stats);
}

// ── Generate HTML Report ─────────────────────────────────────────────────────
const totalWorkingDays = WORKING_DAYS.length;

function statusBadge(status) {
  if (status === 'Present') return `<span class="badge badge-present">Present</span>`;
  if (status.startsWith('Present (Virtual)')) return `<span class="badge badge-virtual">Virtual</span>`;
  if (status.startsWith('Leave')) return `<span class="badge badge-leave">${status.replace('Leave (','').replace(')','')}</span>`;
  return `<span class="badge badge-absent">Absent</span>`;
}

function flagsHtml(flags) {
  if (!flags || flags.length === 0) return '';
  return flags.map(f => {
    let cls = 'flag-warn';
    if (f.includes('Not Check In') || f.includes('Not Check Out')) cls = 'flag-error';
    return `<span class="flag ${cls}">${f}</span>`;
  }).join(' ');
}

// Summary table rows
const summaryRows = report.map(s => {
  const attendancePct = ((s.present / totalWorkingDays) * 100).toFixed(1);
  const avgWork = minsToHHMM(s.avgWorkMins);
  const issues = s.lateCheckIn + s.earlyCheckOut + s.notCheckIn + s.notCheckOut;
  return `
    <tr>
      <td class="name-cell">${s.name}</td>
      <td>${s.dept}</td>
      <td class="center">${totalWorkingDays}</td>
      <td class="center num-present">${s.present}</td>
      <td class="center num-absent">${s.absent}</td>
      <td class="center num-leave">${s.onLeave}</td>
      <td class="center">${s.virtualPresent}</td>
      <td class="center">${attendancePct}%</td>
      <td class="center">${avgWork}</td>
      <td class="center ${s.lateCheckIn > 0 ? 'warn' : ''}">${s.lateCheckIn}</td>
      <td class="center ${s.earlyCheckOut > 0 ? 'warn' : ''}">${s.earlyCheckOut}</td>
      <td class="center ${s.notCheckIn > 0 ? 'err' : ''}">${s.notCheckIn}</td>
      <td class="center ${s.notCheckOut > 0 ? 'err' : ''}">${s.notCheckOut}</td>
      <td class="center ${issues > 0 ? 'warn' : 'ok'}">${issues}</td>
    </tr>`;
}).join('');

// Department breakdown
const depts = {};
report.forEach(s => {
  if (!depts[s.dept]) depts[s.dept] = { names: [], present: 0, absent: 0, onLeave: 0, totalWorkMins: 0, workDays: 0, lateCI: 0, earlyCO: 0, notCI: 0, notCO: 0 };
  const d = depts[s.dept];
  d.names.push(s.name);
  d.present += s.present;
  d.absent += s.absent;
  d.onLeave += s.onLeave;
  d.totalWorkMins += s.totalWorkMins;
  d.workDays += s.workingDaysCount;
  d.lateCI += s.lateCheckIn;
  d.earlyCO += s.earlyCheckOut;
  d.notCI += s.notCheckIn;
  d.notCO += s.notCheckOut;
});

const deptRows = Object.entries(depts).sort().map(([dept, d]) => {
  const totalSlots = d.names.length * totalWorkingDays;
  const pct = totalSlots > 0 ? ((d.present / totalSlots) * 100).toFixed(1) : '0.0';
  const avgWork = d.workDays > 0 ? minsToHHMM(Math.round(d.totalWorkMins / d.workDays)) : '--:--';
  return `
    <tr>
      <td><strong>${dept}</strong></td>
      <td class="center">${d.names.length}</td>
      <td class="center">${totalWorkingDays}</td>
      <td class="center num-present">${d.present}</td>
      <td class="center num-absent">${d.absent}</td>
      <td class="center num-leave">${d.onLeave}</td>
      <td class="center">${pct}%</td>
      <td class="center">${avgWork}</td>
      <td class="center ${d.lateCI > 0 ? 'warn' : ''}">${d.lateCI}</td>
      <td class="center ${d.earlyCO > 0 ? 'warn' : ''}">${d.earlyCO}</td>
      <td class="center ${d.notCI > 0 ? 'err' : ''}">${d.notCI}</td>
      <td class="center ${d.notCO > 0 ? 'err' : ''}">${d.notCO}</td>
    </tr>`;
}).join('');

// Employee detail sections
const empDetailSections = report.map(s => {
  const avgWork = minsToHHMM(s.avgWorkMins);
  const totalIssues = s.lateCheckIn + s.earlyCheckOut + s.notCheckIn + s.notCheckOut;
  const attendancePct = ((s.present / totalWorkingDays) * 100).toFixed(1);

  const detailRows = s.dailyDetails.map(d => {
    const isPresent = d.status.startsWith('Present');
    const rowClass = d.status === 'Absent' ? 'row-absent' : d.status.startsWith('Leave') ? 'row-leave' : 'row-present';
    return `
      <tr class="${rowClass}">
        <td>${formatDate(d.date)}</td>
        <td>${statusBadge(d.status)}</td>
        <td class="center">${d.source || '—'}</td>
        <td class="center mono">${isPresent || d.checkIn !== '--:--' ? d.checkIn : '—'}</td>
        <td class="center mono">${isPresent || d.checkOut !== '--:--' ? d.checkOut : '—'}</td>
        <td class="center mono">${isPresent && d.workTime !== '--:--' ? d.workTime : '—'}</td>
        <td>${flagsHtml(d.flags)}</td>
      </tr>`;
  }).join('');

  return `
  <div class="emp-section">
    <div class="emp-header">
      <div class="emp-title">
        <h3>${s.name}</h3>
        <span class="dept-tag">${s.dept}</span>
      </div>
      <div class="emp-kpis">
        <div class="kpi kpi-blue">
          <span class="kpi-val">${s.present}</span>
          <span class="kpi-lbl">Present</span>
        </div>
        <div class="kpi kpi-red">
          <span class="kpi-val">${s.absent}</span>
          <span class="kpi-lbl">Absent</span>
        </div>
        <div class="kpi kpi-yellow">
          <span class="kpi-val">${s.onLeave}</span>
          <span class="kpi-lbl">On Leave</span>
        </div>
        <div class="kpi kpi-green">
          <span class="kpi-val">${attendancePct}%</span>
          <span class="kpi-lbl">Attendance</span>
        </div>
        <div class="kpi kpi-purple">
          <span class="kpi-val">${avgWork}</span>
          <span class="kpi-lbl">Avg Work Time</span>
        </div>
        <div class="kpi ${totalIssues > 0 ? 'kpi-orange' : 'kpi-green'}">
          <span class="kpi-val">${totalIssues}</span>
          <span class="kpi-lbl">Total Issues</span>
        </div>
      </div>
    </div>
    ${totalIssues > 0 ? `
    <div class="issue-summary">
      ${s.lateCheckIn > 0 ? `<span class="issue-chip warn">⚠ Late Check In: ${s.lateCheckIn} days</span>` : ''}
      ${s.earlyCheckOut > 0 ? `<span class="issue-chip warn">⚠ Early Check Out: ${s.earlyCheckOut} days</span>` : ''}
      ${s.notCheckIn > 0 ? `<span class="issue-chip err">✖ Not Check In: ${s.notCheckIn} days</span>` : ''}
      ${s.notCheckOut > 0 ? `<span class="issue-chip err">✖ Not Check Out: ${s.notCheckOut} days</span>` : ''}
    </div>` : ''}
    <table class="detail-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Status</th>
          <th>Source</th>
          <th>Check In</th>
          <th>Check Out</th>
          <th>Work Time</th>
          <th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${detailRows}
      </tbody>
    </table>
  </div>`;
}).join('');

// Overall stats
const totalPresent  = report.reduce((a,s) => a + s.present, 0);
const totalAbsent   = report.reduce((a,s) => a + s.absent, 0);
const totalLeave    = report.reduce((a,s) => a + s.onLeave, 0);
const totalVirt     = report.reduce((a,s) => a + s.virtualPresent, 0);
const totalSlots    = report.length * totalWorkingDays;
const overallPct    = ((totalPresent / totalSlots) * 100).toFixed(1);
const allWorkMins   = report.reduce((a,s) => a + s.totalWorkMins, 0);
const allWorkDays   = report.reduce((a,s) => a + s.workingDaysCount, 0);
const overallAvg    = allWorkDays > 0 ? minsToHHMM(Math.round(allWorkMins / allWorkDays)) : '--:--';
const totalLateCI   = report.reduce((a,s) => a + s.lateCheckIn, 0);
const totalEarlyCO  = report.reduce((a,s) => a + s.earlyCheckOut, 0);
const totalNotCI    = report.reduce((a,s) => a + s.notCheckIn, 0);
const totalNotCO    = report.reduce((a,s) => a + s.notCheckOut, 0);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>Attendance Report — October 2026</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: 'Segoe UI', system-ui, Arial, sans-serif;
    font-size: 13px;
    background: #f0f2f5;
    color: #1a1a2e;
    line-height: 1.5;
  }

  /* ── Cover Header ── */
  .cover {
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
    color: white;
    padding: 48px 60px 40px;
    position: relative;
    overflow: hidden;
  }
  .cover::before {
    content: '';
    position: absolute;
    top: -80px; right: -80px;
    width: 320px; height: 320px;
    border-radius: 50%;
    background: rgba(255,255,255,0.04);
  }
  .cover::after {
    content: '';
    position: absolute;
    bottom: -60px; left: 200px;
    width: 200px; height: 200px;
    border-radius: 50%;
    background: rgba(255,255,255,0.03);
  }
  .cover-top { display: flex; justify-content: space-between; align-items: flex-start; }
  .cover h1 { font-size: 32px; font-weight: 700; letter-spacing: -0.5px; margin-bottom: 6px; }
  .cover .subtitle { font-size: 15px; opacity: 0.75; margin-bottom: 32px; }
  .cover-badge {
    background: rgba(255,255,255,0.12);
    border: 1px solid rgba(255,255,255,0.2);
    border-radius: 8px;
    padding: 10px 18px;
    text-align: right;
    font-size: 13px;
    opacity: 0.85;
    flex-shrink: 0;
  }
  .cover-badge .badge-month { font-size: 20px; font-weight: 700; display: block; margin-bottom: 2px; }

  .cover-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-top: 16px;
  }
  .cover-stat {
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 10px;
    padding: 16px;
    text-align: center;
  }
  .cover-stat .val { font-size: 28px; font-weight: 700; display: block; }
  .cover-stat .lbl { font-size: 11px; opacity: 0.7; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; display: block; }
  .cover-stat .sub { font-size: 11px; opacity: 0.55; margin-top: 2px; display: block; }

  /* ── Policy Bar ── */
  .policy-bar {
    background: #1e3a5f;
    color: #a8c7fa;
    padding: 10px 60px;
    font-size: 12px;
    display: flex;
    gap: 32px;
    flex-wrap: wrap;
  }
  .policy-bar span { display: flex; align-items: center; gap: 6px; }
  .policy-bar strong { color: white; }

  /* ── Main Container ── */
  .container { max-width: 1400px; margin: 0 auto; padding: 32px 40px; }

  /* ── Section Headers ── */
  .section-head {
    display: flex; align-items: center; gap: 12px;
    margin: 36px 0 16px;
  }
  .section-head h2 {
    font-size: 18px; font-weight: 700; color: #0f3460;
  }
  .section-head .section-line {
    flex: 1; height: 2px; background: linear-gradient(to right, #0f3460, transparent);
  }

  /* ── Card ── */
  .card {
    background: white;
    border-radius: 12px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.06);
    overflow: hidden;
    margin-bottom: 24px;
  }

  /* ── Tables ── */
  table { width: 100%; border-collapse: collapse; }
  thead th {
    background: #0f3460;
    color: white;
    padding: 11px 14px;
    text-align: left;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.3px;
    white-space: nowrap;
  }
  thead th.center { text-align: center; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tbody tr:hover { background: #eef4ff; }
  tbody td {
    padding: 9px 14px;
    border-bottom: 1px solid #e8ecf0;
    vertical-align: middle;
  }
  .center { text-align: center; }
  .name-cell { font-weight: 600; color: #1a1a2e; }

  /* Colors */
  .num-present { color: #0a7c59; font-weight: 700; }
  .num-absent  { color: #c0392b; font-weight: 700; }
  .num-leave   { color: #d68910; font-weight: 700; }
  .warn        { color: #e67e22; font-weight: 600; }
  .err         { color: #c0392b; font-weight: 700; }
  .ok          { color: #0a7c59; font-weight: 600; }

  /* ── Badges ── */
  .badge {
    display: inline-block; padding: 2px 8px; border-radius: 4px;
    font-size: 11px; font-weight: 600; white-space: nowrap;
  }
  .badge-present  { background: #d5f5e3; color: #0a7c59; }
  .badge-virtual  { background: #d6eaf8; color: #1a5276; }
  .badge-leave    { background: #fef9e7; color: #9a7d0a; border: 1px solid #f0d080; }
  .badge-absent   { background: #fadbd8; color: #c0392b; }

  /* ── Flags ── */
  .flag {
    display: inline-block; padding: 2px 7px; border-radius: 4px;
    font-size: 10px; font-weight: 600; margin: 1px 2px; white-space: nowrap;
  }
  .flag-warn  { background: #fef3cd; color: #856404; }
  .flag-error { background: #f8d7da; color: #842029; }

  /* ── Employee Section ── */
  .emp-section {
    background: white;
    border-radius: 12px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.06);
    margin-bottom: 28px;
    overflow: hidden;
    border: 1px solid #e0e8f0;
  }
  .emp-header {
    background: linear-gradient(135deg, #f8faff 0%, #edf2ff 100%);
    border-bottom: 2px solid #c5d7f0;
    padding: 18px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
  }
  .emp-title h3 { font-size: 17px; font-weight: 700; color: #0f3460; }
  .dept-tag {
    display: inline-block;
    background: #0f3460;
    color: white;
    padding: 2px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
    margin-top: 4px;
  }

  .emp-kpis { display: flex; gap: 10px; flex-wrap: wrap; }
  .kpi {
    border-radius: 8px;
    padding: 8px 14px;
    text-align: center;
    min-width: 70px;
    border: 1px solid;
  }
  .kpi-blue   { background: #eff8ff; border-color: #b8d8f8; }
  .kpi-red    { background: #fff5f5; border-color: #fcc0bb; }
  .kpi-yellow { background: #fffdf0; border-color: #f4e08a; }
  .kpi-green  { background: #f0fff8; border-color: #90e0bf; }
  .kpi-purple { background: #f5f0ff; border-color: #c5b0f0; }
  .kpi-orange { background: #fff8ef; border-color: #f5c080; }
  .kpi-val { display: block; font-size: 18px; font-weight: 800; line-height: 1.2; }
  .kpi-blue .kpi-val   { color: #1a5276; }
  .kpi-red .kpi-val    { color: #c0392b; }
  .kpi-yellow .kpi-val { color: #9a7d0a; }
  .kpi-green .kpi-val  { color: #0a7c59; }
  .kpi-purple .kpi-val { color: #6c3483; }
  .kpi-orange .kpi-val { color: #ca6f1e; }
  .kpi-lbl { display: block; font-size: 10px; color: #666; margin-top: 2px; text-transform: uppercase; letter-spacing: 0.3px; }

  .issue-summary {
    padding: 10px 24px;
    background: #fffbf0;
    border-bottom: 1px solid #f4e08a;
    display: flex; gap: 8px; flex-wrap: wrap;
  }
  .issue-chip {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
  }
  .issue-chip.warn { background: #fef3cd; color: #856404; border: 1px solid #f0d080; }
  .issue-chip.err  { background: #f8d7da; color: #842029; border: 1px solid #f0a0a0; }

  .detail-table { margin: 0; }
  .detail-table thead th { background: #2c3e6e; }
  .row-present { }
  .row-absent  { background: #fff8f8 !important; }
  .row-leave   { background: #fffdf5 !important; }
  .mono { font-family: 'Courier New', monospace; font-size: 12px; }

  /* ── Footer ── */
  .report-footer {
    text-align: center;
    padding: 32px;
    color: #888;
    font-size: 12px;
    border-top: 1px solid #e0e8f0;
    margin-top: 40px;
  }

  /* ── Print ── */
  @media print {
    .cover { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .emp-section { page-break-inside: avoid; }
  }
</style>
</head>
<body>

<!-- ═══════════════════════════════ COVER ═══════════════════════════════════ -->
<div class="cover">
  <div class="cover-top">
    <div>
      <h1>📋 Attendance Report</h1>
      <p class="subtitle">Monthly Summary &amp; Analysis — October 2026</p>
    </div>
    <div class="cover-badge">
      <span class="badge-month">October 2026</span>
      Working Days: ${totalWorkingDays}<br/>
      Generated: 01 Nov 2026
    </div>
  </div>
  <div class="cover-stats">
    <div class="cover-stat">
      <span class="val">${report.length}</span>
      <span class="lbl">Employees</span>
      <span class="sub">Excl. Admin dept.</span>
    </div>
    <div class="cover-stat">
      <span class="val">${overallPct}%</span>
      <span class="lbl">Overall Attendance</span>
      <span class="sub">${totalPresent} / ${totalSlots} slots</span>
    </div>
    <div class="cover-stat">
      <span class="val">${overallAvg}</span>
      <span class="lbl">Avg Working Time</span>
      <span class="sub">Required: 09:30</span>
    </div>
    <div class="cover-stat">
      <span class="val">${totalAbsent}</span>
      <span class="lbl">Total Absences</span>
      <span class="sub">Incl. unexcused</span>
    </div>
  </div>
</div>

<!-- ── Policy Bar ── -->
<div class="policy-bar">
  <span>🕙 <strong>Check-In Deadline:</strong> 10:00 AM</span>
  <span>🕖 <strong>Check-Out Time:</strong> 7:30 PM</span>
  <span>⏱ <strong>Required Working Time:</strong> 9h 30m</span>
  <span>📍 <strong>Sources:</strong> Office (Physical) &amp; Virtual Attendance</span>
  <span>⛔ <strong>No Virtual/Leave record = Absent</strong></span>
</div>

<div class="container">

  <!-- ══════════════ OVERALL SUMMARY ══════════════ -->
  <div class="section-head">
    <h2>📊 Overall Summary</h2>
    <div class="section-line"></div>
  </div>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>Metric</th>
          <th class="center">Count / Value</th>
          <th>Notes</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Total Working Days (Oct 2026)</td><td class="center"><strong>${totalWorkingDays}</strong></td><td>Monday – Friday</td></tr>
        <tr><td>Total Employees (Excl. Admin)</td><td class="center"><strong>${report.length}</strong></td><td>Departments: Design, Finance &amp; Procurement, Production, Sales &amp; Marketing</td></tr>
        <tr><td>Total Attendance Slots</td><td class="center"><strong>${totalSlots}</strong></td><td>Employees × Working Days</td></tr>
        <tr><td>Total Present (Physical)</td><td class="center num-present">${totalPresent - totalVirt}</td><td>In-office attendance</td></tr>
        <tr><td>Total Present (Virtual)</td><td class="center" style="color:#1a5276;font-weight:700;">${totalVirt}</td><td>Remote / virtual attendance</td></tr>
        <tr><td>Total Present (Combined)</td><td class="center num-present">${totalPresent}</td><td>Physical + Virtual</td></tr>
        <tr><td>Total Absent</td><td class="center num-absent">${totalAbsent}</td><td>No physical, virtual, or leave record</td></tr>
        <tr><td>Total On Leave</td><td class="center num-leave">${totalLeave}</td><td>Approved leave days</td></tr>
        <tr><td>Overall Attendance Rate</td><td class="center" style="font-weight:700;font-size:15px;">${overallPct}%</td><td>Present / Total Slots</td></tr>
        <tr><td>Overall Average Working Time</td><td class="center" style="font-weight:700;">${overallAvg}</td><td>Required: 09:30</td></tr>
        <tr><td>Late Check-In Incidents</td><td class="center warn">${totalLateCI}</td><td>After 10:00 AM</td></tr>
        <tr><td>Early Check-Out Incidents</td><td class="center warn">${totalEarlyCO}</td><td>Before 7:30 PM</td></tr>
        <tr><td>Not Check-In Incidents</td><td class="center err">${totalNotCI}</td><td>Marked present but no check-in recorded</td></tr>
        <tr><td>Not Check-Out Incidents</td><td class="center err">${totalNotCO}</td><td>Marked present but no check-out recorded</td></tr>
      </tbody>
    </table>
  </div>

  <!-- ══════════════ DEPARTMENT SUMMARY ══════════════ -->
  <div class="section-head">
    <h2>🏢 Department Summary</h2>
    <div class="section-line"></div>
  </div>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>Department</th>
          <th class="center">Staff</th>
          <th class="center">Working Days</th>
          <th class="center">Present</th>
          <th class="center">Absent</th>
          <th class="center">On Leave</th>
          <th class="center">Attendance %</th>
          <th class="center">Avg Work Time</th>
          <th class="center">Late In</th>
          <th class="center">Early Out</th>
          <th class="center">No Check-In</th>
          <th class="center">No Check-Out</th>
        </tr>
      </thead>
      <tbody>${deptRows}</tbody>
    </table>
  </div>

  <!-- ══════════════ EMPLOYEE SUMMARY ══════════════ -->
  <div class="section-head">
    <h2>👥 Employee Summary</h2>
    <div class="section-line"></div>
  </div>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>Employee Name</th>
          <th>Department</th>
          <th class="center">Working Days</th>
          <th class="center">Present</th>
          <th class="center">Absent</th>
          <th class="center">On Leave</th>
          <th class="center">Virtual Days</th>
          <th class="center">Attendance %</th>
          <th class="center">Avg Work Time</th>
          <th class="center">Late In</th>
          <th class="center">Early Out</th>
          <th class="center">No Check-In</th>
          <th class="center">No Check-Out</th>
          <th class="center">Total Issues</th>
        </tr>
      </thead>
      <tbody>${summaryRows}</tbody>
    </table>
  </div>

  <!-- ══════════════ INDIVIDUAL EMPLOYEE DETAILS ══════════════ -->
  <div class="section-head">
    <h2>🔍 Individual Employee Details</h2>
    <div class="section-line"></div>
  </div>

  ${empDetailSections}

  <!-- ══════════════ LEGEND ══════════════ -->
  <div class="section-head">
    <h2>ℹ️ Legend &amp; Notes</h2>
    <div class="section-line"></div>
  </div>
  <div class="card">
    <table>
      <thead>
        <tr><th>Term</th><th>Definition</th></tr>
      </thead>
      <tbody>
        <tr><td><span class="badge badge-present">Present</span></td><td>Employee physically present in the office with valid check-in/check-out</td></tr>
        <tr><td><span class="badge badge-virtual">Virtual</span></td><td>Employee marked present via Virtual Attendance (remote/field work)</td></tr>
        <tr><td><span class="badge badge-leave">Leave Type</span></td><td>Employee on approved leave (Casual Leave, Home Office, etc.) per Leave Register</td></tr>
        <tr><td><span class="badge badge-absent">Absent</span></td><td>No physical attendance, no virtual attendance, and no leave record found</td></tr>
        <tr><td><span class="flag flag-warn">Late Check In (+HH:MM)</span></td><td>Employee checked in after 10:00 AM; time shown is excess minutes</td></tr>
        <tr><td><span class="flag flag-warn">Early Check Out (-HH:MM)</span></td><td>Employee checked out before 7:30 PM; time shown is deficit</td></tr>
        <tr><td><span class="flag flag-error">Not Check In</span></td><td>Employee is marked present (virtual/physical record exists) but no check-in time recorded</td></tr>
        <tr><td><span class="flag flag-error">Not Check Out</span></td><td>Employee is marked present but no check-out time recorded</td></tr>
        <tr><td>—</td><td>Data not applicable or not available for that day/field</td></tr>
        <tr><td>Avg Work Time</td><td>Average of all days where a valid work duration was recorded (not counting absent/leave days)</td></tr>
      </tbody>
    </table>
  </div>

</div>

<div class="report-footer">
  <strong>Attendance Report — October 2026</strong> &nbsp;|&nbsp;
  Generated on 01 November 2026 &nbsp;|&nbsp;
  Required Working Hours: 9h 30m &nbsp;|&nbsp;
  Check-In Deadline: 10:00 AM &nbsp;|&nbsp;
  Check-Out Time: 7:30 PM &nbsp;|&nbsp;
  Admin department excluded from this report.
</div>

</body>
</html>`;

fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('Report generated: Attendance_Report_October_2026.html');

// Also print a summary to console
console.log('\n=== REPORT SUMMARY ===');
console.log('Total Working Days:', totalWorkingDays);
console.log('Total Employees (excl Admin):', report.length);
console.log('Overall Attendance:', overallPct + '%');
console.log('Overall Avg Work Time:', overallAvg);
console.log('Total Absent Days:', totalAbsent);
console.log('Total Leave Days:', totalLeave);
console.log('Total Virtual Days:', totalVirt);
console.log('\nPer-Employee:');
report.forEach(s => {
  console.log(`  ${s.name} [${s.dept}]: P=${s.present} A=${s.absent} L=${s.onLeave} Avg=${minsToHHMM(s.avgWorkMins)} LateCI=${s.lateCheckIn} EarlyCO=${s.earlyCheckOut} NotCI=${s.notCheckIn} NotCO=${s.notCheckOut}`);
});

