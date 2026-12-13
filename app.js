/* ==========================================================
   Class Tracker (පන්ති සටහන්) - Core Application Logic
   100% Offline-first Vanilla JS + localStorage
   ========================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'classTrackerData_v1';
  const THEME_STORAGE_KEY = 'classTrackerTheme';
  const DEFAULT_BATCH = '2027 Grade 10';
  const DEFAULT_FEE = 2500;
  const DEFAULT_CLASS_NAME = 'Grade 10 ICT Class';
  const SINHALA_SHORT_MONTHS = [
    'ජන', 'පෙබ', 'මාර්', 'අප්‍රේ', 'මැයි', 'ජූනි',
    'ජූලි', 'අගෝ', 'සැප්', 'ඔක්', 'නොවැ', 'දෙසැ'
  ];

  // ----------------------------------------------------------
  // Date & Format Helpers (Local Timezone Safe)
  // ----------------------------------------------------------
  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentMonthString() {
    return getTodayDateString().slice(0, 7);
  }

  function shiftDate(dateStr, deltaDays) {
    const parts = (dateStr || getTodayDateString()).split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function shiftMonth(monthStr, deltaMonths) {
    const parts = (monthStr || getCurrentMonthString()).split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1 + deltaMonths, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function formatMonthLabel(monthStr) {
    if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
    const [y, m] = monthStr.split('-').map(Number);
    const dt = new Date(y, m - 1, 1);
    return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  function formatShortDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  }

  function formatMonthDay(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
    return dateStr.slice(5); // MM-DD
  }

  function formatSinhalaShortDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
    const [, mStr, dStr] = dateStr.split('-');
    const mIdx = Number(mStr) - 1;
    const monthSi = SINHALA_SHORT_MONTHS[mIdx] || mStr;
    return `${monthSi} ${dStr}`;
  }

  function formatLKR(amount) {
    const num = Number(amount) || 0;
    return `Rs. ${num.toLocaleString('en-US')}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `stu_${window.crypto.randomUUID().slice(0, 12)}`;
    }
    return `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getInitials(name) {
    const cleaned = String(name || '').trim();
    if (!cleaned) return '?';
    const parts = cleaned.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatTelUrl(phone) {
    const trimmed = String(phone || '').trim();
    const cleaned = trimmed.replace(/[^\d+]/g, '');
    return cleaned ? `tel:${cleaned}` : '#';
  }

  function formatSriLankaWhatsApp(phone, message = '') {
    const raw = String(phone || '').trim();
    let digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    // Clean leading 0 -> 94 (e.g., 0771234567 -> 94771234567)
    if (digits.startsWith('0')) {
      digits = `94${digits.slice(1)}`;
    } else if (digits.length === 9 && digits.startsWith('7')) {
      digits = `94${digits}`;
    }
    const baseUrl = `https://wa.me/${digits}`;
    if (message) {
      return `${baseUrl}?text=${encodeURIComponent(message)}`;
    }
    return baseUrl;
  }

  function getParentPhone(student) {
    return String(student?.parentPhone || student?.phone || '').trim();
  }

  function getClassName() {
    const val = String(state.settings?.className || '').trim();
    return val || DEFAULT_CLASS_NAME;
  }

  function buildFeeReceiptUrl(student, monthKey, feeRecord) {
    const parentPhone = getParentPhone(student);
    const className = getClassName();
    const monthDisplay = `${formatMonthLabel(monthKey)} (${monthKey})`;
    const amountDisplay = `${formatLKR(feeRecord.amount)} (LKR)`;
    const paidDate = feeRecord.date || getTodayDateString();

    const message = [
      '🧾 *පන්ති ගාස්තු ලදුපත | Class Fee Receipt*',
      '━━━━━━━━━━━━━━━',
      `📚 පන්තිය / Class: ${className}`,
      `👤 සිසුවා / Student: ${student.name}`,
      `📅 මාසය / Month: ${monthDisplay}`,
      `💰 මුදල / Amount: ${amountDisplay}`,
      `🗓️ ගෙවූ දිනය / Paid Date: ${paidDate}`,
      '✅ තත්ත්වය / Status: Paid ✅',
      '━━━━━━━━━━━━━━━',
      'ස්තූතියි! / Thank you!'
    ].join('\n');

    return formatSriLankaWhatsApp(parentPhone, message);
  }

  function buildAbsentAlertUrl(student, dateKey) {
    const parentPhone = getParentPhone(student);
    const className = getClassName();
    const shortClass = className.replace(/\s*class\s*$/i, '').trim() || 'ICT';
    const message = `දැනුම් දීම: ${student.name} අද දින (${dateKey}) ${shortClass} පන්තියට පැමිණ නැත.`;
    return formatSriLankaWhatsApp(parentPhone, message);
  }

  // ----------------------------------------------------------
  // State Management
  // ----------------------------------------------------------
  function createDefaultState() {
    return {
      version: 2,
      settings: {
        defaultMonthlyFee: DEFAULT_FEE,
        defaultBatch: DEFAULT_BATCH,
        className: DEFAULT_CLASS_NAME
      },
      students: [],
      attendance: {},
      fees: {}
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (err) {
      console.error('Failed to load state from localStorage:', err);
      return createDefaultState();
    }
  }

  function normalizeState(input) {
    const base = createDefaultState();
    if (!input || typeof input !== 'object') return base;

    if (input.settings && typeof input.settings === 'object') {
      const feeVal = Number(input.settings.defaultMonthlyFee);
      base.settings.defaultMonthlyFee = Number.isFinite(feeVal) && feeVal >= 0 ? feeVal : DEFAULT_FEE;
      base.settings.defaultBatch =
        typeof input.settings.defaultBatch === 'string' && input.settings.defaultBatch.trim()
          ? input.settings.defaultBatch.trim()
          : DEFAULT_BATCH;
      base.settings.className =
        typeof input.settings.className === 'string' && input.settings.className.trim()
          ? input.settings.className.trim()
          : DEFAULT_CLASS_NAME;
    }

    if (Array.isArray(input.students)) {
      base.students = input.students
        .filter((s) => s && typeof s === 'object' && String(s.name || '').trim())
        .map((s) => {
          // Backward compatibility: migrate legacy single `phone` into `parentPhone`
          const parentPhone = String(s.parentPhone ?? s.phone ?? '').trim();
          const studentPhone = String(s.studentPhone ?? '').trim();
          return {
            id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : generateId(),
            name: String(s.name).trim(),
            parentPhone,
            studentPhone,
            batch: String(s.batch || DEFAULT_BATCH).trim() || DEFAULT_BATCH,
            createdAt: s.createdAt || new Date().toISOString()
          };
        });
    }

    if (input.attendance && typeof input.attendance === 'object' && !Array.isArray(input.attendance)) {
      for (const [dateKey, dayMap] of Object.entries(input.attendance)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !dayMap || typeof dayMap !== 'object') continue;
        const cleanDay = {};
        for (const [stuId, val] of Object.entries(dayMap)) {
          if (val === true) cleanDay[stuId] = true;
        }
        if (Object.keys(cleanDay).length > 0) {
          base.attendance[dateKey] = cleanDay;
        }
      }
    }

    if (input.fees && typeof input.fees === 'object' && !Array.isArray(input.fees)) {
      for (const [monthKey, monthMap] of Object.entries(input.fees)) {
        if (!/^\d{4}-\d{2}$/.test(monthKey) || !monthMap || typeof monthMap !== 'object') continue;
        const cleanMonth = {};
        for (const [stuId, record] of Object.entries(monthMap)) {
          if (record && typeof record === 'object' && record.paid) {
            const amt = Number(record.amount);
            cleanMonth[stuId] = {
              paid: true,
              date: typeof record.date === 'string' && record.date ? record.date : getTodayDateString(),
              amount: Number.isFinite(amt) && amt >= 0 ? amt : base.settings.defaultMonthlyFee
            };
          }
        }
        if (Object.keys(cleanMonth).length > 0) {
          base.fees[monthKey] = cleanMonth;
        }
      }
    }

    return base;
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save state:', err);
      showToast('දත්ත සුරැකීම අසාර්ථකයි • Storage save failed', 'error');
    }
  }

  // UI Ephemeral State
  const ui = {
    activeTab: 'attendance',
    attendanceDate: getTodayDateString(),
    attendanceBatch: 'ALL',
    feesMonth: getCurrentMonthString(),
    feesBatch: 'ALL',
    feesStatusFilter: 'ALL',
    studentsSearch: '',
    studentsBatch: 'ALL',
    historyMonth: getCurrentMonthString(),
    historyBatch: 'ALL',
    selectedHistoryDate: null,
    addFormCollapsed: false
  };

  let deferredInstallPrompt = null;
  let toastTimeout = null;
  let confirmCallback = null;

  // ----------------------------------------------------------
  // DOM Element References
  // ----------------------------------------------------------
  const els = {
    headerSubtitle: document.getElementById('header-subtitle'),
    offlineBadge: document.getElementById('offline-badge'),
    installBtn: document.getElementById('install-app-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIconMoon: document.getElementById('theme-icon-moon'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    appBrandingFooter: document.getElementById('app-branding-footer'),

    navBtns: document.querySelectorAll('.nav-btn'),
    tabPanels: {
      attendance: document.getElementById('tab-attendance'),
      fees: document.getElementById('tab-fees'),
      students: document.getElementById('tab-students'),
      history: document.getElementById('tab-history')
    },

    // Attendance
    attSummaryText: document.getElementById('attendance-summary-text'),
    attPercentBadge: document.getElementById('attendance-percent-badge'),
    attAbsentSub: document.getElementById('attendance-absent-sub'),
    attProgressBar: document.getElementById('attendance-progress-bar'),
    attDateInput: document.getElementById('attendance-date'),
    attPrevDay: document.getElementById('attendance-prev-day'),
    attNextDay: document.getElementById('attendance-next-day'),
    attTodayBtn: document.getElementById('attendance-today-btn'),
    attBatchFilter: document.getElementById('attendance-batch-filter'),
    markAllPresentBtn: document.getElementById('mark-all-present-btn'),
    clearAttendanceBtn: document.getElementById('clear-attendance-btn'),
    attList: document.getElementById('attendance-list'),

    // Fees
    feesMonthInput: document.getElementById('fees-month'),
    feesPrevMonth: document.getElementById('fees-prev-month'),
    feesNextMonth: document.getElementById('fees-next-month'),
    defaultFeeInput: document.getElementById('default-fee-input'),
    feesBatchFilter: document.getElementById('fees-batch-filter'),
    feeFilterBtns: document.querySelectorAll('.fee-filter-btn'),
    feesSummaryTotal: document.getElementById('fees-summary-total'),
    feesSummaryPaid: document.getElementById('fees-summary-paid'),
    feesSummaryUnpaid: document.getElementById('fees-summary-unpaid'),
    feesList: document.getElementById('fees-list'),

    // Students
    toggleAddFormBtn: document.getElementById('toggle-add-form-btn'),
    toggleAddFormIcon: document.getElementById('toggle-add-form-icon'),
    addStudentForm: document.getElementById('add-student-form'),
    studentNameInput: document.getElementById('student-name'),
    studentParentPhoneInput: document.getElementById('student-parent-phone'),
    studentPhoneInput: document.getElementById('student-phone'),
    sameAsParentCheckbox: document.getElementById('same-as-parent-checkbox'),
    studentBatchInput: document.getElementById('student-batch'),
    batchSuggestions: document.getElementById('batch-suggestions'),
    studentsCountBadge: document.getElementById('students-count-badge'),
    studentSearchInput: document.getElementById('student-search-input'),
    studentsBatchFilter: document.getElementById('students-batch-filter'),
    studentsList: document.getElementById('students-list'),

    // History, Settings & Backup
    historyMonthInput: document.getElementById('history-month'),
    historyPrevMonth: document.getElementById('history-prev-month'),
    historyNextMonth: document.getElementById('history-next-month'),
    historyBatchFilter: document.getElementById('history-batch-filter'),
    historyTotalCollected: document.getElementById('history-total-collected'),
    historyClassDays: document.getElementById('history-class-days'),
    historyPaidCount: document.getElementById('history-paid-count'),
    historyUnpaidCount: document.getElementById('history-unpaid-count'),
    historyMonthLabel: document.getElementById('history-month-label'),
    historyAvgBadge: document.getElementById('history-avg-badge'),
    historyChartLegend: document.getElementById('history-chart-legend'),
    historyChartContainer: document.getElementById('history-chart-container'),
    historyDayInspector: document.getElementById('history-day-inspector'),
    historyBreakdownList: document.getElementById('history-breakdown-list'),
    classNameInput: document.getElementById('class-name-input'),
    exportBackupBtn: document.getElementById('export-backup-btn'),
    importBackupBtn: document.getElementById('import-backup-btn'),
    importBackupFile: document.getElementById('import-backup-file'),

    // Toast
    toast: document.getElementById('toast'),
    toastInner: document.getElementById('toast-inner'),
    toastMessage: document.getElementById('toast-message'),

    // Edit Modal
    editModal: document.getElementById('edit-modal'),
    editModalClose: document.getElementById('edit-modal-close'),
    editModalCancel: document.getElementById('edit-modal-cancel'),
    editStudentForm: document.getElementById('edit-student-form'),
    editStudentId: document.getElementById('edit-student-id'),
    editStudentName: document.getElementById('edit-student-name'),
    editStudentParentPhone: document.getElementById('edit-student-parent-phone'),
    editStudentPhone: document.getElementById('edit-student-phone'),
    editSameAsParentCheckbox: document.getElementById('edit-same-as-parent-checkbox'),
    editStudentBatch: document.getElementById('edit-student-batch'),

    // Confirm Modal
    confirmModal: document.getElementById('confirm-modal'),
    confirmTitle: document.getElementById('confirm-modal-title'),
    confirmMessage: document.getElementById('confirm-modal-message'),
    confirmCancel: document.getElementById('confirm-modal-cancel'),
    confirmOk: document.getElementById('confirm-modal-ok')
  };

  // ----------------------------------------------------------
  // Toast & Modals
  // ----------------------------------------------------------
  function showToast(message, type = 'default') {
    if (toastTimeout) clearTimeout(toastTimeout);
    els.toastMessage.textContent = message;

    els.toastInner.classList.remove('bg-slate-900', 'bg-emerald-700', 'bg-rose-700', 'bg-blue-700');
    if (type === 'success') els.toastInner.classList.add('bg-emerald-700');
    else if (type === 'error') els.toastInner.classList.add('bg-rose-700');
    else if (type === 'info') els.toastInner.classList.add('bg-blue-700');
    else els.toastInner.classList.add('bg-slate-900');

    els.toast.classList.add('show');
    toastTimeout = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2600);
  }

  function openConfirmModal({ title, message, okLabel = 'ඔව් • Confirm', danger = true, onConfirm }) {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOk.textContent = okLabel;
    els.confirmOk.classList.remove('bg-rose-600', 'bg-blue-600', 'bg-emerald-600');
    els.confirmOk.classList.add(danger ? 'bg-rose-600' : 'bg-blue-600');
    confirmCallback = onConfirm;
    els.confirmModal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    els.confirmModal.classList.add('hidden');
    confirmCallback = null;
  }

  function openEditModal(student) {
    const parentPhone = getParentPhone(student);
    const studentPhone = String(student.studentPhone || '').trim();
    const isSame = Boolean(parentPhone && studentPhone && parentPhone === studentPhone);

    els.editStudentId.value = student.id;
    els.editStudentName.value = student.name;
    els.editStudentParentPhone.value = parentPhone;
    els.editStudentPhone.value = studentPhone;
    els.editSameAsParentCheckbox.checked = isSame;
    els.editStudentBatch.value = student.batch;
    els.editModal.classList.remove('hidden');
    setTimeout(() => els.editStudentName.focus(), 50);
  }

  function closeEditModal() {
    els.editModal.classList.add('hidden');
  }

  // ----------------------------------------------------------
  // Batch Helpers & Dropdown Sync
  // ----------------------------------------------------------
  function getUniqueBatches() {
    const set = new Set([DEFAULT_BATCH]);
    for (const s of state.students) {
      if (s.batch) set.add(s.batch);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function getSortedStudents(batchFilter = 'ALL') {
    return state.students
      .filter((s) => batchFilter === 'ALL' || s.batch === batchFilter)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function syncBatchSelectors() {
    const batches = getUniqueBatches();

    // Update datalist suggestions
    els.batchSuggestions.innerHTML = batches
      .map((b) => `<option value="${escapeHtml(b)}"></option>`)
      .join('');

    const configs = [
      { select: els.attBatchFilter, current: ui.attendanceBatch, set: (v) => (ui.attendanceBatch = v) },
      { select: els.feesBatchFilter, current: ui.feesBatch, set: (v) => (ui.feesBatch = v) },
      { select: els.studentsBatchFilter, current: ui.studentsBatch, set: (v) => (ui.studentsBatch = v) },
      { select: els.historyBatchFilter, current: ui.historyBatch, set: (v) => (ui.historyBatch = v) }
    ];

    for (const cfg of configs) {
      const validCurrent = cfg.current === 'ALL' || batches.includes(cfg.current) ? cfg.current : 'ALL';
      cfg.set(validCurrent);
      const optionsHtml =
        `<option value="ALL">සියලුම පන්ති • All Batches</option>` +
        batches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      cfg.select.innerHTML = optionsHtml;
      cfg.select.value = validCurrent;
    }
  }

  // ----------------------------------------------------------
  // Navigation & Tab Switching
  // ----------------------------------------------------------
  const TAB_SUBTITLES = {
    attendance: 'පැමිණීම සටහන් කිරීම • Attendance',
    fees: 'මාසික පන්ති ගාස්තු • Monthly Fees',
    students: 'සිසුන් ලියාපදිංචිය • Students',
    history: 'පසුගිය වාර්තා සහ බැකප් • History & Backup'
  };

  function switchTab(tabName) {
    if (!els.tabPanels[tabName]) return;
    ui.activeTab = tabName;

    for (const [key, panel] of Object.entries(els.tabPanels)) {
      if (key === tabName) panel.classList.remove('hidden');
      else panel.classList.add('hidden');
    }

    els.navBtns.forEach((btn) => {
      const isTarget = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isTarget);
      btn.setAttribute('aria-selected', String(isTarget));
    });

    els.headerSubtitle.textContent = TAB_SUBTITLES[tabName] || '';
    if (els.appBrandingFooter) {
      els.appBrandingFooter.classList.toggle('hidden', tabName === 'history');
    }
    renderActiveTab();
    window.scrollTo(0, 0);
  }

  function renderActiveTab() {
    if (ui.activeTab === 'attendance') renderAttendance();
    else if (ui.activeTab === 'fees') renderFees();
    else if (ui.activeTab === 'students') renderStudents();
    else if (ui.activeTab === 'history') renderHistory();
  }

  function renderEmptyStudentsPrompt(messageSi, messageEn) {
    return `
      <div class="bg-white rounded-2xl p-7 border border-dashed border-slate-300 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
          </svg>
        </div>
        <div>
          <p class="text-sm font-bold text-slate-800">${escapeHtml(messageSi)}</p>
          <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(messageEn)}</p>
        </div>
        <button type="button" data-goto-tab="students" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm active:scale-95 transition">
          + සිසුන් එකතු කරන්න • Add Students
        </button>
      </div>
    `;
  }

  // ----------------------------------------------------------
  // TAB 1: Attendance Rendering & Actions
  // ----------------------------------------------------------
  function renderAttendance() {
    const dateKey = ui.attendanceDate;
    els.attDateInput.value = dateKey;

    const students = getSortedStudents(ui.attendanceBatch);
    const dayMap = state.attendance[dateKey] || {};

    let presentCount = 0;
    for (const s of students) {
      if (dayMap[s.id] === true) presentCount++;
    }
    const totalCount = students.length;
    const absentCount = totalCount - presentCount;
    const pct = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

    els.attSummaryText.innerHTML = `පැමිණි: <span class="text-emerald-600">${presentCount}</span> / මුළු: <span>${totalCount}</span> <span class="text-xs font-semibold text-slate-400">(Present: ${presentCount}/${totalCount})</span>`;
    els.attPercentBadge.textContent = `${pct}%`;
    els.attAbsentSub.textContent = `නැති • Absent: ${absentCount}`;
    els.attProgressBar.style.width = `${pct}%`;

    if (totalCount === 0) {
      if (state.students.length === 0) {
        els.attList.innerHTML = renderEmptyStudentsPrompt(
          'තවම සිසුන් ලියාපදිංචි කර නැත',
          'No students registered yet. Add students first to mark attendance.'
        );
      } else {
        els.attList.innerHTML = `
          <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-sm text-slate-500">
            මෙම පන්තියේ සිසුන් නොමැත • No students in this batch.
          </div>
        `;
      }
      return;
    }

    els.attList.innerHTML = students
      .map((s, idx) => {
        const isPresent = dayMap[s.id] === true;
        const parentPhone = getParentPhone(s);
        const absentWaUrl = !isPresent && parentPhone ? buildAbsentAlertUrl(s, dateKey) : '';
        const btnClasses = isPresent
          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20'
          : 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20';
        const iconSvg = isPresent
          ? `<svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.8"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`
          : `<svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.8"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>`;
        const labelSi = isPresent ? 'පැමිණ ඇත' : 'නැත';
        const labelEn = isPresent ? 'Present' : 'Absent';

        return `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border ${isPresent ? 'border-emerald-200' : 'border-slate-200/80'} flex items-center justify-between gap-2.5">
            <div class="min-w-0 flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-full ${isPresent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'} text-xs font-bold flex items-center justify-center shrink-0">
                ${idx + 1}
              </span>
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(s.name)}</p>
                <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span class="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold truncate max-w-[130px]">${escapeHtml(s.batch)}</span>
                  ${parentPhone ? `<span class="text-[11px] text-slate-400 truncate">${escapeHtml(parentPhone)}</span>` : ''}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              ${
                !isPresent && absentWaUrl
                  ? `<a
                      href="${escapeHtml(absentWaUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="දෙමාපියන්ට WhatsApp දැනුම් දීම • Notify Parent on WhatsApp"
                      aria-label="Send WhatsApp absent alert for ${escapeHtml(s.name)}"
                      class="w-11 h-[46px] rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center active:scale-95 transition shrink-0"
                    >
                      <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12.031 2C6.504 2 2.008 6.495 2.008 12.022c0 1.768.462 3.494 1.34 5.016L2 22l5.093-1.335a9.98 9.98 0 004.938 1.302h.004c5.526 0 10.022-4.496 10.022-10.022A9.958 9.958 0 0019.124 4.93 9.958 9.958 0 0012.031 2zm5.816 14.21c-.245.69-1.434 1.32-1.984 1.402-.507.076-1.164.108-1.878-.118-.434-.138-.99-.322-1.703-.63-2.998-1.294-4.956-4.316-5.106-4.516-.15-.2-1.219-1.622-1.219-3.094 0-1.472.771-2.196 1.045-2.495.274-.3.598-.374.797-.374.199 0 .398.002.573.01.184.01.43-.07.673.513.249.599.847 2.07.922 2.22.075.15.125.324.025.524-.1.2-.15.324-.299.499-.15.174-.314.39-.449.524-.149.149-.304.311-.131.61.174.3.773 1.275 1.66 2.066 1.14 1.016 2.101 1.331 2.4 1.481.299.15.473.125.648-.075.174-.2.747-.873.947-1.172.199-.3.398-.25.672-.15.274.1 1.744.823 2.043.972.299.15.498.225.573.35.075.124.075.722-.17 1.412z"/>
                      </svg>
                    </a>`
                  : ''
              }
              <button
                type="button"
                data-toggle-attendance="${escapeHtml(s.id)}"
                aria-pressed="${isPresent}"
                class="attendance-toggle-btn px-3.5 py-2 rounded-xl font-bold flex flex-col items-center justify-center shrink-0 ${btnClasses}"
              >
                <span class="flex items-center gap-1 text-xs leading-tight">
                  ${iconSvg}
                  <span>${labelSi}</span>
                </span>
                <span class="text-[10px] font-medium opacity-90 leading-tight mt-0.5">${labelEn}</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function toggleStudentAttendance(studentId) {
    const dateKey = ui.attendanceDate;
    if (!state.attendance[dateKey]) {
      state.attendance[dateKey] = {};
    }
    if (state.attendance[dateKey][studentId] === true) {
      delete state.attendance[dateKey][studentId];
      if (Object.keys(state.attendance[dateKey]).length === 0) {
        delete state.attendance[dateKey];
      }
    } else {
      state.attendance[dateKey][studentId] = true;
    }
    saveState();
    renderAttendance();
  }

  function markAllVisiblePresent() {
    const students = getSortedStudents(ui.attendanceBatch);
    if (students.length === 0) {
      showToast('සිසුන් නොමැත • No students to mark', 'info');
      return;
    }
    const dateKey = ui.attendanceDate;
    if (!state.attendance[dateKey]) state.attendance[dateKey] = {};
    for (const s of students) {
      state.attendance[dateKey][s.id] = true;
    }
    saveState();
    renderAttendance();
    showToast(`සිසුන් ${students.length} දෙනාම පැමිණ ඇති ලෙස සටහන් කළා • Marked ${students.length} Present`, 'success');
  }

  function clearVisibleAttendance() {
    const students = getSortedStudents(ui.attendanceBatch);
    const dateKey = ui.attendanceDate;
    const dayMap = state.attendance[dateKey] || {};
    const markedCount = students.filter((s) => dayMap[s.id] === true).length;

    if (markedCount === 0) {
      showToast('මෙම දිනයේ පැමිණීමක් සටහන් කර නැත • Nothing to reset', 'info');
      return;
    }

    openConfirmModal({
      title: 'පැමිණීම මකන්නද? • Reset Attendance?',
      message: `${dateKey} දිනයේ පෙන්වන සිසුන් ${markedCount} දෙනාගේ පැමිණීම ඉවත් කිරීමට අවශ්‍යද? (Clear Present status for ${markedCount} student(s)?)`,
      okLabel: 'ඉවත් කරන්න • Reset',
      danger: true,
      onConfirm: () => {
        if (state.attendance[dateKey]) {
          for (const s of students) {
            delete state.attendance[dateKey][s.id];
          }
          if (Object.keys(state.attendance[dateKey]).length === 0) {
            delete state.attendance[dateKey];
          }
        }
        saveState();
        renderAttendance();
        showToast('පැමිණීම යළි සකසන ලදී • Attendance cleared', 'info');
      }
    });
  }

  // ----------------------------------------------------------
  // TAB 2: Monthly Fees Rendering & Actions
  // ----------------------------------------------------------
  function renderFees() {
    const monthKey = ui.feesMonth;
    els.feesMonthInput.value = monthKey;
    els.defaultFeeInput.value = state.settings.defaultMonthlyFee;

    // Update filter pill styles
    els.feeFilterBtns.forEach((btn) => {
      const active = btn.dataset.feeFilter === ui.feesStatusFilter;
      btn.classList.toggle('bg-white', active);
      btn.classList.toggle('text-blue-700', active);
      btn.classList.toggle('shadow-sm', active);
      btn.classList.toggle('text-slate-600', !active);
    });

    const batchStudents = getSortedStudents(ui.feesBatch);
    const monthMap = state.fees[monthKey] || {};

    let paidCount = 0;
    let totalCollected = 0;

    for (const s of batchStudents) {
      const rec = monthMap[s.id];
      if (rec && rec.paid) {
        paidCount++;
        totalCollected += Number(rec.amount) || 0;
      }
    }
    const unpaidCount = batchStudents.length - paidCount;

    els.feesSummaryTotal.textContent = formatLKR(totalCollected);
    els.feesSummaryPaid.textContent = String(paidCount);
    els.feesSummaryUnpaid.textContent = String(unpaidCount);

    if (batchStudents.length === 0) {
      if (state.students.length === 0) {
        els.feesList.innerHTML = renderEmptyStudentsPrompt(
          'තවම සිසුන් ලියාපදිංචි කර නැත',
          'Add students first to track monthly class fees.'
        );
      } else {
        els.feesList.innerHTML = `
          <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-sm text-slate-500">
            මෙම පන්තියේ සිසුන් නොමැත • No students in this batch.
          </div>
        `;
      }
      return;
    }

    const filtered = batchStudents.filter((s) => {
      const isPaid = Boolean(monthMap[s.id]?.paid);
      if (ui.feesStatusFilter === 'PAID') return isPaid;
      if (ui.feesStatusFilter === 'UNPAID') return !isPaid;
      return true;
    });

    if (filtered.length === 0) {
      els.feesList.innerHTML = `
        <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-sm text-slate-500">
          ${ui.feesStatusFilter === 'UNPAID'
            ? 'සියලුම සිසුන් ගාස්තු ගෙවා ඇත! 🎉 All students have paid!'
            : 'ගෙවූ සිසුන් තවම නොමැත • No paid students yet.'}
        </div>
      `;
      return;
    }

    els.feesList.innerHTML = filtered
      .map((s) => {
        const rec = monthMap[s.id];
        const isPaid = Boolean(rec && rec.paid);
        const parentPhone = getParentPhone(s);
        const receiptUrl = isPaid && parentPhone ? buildFeeReceiptUrl(s, monthKey, rec) : '';

        if (isPaid) {
          return `
            <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-emerald-200 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(s.name)}</p>
                  <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span class="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">${escapeHtml(s.batch)}</span>
                    <span class="text-[11px] font-bold text-emerald-700">${escapeHtml(formatLKR(rec.amount))}</span>
                    <span class="text-[10px] text-emerald-600 font-medium">• Paid ${escapeHtml(rec.date)}</span>
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-2 pt-2 border-t border-emerald-100">
                <button
                  type="button"
                  data-toggle-fee="${escapeHtml(s.id)}"
                  aria-pressed="true"
                  class="fee-toggle-btn px-3 py-2 rounded-xl font-bold flex flex-col items-center justify-center shrink-0 bg-emerald-100 text-emerald-800 border-2 border-emerald-500"
                >
                  <span class="flex items-center gap-1 text-xs leading-tight">
                    <svg class="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                    <span>ගෙවා ඇත</span>
                  </span>
                  <span class="text-[10px] font-semibold opacity-90 leading-tight mt-0.5">Paid</span>
                </button>

                <a
                  href="${escapeHtml(receiptUrl || '#')}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex-1 min-h-[48px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 active:scale-[0.98] transition flex items-center justify-center gap-2 text-center ${
                    receiptUrl ? '' : 'opacity-40 pointer-events-none'
                  }"
                >
                  <svg class="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12.031 2C6.504 2 2.008 6.495 2.008 12.022c0 1.768.462 3.494 1.34 5.016L2 22l5.093-1.335a9.98 9.98 0 004.938 1.302h.004c5.526 0 10.022-4.496 10.022-10.022A9.958 9.958 0 0019.124 4.93 9.958 9.958 0 0012.031 2zm5.816 14.21c-.245.69-1.434 1.32-1.984 1.402-.507.076-1.164.108-1.878-.118-.434-.138-.99-.322-1.703-.63-2.998-1.294-4.956-4.316-5.106-4.516-.15-.2-1.219-1.622-1.219-3.094 0-1.472.771-2.196 1.045-2.495.274-.3.598-.374.797-.374.199 0 .398.002.573.01.184.01.43-.07.673.513.249.599.847 2.07.922 2.22.075.15.125.324.025.524-.1.2-.15.324-.299.499-.15.174-.314.39-.449.524-.149.149-.304.311-.131.61.174.3.773 1.275 1.66 2.066 1.14 1.016 2.101 1.331 2.4 1.481.299.15.473.125.648-.075.174-.2.747-.873.947-1.172.199-.3.398-.25.672-.15.274.1 1.744.823 2.043.972.299.15.498.225.573.35.075.124.075.722-.17 1.412z"/>
                  </svg>
                  <span class="flex flex-col items-start leading-tight">
                    <span class="text-xs font-bold">Send WhatsApp Receipt</span>
                    <span class="text-[10px] text-emerald-100 font-medium">WhatsApp ලදුපත යවන්න</span>
                  </span>
                </a>
              </div>
            </div>
          `;
        }

        return `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(s.name)}</p>
              <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span class="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">${escapeHtml(s.batch)}</span>
                <span class="text-[11px] text-slate-400">${escapeHtml(formatLKR(state.settings.defaultMonthlyFee))}</span>
              </div>
              <p class="text-[10px] text-slate-400 mt-1">ගෙවීම සටහන් කිරීමට ඔබන්න • Tap to mark Paid</p>
            </div>

            <button
              type="button"
              data-toggle-fee="${escapeHtml(s.id)}"
              aria-pressed="false"
              class="fee-toggle-btn px-3.5 py-2 rounded-xl font-bold flex flex-col items-center justify-center shrink-0 bg-rose-50 text-rose-700 border-2 border-rose-400"
            >
              <span class="flex items-center gap-1 text-xs leading-tight">
                <svg class="w-4 h-4 text-rose-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span>නොගෙවූ</span>
              </span>
              <span class="text-[10px] font-semibold opacity-90 leading-tight mt-0.5">Unpaid</span>
            </button>
          </div>
        `;
      })
      .join('');
  }

  function toggleStudentFee(studentId) {
    const monthKey = ui.feesMonth;
    const student = state.students.find((s) => s.id === studentId);
    if (!student) return;

    if (!state.fees[monthKey]) state.fees[monthKey] = {};
    const existing = state.fees[monthKey][studentId];

    if (existing && existing.paid) {
      delete state.fees[monthKey][studentId];
      if (Object.keys(state.fees[monthKey]).length === 0) {
        delete state.fees[monthKey];
      }
      saveState();
      renderFees();
      showToast(`${student.name}: නොගෙවූ ලෙස වෙනස් කළා • Marked Unpaid`, 'info');
    } else {
      const amount = Number(state.settings.defaultMonthlyFee) || 0;
      const paidDate = getTodayDateString();
      state.fees[monthKey][studentId] = {
        paid: true,
        date: paidDate,
        amount
      };
      saveState();
      renderFees();
      showToast(`${student.name}: ${formatLKR(amount)} ගෙවා ඇත • Marked Paid`, 'success');
    }
  }

  // ----------------------------------------------------------
  // TAB 3: Students Registration & List
  // ----------------------------------------------------------
  function renderStudents() {
    const query = ui.studentsSearch.trim().toLowerCase();
    const batchFiltered = getSortedStudents(ui.studentsBatch);
    const filtered = batchFiltered.filter((s) => {
      if (!query) return true;
      const parentPhone = getParentPhone(s).toLowerCase();
      const studentPhone = String(s.studentPhone || '').toLowerCase();
      return (
        s.name.toLowerCase().includes(query) ||
        parentPhone.includes(query) ||
        studentPhone.includes(query) ||
        s.batch.toLowerCase().includes(query)
      );
    });

    els.studentsCountBadge.textContent = `${filtered.length} / ${state.students.length}`;

    if (state.students.length === 0) {
      els.studentsList.innerHTML = `
        <div class="bg-white rounded-2xl p-6 border border-dashed border-slate-300 text-center space-y-1">
          <p class="text-sm font-bold text-slate-700">තවම සිසුන් ලියාපදිංචි කර නැත</p>
          <p class="text-xs text-slate-500">Use the form above to add your first student.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      els.studentsList.innerHTML = `
        <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-sm text-slate-500">
          සෙවුමට ගැලපෙන සිසුන් නොමැත • No matching students found.
        </div>
      `;
      return;
    }

    els.studentsList.innerHTML = filtered
      .map((s) => {
        const parentPhone = getParentPhone(s);
        const studentPhone = String(s.studentPhone || '').trim();
        const telUrl = formatTelUrl(parentPhone);
        const waUrl = formatSriLankaWhatsApp(parentPhone);
        const hasParentPhone = Boolean(parentPhone && parentPhone.replace(/\D/g, '').length > 0);
        const hasDistinctStudentPhone = Boolean(studentPhone && studentPhone !== parentPhone);

        return `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 space-y-3">
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-extrabold text-sm flex items-center justify-center shrink-0">
                  ${escapeHtml(getInitials(s.name))}
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <h3 class="text-sm font-bold text-slate-900 truncate">${escapeHtml(s.name)}</h3>
                    <span class="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">${escapeHtml(s.batch)}</span>
                  </div>
                  <p class="text-xs text-slate-600 mt-1">
                    <span class="font-semibold text-emerald-700">දෙමාපිය (WA):</span> ${escapeHtml(parentPhone || 'Not set')}
                  </p>
                  ${
                    hasDistinctStudentPhone
                      ? `<p class="text-[11px] text-slate-500 mt-0.5">
                          <span class="font-medium">සිසුවා • Student:</span>
                          <a href="${escapeHtml(formatTelUrl(studentPhone))}" class="text-blue-600 underline decoration-blue-200">${escapeHtml(studentPhone)}</a>
                        </p>`
                      : studentPhone
                      ? `<p class="text-[10px] text-slate-400 mt-0.5">සිසුවා • Student: Same as parent</p>`
                      : ''
                  }
                </div>
              </div>
            </div>

            <div class="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
              <a
                href="${escapeHtml(telUrl)}"
                class="min-h-[40px] rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition ${hasParentPhone ? '' : 'opacity-40 pointer-events-none'}"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                </svg>
                <span>Call</span>
              </a>

              <a
                href="${escapeHtml(waUrl || '#')}"
                target="_blank"
                rel="noopener noreferrer"
                class="min-h-[40px] rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition ${hasParentPhone ? '' : 'opacity-40 pointer-events-none'}"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.031 2C6.504 2 2.008 6.495 2.008 12.022c0 1.768.462 3.494 1.34 5.016L2 22l5.093-1.335a9.98 9.98 0 004.938 1.302h.004c5.526 0 10.022-4.496 10.022-10.022A9.958 9.958 0 0019.124 4.93 9.958 9.958 0 0012.031 2zm5.816 14.21c-.245.69-1.434 1.32-1.984 1.402-.507.076-1.164.108-1.878-.118-.434-.138-.99-.322-1.703-.63-2.998-1.294-4.956-4.316-5.106-4.516-.15-.2-1.219-1.622-1.219-3.094 0-1.472.771-2.196 1.045-2.495.274-.3.598-.374.797-.374.199 0 .398.002.573.01.184.01.43-.07.673.513.249.599.847 2.07.922 2.22.075.15.125.324.025.524-.1.2-.15.324-.299.499-.15.174-.314.39-.449.524-.149.149-.304.311-.131.61.174.3.773 1.275 1.66 2.066 1.14 1.016 2.101 1.331 2.4 1.481.299.15.473.125.648-.075.174-.2.747-.873.947-1.172.199-.3.398-.25.672-.15.274.1 1.744.823 2.043.972.299.15.498.225.573.35.075.124.075.722-.17 1.412z"/>
                </svg>
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                data-edit-student="${escapeHtml(s.id)}"
                class="min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                </svg>
                <span>Edit</span>
              </button>

              <button
                type="button"
                data-delete-student="${escapeHtml(s.id)}"
                class="min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                </svg>
                <span>Delete</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function addStudent(name, parentPhone, studentPhone, batch) {
    const cleanName = name.trim();
    const cleanParentPhone = parentPhone.trim();
    const cleanStudentPhone = String(studentPhone || '').trim();
    const cleanBatch = (batch || '').trim() || DEFAULT_BATCH;

    if (!cleanName || !cleanParentPhone) {
      showToast('නම සහ දෙමාපියන්ගේ WhatsApp අංකය ඇතුළත් කරන්න • Name & Parent WhatsApp required', 'error');
      return false;
    }

    const newStudent = {
      id: generateId(),
      name: cleanName,
      parentPhone: cleanParentPhone,
      studentPhone: cleanStudentPhone,
      batch: cleanBatch,
      createdAt: new Date().toISOString()
    };

    state.students.push(newStudent);
    state.settings.defaultBatch = cleanBatch;
    saveState();
    syncBatchSelectors();
    renderStudents();
    showToast(`${cleanName} ලියාපදිංචි කරන ලදී • Student added`, 'success');
    return true;
  }

  function updateStudent(id, name, parentPhone, studentPhone, batch) {
    const target = state.students.find((s) => s.id === id);
    if (!target) return false;
    const cleanName = name.trim();
    const cleanParentPhone = parentPhone.trim();
    if (!cleanName || !cleanParentPhone) {
      showToast('නම සහ දෙමාපියන්ගේ WhatsApp අංකය අවශ්‍යයි • Name & Parent WhatsApp required', 'error');
      return false;
    }
    target.name = cleanName;
    target.parentPhone = cleanParentPhone;
    target.studentPhone = String(studentPhone || '').trim();
    delete target.phone;
    target.batch = batch.trim() || DEFAULT_BATCH;
    saveState();
    syncBatchSelectors();
    renderActiveTab();
    showToast('විස්තර යාවත්කාලීන කරන ලදී • Student updated', 'success');
    return true;
  }

  function deleteStudent(id) {
    const target = state.students.find((s) => s.id === id);
    if (!target) return;

    openConfirmModal({
      title: 'සිසුවා ඉවත් කරන්නද? • Delete Student?',
      message: `"${target.name}" සහ ඔහුගේ/ඇයගේ සියලුම පැමිණීම් හා ගාස්තු වාර්තා මකා දැමීමට අවශ්‍යද? (This removes the student and their history.)`,
      okLabel: 'මකන්න • Delete',
      danger: true,
      onConfirm: () => {
        state.students = state.students.filter((s) => s.id !== id);

        for (const [dateKey, dayMap] of Object.entries(state.attendance)) {
          if (dayMap && dayMap[id]) {
            delete dayMap[id];
            if (Object.keys(dayMap).length === 0) delete state.attendance[dateKey];
          }
        }
        for (const [monthKey, monthMap] of Object.entries(state.fees)) {
          if (monthMap && monthMap[id]) {
            delete monthMap[id];
            if (Object.keys(monthMap).length === 0) delete state.fees[monthKey];
          }
        }

        saveState();
        syncBatchSelectors();
        renderActiveTab();
        showToast(`${target.name} ඉවත් කරන ලදී • Student deleted`, 'info');
      }
    });
  }

  // ----------------------------------------------------------
  // TAB 4: History & Backup Rendering & Actions
  // ----------------------------------------------------------
  function renderHistory() {
    const monthKey = ui.historyMonth;
    els.historyMonthInput.value = monthKey;
    els.historyMonthLabel.textContent = formatMonthLabel(monthKey);
    els.classNameInput.value = getClassName();

    const students = getSortedStudents(ui.historyBatch);
    const studentIdSet = new Set(students.map((s) => s.id));
    const monthPrefix = `${monthKey}-`;

    // Find all class days held in this month (where at least 1 matching student was marked present)
    const classDays = Object.keys(state.attendance)
      .filter((dateKey) => {
        if (!dateKey.startsWith(monthPrefix)) return false;
        const dayMap = state.attendance[dateKey];
        if (!dayMap) return false;
        return Object.entries(dayMap).some(([stuId, present]) => present === true && studentIdSet.has(stuId));
      })
      .sort();

    // Calculate fee stats
    const monthFees = state.fees[monthKey] || {};
    let totalCollected = 0;
    let paidCount = 0;

    for (const s of students) {
      const rec = monthFees[s.id];
      if (rec && rec.paid) {
        paidCount++;
        totalCollected += Number(rec.amount) || 0;
      }
    }
    const unpaidCount = students.length - paidCount;

    els.historyTotalCollected.textContent = formatLKR(totalCollected);
    els.historyClassDays.textContent = `${classDays.length} දින / Days`;
    els.historyPaidCount.textContent = String(paidCount);
    els.historyUnpaidCount.textContent = String(unpaidCount);

    // Render Phase 3 Monthly Attendance Comparison Chart
    renderHistoryChart(students, classDays);

    if (students.length === 0) {
      if (state.students.length === 0) {
        els.historyBreakdownList.innerHTML = renderEmptyStudentsPrompt(
          'වාර්තා පෙන්වීමට සිසුන් නොමැත',
          'Register students to see monthly attendance and fee reports.'
        );
      } else {
        els.historyBreakdownList.innerHTML = `
          <div class="bg-white rounded-2xl p-6 border border-slate-200 text-center text-sm text-slate-500">
            මෙම පන්තියේ සිසුන් නොමැත • No students in this batch.
          </div>
        `;
      }
      return;
    }

    els.historyBreakdownList.innerHTML = students
      .map((s) => {
        const attendedDates = classDays.filter((dateKey) => state.attendance[dateKey]?.[s.id] === true);
        const rec = monthFees[s.id];
        const isPaid = Boolean(rec && rec.paid);
        const parentPhone = getParentPhone(s);

        const datePillsHtml =
          attendedDates.length > 0
            ? attendedDates
                .map(
                  (d) =>
                    `<span class="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">${escapeHtml(
                      formatShortDate(d)
                    )}</span>`
                )
                .join('')
            : `<span class="text-[11px] text-slate-400 italic">පැමිණීමක් නොමැත • No attendance recorded</span>`;

        return `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(s.name)}</p>
                <p class="text-xs text-slate-500 mt-0.5">
                  ${escapeHtml(parentPhone || 'No phone')}
                  <span class="text-slate-300 mx-1">•</span>
                  <span class="text-slate-600 font-medium">${escapeHtml(s.batch)}</span>
                </p>
              </div>
              <div class="text-right shrink-0">
                ${
                  isPaid
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                        <span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                        ගෙවා ඇත • Paid
                      </span>
                      <p class="text-[10px] text-emerald-700 font-semibold mt-0.5">${escapeHtml(formatLKR(rec.amount))} • ${escapeHtml(rec.date)}</p>`
                    : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                        <span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                        නොගෙවූ • Unpaid
                      </span>`
                }
              </div>
            </div>

            <div class="pt-2 border-t border-slate-100 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-500 font-medium">පැමිණීම • Attendance</span>
                <span class="font-bold text-slate-800">${attendedDates.length} / ${classDays.length} දින (days)</span>
              </div>
              <div class="flex flex-wrap gap-1">
                ${datePillsHtml}
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderHistoryChart(students, classDays) {
    if (students.length === 0 || classDays.length === 0) {
      ui.selectedHistoryDate = null;
      els.historyAvgBadge.textContent = 'සාමාන්‍යය: --';
      els.historyChartLegend.classList.add('hidden');
      els.historyDayInspector.classList.add('hidden');
      els.historyChartContainer.innerHTML = `
        <div class="w-full py-6 px-3 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
          <p class="text-xs font-bold text-slate-600">මෙම මාසය සඳහා පැමිණීමේ දත්ත නොමැත</p>
          <p class="text-[11px] text-slate-400 mt-0.5">No attendance records for this month.</p>
        </div>
      `;
      return;
    }

    els.historyChartLegend.classList.remove('hidden');

    if (ui.selectedHistoryDate && !classDays.includes(ui.selectedHistoryDate)) {
      ui.selectedHistoryDate = null;
    }

    const totalCount = students.length;
    let totalPresentSum = 0;

    const dailyStats = classDays.map((dateKey) => {
      const dayMap = state.attendance[dateKey] || {};
      let presentCount = 0;
      for (const s of students) {
        if (dayMap[s.id] === true) presentCount++;
      }
      totalPresentSum += presentCount;
      const absentCount = totalCount - presentCount;
      const pct = Math.round((presentCount / totalCount) * 100);
      return { dateKey, presentCount, absentCount, totalCount, pct };
    });

    const avgPct = Math.round((totalPresentSum / (classDays.length * totalCount)) * 100);
    els.historyAvgBadge.textContent = `සාමාන්‍යය: ${avgPct}%`;

    const isScrollable = classDays.length > 5;
    const colSizeClass = isScrollable ? 'shrink-0 w-[68px]' : 'flex-1 min-w-[58px]';
    const barSvgHeight = 112;

    els.historyChartContainer.innerHTML = dailyStats
      .map((item, idx) => {
        const isSelected = ui.selectedHistoryDate === item.dateKey;
        const presentH = Math.round((item.presentCount / item.totalCount) * barSvgHeight);
        const presentY = barSvgHeight - presentH;
        const pctColorClass =
          item.pct >= 80
            ? 'text-emerald-700'
            : item.pct >= 50
            ? 'text-amber-600'
            : 'text-rose-600';
        const clipId = `att-bar-clip-${idx}`;

        return `
          <button
            type="button"
            data-chart-date="${escapeHtml(item.dateKey)}"
            aria-pressed="${isSelected}"
            aria-label="${escapeHtml(item.dateKey)}: Present ${item.presentCount} of ${item.totalCount} (${item.pct}%)"
            class="chart-bar-col ${colSizeClass} ${isSelected ? 'selected' : ''} flex flex-col items-center py-2 px-1 focus:outline-none"
          >
            <span class="text-[11px] font-extrabold text-slate-800 leading-tight">${item.presentCount}/${item.totalCount}</span>
            <span class="text-[10px] font-bold ${pctColorClass} leading-tight mb-1.5">${item.pct}%</span>

            <svg class="chart-bar-svg w-9 h-[112px] shrink-0" viewBox="0 0 36 ${barSvgHeight}" aria-hidden="true">
              <defs>
                <clipPath id="${clipId}">
                  <rect x="2" y="0" width="32" height="${barSvgHeight}" rx="8" ry="8" />
                </clipPath>
              </defs>
              <g clip-path="url(#${clipId})">
                <!-- Absent Portion (Light Rose Top Cap / Background) -->
                <rect class="bar-absent-rect" x="2" y="0" width="32" height="${barSvgHeight}" fill="#fecdd3" />
                <!-- Present Portion (Emerald Green Bar) -->
                <rect class="bar-present-rect" x="2" y="${presentY}" width="32" height="${presentH}" fill="#16a34a" />
                <!-- Subtle 50% reference line -->
                <line x1="2" y1="${barSvgHeight / 2}" x2="34" y2="${barSvgHeight / 2}" stroke="rgba(255,255,255,0.45)" stroke-width="1" stroke-dasharray="2,2" />
              </g>
              <rect class="bar-outline-rect" x="2" y="0" width="32" height="${barSvgHeight}" rx="8" ry="8" fill="none" stroke="${
                isSelected ? '#1d4ed8' : 'rgba(148,163,184,0.35)'
              }" stroke-width="${isSelected ? '2' : '1'}" />
            </svg>

            <span class="text-[11px] font-bold ${isSelected ? 'text-blue-700' : 'text-slate-700'} mt-1.5 leading-tight">${escapeHtml(
              formatMonthDay(item.dateKey)
            )}</span>
            <span class="text-[10px] font-medium text-slate-400 leading-tight">${escapeHtml(
              formatSinhalaShortDate(item.dateKey)
            )}</span>
          </button>
        `;
      })
      .join('');

    renderHistoryDayInspector(students);
  }

  function renderHistoryDayInspector(students) {
    const dateKey = ui.selectedHistoryDate;
    if (!dateKey) {
      els.historyDayInspector.classList.add('hidden');
      els.historyDayInspector.innerHTML = '';
      return;
    }

    const dayMap = state.attendance[dateKey] || {};
    const absentStudents = students.filter((s) => dayMap[s.id] !== true);
    const presentCount = students.length - absentStudents.length;

    const absentContentHtml =
      absentStudents.length === 0
        ? `<div class="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center">
            සියලුම සිසුන් පැමිණ ඇත 🎉
          </div>`
        : `<div class="space-y-1.5">
            <p class="text-[11px] font-semibold text-slate-600">නොපැමිණි සිසුන් • Absent Students (${absentStudents.length}):</p>
            <div class="flex flex-wrap gap-1.5">
              ${absentStudents
                .map(
                  (s) =>
                    `<span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">${escapeHtml(
                      s.name
                    )}</span>`
                )
                .join('')}
            </div>
          </div>`;

    els.historyDayInspector.classList.remove('hidden');
    els.historyDayInspector.innerHTML = `
      <div class="day-inspector-enter space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <p class="text-xs font-extrabold text-slate-900">
              ${escapeHtml(dateKey)}
              <span class="text-blue-700 font-bold ml-1">(${escapeHtml(formatSinhalaShortDate(dateKey))})</span>
            </p>
            <div class="flex items-center gap-2 mt-1 flex-wrap">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                පැමිණි: ${presentCount}
              </span>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[11px] font-bold">
                නොපැමිණි: ${absentStudents.length}
              </span>
            </div>
          </div>
          <button
            type="button"
            data-close-inspector="true"
            aria-label="Close day details"
            class="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center shrink-0 active:scale-95 transition"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        ${absentContentHtml}
      </div>
    `;
  }

  function exportBackupJson() {
    const payload = {
      app: 'Class Tracker (පන්ති සටහන්)',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      students: state.students,
      attendance: state.attendance,
      fees: state.fees
    };

    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `class-tracker-backup-${getTodayDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast('බැකප් ගොනුව බාගත විය • Backup downloaded (.json)', 'success');
  }

  function handleImportFileSelected(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.students)) {
          throw new Error('Invalid backup structure');
        }
        const normalized = normalizeState(parsed);
        const stuCount = normalized.students.length;
        const attDays = Object.keys(normalized.attendance).length;
        const feeMonths = Object.keys(normalized.fees).length;

        openConfirmModal({
          title: 'බැකප් දත්ත ප්‍රතිසාධනය • Restore Backup?',
          message: `සිසුන් ${stuCount}, පැමිණීම් දින ${attDays}, ගාස්තු මාස ${feeMonths} හමුවිය. දැනට ඇති දත්ත වෙනුවට මෙම බැකප් දත්ත ඇතුළත් කරන්නද? (Replace current data with ${stuCount} students, ${attDays} attendance days, ${feeMonths} fee months?)`,
          okLabel: 'ප්‍රතිසාධනය • Restore',
          danger: false,
          onConfirm: () => {
            state = normalized;
            saveState();
            syncBatchSelectors();
            els.studentBatchInput.value = state.settings.defaultBatch || DEFAULT_BATCH;
            els.classNameInput.value = getClassName();
            renderActiveTab();
            showToast('බැකප් දත්ත සාර්ථකව ඇතුළත් කළා • Backup restored!', 'success');
          }
        });
      } catch (err) {
        console.error('Import error:', err);
        showToast('වලංගු නොවන JSON ගොනුවකි • Invalid backup file', 'error');
      } finally {
        els.importBackupFile.value = '';
      }
    };
    reader.onerror = () => {
      showToast('ගොනුව කියවීම අසාර්ථකයි • Failed to read file', 'error');
      els.importBackupFile.value = '';
    };
    reader.readAsText(file);
  }

  // ----------------------------------------------------------
  // Event Listeners
  // ----------------------------------------------------------
  function bindEvents() {
    // Bottom Navigation
    els.navBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Global delegated clicks for dynamic lists & tab jumps
    document.addEventListener('click', (e) => {
      const gotoBtn = e.target.closest('[data-goto-tab]');
      if (gotoBtn) {
        switchTab(gotoBtn.dataset.gotoTab);
        return;
      }

      const attBtn = e.target.closest('[data-toggle-attendance]');
      if (attBtn) {
        toggleStudentAttendance(attBtn.dataset.toggleAttendance);
        return;
      }

      const feeBtn = e.target.closest('[data-toggle-fee]');
      if (feeBtn) {
        toggleStudentFee(feeBtn.dataset.toggleFee);
        return;
      }

      const editBtn = e.target.closest('[data-edit-student]');
      if (editBtn) {
        const student = state.students.find((s) => s.id === editBtn.dataset.editStudent);
        if (student) openEditModal(student);
        return;
      }

      const delBtn = e.target.closest('[data-delete-student]');
      if (delBtn) {
        deleteStudent(delBtn.dataset.deleteStudent);
        return;
      }

      const chartBarBtn = e.target.closest('[data-chart-date]');
      if (chartBarBtn) {
        const clickedDate = chartBarBtn.dataset.chartDate;
        ui.selectedHistoryDate = ui.selectedHistoryDate === clickedDate ? null : clickedDate;
        renderHistory();
        return;
      }

      const closeInspectorBtn = e.target.closest('[data-close-inspector]');
      if (closeInspectorBtn) {
        ui.selectedHistoryDate = null;
        renderHistory();
      }
    });

    // Attendance Controls
    els.attDateInput.addEventListener('change', (e) => {
      if (e.target.value) {
        ui.attendanceDate = e.target.value;
        renderAttendance();
      }
    });
    els.attPrevDay.addEventListener('click', () => {
      ui.attendanceDate = shiftDate(ui.attendanceDate, -1);
      renderAttendance();
    });
    els.attNextDay.addEventListener('click', () => {
      ui.attendanceDate = shiftDate(ui.attendanceDate, 1);
      renderAttendance();
    });
    els.attTodayBtn.addEventListener('click', () => {
      ui.attendanceDate = getTodayDateString();
      renderAttendance();
    });
    els.attBatchFilter.addEventListener('change', (e) => {
      ui.attendanceBatch = e.target.value;
      renderAttendance();
    });
    els.markAllPresentBtn.addEventListener('click', markAllVisiblePresent);
    els.clearAttendanceBtn.addEventListener('click', clearVisibleAttendance);

    // Fees Controls
    els.feesMonthInput.addEventListener('change', (e) => {
      if (e.target.value) {
        ui.feesMonth = e.target.value;
        renderFees();
      }
    });
    els.feesPrevMonth.addEventListener('click', () => {
      ui.feesMonth = shiftMonth(ui.feesMonth, -1);
      renderFees();
    });
    els.feesNextMonth.addEventListener('click', () => {
      ui.feesMonth = shiftMonth(ui.feesMonth, 1);
      renderFees();
    });
    els.defaultFeeInput.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (e.target.value !== '' && Number.isFinite(val) && val >= 0) {
        state.settings.defaultMonthlyFee = val;
        saveState();
      }
    });
    els.defaultFeeInput.addEventListener('change', (e) => {
      const val = Number(e.target.value);
      if (e.target.value !== '' && Number.isFinite(val) && val >= 0) {
        state.settings.defaultMonthlyFee = val;
        saveState();
        renderFees();
        showToast(`මාසික ගාස්තුව ${formatLKR(val)} ලෙස සුරකින ලදී • Default fee saved`, 'info');
      } else {
        e.target.value = state.settings.defaultMonthlyFee;
      }
    });
    els.feesBatchFilter.addEventListener('change', (e) => {
      ui.feesBatch = e.target.value;
      renderFees();
    });
    els.feeFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.feesStatusFilter = btn.dataset.feeFilter;
        renderFees();
      });
    });

    // Students Controls
    els.toggleAddFormBtn.addEventListener('click', () => {
      ui.addFormCollapsed = !ui.addFormCollapsed;
      els.addStudentForm.classList.toggle('hidden', ui.addFormCollapsed);
      els.toggleAddFormIcon.classList.toggle('-rotate-90', ui.addFormCollapsed);
    });

    // "Same as Parent" checkbox helper for Add & Edit forms
    const bindSameAsParentSync = (parentInput, studentInput, checkbox) => {
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          studentInput.value = parentInput.value;
        }
      });
      parentInput.addEventListener('input', () => {
        if (checkbox.checked) {
          studentInput.value = parentInput.value;
        }
      });
      studentInput.addEventListener('input', () => {
        if (checkbox.checked && studentInput.value !== parentInput.value) {
          checkbox.checked = false;
        }
      });
    };

    bindSameAsParentSync(els.studentParentPhoneInput, els.studentPhoneInput, els.sameAsParentCheckbox);
    bindSameAsParentSync(els.editStudentParentPhone, els.editStudentPhone, els.editSameAsParentCheckbox);

    els.addStudentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const added = addStudent(
        els.studentNameInput.value,
        els.studentParentPhoneInput.value,
        els.studentPhoneInput.value,
        els.studentBatchInput.value
      );
      if (added) {
        els.studentNameInput.value = '';
        els.studentParentPhoneInput.value = '';
        els.studentPhoneInput.value = '';
        els.sameAsParentCheckbox.checked = false;
        els.studentBatchInput.value = state.settings.defaultBatch || DEFAULT_BATCH;
        els.studentNameInput.focus();
      }
    });

    els.studentSearchInput.addEventListener('input', (e) => {
      ui.studentsSearch = e.target.value;
      renderStudents();
    });

    els.studentsBatchFilter.addEventListener('change', (e) => {
      ui.studentsBatch = e.target.value;
      renderStudents();
    });

    // History & Backup Controls
    els.historyMonthInput.addEventListener('change', (e) => {
      if (e.target.value) {
        ui.historyMonth = e.target.value;
        ui.selectedHistoryDate = null;
        renderHistory();
      }
    });
    els.historyPrevMonth.addEventListener('click', () => {
      ui.historyMonth = shiftMonth(ui.historyMonth, -1);
      ui.selectedHistoryDate = null;
      renderHistory();
    });
    els.historyNextMonth.addEventListener('click', () => {
      ui.historyMonth = shiftMonth(ui.historyMonth, 1);
      ui.selectedHistoryDate = null;
      renderHistory();
    });
    els.historyBatchFilter.addEventListener('change', (e) => {
      ui.historyBatch = e.target.value;
      ui.selectedHistoryDate = null;
      renderHistory();
    });
    els.classNameInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      state.settings.className = val || DEFAULT_CLASS_NAME;
      saveState();
    });
    els.classNameInput.addEventListener('change', (e) => {
      const val = e.target.value.trim() || DEFAULT_CLASS_NAME;
      state.settings.className = val;
      e.target.value = val;
      saveState();
      showToast(`පන්තියේ නම "${val}" ලෙස සුරකින ලදී • Class name saved`, 'info');
    });
    els.exportBackupBtn.addEventListener('click', exportBackupJson);
    els.importBackupBtn.addEventListener('click', () => els.importBackupFile.click());
    els.importBackupFile.addEventListener('change', (e) => {
      handleImportFileSelected(e.target.files?.[0]);
    });

    // Edit Modal
    els.editModalClose.addEventListener('click', closeEditModal);
    els.editModalCancel.addEventListener('click', closeEditModal);
    els.editModal.addEventListener('click', (e) => {
      if (e.target === els.editModal) closeEditModal();
    });
    els.editStudentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = updateStudent(
        els.editStudentId.value,
        els.editStudentName.value,
        els.editStudentParentPhone.value,
        els.editStudentPhone.value,
        els.editStudentBatch.value
      );
      if (ok) closeEditModal();
    });

    // Confirm Modal
    els.confirmCancel.addEventListener('click', closeConfirmModal);
    els.confirmModal.addEventListener('click', (e) => {
      if (e.target === els.confirmModal) closeConfirmModal();
    });
    els.confirmOk.addEventListener('click', () => {
      const cb = confirmCallback;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });

    // Escape key closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeEditModal();
        closeConfirmModal();
      }
    });

    // Theme Toggle
    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Network status badge
    const updateOnlineStatus = () => {
      els.offlineBadge.classList.toggle('hidden', navigator.onLine);
    };
    window.addEventListener('online', () => {
      updateOnlineStatus();
      showToast('අන්තර්ජාල සබඳතාව ලැබුණි • Back online', 'success');
    });
    window.addEventListener('offline', () => {
      updateOnlineStatus();
      showToast('නොබැඳි ප්‍රකාරය • Working offline', 'info');
    });
    updateOnlineStatus();

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      els.installBtn.classList.remove('hidden');
    });

    els.installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      els.installBtn.classList.add('hidden');
      if (choice && choice.outcome === 'accepted') {
        showToast('App එක Install වෙමින් පවතී • Installing app...', 'success');
      }
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      els.installBtn.classList.add('hidden');
      showToast('App එක සාර්ථකව Install විය! • App installed', 'success');
    });
  }

  // ----------------------------------------------------------
  // Theme Management (Light / Dark Mode)
  // ----------------------------------------------------------
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    if (els.themeIconMoon && els.themeIconSun) {
      els.themeIconMoon.classList.toggle('hidden', isDark);
      els.themeIconSun.classList.toggle('hidden', !isDark);
    }
    if (els.themeToggleBtn) {
      els.themeToggleBtn.setAttribute(
        'aria-label',
        isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
      );
      els.themeToggleBtn.setAttribute(
        'title',
        isDark ? 'Light Mode' : 'Dark Mode'
      );
    }
  }

  function loadTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch (err) {
      return 'light';
    }
  }

  function toggleTheme() {
    const nextTheme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (err) {
      console.warn('Could not persist theme:', err);
    }
    applyTheme(nextTheme);
    showToast(
      nextTheme === 'dark' ? 'අඳුරු ප්‍රකාරය • Dark Mode enabled' : 'ආලෝක ප්‍රකාරය • Light Mode enabled',
      'info'
    );
  }

  // ----------------------------------------------------------
  // Service Worker Registration
  // ----------------------------------------------------------
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .catch((err) => console.warn('Service Worker registration failed:', err));
      });
    }
  }

  // ----------------------------------------------------------
  // Bootstrap
  // ----------------------------------------------------------
  function init() {
    applyTheme(loadTheme());
    els.studentBatchInput.value = state.settings.defaultBatch || DEFAULT_BATCH;
    els.defaultFeeInput.value = state.settings.defaultMonthlyFee;
    els.classNameInput.value = getClassName();
    els.attDateInput.value = ui.attendanceDate;
    els.feesMonthInput.value = ui.feesMonth;
    els.historyMonthInput.value = ui.historyMonth;

    syncBatchSelectors();
    bindEvents();
    switchTab('attendance');
    registerServiceWorker();
  }

  init();
})();
