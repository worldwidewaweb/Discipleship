// CBC Family Cavite — Discipleship Monitoring System (app.js)

const STORAGE_KEYS = {
  members: 'cbc_discipleship_members_v1',
  meetings: 'cbc_discipleship_meetings_v1',
  nameFormat: 'cbc_discipleship_name_format_v1',
  authUser: 'cbc_discipleship_auth_user_v1'
};

const state = {
  members: [],
  meetings: [],
  nameFormat: 'lastFirst',
  activeTab: 'dashboard',
  analyticsPeriod: 'monthly',
  selectedWeek: '',
  selectedMonth: '',
  selectedQuarter: '',
  selectedYear: '',
  mlViewMode: 'table',
  editingEventId: null,
  pendingPhotos: [],
  existingEventPhotos: [],
  calendar: null,
  trendChart: null,
  donutChart: null,
  dialogResolver: null
};

// ---------------------------------------------------------------------------
// Seed / Storage Helpers
// ---------------------------------------------------------------------------

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultSeedMembers() {
  return [
    { id: 'm-1', firstName: 'April', lastName: 'Manlangit', nickname: 'April', discipler: 'Jhoy Lipata', involvement: 'Disciple Making Disciple' },
    { id: 'm-2', firstName: 'Betty', lastName: 'Caraga', nickname: 'Betty', discipler: 'April Manlangit', involvement: 'Disciple' },
    { id: 'm-3', firstName: 'Jeniffer', lastName: 'Fabi', nickname: 'Jeniffer', discipler: 'April Manlangit', involvement: 'Disciple' },
    { id: 'm-4', firstName: 'Jhoy', lastName: 'Lipata', nickname: 'Jhoy', discipler: 'Lolito Lipata', involvement: 'Discipler' },
    { id: 'm-5', firstName: 'Jareb Uriel', lastName: 'Lipata', nickname: 'Reb', discipler: 'Lolito Lipata', involvement: 'Disciple Making Disciple' },
    { id: 'm-6', firstName: 'Ken', lastName: 'Santos', nickname: 'Ken', discipler: 'Reb Lipata', involvement: 'Disciple' },
    { id: 'm-7', firstName: 'CJ', lastName: 'Reyes', nickname: 'CJ', discipler: 'Reb Lipata', involvement: 'Disciple' },
    { id: 'm-8', firstName: 'Raine', lastName: 'Ancheta', nickname: 'Raine', discipler: 'April Manlangit', involvement: 'Disciple' },
    { id: 'm-9', firstName: 'Grace', lastName: 'Anos', nickname: 'Grace', discipler: 'April Manlangit', involvement: 'Kids Disciple' },
    { id: 'm-10', firstName: 'Eunice', lastName: 'Balbuena', nickname: 'Eunice', discipler: 'April Manlangit', involvement: 'Disciple' }
  ];
}

function getDefaultSeedMeetings() {
  return [
    { id: 'mtg-1', type: 'group', batchId: 'b-1', discipler: 'April Manlangit', disciple: 'Betty Caraga', date: '2026-11-22', activity: 'Meet-up', photos: [] },
    { id: 'mtg-2', type: 'group', batchId: 'b-1', discipler: 'April Manlangit', disciple: 'Jeniffer Fabi', date: '2026-11-22', activity: 'Meet-up', photos: [] },
    { id: 'mtg-3', type: 'one-on-one', batchId: null, discipler: 'April Manlangit', disciple: 'Betty Caraga', date: '2026-08-16', activity: 'Lesson', photos: [] },
    { id: 'mtg-4', type: 'one-on-one', batchId: null, discipler: 'Reb Lipata', disciple: 'Ken Santos', date: '2026-11-28', activity: 'Devotion', photos: [] },
    { id: 'mtg-5', type: 'one-on-one', batchId: null, discipler: 'Reb Lipata', disciple: 'CJ Reyes', date: '2026-11-15', activity: 'Lesson', photos: [] },
    { id: 'mtg-6', type: 'mentoring', batchId: 'b-2', discipler: 'Lolito Lipata', disciple: 'Reb Lipata', date: '2026-11-20', activity: 'Mentoring', photos: [] },
    { id: 'mtg-7', type: 'mentoring', batchId: 'b-2', discipler: 'Lolito Lipata', disciple: 'Jhoy Lipata', date: '2026-11-20', activity: 'Mentoring', photos: [] }
  ];
}

function loadState() {
  try {
    const rawMembers = localStorage.getItem(STORAGE_KEYS.members);
    const rawMeetings = localStorage.getItem(STORAGE_KEYS.meetings);
    const rawFormat = localStorage.getItem(STORAGE_KEYS.nameFormat);

    state.members = rawMembers ? JSON.parse(rawMembers) : getDefaultSeedMembers();
    state.meetings = rawMeetings ? JSON.parse(rawMeetings) : getDefaultSeedMeetings();
    if (rawFormat) state.nameFormat = rawFormat;

    if (!rawMembers) saveMembers();
    if (!rawMeetings) saveMeetings();
  } catch {
    state.members = getDefaultSeedMembers();
    state.meetings = getDefaultSeedMeetings();
  }
}

function saveMembers() {
  localStorage.setItem(STORAGE_KEYS.members, JSON.stringify(state.members));
}

function saveMeetings() {
  localStorage.setItem(STORAGE_KEYS.meetings, JSON.stringify(state.meetings));
}

// ---------------------------------------------------------------------------
// Custom Dialog & Name Formatting Helpers
// ---------------------------------------------------------------------------

function showDialog({ title = 'Notice', message = '', confirmText = 'OK', cancelText = null, isDanger = false }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById('app-dialog-backdrop');
    const titleEl = document.getElementById('app-dialog-title');
    const msgEl = document.getElementById('app-dialog-message');
    const iconEl = document.getElementById('app-dialog-icon');
    const cancelBtn = document.getElementById('app-dialog-cancel');
    const confirmBtn = document.getElementById('app-dialog-confirm');

    titleEl.textContent = title;
    msgEl.textContent = message;
    confirmBtn.textContent = confirmText;

    if (isDanger) {
      iconEl.className = 'w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 font-bold text-lg';
      iconEl.textContent = '!';
      confirmBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer';
    } else {
      iconEl.className = 'w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 font-bold text-lg';
      iconEl.textContent = 'i';
      confirmBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer';
    }

    if (cancelText) {
      cancelBtn.textContent = cancelText;
      cancelBtn.classList.remove('hidden');
    } else {
      cancelBtn.classList.add('hidden');
    }

    backdrop.classList.remove('hidden');

    const cleanup = (result) => {
      backdrop.classList.add('hidden');
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
      resolve(result);
    };

    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);

    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

function findMemberByName(name) {
  const clean = String(name || '').trim().toLowerCase();
  if (!clean) return null;
  return state.members.find(m => {
    const full1 = `${m.firstName} ${m.lastName}`.trim().toLowerCase();
    const full2 = `${m.lastName}, ${m.firstName}`.trim().toLowerCase();
    const nick = String(m.nickname || '').trim().toLowerCase();
    return full1 === clean || full2 === clean || (nick && nick === clean);
  }) || null;
}

function formatMemberName(memberOrName, format = state.nameFormat) {
  if (!memberOrName) return '—';
  const m = typeof memberOrName === 'string'
    ? (findMemberByName(memberOrName) || parseRawName(memberOrName))
    : memberOrName;

  const first = (m.firstName || '').trim();
  const last = (m.lastName || '').trim();
  const nick = (m.nickname || '').trim() || first;
  const full = `${first} ${last}`.trim() || nick || 'Member';

  switch (format) {
    case 'firstLast':
      return full;
    case 'nicknameOnly':
      return nick || full;
    case 'nicknameFull':
      return nick && full && nick.toLowerCase() !== full.toLowerCase() ? `${nick} (${full})` : full;
    case 'lastFirst':
    default:
      return last && first ? `${last}, ${first}` : full;
  }
}

function parseRawName(raw) {
  const trimmed = String(raw || '').trim();
  if (trimmed.includes(',')) {
    const [last, first] = trimmed.split(',').map(s => s.trim());
    return { firstName: first || '', lastName: last || '', nickname: first || trimmed };
  }
  const parts = trimmed.split(/\s+/);
  return {
    firstName: parts[0] || trimmed,
    lastName: parts.slice(1).join(' '),
    nickname: parts[0] || trimmed
  };
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function daysSinceISO(isoDate) {
  if (!isoDate) return null;
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return null;
  const now = new Date(`${todayISO()}T00:00:00`);
  return Math.max(0, Math.floor((now - dt) / 86400000));
}

function getMemberActivityInfo(member) {
  const memberNameLower = `${member.firstName} ${member.lastName}`.trim().toLowerCase();
  const nickLower = String(member.nickname || '').trim().toLowerCase();

  const relevant = state.meetings
    .filter(mtg => {
      const dLower = String(mtg.disciple || '').trim().toLowerCase();
      const lLower = String(mtg.discipler || '').trim().toLowerCase();
      const matchesDisciple = dLower === memberNameLower || (nickLower && dLower === nickLower);
      const matchesLeader = (member.involvement === 'Discipler' || member.involvement === 'Disciple Making Disciple')
        && (lLower === memberNameLower || (nickLower && lLower === nickLower));
      return matchesDisciple || matchesLeader;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  if (!relevant.length) {
    return {
      recentDate: null,
      daysElapsed: null,
      status: 'No Data',
      reason: 'No meetings logged yet',
      badgeClass: 'bg-slate-100 text-slate-600'
    };
  }

  const recentDate = relevant[0].date;
  const daysElapsed = daysSinceISO(recentDate);

  if (daysElapsed <= 21) {
    return {
      recentDate,
      daysElapsed,
      status: 'Active',
      reason: `Met ${daysElapsed}d ago`,
      badgeClass: 'bg-emerald-100 text-emerald-800'
    };
  }
  if (daysElapsed <= 45) {
    return {
      recentDate,
      daysElapsed,
      status: 'For Evaluation',
      reason: `${daysElapsed}d since last meetup`,
      badgeClass: 'bg-amber-100 text-amber-800'
    };
  }
  return {
    recentDate,
    daysElapsed,
    status: 'Inactive',
    reason: `${daysElapsed}d since last meetup`,
    badgeClass: 'bg-rose-100 text-rose-800'
  };
}

// ---------------------------------------------------------------------------
// Authentication Gate & Navigation
// ---------------------------------------------------------------------------

function initAuthAndNav() {
  const gate = document.getElementById('login-gate');
  const shell = document.getElementById('app-shell');
  const gateLoginBtn = document.getElementById('gate-login-btn');
  const gateLoading = document.getElementById('gate-loading-state');
  const errorBox = document.getElementById('login-error-box');
  const logoutBtn = document.getElementById('logout-btn');

  const savedUser = localStorage.getItem(STORAGE_KEYS.authUser);
  if (savedUser) {
    gate.classList.add('hidden');
    shell.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    renderAll();
  }

  gateLoginBtn.addEventListener('click', () => {
    errorBox.classList.add('hidden');
    gateLoginBtn.disabled = true;
    gateLoading.classList.remove('hidden');

    setTimeout(() => {
      const userObj = { email: 'leader@cbcfamilycavite.org', signedInAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(userObj));
      gate.classList.add('hidden');
      shell.classList.remove('hidden');
      logoutBtn.classList.remove('hidden');
      gateLoginBtn.disabled = false;
      gateLoading.classList.add('hidden');
      renderAll();
    }, 250);
  });

  logoutBtn.addEventListener('click', async () => {
    const ok = await showDialog({
      title: 'Sign Out',
      message: 'Sign out of the CBC Family Cavite Discipleship Monitoring System?',
      confirmText: 'Sign Out',
      cancelText: 'Cancel'
    });
    if (!ok) return;
    localStorage.removeItem(STORAGE_KEYS.authUser);
    shell.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    gate.classList.remove('hidden');
  });

  document.querySelectorAll('.main-tab-btn, .main-tab-jump').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      if (targetTab) switchTab(targetTab);
    });
  });

  const nameFormatSelect = document.getElementById('name-format');
  nameFormatSelect.value = state.nameFormat;
  nameFormatSelect.addEventListener('change', () => {
    state.nameFormat = nameFormatSelect.value;
    localStorage.setItem(STORAGE_KEYS.nameFormat, state.nameFormat);
    renderAll();
  });
}

function switchTab(tabName) {
  state.activeTab = tabName;

  const views = {
    dashboard: document.getElementById('view-dashboard'),
    analytics: document.getElementById('view-analytics'),
    masterlist: document.getElementById('view-masterlist'),
    calendar: document.getElementById('view-calendar')
  };

  Object.entries(views).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle('hidden', key !== tabName);
  });

  document.querySelectorAll('.main-tab-btn').forEach(btn => {
    const isActive = btn.getAttribute('data-tab') === tabName;
    btn.classList.toggle('border-amber-500', isActive);
    btn.classList.toggle('text-slate-900', isActive);
    btn.classList.toggle('font-semibold', isActive);
    btn.classList.toggle('border-transparent', !isActive);
    btn.classList.toggle('text-slate-500', !isActive);
    btn.classList.toggle('font-medium', !isActive);
    const svg = btn.querySelector('svg');
    if (svg) svg.classList.toggle('text-amber-500', isActive);
  });

  if (tabName === 'analytics') {
    renderAnalytics();
  } else if (tabName === 'calendar') {
    initOrRefreshCalendar();
  } else if (tabName === 'masterlist') {
    renderMasterList();
  } else if (tabName === 'dashboard') {
    renderDashboard();
  }
}

function renderAll() {
  renderDashboard();
  renderMasterList();
  if (state.activeTab === 'analytics') renderAnalytics();
  if (state.activeTab === 'calendar') initOrRefreshCalendar();
}

// ---------------------------------------------------------------------------
// 1. DASHBOARD
// ---------------------------------------------------------------------------

function initDashboardForm() {
  const dateInput = document.getElementById('dash-meeting-date');
  if (!dateInput.value) dateInput.value = todayISO();

  document.querySelectorAll('.dash-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-dash-type');
      document.getElementById('dash-meeting-type').value = type;

      document.querySelectorAll('.dash-type-btn').forEach(b => {
        const active = b.getAttribute('data-dash-type') === type;
        b.className = active
          ? 'dash-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer'
          : 'dash-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition cursor-pointer';
      });

      document.getElementById('dash-one-on-one-section').classList.toggle('hidden', type !== 'one-on-one');
      document.getElementById('dash-group-section').classList.toggle('hidden', type !== 'group');
      document.getElementById('dash-mentoring-section').classList.toggle('hidden', type !== 'mentoring');

      const labelMap = {
        'one-on-one': 'Save One-on-One Meeting',
        group: 'Save Group Meeting',
        mentoring: 'Save Mentoring Session'
      };
      document.querySelector('#dash-submit-btn span').textContent = labelMap[type] || 'Save Meeting';

      if (type === 'group') populateGroupChecklist('dash');
      if (type === 'mentoring') populateMentoringChecklist('dash');
    });
  });

  document.querySelectorAll('.dash-activity-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-dash-activity');
      document.getElementById('dash-meeting-activity').value = act;
      document.querySelectorAll('.dash-activity-btn').forEach(b => {
        const active = b.getAttribute('data-dash-activity') === act;
        b.className = active
          ? 'dash-activity-btn py-2 px-2 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition cursor-pointer'
          : 'dash-activity-btn py-2 px-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer';
      });
    });
  });

  // Search disciple for 1-on-1
  const searchInput = document.getElementById('dash-disciple-search');
  const sugBox = document.getElementById('dash-disciple-suggestions');
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      sugBox.classList.add('hidden');
      return;
    }
    const matches = state.members.filter(m =>
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
      String(m.nickname || '').toLowerCase().includes(q)
    );
    if (!matches.length) {
      sugBox.classList.add('hidden');
      return;
    }
    sugBox.innerHTML = matches.slice(0, 8).map(m => {
      const full = `${m.firstName} ${m.lastName}`.trim();
      return `<button type="button" data-full="${escapeAttr(full)}" data-discipler="${escapeAttr(m.discipler || '')}" class="w-full px-3.5 py-2 text-left text-xs hover:bg-amber-50 flex items-center justify-between cursor-pointer">
        <span class="font-bold text-slate-800">${escapeHtml(formatMemberName(m))}</span>
        <span class="text-slate-400">${escapeHtml(m.discipler || 'No leader')}</span>
      </button>`;
    }).join('');
    sugBox.classList.remove('hidden');
  });

  sugBox.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-full]');
    if (!btn) return;
    const full = btn.getAttribute('data-full');
    const discipler = btn.getAttribute('data-discipler');
    document.getElementById('dash-meeting-disciple').value = full;
    searchInput.value = formatMemberName(full);
    document.getElementById('dash-meeting-discipler').value = discipler ? formatMemberName(discipler) : 'Unassigned';
    sugBox.classList.add('hidden');
  });

  // Group discipler search
  const grpDiscInput = document.getElementById('dash-group-discipler-search');
  const grpDiscSug = document.getElementById('dash-group-discipler-suggestions');
  grpDiscInput.addEventListener('focus', () => renderLeaderSuggestions(grpDiscInput.value, grpDiscSug));
  grpDiscInput.addEventListener('input', () => renderLeaderSuggestions(grpDiscInput.value, grpDiscSug));
  grpDiscSug.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-leader]');
    if (!btn) return;
    const leader = btn.getAttribute('data-leader');
    document.getElementById('dash-group-discipler-value').value = leader;
    grpDiscInput.value = formatMemberName(leader);
    grpDiscSug.classList.add('hidden');
    populateGroupChecklist('dash', leader);
  });

  // Mentoring mentor search
  const mtrInput = document.getElementById('dash-mentoring-mentor-search');
  const mtrSug = document.getElementById('dash-mentoring-mentor-suggestions');
  mtrInput.addEventListener('focus', () => renderLeaderSuggestions(mtrInput.value, mtrSug));
  mtrInput.addEventListener('input', () => {
    document.getElementById('dash-mentoring-mentor-value').value = mtrInput.value.trim();
    renderLeaderSuggestions(mtrInput.value, mtrSug);
  });
  mtrSug.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-leader]');
    if (!btn) return;
    const leader = btn.getAttribute('data-leader');
    document.getElementById('dash-mentoring-mentor-value').value = leader;
    mtrInput.value = formatMemberName(leader);
    mtrSug.classList.add('hidden');
  });

  document.getElementById('dash-group-select-all').addEventListener('click', () => toggleAllChecklist('dash-group-checklist', true, 'dash-group-selected-count'));
  document.getElementById('dash-group-clear-all').addEventListener('click', () => toggleAllChecklist('dash-group-checklist', false, 'dash-group-selected-count'));
  document.getElementById('dash-mentoring-select-all').addEventListener('click', () => toggleAllChecklist('dash-mentoring-checklist', true, 'dash-mentoring-selected-count'));
  document.getElementById('dash-mentoring-clear-all').addEventListener('click', () => toggleAllChecklist('dash-mentoring-checklist', false, 'dash-mentoring-selected-count'));

  document.getElementById('dash-meeting-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = document.getElementById('dash-meeting-type').value;
    const date = document.getElementById('dash-meeting-date').value || todayISO();
    const activity = document.getElementById('dash-meeting-activity').value || 'Lesson';

    if (type === 'one-on-one') {
      const discipleVal = document.getElementById('dash-meeting-disciple').value || searchInput.value.trim();
      if (!discipleVal) {
        await showDialog({ title: 'Missing Disciple', message: 'Please select or enter a disciple first.' });
        return;
      }
      const member = findMemberByName(discipleVal);
      const discipleName = member ? `${member.firstName} ${member.lastName}`.trim() : discipleVal;
      const disciplerName = member?.discipler || 'Assigned Discipler';

      state.meetings.unshift({
        id: `mtg-${Date.now()}`,
        type: 'one-on-one',
        batchId: null,
        discipler: disciplerName,
        disciple: discipleName,
        date,
        activity,
        photos: []
      });
    } else if (type === 'group') {
      const leader = document.getElementById('dash-group-discipler-value').value || grpDiscInput.value.trim();
      const checked = Array.from(document.querySelectorAll('#dash-group-checklist input[type="checkbox"]:checked')).map(cb => cb.value);
      if (!leader || !checked.length) {
        await showDialog({ title: 'Incomplete Group Meetup', message: 'Select a discipler and at least one attending disciple.' });
        return;
      }
      const batchId = `grp-${Date.now()}`;
      checked.forEach((discipleName, idx) => {
        state.meetings.unshift({
          id: `mtg-${Date.now()}-${idx}`,
          type: 'group',
          batchId,
          discipler: leader,
          disciple: discipleName,
          date,
          activity,
          photos: []
        });
      });
    } else if (type === 'mentoring') {
      const mentor = document.getElementById('dash-mentoring-mentor-value').value || mtrInput.value.trim();
      const checked = Array.from(document.querySelectorAll('#dash-mentoring-checklist input[type="checkbox"]:checked')).map(cb => cb.value);
      if (!mentor || !checked.length) {
        await showDialog({ title: 'Incomplete Mentoring Session', message: 'Select a mentor and at least one mentee.' });
        return;
      }
      const batchId = `mtr-${Date.now()}`;
      checked.forEach((menteeName, idx) => {
        state.meetings.unshift({
          id: `mtg-${Date.now()}-${idx}`,
          type: 'mentoring',
          batchId,
          discipler: mentor,
          disciple: menteeName,
          date,
          activity: 'Mentoring',
          photos: []
        });
      });
    }

    saveMeetings();
    renderAll();
    await showDialog({ title: 'Saved', message: 'Discipleship meeting logged successfully.' });
  });
}

function renderLeaderSuggestions(query, container) {
  const q = String(query || '').trim().toLowerCase();
  const leaders = state.members.filter(m =>
    m.involvement === 'Discipler' || m.involvement === 'Disciple Making Disciple' || !m.discipler
  );
  const filtered = q
    ? leaders.filter(m =>
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
      String(m.nickname || '').toLowerCase().includes(q)
    )
    : leaders;

  if (!filtered.length) {
    container.classList.add('hidden');
    return;
  }

  container.innerHTML = filtered.slice(0, 8).map(m => {
    const full = `${m.firstName} ${m.lastName}`.trim();
    return `<button type="button" data-leader="${escapeAttr(full)}" class="w-full px-3.5 py-2 text-left text-xs hover:bg-amber-50 flex items-center justify-between cursor-pointer">
      <span class="font-bold text-slate-800">${escapeHtml(formatMemberName(m))}</span>
      <span class="text-slate-400">${escapeHtml(m.involvement || 'Leader')}</span>
    </button>`;
  }).join('');
  container.classList.remove('hidden');
}

function populateGroupChecklist(prefix, leaderName = '') {
  const listEl = document.getElementById(`${prefix}-group-checklist`);
  const countEl = document.getElementById(`${prefix}-group-selected-count`);
  const selAllBtn = document.getElementById(`${prefix}-group-select-all`);
  const clrAllBtn = document.getElementById(`${prefix}-group-clear-all`);

  const leaderLower = String(leaderName || '').trim().toLowerCase();
  const pool = leaderLower
    ? state.members.filter(m => String(m.discipler || '').trim().toLowerCase() === leaderLower)
    : state.members;

  const candidates = pool.length ? pool : state.members;
  if (!candidates.length) {
    listEl.innerHTML = '<p class="text-xs text-slate-400 py-3 text-center">No disciples found.</p>';
    return;
  }

  listEl.innerHTML = candidates.map(m => {
    const full = `${m.firstName} ${m.lastName}`.trim();
    return `<label class="checklist-row flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border border-transparent cursor-pointer text-xs">
      <input type="checkbox" value="${escapeAttr(full)}" class="rounded border-slate-300 text-amber-600 focus:ring-amber-500" />
      <span class="font-semibold text-slate-800">${escapeHtml(formatMemberName(m))}</span>
    </label>`;
  }).join('');

  selAllBtn.classList.remove('hidden');
  clrAllBtn.classList.remove('hidden');

  listEl.addEventListener('change', () => updateChecklistCount(listEl.id, countEl.id));
  updateChecklistCount(listEl.id, countEl.id);
}

function populateMentoringChecklist(prefix) {
  const listEl = document.getElementById(`${prefix}-mentoring-checklist`);
  const countEl = document.getElementById(`${prefix}-mentoring-selected-count`);
  const selAllBtn = document.getElementById(`${prefix}-mentoring-select-all`);
  const clrAllBtn = document.getElementById(`${prefix}-mentoring-clear-all`);

  const candidates = state.members.filter(m =>
    m.involvement === 'Discipler' || m.involvement === 'Disciple Making Disciple'
  );
  const pool = candidates.length ? candidates : state.members;

  listEl.innerHTML = pool.map(m => {
    const full = `${m.firstName} ${m.lastName}`.trim();
    return `<label class="checklist-row flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border border-transparent cursor-pointer text-xs">
      <input type="checkbox" value="${escapeAttr(full)}" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
      <span class="font-semibold text-slate-800">${escapeHtml(formatMemberName(m))}</span>
      <span class="text-[10px] text-slate-400 ml-auto">${escapeHtml(m.involvement || '')}</span>
    </label>`;
  }).join('');

  selAllBtn.classList.remove('hidden');
  clrAllBtn.classList.remove('hidden');

  listEl.addEventListener('change', () => updateChecklistCount(listEl.id, countEl.id));
  updateChecklistCount(listEl.id, countEl.id);
}

function toggleAllChecklist(listId, checked, countId) {
  document.querySelectorAll(`#${listId} input[type="checkbox"]`).forEach(cb => {
    cb.checked = checked;
  });
  updateChecklistCount(listId, countId);
}

function updateChecklistCount(listId, countId) {
  const count = document.querySelectorAll(`#${listId} input[type="checkbox"]:checked`).length;
  const el = document.getElementById(countId);
  if (el) el.textContent = `(${count} selected)`;
}

function renderDashboard() {
  const total = state.members.length;
  let active = 0;
  let inactive = 0;
  let evalCount = 0;
  let noData = 0;

  state.members.forEach(m => {
    const st = getMemberActivityInfo(m).status;
    if (st === 'Active') active++;
    else if (st === 'Inactive') inactive++;
    else if (st === 'For Evaluation') evalCount++;
    else noData++;
  });

  const nowYM = todayISO().slice(0, 7);
  const monthMeetings = state.meetings.filter(mtg => String(mtg.date || '').startsWith(nowYM));

  const leaderCounts = {};
  monthMeetings.forEach(mtg => {
    const leader = mtg.discipler || 'Unassigned';
    leaderCounts[leader] = (leaderCounts[leader] || 0) + 1;
  });

  const sortedLeaders = Object.entries(leaderCounts).sort((a, b) => b[1] - a[1]);
  const topLeader = sortedLeaders[0];

  document.getElementById('dash-stat-total').textContent = String(total);
  document.getElementById('dash-stat-active').textContent = String(active);
  document.getElementById('dash-stat-inactive-sub').textContent = `${inactive} Inactive · ${evalCount} Eval · ${noData} No Data`;
  document.getElementById('dash-stat-month-meetings').textContent = String(monthMeetings.length);
  document.getElementById('dash-stat-total-meetings').textContent = `${state.meetings.length} all-time`;
  document.getElementById('dash-stat-top-discipler').textContent = topLeader ? formatMemberName(topLeader[0]) : '—';
  document.getElementById('dash-stat-top-count').textContent = topLeader ? `${topLeader[1]} meetups led` : '0 meetups led';

  const recentEl = document.getElementById('dash-recent-meetings-list');
  const sortedMeetings = [...state.meetings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  if (!sortedMeetings.length) {
    recentEl.innerHTML = '<p class="text-xs text-slate-400 py-8 text-center">No discipleship meetings logged yet.</p>';
    return;
  }

  recentEl.innerHTML = sortedMeetings.map(mtg => {
    const badgeColor = mtg.type === 'group'
      ? 'bg-amber-100 text-amber-900'
      : mtg.type === 'mentoring'
        ? 'bg-indigo-100 text-indigo-900'
        : 'bg-sky-100 text-sky-900';
    const typeLabel = mtg.type === 'group' ? 'GRP' : mtg.type === 'mentoring' ? 'MTR' : '1-ON-1';

    return `<div class="py-3 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-slate-900 truncate">${escapeHtml(formatMemberName(mtg.disciple))}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeColor}">${typeLabel}</span>
          <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(mtg.activity || 'Lesson')}</span>
        </div>
        <p class="text-[11px] text-slate-400 truncate mt-0.5">Leader: ${escapeHtml(formatMemberName(mtg.discipler))}</p>
      </div>
      <span class="text-xs font-semibold text-slate-600 shrink-0">${escapeHtml(formatDisplayDate(mtg.date))}</span>
    </div>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// 2. ANALYTICS (Centered Chart Window + Top 10 / #11-#13 + Clickable Rows)
// ---------------------------------------------------------------------------

function initAnalyticsControls() {
  const now = new Date();
  const ym = todayISO().slice(0, 7);
  state.selectedMonth = ym;
  state.selectedYear = String(now.getFullYear());
  state.selectedQuarter = `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  state.selectedWeek = todayISO();

  const monthInput = document.getElementById('analytics-month-input');
  monthInput.value = ym;

  const quarterSelect = document.getElementById('analytics-quarter-select');
  const yearSelect = document.getElementById('analytics-year-select');
  const weekSelect = document.getElementById('analytics-week-select');

  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  yearSelect.innerHTML = years.map(y => `<option value="${y}" ${String(y) === state.selectedYear ? 'selected' : ''}>${y}</option>`).join('');

  const quarters = [];
  years.forEach(y => {
    for (let q = 1; q <= 4; q++) {
      const val = `${y}-Q${q}`;
      quarters.push(`<option value="${val}" ${val === state.selectedQuarter ? 'selected' : ''}>Q${q} ${y}</option>`);
    }
  });
  quarterSelect.innerHTML = quarters.join('');

  // Build recent/surrounding weeks (Mondays)
  const weekOptions = [];
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffToMon = (d.getDay() + 6) % 7;
  const currentMon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diffToMon);
  for (let offset = -12; offset <= 4; offset++) {
    const mon = new Date(currentMon.getFullYear(), currentMon.getMonth(), currentMon.getDate() + offset * 7);
    const iso = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
    const label = `Week of ${mon.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    weekOptions.push(`<option value="${iso}" ${offset === 0 ? 'selected' : ''}>${label}</option>`);
  }
  weekSelect.innerHTML = weekOptions.join('');

  document.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const period = btn.getAttribute('data-period');
      state.analyticsPeriod = period;

      document.querySelectorAll('.period-btn').forEach(b => {
        const active = b.getAttribute('data-period') === period;
        b.className = active
          ? 'period-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-900 shadow-2xs transition cursor-pointer'
          : 'period-btn px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition cursor-pointer';
      });

      weekSelect.classList.toggle('hidden', period !== 'weekly');
      monthInput.classList.toggle('hidden', period !== 'monthly');
      quarterSelect.classList.toggle('hidden', period !== 'quarterly');
      yearSelect.classList.toggle('hidden', period !== 'yearly');

      renderAnalytics();
    });
  });

  weekSelect.addEventListener('change', () => {
    state.selectedWeek = weekSelect.value;
    renderAnalytics();
  });
  monthInput.addEventListener('change', () => {
    state.selectedMonth = monthInput.value;
    renderAnalytics();
  });
  quarterSelect.addEventListener('change', () => {
    state.selectedQuarter = quarterSelect.value;
    renderAnalytics();
  });
  yearSelect.addEventListener('change', () => {
    state.selectedYear = yearSelect.value;
    renderAnalytics();
  });

  // Row click delegation for Top 10 and #11-#13
  [
    ['top-disciplers-list', 'discipler'],
    ['honorable-disciplers-list', 'discipler'],
    ['top-disciples-list', 'disciple'],
    ['honorable-disciples-list', 'disciple']
  ].forEach(([containerId, role]) => {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.addEventListener('click', (e) => {
      const row = e.target.closest('[data-person-name]');
      if (!row) return;
      const name = row.getAttribute('data-person-name');
      if (name) openPersonOverview(name, role);
    });
  });

  document.getElementById('export-analytics-csv').addEventListener('click', exportAnalyticsCSV);
  document.getElementById('export-analytics-json').addEventListener('click', exportAnalyticsJSON);
  document.getElementById('export-analytics-pdf').addEventListener('click', exportAnalyticsPDF);
}

function getSelectedPeriodBounds() {
  const period = state.analyticsPeriod;
  if (period === 'all') {
    return {
      start: new Date(1970, 0, 1),
      end: new Date(2999, 11, 31, 23, 59, 59, 999),
      label: 'All Time',
      anchor: new Date()
    };
  }
  if (period === 'weekly') {
    const base = state.selectedWeek ? new Date(`${state.selectedWeek}T00:00:00`) : new Date();
    const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, 0, 0, 0);
    const end = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 6, 23, 59, 59, 999);
    return {
      start,
      end,
      label: `Week of ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      anchor: start
    };
  }
  if (period === 'quarterly') {
    const match = /^(\d{4})-Q([1-4])$/.exec(state.selectedQuarter || '');
    const yr = match ? Number(match[1]) : new Date().getFullYear();
    const q = match ? Number(match[2]) - 1 : Math.floor(new Date().getMonth() / 3);
    const start = new Date(yr, q * 3, 1, 0, 0, 0, 0);
    const end = new Date(yr, q * 3 + 3, 0, 23, 59, 59, 999);
    return { start, end, label: `Q${q + 1} ${yr}`, anchor: start };
  }
  if (period === 'yearly') {
    const yr = Number(state.selectedYear || new Date().getFullYear());
    const start = new Date(yr, 0, 1, 0, 0, 0, 0);
    const end = new Date(yr, 11, 31, 23, 59, 59, 999);
    return { start, end, label: `${yr}`, anchor: start };
  }

  // monthly
  const match = /^(\d{4})-(\d{2})$/.exec(state.selectedMonth || todayISO().slice(0, 7));
  const yr = match ? Number(match[1]) : new Date().getFullYear();
  const mo = match ? Number(match[2]) - 1 : new Date().getMonth();
  const start = new Date(yr, mo, 1, 0, 0, 0, 0);
  const end = new Date(yr, mo + 1, 0, 23, 59, 59, 999);
  return {
    start,
    end,
    label: start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    anchor: start
  };
}

function buildCenteredBuckets(anchorDate, period, meetings, halfWindow = 4) {
  const buckets = [];
  const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
  const effectivePeriod = period === 'all' ? 'monthly' : period;

  for (let offset = -halfWindow; offset <= halfWindow; offset++) {
    let start, end, label, key;

    if (effectivePeriod === 'quarterly') {
      const baseQ = Math.floor(d.getMonth() / 3);
      const totalQ = d.getFullYear() * 4 + baseQ + offset;
      const yr = Math.floor(totalQ / 4);
      const q = ((totalQ % 4) + 4) % 4;
      start = new Date(yr, q * 3, 1, 0, 0, 0, 0);
      end = new Date(yr, q * 3 + 3, 0, 23, 59, 59, 999);
      label = `Q${q + 1} ${yr}`;
      key = `${yr}-Q${q + 1}`;
    } else if (effectivePeriod === 'yearly') {
      const yr = d.getFullYear() + offset;
      start = new Date(yr, 0, 1, 0, 0, 0, 0);
      end = new Date(yr, 11, 31, 23, 59, 59, 999);
      label = `${yr}`;
      key = `${yr}`;
    } else if (effectivePeriod === 'weekly') {
      const day = d.getDay();
      const diffToMon = (day + 6) % 7;
      start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diffToMon + offset * 7, 0, 0, 0, 0);
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
      label = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      key = start.toISOString().slice(0, 10);
    } else {
      start = new Date(d.getFullYear(), d.getMonth() + offset, 1, 0, 0, 0, 0);
      end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
      label = start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
    }

    const count = meetings.filter(m => {
      const dt = new Date(`${m.date}T00:00:00`);
      return dt >= start && dt <= end;
    }).length;

    buckets.push({ key, label, count, isSelected: offset === 0 && period !== 'all' });
  }

  return buckets;
}

function renderAnalytics() {
  const bounds = getSelectedPeriodBounds();
  const inPeriodMeetings = state.meetings.filter(m => {
    const dt = new Date(`${m.date}T00:00:00`);
    return dt >= bounds.start && dt <= bounds.end;
  });

  const totalMembers = state.members.length;
  const activeCount = state.members.filter(m => getMemberActivityInfo(m).status === 'Active').length;
  const activeRate = totalMembers ? Math.round((activeCount / totalMembers) * 100) : 0;

  const leadersCount = Math.max(1, state.members.filter(m =>
    m.involvement === 'Discipler' || m.involvement === 'Disciple Making Disciple'
  ).length);
  const disciplesCount = Math.max(0, state.members.filter(m =>
    m.involvement === 'Disciple' || m.involvement === 'Kids Disciple'
  ).length);
  const ratioPerLeader = (disciplesCount / leadersCount).toFixed(1);

  const avgVal = state.analyticsPeriod === 'weekly'
    ? inPeriodMeetings.length.toFixed(1)
    : state.analyticsPeriod === 'monthly'
      ? (inPeriodMeetings.length / 4).toFixed(1)
      : state.analyticsPeriod === 'quarterly'
        ? (inPeriodMeetings.length / 12).toFixed(1)
        : (inPeriodMeetings.length / 52).toFixed(1);

  const avgSub = state.analyticsPeriod === 'weekly'
    ? 'Meetings this week'
    : 'Avg meetings per week';

  document.getElementById('ana-total-disciples').textContent = String(totalMembers);
  document.getElementById('ana-total-disciples-sub').textContent = `${disciplesCount} disciples · ${leadersCount} leaders`;
  document.getElementById('ana-period-count').textContent = String(inPeriodMeetings.length);
  document.getElementById('ana-period-label').textContent = bounds.label;
  document.getElementById('ana-active-rate').textContent = `${activeRate}%`;
  document.getElementById('ana-active-sub').textContent = `${activeCount} of ${totalMembers} members Active`;
  document.getElementById('ana-average-value').textContent = avgVal;
  document.getElementById('ana-average-sub').textContent = avgSub;
  document.getElementById('ana-ratio-value').textContent = `1 : ${ratioPerLeader}`;
  document.getElementById('ana-ratio-sub').textContent = `${leadersCount} leaders : ${disciplesCount} disciples`;

  renderCenteredTrendChart(bounds);
  renderInvolvementDonutChart();
  renderLeaderAndDiscipleLeaderboards(inPeriodMeetings);
}

function renderCenteredTrendChart(bounds) {
  const buckets = buildCenteredBuckets(bounds.anchor, state.analyticsPeriod, state.meetings, 4);
  const canvas = document.getElementById('meetings-trend-chart');
  if (!canvas || typeof Chart === 'undefined') return;

  const titleEl = document.getElementById('trend-chart-title');
  const subtitleEl = document.getElementById('trend-chart-subtitle');
  const periodTitleMap = {
    all: 'Monthly Discipleship History (Centered Window)',
    weekly: 'Weekly Discipleship History (Centered Window)',
    monthly: 'Monthly Discipleship History (Centered Window)',
    quarterly: 'Quarterly Discipleship History (Centered Window)',
    yearly: 'Yearly Discipleship History (Centered Window)'
  };
  titleEl.textContent = periodTitleMap[state.analyticsPeriod] || 'Discipleship History';
  subtitleEl.textContent = `Selected (${bounds.label}) centered in gold between earlier and later periods`;

  const bgColors = buckets.map(b => b.isSelected ? '#d97706' : '#0f172a');

  if (state.trendChart) {
    state.trendChart.destroy();
  }

  state.trendChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: buckets.map(b => b.label),
      datasets: [{
        label: 'Meetings',
        data: buckets.map(b => b.count),
        backgroundColor: bgColors,
        borderRadius: 8,
        maxBarThickness: 38
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: '#64748b', font: { size: 11 } },
          grid: { color: '#f1f5f9' }
        },
        x: {
          ticks: { color: '#475569', font: { size: 11, weight: '600' } },
          grid: { display: false }
        }
      }
    }
  });
}

function renderInvolvementDonutChart() {
  const canvas = document.getElementById('involvement-donut-chart');
  if (!canvas || typeof Chart === 'undefined') return;

  const roles = ['Disciple Making Disciple', 'Discipler', 'Disciple', 'Kids Disciple'];
  const counts = roles.map(r => state.members.filter(m => m.involvement === r).length);

  if (state.donutChart) {
    state.donutChart.destroy();
  }

  state.donutChart = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: roles,
      datasets: [{
        data: counts,
        backgroundColor: ['#8b5cf6', '#0f172a', '#0284c7', '#f59e0b'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, padding: 12, font: { size: 11 } }
        }
      }
    }
  });
}

function renderLeaderAndDiscipleLeaderboards(periodMeetings) {
  const leaderMap = new Map();
  const discipleMap = new Map();

  periodMeetings.forEach(mtg => {
    const leader = String(mtg.discipler || '').trim();
    const disciple = String(mtg.disciple || '').trim();
    if (leader) leaderMap.set(leader, (leaderMap.get(leader) || 0) + 1);
    if (disciple) discipleMap.set(disciple, (discipleMap.get(disciple) || 0) + 1);
  });

  const sortedLeaders = Array.from(leaderMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const sortedDisciples = Array.from(discipleMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  renderRankedRows(
    sortedLeaders.slice(0, 10),
    document.getElementById('top-disciplers-list'),
    0,
    'No discipler activity in selected timeframe.'
  );
  const honLeaders = sortedLeaders.slice(10, 13);
  document.getElementById('honorable-disciplers-wrap').classList.toggle('hidden', honLeaders.length === 0);
  renderRankedRows(honLeaders, document.getElementById('honorable-disciplers-list'), 10, '');

  renderRankedRows(
    sortedDisciples.slice(0, 10),
    document.getElementById('top-disciples-list'),
    0,
    'No disciple activity in selected timeframe.'
  );
  const honDisciples = sortedDisciples.slice(10, 13);
  document.getElementById('honorable-disciples-wrap').classList.toggle('hidden', honDisciples.length === 0);
  renderRankedRows(honDisciples, document.getElementById('honorable-disciples-list'), 10, '');
}

function renderRankedRows(items, container, startIndex, emptyText) {
  if (!container) return;
  if (!items.length) {
    container.innerHTML = emptyText
      ? `<p class="text-xs text-slate-400 py-6 text-center">${escapeHtml(emptyText)}</p>`
      : '';
    return;
  }

  container.innerHTML = items.map((item, idx) => {
    const rank = startIndex + idx + 1;
    const rankBadge = rank === 1
      ? 'bg-amber-400 text-slate-950'
      : rank === 2
        ? 'bg-slate-200 text-slate-800'
        : rank === 3
          ? 'bg-orange-200 text-orange-950'
          : 'bg-slate-100 text-slate-600';

    return `<div data-person-name="${escapeAttr(item.name)}" class="ml-table-row px-5 py-3 flex items-center justify-between gap-3 cursor-pointer">
      <div class="flex items-center gap-3 min-w-0">
        <span class="w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${rankBadge}">${rank}</span>
        <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(formatMemberName(item.name))}</span>
      </div>
      <span class="text-xs font-extrabold text-slate-900 shrink-0">${item.count} ${item.count === 1 ? 'meeting' : 'meetings'}</span>
    </div>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Person Overview Modal ([Name], [Discipler] & [Activity to the Discipler], [Disciples],
// plus Meeting History both as a Disciple and as a Discipler / DMD)
// ---------------------------------------------------------------------------

function initPersonOverviewModal() {
  const modal = document.getElementById('person-overview-modal');
  const closeBtn = document.getElementById('close-person-overview-btn');

  closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
}

function openPersonOverview(rawName, role = 'disciple') {
  const modal = document.getElementById('person-overview-modal');
  const member = findMemberByName(rawName);
  const canonicalFull = member ? `${member.firstName} ${member.lastName}`.trim() : String(rawName || '').trim();
  const displayName = formatMemberName(member || canonicalFull);
  const involvement = member?.involvement || (role === 'discipler' ? 'Discipler' : 'Disciple');

  const bounds = getSelectedPeriodBounds();

  const matchesPerson = (val) => {
    const a = String(val || '').trim().toLowerCase();
    const b = canonicalFull.toLowerCase();
    const nick = String(member?.nickname || '').trim().toLowerCase();
    if (!a) return false;
    return a === b || (nick && a === nick) || a.includes(b) || b.includes(a);
  };

  const asDiscipleHistory = state.meetings
    .filter(m => matchesPerson(m.disciple))
    .sort((a, b) => b.date.localeCompare(a.date));

  const asDisciplerHistory = state.meetings
    .filter(m => matchesPerson(m.discipler))
    .sort((a, b) => b.date.localeCompare(a.date));

  const allCombined = [...asDiscipleHistory, ...asDisciplerHistory];
  const uniqueAll = Array.from(new Map(allCombined.map(m => [m.id, m])).values());
  const inPeriodCombined = uniqueAll.filter(m => {
    const dt = new Date(`${m.date}T00:00:00`);
    return dt >= bounds.start && dt <= bounds.end;
  });

  // Discipler & Activity to the Discipler
  const assignedDiscipler = member?.discipler ? formatMemberName(member.discipler) : '—';
  const meetingWithDiscipler = asDiscipleHistory.find(m =>
    member?.discipler ? matchesPerson(m.discipler) : true
  );
  const activityToDiscipler = meetingWithDiscipler
    ? `${meetingWithDiscipler.activity || 'Lesson'} (${formatDisplayDate(meetingWithDiscipler.date)})`
    : 'No recorded activity yet';

  // Disciples led by this person (from Master List + meetings)
  const ledSet = new Set();
  state.members.forEach(m => {
    if (matchesPerson(m.discipler)) {
      ledSet.add(formatMemberName(m));
    }
  });
  asDisciplerHistory.forEach(m => {
    if (m.disciple) ledSet.add(formatMemberName(m.disciple));
  });
  const disciplesText = ledSet.size ? Array.from(ledSet).join(', ') : 'None assigned';

  document.getElementById('overview-person-name').textContent = displayName;
  document.getElementById('overview-person-badge').textContent = involvement;
  document.getElementById('overview-person-meta').textContent = `Timeframe: ${bounds.label}`;

  document.getElementById('overview-period-meetings').textContent = String(inPeriodCombined.length);
  document.getElementById('overview-alltime-meetings').textContent = String(uniqueAll.length);

  const statusInfo = member
    ? getMemberActivityInfo(member)
    : { status: uniqueAll.length ? 'Active' : 'No Data', badgeClass: 'text-emerald-700' };
  const statusEl = document.getElementById('overview-status-text');
  statusEl.textContent = statusInfo.status;

  document.getElementById('overview-rel-name').textContent = displayName;
  document.getElementById('overview-rel-discipler').textContent = assignedDiscipler;
  document.getElementById('overview-rel-activity-to-discipler').textContent = activityToDiscipler;
  document.getElementById('overview-rel-disciples').textContent = disciplesText;

  const discipleListEl = document.getElementById('overview-history-as-disciple');
  discipleListEl.innerHTML = asDiscipleHistory.length
    ? asDiscipleHistory.map(m => `<div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs">
        <div>
          <span class="font-bold text-slate-900">${escapeHtml(m.activity || 'Lesson')}</span>
          <span class="text-slate-500"> · Leader: ${escapeHtml(formatMemberName(m.discipler))}</span>
        </div>
        <span class="font-semibold text-slate-600 shrink-0">${escapeHtml(formatDisplayDate(m.date))}</span>
      </div>`).join('')
    : '<p class="text-xs text-slate-400 py-2">No meetings recorded as a disciple.</p>';

  const disciplerListEl = document.getElementById('overview-history-as-discipler');
  disciplerListEl.innerHTML = asDisciplerHistory.length
    ? asDisciplerHistory.map(m => `<div class="p-3 rounded-xl border border-amber-200/80 bg-amber-50/50 flex items-center justify-between gap-2 text-xs">
        <div>
          <span class="font-bold text-slate-900">${escapeHtml(formatMemberName(m.disciple))}</span>
          <span class="text-slate-600"> · ${escapeHtml(m.activity || 'Lesson')}</span>
        </div>
        <span class="font-semibold text-slate-700 shrink-0">${escapeHtml(formatDisplayDate(m.date))}</span>
      </div>`).join('')
    : '<p class="text-xs text-slate-400 py-2">No meetings recorded as a discipler or DMD.</p>';

  modal.classList.remove('hidden');
}

// ---------------------------------------------------------------------------
// Exports (CSV, JSON, PDF)
// ---------------------------------------------------------------------------

function exportAnalyticsCSV() {
  const bounds = getSelectedPeriodBounds();
  const rows = [['Date', 'Type', 'Discipler', 'Disciple', 'Activity']];
  state.meetings
    .filter(m => {
      const dt = new Date(`${m.date}T00:00:00`);
      return dt >= bounds.start && dt <= bounds.end;
    })
    .forEach(m => {
      rows.push([m.date, m.type || 'one-on-one', m.discipler || '', m.disciple || '', m.activity || '']);
    });

  const csv = rows.map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  downloadBlob(csv, `cbc-discipleship-${bounds.label.replace(/\s+/g, '-').toLowerCase()}.csv`, 'text/csv;charset=utf-8;');
}

function exportAnalyticsJSON() {
  const bounds = getSelectedPeriodBounds();
  const payload = {
    exportedAt: new Date().toISOString(),
    timeframe: bounds.label,
    totalMembers: state.members.length,
    meetings: state.meetings.filter(m => {
      const dt = new Date(`${m.date}T00:00:00`);
      return dt >= bounds.start && dt <= bounds.end;
    })
  };
  downloadBlob(JSON.stringify(payload, null, 2), `cbc-discipleship-${bounds.label.replace(/\s+/g, '-').toLowerCase()}.json`, 'application/json');
}

async function exportAnalyticsPDF() {
  if (!window.jspdf?.jsPDF) {
    await showDialog({ title: 'PDF Unavailable', message: 'jsPDF library is not loaded.' });
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const bounds = getSelectedPeriodBounds();

  doc.setFontSize(14);
  doc.text('CBC Family Cavite — Discipleship Report', 14, 16);
  doc.setFontSize(10);
  doc.text(`Timeframe: ${bounds.label} | Total Members: ${state.members.length}`, 14, 23);

  const filtered = state.meetings.filter(m => {
    const dt = new Date(`${m.date}T00:00:00`);
    return dt >= bounds.start && dt <= bounds.end;
  });

  if (typeof doc.autoTable === 'function') {
    doc.autoTable({
      startY: 30,
      head: [['Date', 'Format', 'Discipler', 'Disciple', 'Activity']],
      body: filtered.map(m => [
        m.date,
        m.type || 'one-on-one',
        formatMemberName(m.discipler),
        formatMemberName(m.disciple),
        m.activity || 'Lesson'
      ])
    });
  }

  doc.save(`cbc-discipleship-${bounds.label.replace(/\s+/g, '-').toLowerCase()}.pdf`);
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// 3. MASTER LIST & MEMBER DRAWER
// ---------------------------------------------------------------------------

function initMasterList() {
  document.getElementById('ml-search-input').addEventListener('input', renderMasterList);
  document.getElementById('ml-filter-involvement').addEventListener('change', renderMasterList);
  document.getElementById('ml-filter-activity').addEventListener('change', renderMasterList);

  const tableBtn = document.getElementById('ml-view-table');
  const cardsBtn = document.getElementById('ml-view-cards');

  tableBtn.addEventListener('click', () => {
    state.mlViewMode = 'table';
    tableBtn.className = 'px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer';
    cardsBtn.className = 'px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer';
    renderMasterList();
  });

  cardsBtn.addEventListener('click', () => {
    state.mlViewMode = 'cards';
    cardsBtn.className = 'px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer';
    tableBtn.className = 'px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer';
    renderMasterList();
  });

  document.getElementById('member-add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const firstName = document.getElementById('add-firstName').value.trim();
    const lastName = document.getElementById('add-lastName').value.trim();
    const nickname = document.getElementById('add-nickname').value.trim();
    const discipler = document.getElementById('add-discipler').value.trim();
    const involvement = document.getElementById('add-involvement').value;

    if (!firstName || !lastName) return;

    state.members.push({
      id: `m-${Date.now()}`,
      firstName,
      lastName,
      nickname,
      discipler,
      involvement
    });
    saveMembers();
    e.target.reset();
    renderAll();
    await showDialog({ title: 'Member Added', message: `${firstName} ${lastName} was added to the Master List.` });
  });

  document.getElementById('csv-upload').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let added = 0;

    lines.forEach((line, idx) => {
      const cols = line.split(',').map(c => c.replace(/^"|"$/g, '').trim());
      if (idx === 0 && /first.?name/i.test(cols[0] || '')) return;
      if (cols.length >= 2) {
        state.members.push({
          id: `m-csv-${Date.now()}-${idx}`,
          firstName: cols[0] || 'Member',
          lastName: cols[1] || '',
          nickname: cols[2] || '',
          discipler: cols[3] || '',
          involvement: cols[4] || 'Disciple'
        });
        added++;
      }
    });

    if (added > 0) {
      saveMembers();
      renderAll();
    }
    e.target.value = '';
    await showDialog({ title: 'CSV Import', message: `Imported ${added} member record(s).` });
  });

  // Member Drawer events
  const drawer = document.getElementById('member-edit-modal');
  const closeDrawer = () => drawer.classList.add('hidden');
  document.getElementById('close-member-modal-btn').addEventListener('click', closeDrawer);
  document.getElementById('cancel-member-modal-btn').addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) closeDrawer();
  });

  document.getElementById('member-edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-member-id').value;
    const member = state.members.find(m => m.id === id);
    if (!member) return;

    member.firstName = document.getElementById('edit-firstName').value.trim();
    member.lastName = document.getElementById('edit-lastName').value.trim();
    member.nickname = document.getElementById('edit-nickname').value.trim();
    member.discipler = document.getElementById('edit-discipler').value.trim();
    member.involvement = document.getElementById('edit-involvement').value;

    saveMembers();
    renderAll();
    openMemberDrawer(member.id);
    await showDialog({ title: 'Saved', message: 'Member profile updated.' });
  });

  document.getElementById('edit-delete-member').addEventListener('click', async () => {
    const id = document.getElementById('edit-member-id').value;
    const member = state.members.find(m => m.id === id);
    if (!member) return;

    const ok = await showDialog({
      title: 'Delete Member',
      message: `Remove ${member.firstName} ${member.lastName} from the Master List?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDanger: true
    });
    if (!ok) return;

    state.members = state.members.filter(m => m.id !== id);
    saveMembers();
    closeDrawer();
    renderAll();
  });

  document.getElementById('edit-log-calendar-btn').addEventListener('click', () => {
    closeDrawer();
    switchTab('calendar');
    openEventModal();
  });
}

function getFilteredMembers() {
  const q = String(document.getElementById('ml-search-input')?.value || '').trim().toLowerCase();
  const invFilter = document.getElementById('ml-filter-involvement')?.value || 'ALL';
  const actFilter = document.getElementById('ml-filter-activity')?.value || 'ALL';

  return state.members.filter(m => {
    const info = getMemberActivityInfo(m);
    if (invFilter !== 'ALL' && m.involvement !== invFilter) return false;
    if (actFilter !== 'ALL' && info.status !== actFilter) return false;
    if (!q) return true;
    const hay = `${m.firstName} ${m.lastName} ${m.nickname || ''} ${m.discipler || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderMasterList() {
  const filtered = getFilteredMembers();
  const tableWrap = document.getElementById('ml-table-container');
  const cardsWrap = document.getElementById('ml-cards-container');
  const tbody = document.getElementById('ml-table-body');

  if (state.mlViewMode === 'cards') {
    tableWrap.classList.add('hidden');
    cardsWrap.classList.remove('hidden');
    cardsWrap.innerHTML = filtered.map(m => {
      const info = getMemberActivityInfo(m);
      return `<div data-member-id="${escapeAttr(m.id)}" class="notion-card bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 cursor-pointer">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(formatMemberName(m))}</p>
            <p class="text-xs text-slate-500 truncate">${escapeHtml(m.involvement || 'Disciple')}</p>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${info.badgeClass}">${escapeHtml(info.status)}</span>
        </div>
        <p class="text-xs text-slate-600 truncate">Discipler: <span class="font-semibold">${escapeHtml(m.discipler ? formatMemberName(m.discipler) : '—')}</span></p>
        <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>${info.recentDate ? escapeHtml(formatDisplayDate(info.recentDate)) : 'No meeting'}</span>
          <span>${info.daysElapsed !== null ? `${info.daysElapsed}d ago` : '—'}</span>
        </div>
      </div>`;
    }).join('');
  } else {
    cardsWrap.classList.add('hidden');
    tableWrap.classList.remove('hidden');
    tbody.innerHTML = filtered.map(m => {
      const info = getMemberActivityInfo(m);
      return `<tr data-member-id="${escapeAttr(m.id)}" class="ml-table-row cursor-pointer">
        <td class="p-3.5 font-bold text-slate-900">${escapeHtml(formatMemberName(m))}</td>
        <td class="p-3.5 text-xs text-slate-600">${escapeHtml(m.discipler ? formatMemberName(m.discipler) : '—')}</td>
        <td class="p-3.5 text-xs font-semibold text-slate-700">${escapeHtml(m.involvement || 'Disciple')}</td>
        <td class="p-3.5 text-xs text-slate-600">${info.recentDate ? escapeHtml(formatDisplayDate(info.recentDate)) : '—'}</td>
        <td class="p-3.5 text-xs text-slate-500">${info.daysElapsed !== null ? `${info.daysElapsed}d` : '—'}</td>
        <td class="p-3.5"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${info.badgeClass}">${escapeHtml(info.status)}</span></td>
        <td class="p-3.5 text-right">
          <button type="button" class="text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer">Edit</button>
        </td>
      </tr>`;
    }).join('');
  }

  [tableWrap, cardsWrap].forEach(el => {
    el.onclick = (e) => {
      const card = e.target.closest('[data-member-id]');
      if (!card) return;
      openMemberDrawer(card.getAttribute('data-member-id'));
    };
  });
}

function openMemberDrawer(memberId) {
  const m = state.members.find(item => item.id === memberId);
  if (!m) return;

  const drawer = document.getElementById('member-edit-modal');
  const full = `${m.firstName} ${m.lastName}`.trim();
  const initials = `${(m.firstName || 'M')[0]}${(m.lastName || '')[0] || ''}`.toUpperCase();

  document.getElementById('edit-avatar-initials').textContent = initials;
  document.getElementById('edit-card-header-title').textContent = formatMemberName(m);
  document.getElementById('edit-member-id').value = m.id;
  document.getElementById('edit-firstName').value = m.firstName || '';
  document.getElementById('edit-lastName').value = m.lastName || '';
  document.getElementById('edit-nickname').value = m.nickname || '';
  document.getElementById('edit-discipler').value = m.discipler || '';
  document.getElementById('edit-involvement').value = m.involvement || 'Disciple';

  const info = getMemberActivityInfo(m);
  document.getElementById('edit-recentMeeting-display').textContent = info.recentDate ? formatDisplayDate(info.recentDate) : 'No Data';
  document.getElementById('edit-daysSince-display').textContent = info.daysElapsed !== null ? `(${info.daysElapsed} days ago)` : '';
  const badge = document.getElementById('edit-status-badge');
  badge.textContent = info.status;
  badge.className = `px-3 py-1 rounded-full text-xs font-semibold ${info.badgeClass}`;
  document.getElementById('edit-status-reason').textContent = info.reason;

  const sessions = state.meetings.filter(mtg => {
    const d = String(mtg.disciple || '').toLowerCase();
    const l = String(mtg.discipler || '').toLowerCase();
    const n = String(m.nickname || '').toLowerCase();
    const f = full.toLowerCase();
    return d === f || l === f || (n && (d === n || l === n));
  }).sort((a, b) => b.date.localeCompare(a.date));

  document.getElementById('edit-sessions-count').textContent = `${sessions.length} ${sessions.length === 1 ? 'meeting' : 'meetings'}`;
  document.getElementById('edit-sessions-list').innerHTML = sessions.length
    ? sessions.map(s => `<div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs">
        <div>
          <span class="font-bold text-slate-900">${escapeHtml(s.activity || 'Lesson')}</span>
          <span class="text-slate-500"> · ${escapeHtml(formatMemberName(s.discipler))} &rarr; ${escapeHtml(formatMemberName(s.disciple))}</span>
        </div>
        <span class="font-semibold text-slate-600">${escapeHtml(formatDisplayDate(s.date))}</span>
      </div>`).join('')
    : '<p class="text-xs text-slate-400 py-3">No logged meetings for this member.</p>';

  drawer.classList.remove('hidden');
}

// ---------------------------------------------------------------------------
// 4. CALENDAR OF MEETINGS & EVENT MODAL
// ---------------------------------------------------------------------------

function initOrRefreshCalendar() {
  const el = document.getElementById('fullcalendar-el');
  if (!el || typeof FullCalendar === 'undefined') return;

  const events = state.meetings.map(mtg => {
    const isGroup = mtg.type === 'group';
    const isMentoring = mtg.type === 'mentoring';
    const prefix = isGroup ? 'GRP · ' : isMentoring ? 'MTR · ' : '';
    const title = `${prefix}${formatMemberName(mtg.disciple)} (${mtg.activity || 'Lesson'})`;

    return {
      id: mtg.id,
      title,
      start: mtg.date,
      backgroundColor: isGroup ? '#fef3c7' : isMentoring ? '#e0e7ff' : '#e0f2fe',
      borderColor: isGroup ? '#f59e0b' : isMentoring ? '#6366f1' : '#0284c7',
      textColor: '#0f172a'
    };
  });

  if (!state.calendar) {
    state.calendar = new FullCalendar.Calendar(el, {
      initialView: 'dayGridMonth',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,listWeek'
      },
      events,
      dateClick: (info) => openEventModal(null, info.dateStr),
      eventClick: (info) => openEventModal(info.event.id)
    });
    state.calendar.render();
  } else {
    state.calendar.removeAllEvents();
    state.calendar.addEventSource(events);
  }
}

function initEventModal() {
  const modal = document.getElementById('event-modal');
  const closeModal = () => {
    modal.classList.add('hidden');
    state.editingEventId = null;
    state.pendingPhotos = [];
    state.existingEventPhotos = [];
  };

  document.getElementById('cal-new-event-btn').addEventListener('click', () => openEventModal(null, todayISO()));
  document.getElementById('close-event-modal').addEventListener('click', closeModal);
  document.getElementById('cancel-event-modal').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  document.querySelectorAll('.ev-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-ev-type');
      document.getElementById('ev-meeting-type').value = type;
      document.querySelectorAll('.ev-type-btn').forEach(b => {
        const active = b.getAttribute('data-ev-type') === type;
        b.className = active
          ? 'ev-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition cursor-pointer'
          : 'ev-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 transition cursor-pointer';
      });
      document.getElementById('ev-one-on-one-section').classList.toggle('hidden', type !== 'one-on-one');
      document.getElementById('ev-group-section').classList.toggle('hidden', type !== 'group');
      document.getElementById('ev-mentoring-section').classList.toggle('hidden', type !== 'mentoring');
      if (type === 'group') populateGroupChecklist('ev');
      if (type === 'mentoring') populateMentoringChecklist('ev');
    });
  });

  document.querySelectorAll('.ev-activity-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-ev-activity');
      document.getElementById('ev-activity').value = act;
      document.querySelectorAll('.ev-activity-btn').forEach(b => {
        const active = b.getAttribute('data-ev-activity') === act;
        b.className = active
          ? 'ev-activity-btn py-2 px-2 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition cursor-pointer'
          : 'ev-activity-btn py-2 px-2 rounded-lg text-xs font-semibold text-slate-600 transition cursor-pointer';
      });
    });
  });

  // Photo dropzone
  const dropzone = document.getElementById('ev-photo-dropzone');
  const photoInput = document.getElementById('ev-photo-input');
  dropzone.addEventListener('click', () => photoInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    if (e.dataTransfer?.files?.length) handlePhotoFiles(Array.from(e.dataTransfer.files));
  });
  photoInput.addEventListener('change', () => {
    if (photoInput.files?.length) handlePhotoFiles(Array.from(photoInput.files));
    photoInput.value = '';
  });

  document.getElementById('event-modal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('ev-id').value;
    const type = document.getElementById('ev-meeting-type').value;
    const date = document.getElementById('ev-date').value || todayISO();
    const activity = document.getElementById('ev-activity').value || 'Lesson';

    if (id) {
      const mtg = state.meetings.find(m => m.id === id);
      if (mtg) {
        const discInput = document.getElementById('ev-disciple').value || document.getElementById('ev-disciple-search').value.trim();
        if (discInput) mtg.disciple = discInput;
        mtg.date = date;
        mtg.activity = activity;
      }
    } else if (type === 'group') {
      const leader = document.getElementById('ev-group-discipler-value').value || document.getElementById('ev-group-discipler-search').value.trim() || 'Discipler';
      const checked = Array.from(document.querySelectorAll('#ev-group-checklist input[type="checkbox"]:checked')).map(cb => cb.value);
      const targets = checked.length ? checked : ['Disciple'];
      const batchId = `grp-${Date.now()}`;
      targets.forEach((discipleName, idx) => {
        state.meetings.unshift({
          id: `mtg-${Date.now()}-${idx}`,
          type: 'group',
          batchId,
          discipler: leader,
          disciple: discipleName,
          date,
          activity,
          photos: []
        });
      });
    } else if (type === 'mentoring') {
      const mentor = document.getElementById('ev-mentoring-mentor-value').value || document.getElementById('ev-mentoring-mentor-search').value.trim() || 'Mentor';
      const checked = Array.from(document.querySelectorAll('#ev-mentoring-checklist input[type="checkbox"]:checked')).map(cb => cb.value);
      const targets = checked.length ? checked : ['Mentee'];
      const batchId = `mtr-${Date.now()}`;
      targets.forEach((menteeName, idx) => {
        state.meetings.unshift({
          id: `mtg-${Date.now()}-${idx}`,
          type: 'mentoring',
          batchId,
          discipler: mentor,
          disciple: menteeName,
          date,
          activity: 'Mentoring',
          photos: []
        });
      });
    } else {
      const discipleName = document.getElementById('ev-disciple').value || document.getElementById('ev-disciple-search').value.trim() || 'Disciple';
      const member = findMemberByName(discipleName);
      state.meetings.unshift({
        id: `mtg-${Date.now()}`,
        type: 'one-on-one',
        batchId: null,
        discipler: member?.discipler || 'Assigned Discipler',
        disciple: discipleName,
        date,
        activity,
        photos: []
      });
    }

    saveMeetings();
    closeModal();
    renderAll();
  });

  document.getElementById('delete-event-btn').addEventListener('click', async () => {
    const id = document.getElementById('ev-id').value;
    if (!id) return;
    const ok = await showDialog({
      title: 'Delete Event',
      message: 'Delete this discipleship meeting from the calendar?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDanger: true
    });
    if (!ok) return;
    state.meetings = state.meetings.filter(m => m.id !== id);
    saveMeetings();
    closeModal();
    renderAll();
  });

  // Lightbox close
  const lb = document.getElementById('photo-lightbox-modal');
  document.getElementById('close-lightbox-btn').addEventListener('click', () => lb.classList.add('hidden'));
  lb.addEventListener('click', (e) => {
    if (e.target === lb) lb.classList.add('hidden');
  });
}

function handlePhotoFiles(files) {
  const statusEl = document.getElementById('ev-upload-status');
  const pendingGrid = document.getElementById('ev-pending-photos-grid');
  state.pendingPhotos.push(...files);
  statusEl.textContent = `${state.pendingPhotos.length} photo(s) queued for upload.`;
  statusEl.classList.remove('hidden');
  pendingGrid.className = 'grid grid-cols-3 gap-2 mt-2';
  pendingGrid.innerHTML = state.pendingPhotos.map(f =>
    `<div class="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 truncate">${escapeHtml(f.name)}</div>`
  ).join('');
}

function openEventModal(eventId = null, defaultDate = todayISO()) {
  const modal = document.getElementById('event-modal');
  const delBtn = document.getElementById('delete-event-btn');
  const titleEl = document.getElementById('event-modal-title');

  document.getElementById('ev-id').value = '';
  document.getElementById('ev-disciple').value = '';
  document.getElementById('ev-disciple-search').value = '';
  document.getElementById('ev-discipler').value = '';
  document.getElementById('ev-date').value = defaultDate;
  document.getElementById('ev-upload-status').classList.add('hidden');
  document.getElementById('ev-pending-photos-grid').classList.add('hidden');
  state.pendingPhotos = [];

  if (eventId) {
    const mtg = state.meetings.find(m => m.id === eventId);
    if (!mtg) return;
    titleEl.textContent = 'Edit Discipleship Meetup';
    delBtn.classList.remove('hidden');
    document.getElementById('ev-id').value = mtg.id;
    document.getElementById('ev-disciple').value = mtg.disciple || '';
    document.getElementById('ev-disciple-search').value = formatMemberName(mtg.disciple || '');
    document.getElementById('ev-discipler').value = formatMemberName(mtg.discipler || '');
    document.getElementById('ev-date').value = mtg.date || defaultDate;
  } else {
    titleEl.textContent = 'Schedule Discipleship Meetup';
    delBtn.classList.add('hidden');
  }

  modal.classList.remove('hidden');
}

// ---------------------------------------------------------------------------
// App Bootstrap
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initAuthAndNav();
  initDashboardForm();
  initAnalyticsControls();
  initPersonOverviewModal();
  initMasterList();
  initEventModal();
});
