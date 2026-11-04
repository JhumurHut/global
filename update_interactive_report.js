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

function excelDateToStr(serial) {
  const utcDays = Math.floor(serial - 25569);
  return new Date(utcDays * 86400 * 1000).toISOString().slice(0, 10);
}

const CHECK_IN_LIMIT = 10 * 60;        // 10:00 AM = 600 mins
const CHECK_OUT_LIMIT = 19 * 60 + 30;  // 7:30 PM = 1170 mins
const REQUIRED_DAILY_MINS = 9 * 60 + 30; // 9:30 hours = 570 mins

const ADMIN_EMPLOYEES = new Set([
  'SHAZZED HOSSAIN',
  'JUNAIYED HOSSAIN',
  'Shamsuddin',
  'HASAN IMAM',
  'NAWSHIN BUSHRA'
]);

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
const leaveRaw = XLSX.utils.sheet_to_json(wb.Sheets['Leave Register']);

const dates = [...new Set(attRaw.map(r => r.Date))].sort((a, b) => a - b);
const TOTAL_WORKING_DAYS = dates.length; // 26 days

const leaveEntries = [];
leaveRaw.forEach(r => {
  const name = (r['Name of Employee'] || '').trim();
  const fromD = r['From Date/Time'];
  const toD = r['To Date/Time'];
  const qty = r['Quantity (Days)'];
  const reason = (r['Reason of Leave'] || '').trim();
  leaveEntries.push({ name, fromD, toD, qty, reason });
});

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
    const l = getLeaveForDate(name, d);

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
    let statusType = ''; // 'present', 'virtual', 'leave', 'absent'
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

      // Check-in check
      if (effCin === null) {
        notCheckInCount++;
        isNotIn = true;
        flags.push({ type: 'not-in', text: 'Not Check-In' });
      } else if (effCin > CHECK_IN_LIMIT) {
        lateCheckInCount++;
        isLateIn = true;
        lateMins = effCin - CHECK_IN_LIMIT;
        totalLateMins += lateMins;
        flags.push({ type: 'late-in', text: `Late In (+${minsToStr(lateMins)})` });
      }

      // Check-out check
      if (effCout === null) {
        notCheckOutCount++;
        isNotOut = true;
        flags.push({ type: 'not-out', text: 'Not Check-Out' });
      } else if (effCout < CHECK_OUT_LIMIT) {
        earlyCheckOutCount++;
        isEarlyOut = true;
        earlyMins = CHECK_OUT_LIMIT - effCout;
        totalEarlyMins += earlyMins;
        flags.push({ type: 'early-out', text: `Early Out (-${minsToStr(earlyMins)})` });
      }

      // Working duration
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

      if (l && l.qty < 1) {
        partialLeaveDays += l.qty;
        flags.push({ type: 'leave', text: `Half Day ${l.reason}` });
      }
    } else if (l) {
      fullLeaveDays += (l.qty >= 1 ? 1 : l.qty);
      statusType = 'leave';
      status = `Leave (${l.reason})`;
      flags.push({ type: 'leave', text: `${l.reason} (${l.qty}d)` });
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

    // If there is any exception (Absent, Late In, Early Out, Missing In, Missing Out)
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

console.log('Compiled full employees data count:', fullEmployeesData.length);

// ── Build HTML with Interactive Modals ───────────────────────────────────────
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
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
    padding: 36px 40px;
    border-radius: 16px;
    margin-bottom: 28px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 20px;
  }
  .header h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; margin-bottom: 6px; }
  .header p { color: #93c5fd; font-size: 14px; max-width: 700px; }
  .header-badge {
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 16px 24px;
    border-radius: 12px;
    text-align: right;
  }
  .header-badge .month { font-size: 20px; font-weight: 700; color: #ffffff; }
  .header-badge .meta { font-size: 12px; color: #cbd5e1; margin-top: 4px; }

  /* Interactive Instructions Banner */
  .interactive-hint-bar {
    background: linear-gradient(to right, #eff6ff, #f0fdf4);
    border: 1px solid #bfdbfe;
    border-radius: 12px;
    padding: 16px 24px;
    margin-bottom: 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 13px;
  }
  .hint-items { display: flex; gap: 24px; flex-wrap: wrap; }
  .hint-item { display: flex; align-items: center; gap: 10px; font-weight: 500; }
  .hint-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    font-size: 14px;
  }
  .hint-num { background: #dbeafe; color: #1d4ed8; font-weight: 700; }
  .hint-name { background: #dcfce7; color: #15803d; font-weight: 700; }

  /* Policy Bar */
  .policy-bar {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 20px;
    margin-bottom: 28px;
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
    width: 240px;
    outline: none;
  }
  .search-input:focus { border-color: var(--accent); ring: 2px rgba(37, 99, 235, 0.2); }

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
  .btn-emp-number .icon { font-size: 11px; opacity: 0.8; }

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
  .btn-emp-name .icon { font-size: 13px; color: var(--accent); }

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

  /* ═════════════════════════════════════════════════════════════════════════
     MODAL STYLES (Drill-Down Viewers)
     ═════════════════════════════════════════════════════════════════════════ */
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
    max-width: 1050px;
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
    transition: background 0.15s ease;
  }
  .modal-close-btn:hover { background: rgba(255, 255, 255, 0.3); }

  /* Modal Quick KPI Strip */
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

  /* Modal Tabs / Controls */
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
    transition: all 0.15s ease;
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

  /* Modal Body */
  .modal-body {
    padding: 20px 28px;
    overflow-y: auto;
    flex: 1;
    max-height: calc(90vh - 220px);
  }

  .modal-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  .modal-table thead th {
    background: #f8fafc;
    position: sticky;
    top: 0;
    z-index: 5;
    padding: 10px 12px;
    border-bottom: 2px solid var(--border);
  }
  .modal-table tbody td {
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
  }
  .modal-table tbody tr:hover { background: #f8fafc; }

  .empty-state {
    text-align: center;
    padding: 40px 20px;
    color: var(--text-muted);
  }
  .empty-state-icon { font-size: 36px; margin-bottom: 8px; }

  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

  @media (max-width: 768px) {
    body { padding: 16px 8px; }
    .header { padding: 24px; }
    .modal-container { max-height: 96vh; }
  }
</style>
</head>
<body>
<div class="container">

  <!-- Header Banner -->
  <div class="header">
    <div>
      <h1>Attendance & Punctuality Dashboard</h1>
      <p>October 2026 Consolidated Analysis across Physical Biometrics, Virtual App, and Leave Records. Excludes Admin staff.</p>
    </div>
    <div class="header-badge">
      <div class="month">October 2026</div>
      <div class="meta">26 Working Days (Sat–Thu)</div>
      <div class="meta">13 Non-Admin Staff</div>
    </div>
  </div>

  <!-- Interactive Instruction Banner -->
  <div class="interactive-hint-bar">
    <div class="hint-items">
      <div class="hint-item">
        <span class="hint-icon hint-num">#</span>
        <span>Click the <strong>Employee Number (#)</strong> to view their <strong>Absent, Late Check-In & Early Check-Out</strong> breakdown.</span>
      </div>
      <div class="hint-item">
        <span class="hint-icon hint-name">👤</span>
        <span>Click the <strong>Employee Name</strong> to view their <strong>Full Month 26-Day Attendance Log</strong>.</span>
      </div>
    </div>
  </div>

  <!-- Policy Guidelines Strip -->
  <div class="policy-bar">
    <span>⏱ Daily Standard: <strong>9:30 Hours (570m)</strong></span>
    <span>🕙 Check-In Cutoff: <strong>10:00 AM</strong></span>
    <span>🕖 Check-Out Cutoff: <strong>07:30 PM (19:30)</strong></span>
    <span>⛔ Missing Rule: <strong>No punch in Virtual/Leave = Absent</strong></span>
  </div>

  <!-- KPI Overview -->
  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="title">Staff Evaluated</div>
      <div class="val" style="color:var(--accent);">13</div>
      <div class="sub">Across 4 Departments</div>
    </div>
    <div class="kpi-card">
      <div class="title">Attendance Rate</div>
      <div class="val" style="color:var(--success);">92.3%</div>
      <div class="sub">312 / 338 Person-Days</div>
    </div>
    <div class="kpi-card">
      <div class="title">Avg Daily Working Time</div>
      <div class="val" style="color:var(--primary);">09:22</div>
      <div class="sub">Standard: 09:30 (-00:08)</div>
    </div>
    <div class="kpi-card">
      <div class="title">Unexcused Absences</div>
      <div class="val" style="color:var(--danger);">23</div>
      <div class="sub">No log in Biometric/Virtual/Leave</div>
    </div>
    <div class="kpi-card">
      <div class="title">Late Check-Ins</div>
      <div class="val" style="color:var(--warning);">179</div>
      <div class="sub">Arrival past 10:00 AM cutoff</div>
    </div>
    <div class="kpi-card">
      <div class="title">Early Check-Outs</div>
      <div class="val" style="color:var(--warning);">73</div>
      <div class="sub">Departure before 07:30 PM</div>
    </div>
  </div>

  <!-- Master Interactive Employee Table -->
  <div class="table-card">
    <div class="table-header-title">
      <h2>👥 Employee Monthly Performance & Compliance Master Table</h2>
      <input type="text" id="employeeFilter" class="search-input" placeholder="🔍 Search employee or department...">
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
              <span class="icon">⚠️</span> #${emp.sl.toString().padStart(2, '0')}
            </button>
          </td>
          <td>
            <button class="btn-emp-name" onclick="openFullMonthModal(${idx})" title="Click to view Full Month Attendance Log for ${emp.name}">
              <span class="icon">📅</span> ${emp.name}
            </button>
          </td>
          <td><span class="tag tag-dept">${emp.dept}</span></td>
          <td class="center">${emp.totalWorkingDays}</td>
          <td class="center"><span class="tag tag-green">${emp.presentDays}</span></td>
          <td class="center"><span class="tag ${emp.absentDays > 0 ? 'tag-red' : 'tag-green'}">${emp.absentDays}</span></td>
          <td class="center">${emp.leaveDays > 0 ? `<span class="tag tag-yellow">${emp.leaveDays}</span>` : '—'}</td>
          <td class="center"><strong>${emp.attendancePct}%</strong></td>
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
          <td class="center">23</td>
          <td class="center">4.0</td>
          <td class="center">92.3%</td>
          <td class="center">09:22</td>
          <td class="center">-00:08</td>
          <td class="center">179</td>
          <td class="center">73</td>
          <td class="center">8</td>
          <td class="center">18</td>
          <td class="center">278</td>
        </tr>
      </tfoot>
    </table>
  </div>

</div>

<!-- ═════════════════════════════════════════════════════════════════════════
     MODAL 1: EXCEPTIONS MODAL (Absent, Late In, Early Out, Missing Punches)
     ═════════════════════════════════════════════════════════════════════════ -->
<div id="modalExceptions" class="modal-overlay" onclick="handleBackdropClick(event, 'modalExceptions')">
  <div class="modal-container">
    <div class="modal-header">
      <div class="modal-header-info">
        <h3 id="exModalTitle">⚠️ Employee Exceptions Breakdown</h3>
        <p id="exModalSubtitle">Absent Days, Late Check-Ins (>10:00 AM) and Early Check-Outs (<07:30 PM)</p>
      </div>
      <button class="modal-close-btn" onclick="closeModal('modalExceptions')">&times;</button>
    </div>

    <!-- Quick Stat Strip -->
    <div class="modal-kpi-bar" id="exModalKpis"></div>

    <!-- Controls & Filters -->
    <div class="modal-controls">
      <div class="modal-tabs">
        <button class="tab-btn active" onclick="filterExceptions('all', this)">All Exceptions</button>
        <button class="tab-btn" onclick="filterExceptions('absent', this)">🔴 Absent Only</button>
        <button class="tab-btn" onclick="filterExceptions('late', this)">🟠 Late Check-In</button>
        <button class="tab-btn" onclick="filterExceptions('early', this)">🟡 Early Check-Out</button>
        <button class="tab-btn" onclick="filterExceptions('missing', this)">⚪ Missing Punch</button>
      </div>
      <div class="nav-btn-group">
        <button class="nav-action-btn" id="btnSwitchToMonth" onclick="switchToFullMonthFromEx()">📅 View Full Month Data</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'ex')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'ex')">Next ▶</button>
      </div>
    </div>

    <!-- Modal Content Table -->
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
        <p>This employee had no infractions matching this filter.</p>
      </div>
    </div>
  </div>
</div>

<!-- ═════════════════════════════════════════════════════════════════════════
     MODAL 2: FULL MONTH DATA MODAL (All 26 Days)
     ═════════════════════════════════════════════════════════════════════════ -->
<div id="modalFullMonth" class="modal-overlay" onclick="handleBackdropClick(event, 'modalFullMonth')">
  <div class="modal-container">
    <div class="modal-header">
      <div class="modal-header-info">
        <h3 id="fmModalTitle">📅 Full Month Attendance Record — October 2026</h3>
        <p id="fmModalSubtitle">Comprehensive 26-Day Biometric & Virtual Attendance Log</p>
      </div>
      <button class="modal-close-btn" onclick="closeModal('modalFullMonth')">&times;</button>
    </div>

    <!-- Quick Stat Strip -->
    <div class="modal-kpi-bar" id="fmModalKpis"></div>

    <!-- Controls & Filters -->
    <div class="modal-controls">
      <div class="modal-tabs">
        <button class="tab-btn active" onclick="filterFullMonth('all', this)">All 26 Days</button>
        <button class="tab-btn" onclick="filterFullMonth('present', this)">✅ Present Days</button>
        <button class="tab-btn" onclick="filterFullMonth('exceptions', this)">⚠️ Exceptions Only</button>
        <button class="tab-btn" onclick="filterFullMonth('absent-leave', this)">⛔ Absent / Leave</button>
      </div>
      <div class="nav-btn-group">
        <button class="nav-action-btn" id="btnSwitchToEx" onclick="switchToExFromFullMonth()">⚠️ View Only Exceptions</button>
        <button class="nav-action-btn" onclick="navEmployee(-1, 'fm')">◀ Prev</button>
        <button class="nav-action-btn" onclick="navEmployee(1, 'fm')">Next ▶</button>
      </div>
    </div>

    <!-- Modal Content Table -->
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
    </div>
  </div>
</div>

<script>
  // Embedded Complete Employees Data
  const EMPLOYEES_DATA = ${JSON.stringify(fullEmployeesData)};

  let currentEmpIndex = 0;
  let currentExFilter = 'all';
  let currentFmFilter = 'all';

  // Open Exceptions Modal (Clicking Employee Number)
  function openExceptionsModal(empIdx) {
    currentEmpIndex = empIdx;
    currentExFilter = 'all';
    const emp = EMPLOYEES_DATA[empIdx];

    document.getElementById('exModalTitle').innerHTML = '⚠️ #' + emp.sl.toString().padStart(2,'0') + ' — ' + emp.name + ' <span class=\"tag tag-dept\">' + emp.dept + '</span>';
    document.getElementById('exModalSubtitle').textContent = 'Punctuality Exceptions Breakdown: Absent Days, Late Check-Ins (>10:00 AM) & Early Check-Outs (<7:30 PM)';

    // Reset tabs
    document.querySelectorAll('#modalExceptions .tab-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === 0);
    });

    // Populate KPIs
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

  // Open Full Month Modal (Clicking Employee Name)
  function openFullMonthModal(empIdx) {
    currentEmpIndex = empIdx;
    currentFmFilter = 'all';
    const emp = EMPLOYEES_DATA[empIdx];

    document.getElementById('fmModalTitle').innerHTML = '📅 ' + emp.name + ' — October 2026 Full Month Attendance Log';
    document.getElementById('fmModalSubtitle').textContent = 'Department: ' + emp.dept + ' | 26 Working Days Record (Saturdays through Thursdays)';

    // Reset tabs
    document.querySelectorAll('#modalFullMonth .tab-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === 0);
    });

    // Populate KPIs
    document.getElementById('fmModalKpis').innerHTML = [
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--accent);\">' + emp.totalWorkingDays + '</div><div class=\"modal-kpi-lbl\">Total Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--success);\">' + emp.presentDays + '</div><div class=\"modal-kpi-lbl\">Present Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--danger);\">' + emp.absentDays + '</div><div class=\"modal-kpi-lbl\">Absent Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--warning);\">' + emp.leaveDays + '</div><div class=\"modal-kpi-lbl\">Leave Days</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\">' + emp.attendancePct + '%</div><div class=\"modal-kpi-lbl\">Attendance %</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:' + (emp.avgMins >= 570 ? 'var(--success)' : 'var(--warning)') + ';\">' + emp.avgWorkingTimeStr + '</div><div class=\"modal-kpi-lbl\">Avg Work Time (' + emp.diffFromReqStr + ')</div></div>',
      '<div class=\"modal-kpi-item\"><div class=\"modal-kpi-val\" style=\"color:var(--accent);\">' + emp.totalIssues + '</div><div class=\"modal-kpi-lbl\">Total Issues</div></div>'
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

  // Cross-modal switches
  function switchToFullMonthFromEx() {
    closeModal('modalExceptions');
    openFullMonthModal(currentEmpIndex);
  }

  function switchToExFromFullMonth() {
    closeModal('modalFullMonth');
    openExceptionsModal(currentEmpIndex);
  }

  // Navigation between employees in modal
  function navEmployee(delta, modalType) {
    currentEmpIndex = (currentEmpIndex + delta + EMPLOYEES_DATA.length) % EMPLOYEES_DATA.length;
    if (modalType === 'ex') {
      openExceptionsModal(currentEmpIndex);
    } else {
      openFullMonthModal(currentEmpIndex);
    }
  }

  // Modal helpers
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

  // Keyboard navigation: ESC to close
  window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeModal('modalExceptions');
      closeModal('modalFullMonth');
    }
  });

  // Search filter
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

fs.writeFileSync('Attendance_Report_October_2026.html', html, 'utf8');
console.log('✓ Successfully generated Attendance_Report_October_2026.html with interactive modal click handlers!');

