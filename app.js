addRow.classList.add("hidden");
      newInput.value = "";
    }
  });
  addCancelBtn.addEventListener("click", () => {
    addRow.classList.add("hidden");
    newInput.value = "";
  });

  selectEl._syncFromInput = (preferredVal) => {
    const currentVal = (preferredVal !== undefined ? preferredVal : inputEl.value || "").trim();
    const choices = getDisciplerChoices();
    const options = [];

    if (includeUnassigned) {
      options.push({ value: "Unassigned", label: "Unassigned" });
    } else {
      options.push({ value: "", label: placeholderLabel });
    }

    const seen = new Set(options.map(o => o.value.toLowerCase()));
    choices.forEach(c => {
      if (!seen.has(c.toLowerCase())) {
        seen.add(c.toLowerCase());
        options.push({ value: c, label: c });
      }
    });

    if (currentVal && currentVal.toLowerCase() !== "unassigned" && !seen.has(currentVal.toLowerCase())) {
      const canon = canonicalizeLeaderName(currentVal);
      if (!seen.has(canon.toLowerCase())) {
        seen.add(canon.toLowerCase());
        options.push({ value: canon, label: canon });
      }
    }

    if (allowAddNew) {
      options.push({ value: "__ADD_NEW_DISCIPLER__", label: "+ Add Discipler to Database..." });
    }

    selectEl.innerHTML = options
      .map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`)
      .join("");

    const matchedOption = Array.from(selectEl.options).find(
      opt => opt.value !== "__ADD_NEW_DISCIPLER__" && opt.value.toLowerCase() === currentVal.toLowerCase()
    );
    selectEl.value = matchedOption ? matchedOption.value : (includeUnassigned ? "Unassigned" : "");
    inputEl.value = selectEl.value;
  };

  selectEl._syncFromInput(inputEl.value);
  return selectEl;
}

function initAllDisciplerDropdowns() {
  ensureDynamicFormElements();
  convertDisciplerInputToDropdown(document.getElementById("add-discipler"), { includeUnassigned: true, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("edit-discipler"), { includeUnassigned: true, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("dash-group-discipler-search"), { includeUnassigned: false, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("ev-group-discipler-search"), { includeUnassigned: false, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("dash-mentoring-mentor-search"), { includeUnassigned: false, allowAddNew: false, placeholderLabel: "Select Mentor (Male/Female)..." });
  convertDisciplerInputToDropdown(document.getElementById("ev-mentoring-mentor-search"), { includeUnassigned: false, allowAddNew: false, placeholderLabel: "Select Mentor (Male/Female)..." });
  convertDisciplerInputToDropdown(document.getElementById("dash-mass-discipler-search"), { includeUnassigned: false, allowAddNew: true, placeholderLabel: "Select Mass Discipler..." });
  convertDisciplerInputToDropdown(document.getElementById("ev-mass-discipler-search"), { includeUnassigned: false, allowAddNew: true, placeholderLabel: "Select Mass Discipler..." });
}

function refreshAllDisciplerDropdowns(preferredValue = undefined) {
  initAllDisciplerDropdowns();
  document.querySelectorAll("select.discipler-choice-select").forEach(sel => {
    if (typeof sel._syncFromInput === "function") {
      const hiddenInput = sel.parentElement?.previousElementSibling;
      const targetVal = preferredValue !== undefined
        ? preferredValue
        : (hiddenInput ? hiddenInput.value : sel.value);
      sel._syncFromInput(targetVal);
    }
  });
}

// ============================================================
// CENTRAL GOOGLE DRIVE HELPERS (FIREBASE ID TOKEN AUTH)
// ============================================================
async function getFirebaseIdToken() {
  if (!auth.currentUser) throw new Error("You must be signed in to access Google Drive.");
  return await auth.currentUser.getIdToken(true);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

function sanitizeDrivePart(value, fallback = "") {
  const cleaned = String(value || "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

function formatMonthYearFolder(dateStr) {
  const safe = sanitizeDrivePart(dateStr, new Date().toISOString().slice(0, 10));
  const [y, m] = safe.split("-").map(Number);
  if (!y || !m) return "General";
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });
}

function getFileExtension(file) {
  const name = file?.name || "";
  const dotIdx = name.lastIndexOf(".");
  if (dotIdx > 0 && dotIdx < name.length - 1) return name.slice(dotIdx).toLowerCase();
  if (file?.type === "image/png") return ".png";
  if (file?.type === "image/webp") return ".webp";
  return ".jpg";
}

function isBatchMeetingType(meetingType) {
  return meetingType === "group" || meetingType === "mentoring" || meetingType === "mass";
}

function formatMassTopicLabel(topic, sessionNumber) {
  const t = String(topic || "").trim();
  const s = String(sessionNumber || "").trim();
  if (t && s) return `${t} - Session ${s}`;
  if (t) return t;
  if (s) return `Session ${s}`;
  return "Mass Discipleship";
}

async function uploadSingleFileToCentralDrive(file, {
  meetingType,
  dateStr,
  activity,
  disciplerName,
  discipleName = "",
  topic = "",
  sessionNumber = "",
  index = 0,
  totalCount = 1
}) {
  if (!APPS_SCRIPT_UPLOAD_URL || APPS_SCRIPT_UPLOAD_URL.includes("PASTE_YOUR")) {
    throw new Error("Please paste your Google Apps Script Web App URL into APPS_SCRIPT_UPLOAD_URL in app.js.");
  }

  const idToken = await getFirebaseIdToken();
  const safeLeader = sanitizeDrivePart(disciplerName, "Unassigned");
  const safeDisciple = sanitizeDrivePart(discipleName, "Disciple");
  const isMentoring = meetingType === "mentoring";
  const isGroup = meetingType === "group";
  const isMass = meetingType === "mass";
  const safeDate = sanitizeDrivePart(dateStr, new Date().toISOString().slice(0, 10));
  const yearFolder = safeDate.slice(0, 4) || String(new Date().getFullYear());
  const topicLessonFolder = sanitizeDrivePart(formatMassTopicLabel(topic, sessionNumber), "General Session");
  const safeActivity = sanitizeDrivePart(isMass ? topicLessonFolder : (isMentoring ? "Lesson" : activity), "Meet-up");
  const ext = getFileExtension(file);
  const countSuffix = totalCount > 1 ? `_${index + 1}` : "";

  const fileName = isMass
    ? `${safeLeader}_${topicLessonFolder}_${safeDate}${countSuffix}${ext}`
    : ((isGroup || isMentoring)
      ? `${safeLeader}_${safeActivity}_${safeDate}${countSuffix}${ext}`
      : `${safeDisciple}_${safeLeader}_${safeActivity}_${safeDate}${countSuffix}${ext}`);

  const subFolder = isGroup ? "Group Discipleship" : safeDisciple;
  const monthYearFolder = formatMonthYearFolder(safeDate);
  const base64Data = await fileToBase64(file);

  const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      idToken,
      meetingType,
      rootCategory: isMass ? "Mass Discipleship" : (isMentoring ? "Mentoring" : "Discipleship"),
      disciplerFolder: safeLeader,
      subFolder,
      monthYearFolder,
      yearFolder,
      topicLessonFolder,
      fileName,
      mimeType: file.type || "image/jpeg",
      base64Data
    })
  });

  if (!res.ok) throw new Error(`Upload request failed (${res.status})`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Google Apps Script upload failed.");

  return {
    id: data.id,
    name: data.name,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`
  };
}

async function deleteDrivePhotosByIds(fileIds) {
  const uniqueIds = [...new Set((fileIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const idToken = await getFirebaseIdToken();
  const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      idToken,
      action: "deleteFiles",
      fileIds: uniqueIds
    })
  });

  if (!res.ok) throw new Error(`Drive delete request failed (${res.status})`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Failed to delete file(s) from Google Drive.");
}

// App State
let allDisciples = [];
let allSessions = [];
let activeTab = "dashboard";
let analyticsPeriod = "monthly";
let selectedMonthValue = toLocalIsoDate(new Date()).slice(0, 7);
let selectedWeekStart = "";
let selectedQuarterKey = "";
let selectedYearValue = String(new Date().getFullYear());
let trendTypeFilter = "all"; // "all" | "one-on-one" | "group" | "mentoring" | "mass"
let trendChartShape = "bar"; // "bar" | "line"
let donutChartMode = "format"; // "format" | "involvement"
let masterListViewMode = "table";
let trendChart = null;
let donutChart = null;
let calendarInstance = null;
let hasStartedSync = false;

// Core DOM Refs
const nameFormatSelect = document.getElementById("name-format");
const loginGate = document.getElementById("login-gate");
const appShell = document.getElementById("app-shell");
const gateLoginBtn = document.getElementById("gate-login-btn");
const gateLoadingState = document.getElementById("gate-loading-state");
const loginErrorBox = document.getElementById("login-error-box");
const logoutBtn = document.getElementById("logout-btn");
const loginBtn = document.getElementById("login-btn");

function showLoginError(message) {
  if (!loginErrorBox) return;
  if (!message) {
    loginErrorBox.classList.add("hidden");
    loginErrorBox.textContent = "";
    return;
  }
  loginErrorBox.textContent = message;
  loginErrorBox.classList.remove("hidden");
}

async function handleGoogleSignIn() {
  showLoginError("");
  if (gateLoginBtn) gateLoginBtn.disabled = true;
  if (gateLoadingState) gateLoadingState.classList.remove("hidden");

  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Login error:", err);
    if (err.code !== "auth/popup-closed-by-user") {
      showLoginError(err.message || "Sign-in failed. Please try again.");
    }
  } finally {
    if (gateLoginBtn) gateLoginBtn.disabled = false;
    if (gateLoadingState) gateLoadingState.classList.add("hidden");
  }
}

if (gateLoginBtn) gateLoginBtn.addEventListener("click", handleGoogleSignIn);
if (loginBtn) loginBtn.addEventListener("click", handleGoogleSignIn);

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
  });
}

onAuthStateChanged(auth, (user) => {
  if (user) {
    if (loginGate) loginGate.classList.add("hidden");
    if (appShell) appShell.classList.remove("hidden");
    if (loginBtn) loginBtn.classList.add("hidden");
    if (logoutBtn) logoutBtn.classList.remove("hidden");

    initAllDisciplerDropdowns();
    enhanceMasterListSectionContrast();

    if (!hasStartedSync) {
      hasStartedSync = true;
      startRealtimeSync();
    } else {
      renderCurrentView();
    }
  } else {
    if (appShell) appShell.classList.add("hidden");
    if (loginGate) loginGate.classList.remove("hidden");
    if (loginBtn) loginBtn.classList.remove("hidden");
    if (logoutBtn) logoutBtn.classList.add("hidden");
  }
});

// ============================================================
// TAB SWITCHING
// ============================================================
function switchTab(tabName) {
  activeTab = tabName;
  ["dashboard", "analytics", "masterlist", "calendar"].forEach(t => {
    document.getElementById(`view-${t}`).classList.toggle("hidden", t !== tabName);
  });

  document.querySelectorAll(".main-tab-btn").forEach(btn => {
    const isTarget = btn.dataset.tab === tabName;
    const svg = btn.querySelector("svg");
    btn.className = isTarget
      ? "main-tab-btn py-3.5 text-sm font-semibold border-b-2 border-amber-500 text-slate-900 whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer"
      : "main-tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-900 whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer";
    if (svg) svg.classList.toggle("text-amber-500", isTarget);
  });

  renderCurrentView();
}

document.querySelectorAll(".main-tab-btn, .main-tab-jump").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

nameFormatSelect.addEventListener("change", () => renderCurrentView());

// ============================================================
// NAME FORMATTING, CALENDAR-SYNCED DATES & 4-TIER STATUS RULE
// ============================================================
function getParsedNames(d) {
  let first = (d.firstName || "").trim();
  let last = (d.lastName || "").trim();

  if ((!first || !last) && d.fullName) {
    if (d.fullName.includes(",")) {
      const parts = d.fullName.split(",");
      last = last || parts[0].trim();
      first = first || parts.slice(1).join(" ").trim();
    } else {
      const parts = d.fullName.trim().split(/\s+/);
      first = first || parts[0] || "";
      last = last || parts.slice(1).join(" ") || "";
    }
  }
  return { first, last, nick: (d.nickname || "").trim() };
}

function formatDisplayName(d) {
  if (!d) return { primary: "Unknown Member", secondary: "" };
  const format = nameFormatSelect.value;
  const { first, last, nick } = getParsedNames(d);
  const firstLast = `${first} ${last}`.trim();
  const lastFirst = last && first ? `${last}, ${first}` : (d.fullName || firstLast);

  switch (format) {
    case "firstLast":
      return { primary: firstLast || lastFirst, secondary: nick ? `Nickname: ${nick}` : "" };
    case "nicknameOnly":
      return { primary: nick || first || lastFirst, secondary: firstLast };
    case "nicknameFull":
      return { primary: nick ? `${nick} (${firstLast})` : firstLast, secondary: "" };
    case "lastFirst":
    default:
      return { primary: lastFirst, secondary: nick ? `Nickname: ${nick}` : "" };
  }
}

function getFullLegalName(d) {
  if (!d) return "Unknown Member";
  const { first, last, nick } = getParsedNames(d);
  const full = `${first} ${last}`.trim();
  return full || d.fullName || nick || "Unknown Member";
}

function getNicknameOnlyName(d, fallback = "Unassigned") {
  if (!d) return fallback;
  const { first, nick } = getParsedNames(d);
  return nick || first || d.fullName || fallback;
}

function getNicknameLabel(d) {
  if (!d) return "";
  const { first, last, nick } = getParsedNames(d);
  const full = `${first} ${last}`.trim();
  return nick ? `${nick} (${full})` : full;
}

function getDiscipleMeetings(memberId) {
  return allSessions.filter(s =>
    s.date && (
      s.discipleId === memberId ||
      (Array.isArray(s.mentees) && s.mentees.includes(memberId)) ||
      (Array.isArray(s.attendeeIds) && s.attendeeIds.includes(memberId))
    )
  );
}

function getEffectiveLastMeeting(member) {
  const memberMeetings = getDiscipleMeetings(member.id)
    .map(s => s.date)
    .sort((a, b) => b.localeCompare(a));

  return memberMeetings[0] || "";
}

function getTimeSinceLastMeet(dateStr) {
  if (!dateStr) return { totalMonths: null, totalDays: null, text: "—" };

  const [y, m, d] = dateStr.split("-").map(Number);
  const meetDate = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (meetDate > today) {
    const diffDays = Math.round((meetDate - today) / (1000 * 60 * 60 * 24));
    return {
      totalMonths: 0,
      totalDays: 0,
      text: diffDays === 1 ? "Tomorrow (Scheduled)" : `In ${diffDays} days`
    };
  }

  const totalDays = Math.floor((today - meetDate) / (1000 * 60 * 60 * 24));
  let years = today.getFullYear() - meetDate.getFullYear();
  let months = today.getMonth() - meetDate.getMonth();
  let days = today.getDate() - meetDate.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalMonths = years * 12 + months;
  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  if (days > 0 || parts.length === 0) {
    parts.push(totalMonths === 0 && days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`);
  }

  const formatted = parts.length > 1
    ? `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`
    : parts[0];

  return { totalMonths, totalDays, text: formatted };
}

function getComputedActivity(member) {
  const lastMeet = getEffectiveLastMeeting(member);
  if (!lastMeet) {
    return {
      effectiveStatus: "No Data",
      reason: "No meetings yet",
      badgeClass: "bg-slate-100 text-slate-600 border border-slate-300",
      cardBadgeClass: "bg-slate-200 text-slate-700"
    };
  }

  const { totalMonths, totalDays } = getTimeSinceLastMeet(lastMeet);

  if (totalDays > 365 || totalMonths >= 12) {
    return {
      effectiveStatus: "For Evaluation",
      reason: "More than 1 year",
      badgeClass: "bg-rose-50 text-rose-700 border border-rose-200",
      cardBadgeClass: "bg-rose-100 text-rose-800"
    };
  }

  if (totalMonths >= 3) {
    return {
      effectiveStatus: "Inactive",
      reason: "3+ mos since last meet",
      badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
      cardBadgeClass: "bg-amber-100 text-amber-800"
    };
  }

  return {
    effectiveStatus: "Active",
    reason: "Met within 3 mos",
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    cardBadgeClass: "bg-emerald-100 text-emerald-700"
  };
}

function formatReadableDate(dateStr) {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric"
  });
}

function toLocalIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getSessionActivityLabel(session) {
  if (session.meetingType === "mass") {
    return formatMassTopicLabel(session.topic, session.sessionNumber) || session.activity || "Mass Discipleship";
  }
  if (session.lessonTitle || session.topic || session.lesson) {
    const lessonPart = (session.lessonTitle || session.lesson || "").trim();
    const topicPart = (session.topic || "").trim();
    if (lessonPart && topicPart) return `${lessonPart} — ${topicPart}`;
    if (lessonPart || topicPart) return lessonPart || topicPart;
  }
  if (session.meetingType === "mentoring") return "Lesson";
  if (session.activity) return session.activity;
  return "Meet-up";
}

function getMeetingTypeBadge(meetingType) {
  if (meetingType === "mass") {
    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-300 px-2 py-0.5 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-purple-600"></span>Mass</span>`;
  }
  if (meetingType === "mentoring") {
    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-300 px-2 py-0.5 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>Mentoring</span>`;
  }
  if (meetingType === "group") {
    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Group</span>`;
  }
  return `<span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-900 border border-sky-300 px-2 py-0.5 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-sky-600"></span>1-on-1</span>`;
}

function getGroupBatchKey(session) {
  const member = allDisciples.find(d => d.id === session.discipleId);
  const leaderName = (session.mentor || session.disciplerName || member?.discipler || "Unassigned").trim();
  const prefix = session.meetingType === "mass" ? "mass" : (session.meetingType === "mentoring" ? "mtr" : "grp");
  return session.groupBatchId || `${prefix}_${session.date}_${leaderName}_${getSessionActivityLabel(session)}`;
}

function getPhotosForSession(session) {
  if (!session) return [];
  if (Array.isArray(session.drivePhotos) && session.drivePhotos.length > 0) {
    return session.drivePhotos;
  }
  if (isBatchMeetingType(session.meetingType)) {
    const targetKey = getGroupBatchKey(session);
    const siblingWithPhotos = allSessions.find(s =>
      s.meetingType === session.meetingType &&
      getGroupBatchKey(s) === targetKey &&
      Array.isArray(s.drivePhotos) &&
      s.drivePhotos.length > 0
    );
    if (siblingWithPhotos) return siblingWithPhotos.drivePhotos;
  }
  return [];
}

function normalizeMeetingTypeKey(session) {
  if (session?.meetingType === "mass") return "mass";
  if (session?.meetingType === "mentoring") return "mentoring";
  if (session?.meetingType === "group") return "group";
  return "one-on-one";
}

function summarizeMeetingFormats(meetings) {
  let oneOnOne = 0;
  let group = 0;
  let mentoring = 0;
  let mass = 0;

  (meetings || []).forEach(s => {
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mass") mass += 1;
    else if (kind === "mentoring") mentoring += 1;
    else if (kind === "group") group += 1;
    else oneOnOne += 1;
  });

  return { oneOnOne, group, mentoring, mass };
}

function filterMeetingsByType(meetings, typeFilter = trendTypeFilter) {
  if (!typeFilter || typeFilter === "all") return meetings || [];
  return (meetings || []).filter(s => normalizeMeetingTypeKey(s) === typeFilter);
}

function countUniqueSessions(meetings) {
  const seen = new Set();
  (meetings || []).forEach(s => {
    if (!s.date) return;
    if (isBatchMeetingType(s.meetingType)) {
      seen.add(getGroupBatchKey(s));
    } else {
      seen.add(s.id || `${s.date}_${s.discipleId}_${getSessionActivityLabel(s)}`);
    }
  });
  return seen.size;
}

function formatDeltaBadge(currentVal, prevVal, { suffix = "", isPercent = false } = {}) {
  const diff = currentVal - prevVal;
  if (prevVal === 0 && currentVal === 0) {
    return `<span class="text-[11px] font-semibold text-slate-400">0${suffix} vs prev</span>`;
  }
  if (prevVal === 0) {
    return `<span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded">+${currentVal}${suffix} vs prev</span>`;
  }
  const pct = Math.round((diff / prevVal) * 100);
  const sign = diff > 0 ? "+" : "";
  const primaryText = isPercent
    ? `${sign}${diff.toFixed(0)} pts (${sign}${pct}%)`
    : `${sign}${diff}${suffix} (${sign}${pct}%)`;

  if (diff > 0) {
    return `<span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded">${primaryText}</span>`;
  }
  if (diff < 0) {
    return `<span class="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200/80 px-1.5 py-0.5 rounded">${primaryText}</span>`;
  }
  return `<span class="text-[11px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">0${suffix} (0%) vs prev</span>`;
}

function renderThreeTypePills({ oneOnOne = 0, group = 0, mentoring = 0, mass = 0 }, compact = false) {
  const padClass = compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  return `
    <span class="inline-flex flex-wrap items-center gap-1 align-middle">
      <span class="inline-flex items-center gap-1 font-semibold rounded-md bg-sky-50 text-sky-800 border border-sky-200/80 ${padClass}">
        <span class="w-1.5 h-1.5 rounded-full bg-sky-500"></span>${oneOnOne} 1-on-1
      </span>
      <span class="inline-flex items-center gap-1 font-semibold rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 ${padClass}">
        <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>${group} Group
      </span>
      <span class="inline-flex items-center gap-1 font-semibold rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200/80 ${padClass}">
        <span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>${mentoring} Mentoring
      </span>
      <span class="inline-flex items-center gap-1 font-semibold rounded-md bg-purple-50 text-purple-800 border border-purple-200/80 ${padClass}">
        <span class="w-1.5 h-1.5 rounded-full bg-purple-600"></span>${mass} Mass
      </span>
    </span>
  `;
}

function renderThreeTypeVisualPanel(formatCounts, periodLabel, extras = {}) {
  const total = Math.max(0, formatCounts.oneOnOne + formatCounts.group + formatCounts.mentoring + (formatCounts.mass || 0));
  const pct = (val) => (total > 0 ? Math.round((val / total) * 100) : 0);

  const items = [
    {
      label: "One-on-One",
      count: formatCounts.oneOnOne,
      percent: pct(formatCounts.oneOnOne),
      cardClass: "bg-sky-50/75 border-sky-200/85",
      dotClass: "bg-sky-500",
      barClass: "bg-sky-500",
      numClass: "text-sky-900"
    },
    {
      label: "Group Discipleship",
      count: formatCounts.group,
      percent: pct(formatCounts.group),
      cardClass: "bg-amber-50/75 border-amber-200/85",
      dotClass: "bg-amber-500",
      barClass: "bg-amber-500",
      numClass: "text-amber-900"
    },
    {
      label: "Mentoring",
      count: formatCounts.mentoring,
      percent: pct(formatCounts.mentoring),
      cardClass: "bg-indigo-50/75 border-indigo-200/85",
      dotClass: "bg-indigo-500",
      barClass: "bg-indigo-600",
      numClass: "text-indigo-900"
    },
    {
      label: "Mass Discipleship",
      count: formatCounts.mass || 0,
      percent: pct(formatCounts.mass || 0),
      cardClass: "bg-purple-50/75 border-purple-200/85",
      dotClass: "bg-purple-600",
      barClass: "bg-purple-600",
      numClass: "text-purple-900"
    }
  ];

  const uniqueSessionsCount = extras.uniqueSessionsCount ?? total;
  const newReachedCount = extras.newReachedCount ?? 0;
  const returningReachedCount = extras.returningReachedCount ?? 0;
  const photoSessionsCount = extras.photoSessionsCount ?? 0;
  const unverifiedCount = extras.unverifiedSessionCount ?? 0;
  const paceText = extras.paceLabel || "";

  return `
    <div id="type-breakdown-visual" class="bg-gradient-to-br from-white via-sky-50/25 to-amber-50/35 rounded-2xl border border-sky-200/80 p-5 shadow-2xs mb-6 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Discipleship Format &amp; Period Intelligence</h3>
          <p class="text-xs text-slate-500">Attendance mix, gathering count, reach retention, and pace (${escapeHtml(periodLabel)})</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${paceText ? `<span class="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-full">${escapeHtml(paceText)}</span>` : ""}
          <span class="text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-full">${total} Attendances · ${uniqueSessionsCount} Gatherings</span>
        </div>
      </div>

      <div class="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
        <div class="bg-sky-500 h-full transition-all duration-300" style="width: ${pct(formatCounts.oneOnOne)}%" title="One-on-One: ${formatCounts.oneOnOne}"></div>
        <div class="bg-amber-500 h-full transition-all duration-300" style="width: ${pct(formatCounts.group)}%" title="Group Discipleship: ${formatCounts.group}"></div>
        <div class="bg-indigo-600 h-full transition-all duration-300" style="width: ${pct(formatCounts.mentoring)}%" title="Mentoring: ${formatCounts.mentoring}"></div>
        <div class="bg-purple-600 h-full transition-all duration-300" style="width: ${pct(formatCounts.mass || 0)}%" title="Mass Discipleship: ${formatCounts.mass || 0}"></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        ${items.map(it => `
          <div class="rounded-xl border p-3.5 ${it.cardClass}">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <span class="w-2.5 h-2.5 rounded-full ${it.dotClass}"></span>${it.label}
              </span>
              <span class="text-[11px] font-semibold text-slate-500">${it.percent}%</span>
            </div>
            <p class="text-2xl font-extrabold mt-1.5 ${it.numClass}">${it.count}</p>
            <div class="mt-2 h-1.5 w-full rounded-full bg-white/80 overflow-hidden">
              <div class="${it.barClass} h-full rounded-full transition-all duration-300" style="width: ${it.percent}%"></div>
            </div>
          </div>
        `).join("")}
      </div>

      <div class="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div class="flex flex-wrap items-center gap-3">
          <span><strong class="text-slate-900">${newReachedCount}</strong> first-time reached in period</span>
          <span class="text-slate-300">•</span>
          <span><strong class="text-slate-900">${returningReachedCount}</strong> returning disciples</span>
          <span class="text-slate-300">•</span>
          <span><strong class="text-slate-900">${photoSessionsCount}</strong> records with photos</span>
        </div>
        ${unverifiedCount > 0
          ? `<span class="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">${unverifiedCount} log(s) with Unassigned/Non-Verified leader</span>`
          : `<span class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">All period logs linked to verified leaders</span>`
        }
      </div>
    </div>
  `;
}

function ensureTypeBreakdownVisualContainer() {
  let container = document.getElementById("type-breakdown-visual");
  if (!container) {
    const kpiGrid = document.querySelector("#view-analytics .grid.grid-cols-1.sm\\:grid-cols-2.xl\\:grid-cols-5");
    if (kpiGrid && kpiGrid.parentElement) {
      container = document.createElement("div");
      container.id = "type-breakdown-visual";
      kpiGrid.insertAdjacentElement("afterend", container);
    }
  }
  return container;
}

// ============================================================
// 1-ON-1 DISCIPLE NICKNAME AUTOCOMPLETE
// ============================================================
function setupDiscipleAutocomplete({ searchInputId, hiddenIdInputId, disciplerInputId, suggestionsBoxId }) {
  const searchInput = document.getElementById(searchInputId);
  const hiddenInput = document.getElementById(hiddenIdInputId);
  const disciplerInput = document.getElementById(disciplerInputId);
  const suggestionsBox = document.getElementById(suggestionsBoxId);

  function selectMember(member) {
    hiddenInput.value = member.id;
    searchInput.value = getNicknameLabel(member);
    const dVal = member.discipler ? canonicalizeLeaderName(member.discipler) : "Unassigned";
    disciplerInput.value = dVal;
    const sel = disciplerInput.parentElement?.querySelector("select.discipler-choice-select");
    if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput(dVal);
    suggestionsBox.classList.add("hidden");
  }

  function renderSuggestions(queryText = "") {
    const q = queryText.trim().toLowerCase();
    const matches = allDisciples
      .filter(d => {
        const { first, last, nick } = getParsedNames(d);
        return nick.toLowerCase().includes(q) || first.toLowerCase().includes(q) || last.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const nickA = (a.nickname || a.firstName || "").toLowerCase();
        const nickB = (b.nickname || b.firstName || "").toLowerCase();
        const aStarts = nickA.startsWith(q) ? 0 : 1;
        const bStarts = nickB.startsWith(q) ? 0 : 1;
        return aStarts - bStarts || nickA.localeCompare(nickB);
      })
      .slice(0, 12);

    if (matches.length === 0) {
      suggestionsBox.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-slate-400">No matching disciple nickname found.</div>`;
    } else {
      suggestionsBox.innerHTML = matches.map(m => {
        const { first, last, nick } = getParsedNames(m);
        const displayNick = escapeHtml(nick || first);
        const fullName = escapeHtml(`${first} ${last}`.trim());
        const discipler = escapeHtml(m.discipler || "Unassigned");
        return `
          <button type="button" data-pick-id="${escapeHtml(m.id)}" class="w-full text-left px-3.5 py-2 hover:bg-amber-50/70 transition flex items-center justify-between gap-2 cursor-pointer">
            <div>
              <span class="font-bold text-xs text-slate-900">${displayNick}</span>
              <span class="text-[11px] text-slate-400 ml-1">(${fullName})</span>
            </div>
            <span class="text-[10px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">${discipler}</span>
          </button>
        `;
      }).join("");
    }
    suggestionsBox.classList.remove("hidden");
  }

  searchInput.addEventListener("focus", () => renderSuggestions(searchInput.value));
  searchInput.addEventListener("input", () => {
    hiddenInput.value = "";
    disciplerInput.value = "";
    const sel = disciplerInput.parentElement?.querySelector("select.discipler-choice-select");
    if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput("");
    renderSuggestions(searchInput.value);
  });

  suggestionsBox.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick-id]");
    if (!btn) return;
    const member = allDisciples.find(d => d.id === btn.dataset.pickId);
    if (member) selectMember(member);
  });

  document.addEventListener("click", (e) => {
    if (!searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
      suggestionsBox.classList.add("hidden");
    }
  });

  return {
    setById(id) {
      const member = allDisciples.find(d => d.id === id);
      if (member) selectMember(member);
      else {
        hiddenInput.value = "";
        searchInput.value = "";
        disciplerInput.value = "";
        const sel = disciplerInput.parentElement?.querySelector("select.discipler-choice-select");
        if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput("");
      }
    }
  };
}

// ============================================================
// GROUP, SAME-GENDER MENTORING & MASS DISCIPLESHIP WORKFLOW
// ============================================================
function setupBatchLeaderWorkflow({
  searchInputId,
  hiddenValueId,
  suggestionsBoxId,
  checklistBoxId,
  discipleSearchInputId = null,
  countSpanId,
  selectAllBtnId,
  clearAllBtnId,
  mode = "group" // "group" | "mentoring" | "mass"
}) {
  const searchInput = document.getElementById(searchInputId);
  const hiddenValue = document.getElementById(hiddenValueId);
  const suggestionsBox = document.getElementById(suggestionsBoxId);
  const checklistBox = document.getElementById(checklistBoxId);
  const discipleSearchInput = discipleSearchInputId ? document.getElementById(discipleSearchInputId) : null;
  const countSpan = document.getElementById(countSpanId);
  const selectAllBtn = document.getElementById(selectAllBtnId);
  const clearAllBtn = document.getElementById(clearAllBtnId);

  if (!searchInput || !hiddenValue || !suggestionsBox || !checklistBox) {
    return {
      setLeaderAndAttendees() {},
      setDisciplerAndAttendees() {},
      getSelectedIds() { return []; },
      getSelectedDiscipleIds() { return []; },
      getLeaderName() { return ""; },
      getDisciplerName() { return ""; },
      reset() {}
    };
  }

  const isMentoring = mode === "mentoring";
  const isMass = mode === "mass";
  const memberPlural = isMentoring ? "mentees" : "disciples";
  const leaderNoun = isMentoring ? "mentor" : (isMass ? "mass discipler" : "discipler");
  const selectedIdsState = new Set();

  function updateSelectedCount() {
    if (countSpan) countSpan.textContent = `(${selectedIdsState.size} selected)`;
  }

  function renderChecklistForLeader(leaderName, preselectedIds = null) {
    if (Array.isArray(preselectedIds)) {
      selectedIdsState.clear();
      preselectedIds.forEach(id => selectedIdsState.add(id));
    }

    if (!isMass && !leaderName) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">Select a ${leaderNoun} above to load ${memberPlural}.</p>`;
      if (selectAllBtn) selectAllBtn.classList.add("hidden");
      if (clearAllBtn) clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    const leaderVariants = getAliasVariantsForValue(leaderName);
    const leaderMember = leaderName ? findMemberByLookup(null, leaderName) : null;
    const mentorGender = normalizeGenderValue(leaderMember?.gender);

    if (isMentoring && !mentorGender) {
      checklistBox.innerHTML = `<p class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg py-3 px-2 text-center">Selected mentor (${escapeHtml(leaderName)}) does not have Male/Female set in the Master List yet.</p>`;
      if (selectAllBtn) selectAllBtn.classList.add("hidden");
      if (clearAllBtn) clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    let candidates = [];
    if (isMentoring) {
      candidates = allDisciples.filter(d => {
        if (leaderMember && d.id === leaderMember.id) return false;
        const mVariants = getMemberAliasVariants(d);
        if (Array.from(mVariants).some(v => leaderVariants.has(v))) return false;
        const memberGender = normalizeGenderValue(d.gender);
        if (memberGender !== mentorGender) return false;
        const inv = (d.involvement || "Disciple").toLowerCase();
        const isDiscipleRole = inv === "disciple" || inv === "kids disciple";
        return isDiscipleRole || selectedIdsState.has(d.id);
      });
    } else if (isMass) {
      candidates = allDisciples.filter(d => {
        if (leaderMember && d.id === leaderMember.id) return false;
        return true;
      });
    } else {
      candidates = allDisciples.filter(d => {
        const dVariants = getAliasVariantsForValue(d.discipler);
        return Array.from(dVariants).some(v => leaderVariants.has(v));
      });
    }

    const filterTerm = (discipleSearchInput?.value || "").trim().toLowerCase();
    const visibleCandidates = candidates
      .filter(m => {
        if (!filterTerm) return true;
        const { first, last, nick } = getParsedNames(m);
        return (
          nick.toLowerCase().includes(filterTerm) ||
          first.toLowerCase().includes(filterTerm) ||
          last.toLowerCase().includes(filterTerm) ||
          (m.fullName || "").toLowerCase().includes(filterTerm) ||
          (m.discipler || "").toLowerCase().includes(filterTerm)
        );
      })
      .sort((a, b) => {
        const nickA = (a.nickname || a.firstName || "").toLowerCase();
        const nickB = (b.nickname || b.firstName || "").toLowerCase();
        return nickA.localeCompare(nickB);
      });

    if (candidates.length === 0) {
      const emptyMsg = isMentoring
        ? `No ${mentorGender} disciples found in the Master List.`
        : `No ${memberPlural} available${leaderName ? ` for ${escapeHtml(leaderName)}` : ""}.`;
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">${emptyMsg}</p>`;
      if (selectAllBtn) selectAllBtn.classList.add("hidden");
      if (clearAllBtn) clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    if (selectAllBtn) selectAllBtn.classList.remove("hidden");
    if (clearAllBtn) clearAllBtn.classList.remove("hidden");

    if (visibleCandidates.length === 0) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No matching ${memberPlural} for "${escapeHtml(filterTerm)}".</p>`;
      updateSelectedCount();
      return;
    }

    checklistBox.innerHTML = visibleCandidates.map(m => {
      const { first, last, nick } = getParsedNames(m);
      const displayNick = escapeHtml(nick || first);
      const fullName = escapeHtml(`${first} ${last}`.trim());
      const badgeText = isMentoring
        ? escapeHtml(`${mentorGender} · ${m.discipler || "Unassigned"}`)
        : (isMass
          ? escapeHtml(m.discipler ? `Discipler: ${m.discipler}` : (m.involvement || "Disciple"))
          : escapeHtml(m.involvement || "Disciple"));
      const isChecked = selectedIdsState.has(m.id) ? "checked" : "";
      return `
        <label class="checklist-row flex items-center justify-between gap-2.5 p-2 rounded-lg border border-slate-200/80 bg-white/80 cursor-pointer select-none">
          <div class="flex items-center gap-2.5 min-w-0">
            <input type="checkbox" value="${escapeHtml(m.id)}" ${isChecked} class="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-amber-400 accent-slate-900 cursor-pointer" />
            <div class="truncate">
              <span class="text-xs font-bold text-slate-900">${displayNick}</span>
              <span class="text-[11px] text-slate-400 ml-1">(${fullName})</span>
            </div>
          </div>
          <span class="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded shrink-0">${badgeText}</span>
        </label>
      `;
    }).join("");

    updateSelectedCount();
  }

  function selectLeader(name, preselectedIds = null) {
    const cleanName = name ? canonicalizeLeaderName(name) : "";
    hiddenValue.value = cleanName;
    searchInput.value = cleanName;
    const sel = searchInput.parentElement?.querySelector("select.discipler-choice-select");
    if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput(cleanName);
    suggestionsBox.classList.add("hidden");
    renderChecklistForLeader(cleanName, preselectedIds);
  }

  const syncHandler = () => {
    const current = searchInput.value.trim();
    hiddenValue.value = current;
    selectedIdsState.clear();
    renderChecklistForLeader(current);
  };

  searchInput.addEventListener("change", syncHandler);
  searchInput.addEventListener("input", syncHandler);

  if (discipleSearchInput) {
    discipleSearchInput.addEventListener("input", () => {
      renderChecklistForLeader((hiddenValue.value || searchInput.value).trim());
    });
  }

  checklistBox.addEventListener("change", (e) => {
    const cb = e.target.closest("input[type='checkbox']");
    if (!cb) return;
    if (cb.checked) selectedIdsState.add(cb.value);
    else selectedIdsState.delete(cb.value);
    updateSelectedCount();
  });

  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => {
        cb.checked = true;
        selectedIdsState.add(cb.value);
      });
      updateSelectedCount();
    });
  }
  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", () => {
      checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => {
        cb.checked = false;
        selectedIdsState.delete(cb.value);
      });
      updateSelectedCount();
    });
  }

  return {
    setLeaderAndAttendees(leaderName, attendeeIds = []) {
      selectLeader(leaderName, attendeeIds);
    },
    setDisciplerAndAttendees(disciplerName, attendeeIds = []) {
      selectLeader(disciplerName, attendeeIds);
    },
    getSelectedIds() {
      return Array.from(selectedIdsState);
    },
    getSelectedDiscipleIds() {
      return Array.from(selectedIdsState);
    },
    getLeaderName() {
      return (hiddenValue.value || searchInput.value).trim();
    },
    getDisciplerName() {
      return (hiddenValue.value || searchInput.value).trim();
    },
    reset() {
      hiddenValue.value = "";
      searchInput.value = "";
      selectedIdsState.clear();
      if (discipleSearchInput) discipleSearchInput.value = "";
      const sel = searchInput.parentElement?.querySelector("select.discipler-choice-select");
      if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput("");
      renderChecklistForLeader("", []);
    }
  };
}

// Initialize Dynamic Elements & Pickers
ensureDynamicFormElements();

const dashDisciplePicker = setupDiscipleAutocomplete({
  searchInputId: "dash-disciple-search",
  hiddenIdInputId: "dash-meeting-disciple",
  disciplerInputId: "dash-meeting-discipler",
  suggestionsBoxId: "dash-disciple-suggestions"
});

const dashGroupPicker = setupBatchLeaderWorkflow({
  searchInputId: "dash-group-discipler-search",
  hiddenValueId: "dash-group-discipler-value",
  suggestionsBoxId: "dash-group-discipler-suggestions",
  checklistBoxId: "dash-group-checklist",
  countSpanId: "dash-group-selected-count",
  selectAllBtnId: "dash-group-select-all",
  clearAllBtnId: "dash-group-clear-all",
  mode: "group"
});

const dashMentoringPicker = setupBatchLeaderWorkflow({
  searchInputId: "dash-mentoring-mentor-search",
  hiddenValueId: "dash-mentoring-mentor-value",
  suggestionsBoxId: "dash-mentoring-mentor-suggestions",
  checklistBoxId: "dash-mentoring-checklist",
  discipleSearchInputId: "dash-mentoring-disciple-search",
  countSpanId: "dash-mentoring-selected-count",
  selectAllBtnId: "dash-mentoring-select-all",
  clearAllBtnId: "dash-mentoring-clear-all",
  mode: "mentoring"
});

const dashMassPicker = setupBatchLeaderWorkflow({
  searchInputId: "dash-mass-discipler-search",
  hiddenValueId: "dash-mass-discipler-value",
  suggestionsBoxId: "dash-mass-discipler-suggestions",
  checklistBoxId: "dash-mass-checklist",
  discipleSearchInputId: "dash-mass-disciple-search",
  countSpanId: "dash-mass-selected-count",
  selectAllBtnId: "dash-mass-select-all",
  clearAllBtnId: "dash-mass-clear-all",
  mode: "mass"
});

const modalDisciplePicker = setupDiscipleAutocomplete({
  searchInputId: "ev-disciple-search",
  hiddenIdInputId: "ev-disciple",
  disciplerInputId: "ev-discipler",
  suggestionsBoxId: "ev-disciple-suggestions"
});

const modalGroupPicker = setupBatchLeaderWorkflow({
  searchInputId: "ev-group-discipler-search",
  hiddenValueId: "ev-group-discipler-value",
  suggestionsBoxId: "ev-group-discipler-suggestions",
  checklistBoxId: "ev-group-checklist",
  countSpanId: "ev-group-selected-count",
  selectAllBtnId: "ev-group-select-all",
  clearAllBtnId: "ev-group-clear-all",
  mode: "group"
});

const modalMentoringPicker = setupBatchLeaderWorkflow({
  searchInputId: "ev-mentoring-mentor-search",
  hiddenValueId: "ev-mentoring-mentor-value",
  suggestionsBoxId: "ev-mentoring-mentor-suggestions",
  checklistBoxId: "ev-mentoring-checklist",
  discipleSearchInputId: "ev-mentoring-disciple-search",
  countSpanId: "ev-mentoring-selected-count",
  selectAllBtnId: "ev-mentoring-select-all",
  clearAllBtnId: "ev-mentoring-clear-all",
  mode: "mentoring"
});

const modalMassPicker = setupBatchLeaderWorkflow({
  searchInputId: "ev-mass-discipler-search",
  hiddenValueId: "ev-mass-discipler-value",
  suggestionsBoxId: "ev-mass-discipler-suggestions",
  checklistBoxId: "ev-mass-checklist",
  discipleSearchInputId: "ev-mass-disciple-search",
  countSpanId: "ev-mass-selected-count",
  selectAllBtnId: "ev-mass-select-all",
  clearAllBtnId: "ev-mass-clear-all",
  mode: "mass"
});

// ============================================================
// MEETUP FORMAT & ACTIVITY PILL TOGGLES
// ============================================================
function setDashMeetingType(type) {
  document.getElementById("dash-meeting-type").value = type;
  const isOneOnOne = type === "one-on-one";
  const isGroup = type === "group";
  const isMentoring = type === "mentoring";
  const isMass = type === "mass";

  document.getElementById("dash-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("dash-group-section").classList.toggle("hidden", !isGroup);
  const mentoringSec = document.getElementById("dash-mentoring-section");
  if (mentoringSec) mentoringSec.classList.toggle("hidden", !isMentoring);
  const massSec = document.getElementById("dash-mass-section");
  if (massSec) massSec.classList.toggle("hidden", !isMass);

  if (isMentoring) {
    dashMentoringPicker.setLeaderAndAttendees(dashMentoringPicker.getLeaderName(), dashMentoringPicker.getSelectedIds());
  }
  if (isMass) {
    dashMassPicker.setLeaderAndAttendees(dashMassPicker.getLeaderName(), dashMassPicker.getSelectedIds());
  }

  const activityWrapper = document.getElementById("dash-activity-wrapper");
  if (activityWrapper) activityWrapper.classList.toggle("hidden", isMentoring || isMass);
  if (isMentoring || isMass) setDashActivity("Lesson");

  document.querySelectorAll(".dash-type-btn").forEach(btn => {
    const active = btn.dataset.dashType === type;
    btn.className = active
      ? "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
      : "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition cursor-pointer";
  });

  const submitLabel = document.querySelector("#dash-submit-btn span");
  if (submitLabel) {
    submitLabel.textContent = isMass
      ? "Save Mass Discipleship"
      : (isMentoring
        ? "Save Mentoring Lesson"
        : (isGroup ? "Save Group Discipleship Meeting" : "Save One-on-One Meeting"));
  }
}

document.querySelectorAll(".dash-type-btn").forEach(btn => {
  btn.addEventListener("click", () => setDashMeetingType(btn.dataset.dashType));
});

function setDashActivity(activity) {
  document.getElementById("dash-meeting-activity").value = activity;
  document.querySelectorAll(".dash-activity-btn").forEach(btn => {
    const active = btn.dataset.dashActivity === activity;
    btn.className = active
      ? "dash-activity-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition cursor-pointer"
      : "dash-activity-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer";
  });
}

document.querySelectorAll(".dash-activity-btn").forEach(btn => {
  btn.addEventListener("click", () => setDashActivity(btn.dataset.dashActivity));
});

function setModalMeetingType(type) {
  document.getElementById("ev-meeting-type").value = type;
  const isOneOnOne = type === "one-on-one";
  const isGroup = type === "group";
  const isMentoring = type === "mentoring";
  const isMass = type === "mass";

  document.getElementById("ev-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("ev-group-section").classList.toggle("hidden", !isGroup);
  const mentoringSec = document.getElementById("ev-mentoring-section");
  if (mentoringSec) mentoringSec.classList.toggle("hidden", !isMentoring);
  const massSec = document.getElementById("ev-mass-section");
  if (massSec) massSec.classList.toggle("hidden", !isMass);

  if (isMentoring) {
    modalMentoringPicker.setLeaderAndAttendees(modalMentoringPicker.getLeaderName(), modalMentoringPicker.getSelectedIds());
  }
  if (isMass) {
    modalMassPicker.setLeaderAndAttendees(modalMassPicker.getLeaderName(), modalMassPicker.getSelectedIds());
  }

  const activityWrapper = document.getElementById("ev-activity-wrapper");
  if (activityWrapper) activityWrapper.classList.toggle("hidden", isMentoring || isMass);
  if (isMentoring || isMass) setModalActivity("Lesson");

  document.querySelectorAll(".ev-type-btn").forEach(btn => {
    const active = btn.dataset.evType === type;
    btn.className = active
      ? "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
      : "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition cursor-pointer";
  });

  const isEditing = Boolean(document.getElementById("ev-id").value || document.getElementById("ev-group-batch-id").value);
  document.getElementById("ev-submit-btn").textContent = isEditing
    ? "Save Changes"
    : (isMass ? "Save Mass Discipleship" : (isMentoring ? "Save Mentoring Lesson" : (isGroup ? "Save Group Meeting" : "Save Event")));
}

document.querySelectorAll(".ev-type-btn").forEach(btn => {
  btn.addEventListener("click", () => setModalMeetingType(btn.dataset.evType));
});

function setModalActivity(activity) {
  const valid = ["Lesson", "Devotion", "Meet-up"].includes(activity) ? activity : "Lesson";
  document.getElementById("ev-activity").value = valid;
  document.querySelectorAll(".ev-activity-btn").forEach(btn => {
    const active = btn.dataset.evActivity === valid;
    btn.className = active
      ? "ev-activity-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition cursor-pointer"
      : "ev-activity-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer";
  });
}

document.querySelectorAll(".ev-activity-btn").forEach(btn => {
  btn.addEventListener("click", () => setModalActivity(btn.dataset.evActivity));
});

// ============================================================
// REAL-TIME FIRESTORE SYNC
// ============================================================
function startRealtimeSync() {
  onSnapshot(query(collection(db, "disciples"), orderBy("fullName", "asc")), (snap) => {
    allDisciples = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    refreshAllDisciplerDropdowns();
    if (document.getElementById("dash-meeting-type")?.value === "mentoring") {
      dashMentoringPicker.setLeaderAndAttendees(dashMentoringPicker.getLeaderName(), dashMentoringPicker.getSelectedIds());
    }
    if (document.getElementById("dash-meeting-type")?.value === "mass") {
      dashMassPicker.setLeaderAndAttendees(dashMassPicker.getLeaderName(), dashMassPicker.getSelectedIds());
    }
    renderCurrentView();
  });

  onSnapshot(collection(db, "disciplers"), (snap) => {
    savedDisciplerDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    refreshAllDisciplerDropdowns();
    renderCurrentView();
  });

  onSnapshot(collection(db, "sessions"), (snap) => {
    allSessions = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCurrentView();
  });
}

function renderCurrentView() {
  if (activeTab === "dashboard") renderDashboard();
  else if (activeTab === "analytics") renderAnalytics();
  else if (activeTab === "masterlist") renderMasterList();
  else if (activeTab === "calendar") renderCalendar();
}

// ============================================================
// 1. DASHBOARD VIEW
// ============================================================
document.getElementById("dash-meeting-date").valueAsDate = new Date();

document.getElementById("dash-meeting-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const meetingType = document.getElementById("dash-meeting-type").value;
  const date = document.getElementById("dash-meeting-date").value;
  const activity = (meetingType === "mentoring" || meetingType === "mass")
    ? "Lesson"
    : document.getElementById("dash-meeting-activity").value;
  const monthKey = (date || "").slice(0, 7);

  try {
    if (meetingType === "one-on-one") {
      const discipleId = document.getElementById("dash-meeting-disciple").value;
      if (!discipleId) return showDialog("Please select a disciple from the nickname suggestions.", "Missing Disciple");

      await addDoc(collection(db, "sessions"), {
        discipleId,
        attendeeIds: [discipleId],
        attendeeCount: 1,
        meetingType: "one-on-one",
        date,
        monthKey,
        activity,
        createdAt: serverTimestamp()
      });

      dashDisciplePicker.setById("");
    } else if (meetingType === "mentoring") {
      const mentor = dashMentoringPicker.getLeaderName();
      if (!mentor) return showDialog("Please select a mentor.", "Missing Mentor");

      const mentorMember = findMemberByLookup(null, mentor);
      const mentorGender = normalizeGenderValue(mentorMember?.gender);
      if (!mentorGender) {
        return showDialog("Please set Male or Female for this mentor in the Master List first.", "Gender Required");
      }

      const mentees = dashMentoringPicker.getSelectedIds();
      if (mentees.length === 0) {
        return showDialog("Please check at least one same-gender disciple who attended the mentoring lesson.", "No Disciples Checked");
      }

      const batch = writeBatch(db);
      const groupBatchId = `mtr_${Date.now()}`;

      mentees.forEach(menteeId => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId: menteeId,
          mentor,
          mentorGender,
          mentees,
          attendeeIds: mentees,
          attendeeCount: mentees.length,
          disciplerName: mentor,
          meetingType: "mentoring",
          groupBatchId,
          date,
          monthKey,
          activity: "Lesson",
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
      dashMentoringPicker.reset();
    } else if (meetingType === "mass") {
      const massDiscipler = dashMassPicker.getLeaderName();
      if (!massDiscipler) return showDialog("Please select a Mass Discipler.", "Missing Mass Discipler");
      await saveDisciplerNameToDatabase(massDiscipler);

      const topic = (document.getElementById("dash-mass-topic")?.value || "").trim();
      const sessionNumber = (document.getElementById("dash-mass-session-num")?.value || "").trim();
      if (!topic) return showDialog("Please enter the Mass Discipleship Topic.", "Missing Topic");
      if (!sessionNumber) return showDialog("Please enter the Session Number.", "Missing Session Number");

      const selectedIds = dashMassPicker.getSelectedIds();
      if (selectedIds.length === 0) {
        return showDialog("Please check at least one disciple who attended the Mass Discipleship.", "No Disciples Checked");
      }

      const batch = writeBatch(db);
      const groupBatchId = `mass_${Date.now()}`;
      const formattedLabel = formatMassTopicLabel(topic, sessionNumber);

      selectedIds.forEach(discipleId => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId,
          attendeeIds: selectedIds,
          attendeeCount: selectedIds.length,
          disciplerName: massDiscipler,
          meetingType: "mass",
          groupBatchId,
          topic,
          sessionNumber,
          date,
          monthKey,
          activity: formattedLabel,
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
      dashMassPicker.reset();
      if (document.getElementById("dash-mass-topic")) document.getElementById("dash-mass-topic").value = "";
      if (document.getElementById("dash-mass-session-num")) document.getElementById("dash-mass-session-num").value = "";
    } else {
      const disciplerName = dashGroupPicker.getDisciplerName();
      if (!disciplerName) return showDialog("Please select a discipler from the choices.", "Missing Discipler");
      await saveDisciplerNameToDatabase(disciplerName);

      const selectedIds = dashGroupPicker.getSelectedDiscipleIds();
      if (selectedIds.length === 0) {
        return showDialog("Please check at least one disciple who attended the group discipleship.", "No Attendees Checked");
      }

      const batch = writeBatch(db);
      const groupBatchId = `grp_${Date.now()}`;

      selectedIds.forEach(discipleId => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId,
          attendeeIds: selectedIds,
          attendeeCount: selectedIds.length,
          disciplerName,
          meetingType: "group",
          groupBatchId,
          date,
          monthKey,
          activity,
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
      dashGroupPicker.reset();
    }

    setDashActivity("Lesson");
  } catch (err) {
    console.error(err);
    showDialog("Failed to save meeting. Please try again.", "Save Error", "danger");
  }
});

document.getElementById("dash-recent-meetings-list").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-dash-photo-session]");
  if (!btn) return;
  const session = allSessions.find(s => s.id === btn.dataset.dashPhotoSession);
  if (!session) return;
  const photos = getPhotosForSession(session);
  if (photos.length === 0) return;

  const photo = photos[0];
  const captionPrefix = session.meetingType === "mass"
    ? `Mass Discipleship — ${session.disciplerName || "Mass Discipler"}`
    : (session.meetingType === "mentoring"
      ? `Mentoring — ${session.mentor || session.disciplerName || "Mentor"}`
      : (session.meetingType === "group"
        ? `Group — ${session.disciplerName || "Discipler"}`
        : formatDisplayName(allDisciples.find(d => d.id === session.discipleId)).primary));

  openPhotoLightbox({
    src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
    caption: `${captionPrefix} · ${getSessionActivityLabel(session)} (${formatReadableDate(session.date)})`,
    driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
  });
});

function renderDashboard() {
  enhanceAppSurfacesPalette();

  const total = allDisciples.length;
  let activeCount = 0;
  let inactiveCount = 0;
  let evalCount = 0;
  let noDataCount = 0;

  allDisciples.forEach(d => {
    const st = getComputedActivity(d).effectiveStatus;
    if (st === "Active") activeCount++;
    else if (st === "Inactive") inactiveCount++;
    else if (st === "For Evaluation") evalCount++;
    else noDataCount++;
  });

  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthPrefix = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

  const monthMeetings = allSessions.filter(s => (s.date || "").startsWith(monthPrefix));
  const prevMonthMeetings = allSessions.filter(s => (s.date || "").startsWith(prevMonthPrefix));

  const disciplerCounts = {};
  monthMeetings.forEach(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const verifiedLeader = resolveVerifiedDisciplerForSession(s, member);
    if (!verifiedLeader) return;
    disciplerCounts[verifiedLeader.name] = (disciplerCounts[verifiedLeader.name] || 0) + 1;
  });
  const topLeaderEntry = Object.entries(disciplerCounts).sort((a, b) => b[1] - a[1])[0];

  const totalEl = document.getElementById("dash-stat-total");
  const activeEl = document.getElementById("dash-stat-active");
  const monthEl = document.getElementById("dash-stat-month-meetings");
  const topDiscEl = document.getElementById("dash-stat-top-discipler");

  totalEl.textContent = total;
  activeEl.textContent = activeCount;
  document.getElementById("dash-stat-inactive-sub").textContent = `${inactiveCount} Inactive · ${evalCount} Eval · ${noDataCount} No Data`;
  monthEl.textContent = monthMeetings.length;
  document.getElementById("dash-stat-total-meetings").textContent = `${monthMeetings.length - prevMonthMeetings.length >= 0 ? "+" : ""}${monthMeetings.length - prevMonthMeetings.length} vs last mo · ${allSessions.length} all-time`;
  topDiscEl.textContent = topLeaderEntry ? topLeaderEntry[0] : "—";
  document.getElementById("dash-stat-top-count").textContent = topLeaderEntry ? `${topLeaderEntry[1]} meetups led` : "0 meetups led";

  const kpiCards = [
    { el: totalEl, tint: "from-sky-50/75 via-white to-white border-sky-200/80 text-sky-950" },
    { el: activeEl, tint: "from-emerald-50/75 via-white to-white border-emerald-200/80 text-emerald-900" },
    { el: monthEl, tint: "from-amber-50/80 via-white to-white border-amber-200/80 text-amber-950" },
    { el: topDiscEl, tint: "from-indigo-50/70 via-white to-white border-indigo-200/80 text-indigo-950" }
  ];
  kpiCards.forEach(({ el, tint }) => {
    const card = el?.closest(".bg-white");
    if (card && card.dataset.kpiPolished !== "true") {
      card.dataset.kpiPolished = "true";
      card.classList.remove("bg-white", "border-slate-200", "border-slate-200/90");
      card.classList.add("bg-gradient-to-br", "shadow-2xs", ...tint.split(" "));
    }
  });

  const feedItems = [];
  const groupedFeedMap = new Map();

  allSessions.forEach(s => {
    if (!s.date) return;
    if (isBatchMeetingType(s.meetingType)) {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const leaderName = resolveLeaderForSession(s, member);
      const batchKey = getGroupBatchKey(s);

      if (!groupedFeedMap.has(batchKey)) {
        const groupItem = {
          type: s.meetingType,
          batchKey,
          leaderName,
          date: s.date,
          activity: getSessionActivityLabel(s),
          sessions: [],
          photos: []
        };
        groupedFeedMap.set(batchKey, groupItem);
        feedItems.push(groupItem);
      }

      const entry = groupedFeedMap.get(batchKey);
      entry.sessions.push(s);
      if (entry.photos.length === 0) {
        const foundPhotos = getPhotosForSession(s);
        if (foundPhotos.length > 0) entry.photos = foundPhotos;
      }
    } else {
      feedItems.push({ type: "one-on-one", session: s, date: s.date });
    }
  });

  const recent = feedItems
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 8);

  const recentEl = document.getElementById("dash-recent-meetings-list");
  if (recent.length === 0) {
    recentEl.innerHTML = `<p class="text-xs text-slate-400 py-8 text-center">No discipleship meetings recorded yet.</p>`;
    return;
  }

  recentEl.innerHTML = recent.map(item => {
    if (isBatchMeetingType(item.type)) {
      const isMentoring = item.type === "mentoring";
      const isMass = item.type === "mass";
      const attendeeNames = item.sessions
        .map(s => formatDisplayName(allDisciples.find(d => d.id === s.discipleId)).primary)
        .sort((a, b) => a.localeCompare(b));
      const photoCount = item.photos.length;
      const refSessionId = escapeHtml(item.sessions[0]?.id || "");
      const leaderRoleLabel = isMass ? "Mass Discipler" : (isMentoring ? "Mentor" : "Discipler");
      const memberPlural = attendeeNames.length === 1
        ? (isMentoring ? "mentee" : "disciple")
        : (isMentoring ? "mentees" : "disciples");
      const listPrefix = isMentoring ? "Mentees:" : "Disciples:";

      return `
        <div class="py-3.5 flex items-start justify-between gap-3 hover:bg-amber-50/40 px-2.5 rounded-xl transition-colors">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-sm text-slate-900">${leaderRoleLabel}: ${escapeHtml(item.leaderName)}</span>
              ${getMeetingTypeBadge(item.type)}
              <span class="text-[11px] bg-indigo-50 text-indigo-800 border border-indigo-200/70 px-2 py-0.5 rounded font-medium">${attendeeNames.length} ${memberPlural} (+1 meeting each)</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span class="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded">${escapeHtml(item.activity)}</span>
              ${photoCount > 0 ? `<button type="button" data-dash-photo-session="${refSessionId}" class="text-[10px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-2 py-0.5 rounded transition cursor-pointer">${photoCount} photo${photoCount > 1 ? "s" : ""} · View</button>` : ""}
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-400 mr-0.5">${listPrefix}</span>
              ${attendeeNames.map(name => `<span class="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">${escapeHtml(name)}</span>`).join("")}
            </div>
          </div>
          <div class="text-right shrink-0">
            <span class="text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200/70 px-2.5 py-1 rounded-lg">${formatReadableDate(item.date)}</span>
          </div>
        </div>
      `;
    }

    const s = item.session;
    const member = allDisciples.find(d => d.id === s.discipleId);
    const { primary } = formatDisplayName(member);
    const activityLabel = getSessionActivityLabel(s);
    const photos = getPhotosForSession(s);

    return `
      <div class="py-3.5 flex items-start justify-between gap-3 hover:bg-amber-50/40 px-2.5 rounded-xl transition-colors">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold text-sm text-slate-900">${escapeHtml(primary)}</span>
            ${getMeetingTypeBadge(s.meetingType)}
            <span class="text-[11px] bg-sky-50 text-sky-800 border border-sky-200/70 px-2 py-0.5 rounded font-medium">Discipler: ${escapeHtml(resolveLeaderForSession(s, member))}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span class="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded">${escapeHtml(activityLabel)}</span>
            ${photos.length > 0 ? `<button type="button" data-dash-photo-session="${escapeHtml(s.id)}" class="text-[10px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-2 py-0.5 rounded transition cursor-pointer">${photos.length} photo${photos.length > 1 ? "s" : ""} · View</button>` : ""}
          </div>
        </div>
        <div class="text-right shrink-0">
          <span class="text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200/70 px-2.5 py-1 rounded-lg">${formatReadableDate(s.date)}</span>
        </div>
      </div>
    `;
  }).join("");
}

// ============================================================
// 2. ANALYTICS VIEW (ALL / WEEK / MONTH / QUARTER / YEARLY + POP + CHARTS + CLOSING PDFS)
// ============================================================
const weekSelectEl = document.getElementById("analytics-week-select");
const monthInputEl = document.getElementById("analytics-month-input");
const quarterSelectEl = document.getElementById("analytics-quarter-select");
const yearSelectEl = document.getElementById("analytics-year-select");

function formatQuarterFullLabel(qNum, year) {
  const ordinals = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };
  return `${ordinals[qNum] || `${qNum}th`} Quarter of ${year}`;
}

function getMondayOfDate(dateObj) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function populatePeriodPickers() {
  const now = new Date();
  const currentMonday = getMondayOfDate(now);

  const weekOptions = [];
  for (let i = 0; i < 16; i++) {
    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startStr = toLocalIsoDate(start);
    const endStr = toLocalIsoDate(end);
    const label = `${start.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}${i === 0 ? " (This Week)" : ""}`;
    weekOptions.push({ value: startStr, endStr, label });
  }
  if (!selectedWeekStart && weekOptions.length) selectedWeekStart = weekOptions[0].value;
  if (weekSelectEl) {
    weekSelectEl.innerHTML = weekOptions.map(w => `<option value="${w.value}">${escapeHtml(w.label)}</option>`).join("");
    weekSelectEl.value = selectedWeekStart;
  }

  if (monthInputEl) {
    if (!selectedMonthValue) selectedMonthValue = toLocalIsoDate(now).slice(0, 7);
    monthInputEl.value = selectedMonthValue;
  }

  const curQ = Math.floor(now.getMonth() / 3);
  const qOptions = [];
  for (let i = 0; i < 8; i++) {
    const totalQ = now.getFullYear() * 4 + curQ - i;
    const year = Math.floor(totalQ / 4);
    const qIdx = ((totalQ % 4) + 4) % 4;
    const startMonth = qIdx * 3;
    const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
    const endStr = toLocalIsoDate(new Date(year, startMonth + 3, 0));
    const key = `${year}-Q${qIdx + 1}`;
    const fullQName = formatQuarterFullLabel(qIdx + 1, year);
    qOptions.push({ key, startStr, endStr, label: `${fullQName}${i === 0 ? " (Current)" : ""}` });
  }
  if (!selectedQuarterKey && qOptions.length) selectedQuarterKey = qOptions[0].key;
  if (quarterSelectEl) {
    quarterSelectEl.innerHTML = qOptions.map(q => `<option value="${q.key}">${escapeHtml(q.label)}</option>`).join("");
    quarterSelectEl.value = selectedQuarterKey;
  }

  const yearsSet = new Set();
  for (let i = 0; i < 5; i++) yearsSet.add(String(now.getFullYear() - i));
  allSessions.forEach(s => {
    const y = (s.date || "").slice(0, 4);
    if (/^\d{4}$/.test(y)) yearsSet.add(y);
  });
  const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
  if (!sortedYears.includes(selectedYearValue) && sortedYears.length) {
    selectedYearValue = sortedYears[0];
  }
  if (yearSelectEl) {
    yearSelectEl.innerHTML = sortedYears.map(y => `<option value="${y}">${y}</option>`).join("");
    yearSelectEl.value = selectedYearValue;
  }
}

function updatePeriodPickerVisibility() {
  if (weekSelectEl) weekSelectEl.classList.toggle("hidden", analyticsPeriod !== "weekly");
  if (monthInputEl) monthInputEl.classList.toggle("hidden", analyticsPeriod !== "monthly");
  if (quarterSelectEl) quarterSelectEl.classList.toggle("hidden", analyticsPeriod !== "quarterly");
  if (yearSelectEl) yearSelectEl.classList.toggle("hidden", analyticsPeriod !== "yearly");
}

document.querySelectorAll(".period-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    analyticsPeriod = btn.dataset.period;
    document.querySelectorAll(".period-btn").forEach(b => {
      b.className = b.dataset.period === analyticsPeriod
        ? "period-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-900 shadow-2xs transition cursor-pointer"
        : "period-btn px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition cursor-pointer";
    });
    updatePeriodPickerVisibility();
    renderAnalytics();
  });
});

if (weekSelectEl) {
  weekSelectEl.addEventListener("change", () => {
    selectedWeekStart = weekSelectEl.value;
    renderAnalytics();
  });
}
if (monthInputEl) {
  monthInputEl.addEventListener("change", () => {
    if (monthInputEl.value) {
      selectedMonthValue = monthInputEl.value;
      if (analyticsPeriod !== "monthly") {
        analyticsPeriod = "monthly";
        document.querySelectorAll(".period-btn").forEach(b => {
          b.className = b.dataset.period === "monthly"
            ? "period-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-900 shadow-2xs transition cursor-pointer"
            : "period-btn px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition cursor-pointer";
        });
        updatePeriodPickerVisibility();
      }
      renderAnalytics();
    }
  });
  monthInputEl.addEventListener("input", () => {
    if (monthInputEl.value && /^\d{4}-\d{2}$/.test(monthInputEl.value)) {
      selectedMonthValue = monthInputEl.value;
      renderAnalytics();
    }
  });
}
if (quarterSelectEl) {
  quarterSelectEl.addEventListener("change", () => {
    selectedQuarterKey = quarterSelectEl.value;
    renderAnalytics();
  });
}
if (yearSelectEl) {
  yearSelectEl.addEventListener("change", () => {
    selectedYearValue = yearSelectEl.value;
    renderAnalytics();
  });
}

function getRangeForSpec(specPeriod, specValue = null) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = toLocalIsoDate(today);

  if (specPeriod === "all") {
    const meetings = allSessions.filter(s => Boolean(s.date));
    const sortedDates = meetings.map(s => s.date).sort();
    const earliestStr = sortedDates[0] || todayStr;
    const latestStr = sortedDates[sortedDates.length - 1] || todayStr;
    return {
      startStr: earliestStr,
      endStr: latestStr,
      prevStartStr: "",
      prevEndStr: "",
      prevLabel: "Prior Window",
      label: "All Time",
      daysInRange: Math.max(1, new Set(meetings.map(s => s.date)).size || 30),
      elapsedDays: Math.max(1, new Set(meetings.map(s => s.date)).size || 30),
      isInProgress: false,
      periodMeetings: meetings,
      prevMeetings: []
    };
  }

  if (specPeriod === "weekly") {
    const startStr = specValue || selectedWeekStart || toLocalIsoDate(getMondayOfDate(today));
    const [y, m, d] = startStr.split("-").map(Number);
    const startDate = new Date(y, m - 1, d);
    const endDate = new Date(y, m - 1, d + 6);
    const endStr = toLocalIsoDate(endDate);

    const prevStartDate = new Date(startDate);
    prevStartDate.setDate(startDate.getDate() - 7);
    const prevEndDate = new Date(endDate);
    prevEndDate.setDate(endDate.getDate() - 7);
    const prevStartStr = toLocalIsoDate(prevStartDate);
    const prevEndStr = toLocalIsoDate(prevEndDate);

    const isInProgress = today >= startDate && today <= endDate;
    const elapsedDays = isInProgress
      ? Math.max(1, Math.min(7, Math.floor((today - startDate) / (1000 * 60 * 60 * 24)) + 1))
      : 7;

    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    const prevMeetings = allSessions.filter(s => s.date && s.date >= prevStartStr && s.date <= prevEndStr);
    const label = `${startDate.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${endDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
    const prevLabel = `${prevStartDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${prevEndDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;

    return {
      startStr,
      endStr,
      prevStartStr,
      prevEndStr,
      prevLabel,
      label,
      daysInRange: 7,
      elapsedDays,
      isInProgress,
      periodMeetings: meetings,
      prevMeetings
    };
  }

  if (specPeriod === "monthly") {
    const ym = specValue || selectedMonthValue || todayStr.slice(0, 7);
    const [yStr, mStr] = ym.split("-");
    const y = Number(yStr) || today.getFullYear();
    const m = Number(mStr) || (today.getMonth() + 1);
    const startDate = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const endDate = new Date(y, m - 1, daysInMonth);
    const startStr = toLocalIsoDate(startDate);
    const endStr = toLocalIsoDate(endDate);

    const prevDate = new Date(y, m - 2, 1);
    const prevDays = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0).getDate();
    const prevStartStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-01`;
    const prevEndStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-${String(prevDays).padStart(2, "0")}`;

    const isInProgress = today >= startDate && today <= endDate;
    const elapsedDays = isInProgress ? Math.max(1, Math.min(daysInMonth, today.getDate())) : daysInMonth;

    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    const prevMeetings = allSessions.filter(s => s.date && s.date >= prevStartStr && s.date <= prevEndStr);
    const label = startDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const prevLabel = prevDate.toLocaleDateString("en-US", { month: "short", year: "numeric" });

    return {
      startStr,
      endStr,
      prevStartStr,
      prevEndStr,
      prevLabel,
      label,
      daysInRange: daysInMonth,
      elapsedDays,
      isInProgress,
      periodMeetings: meetings,
      prevMeetings
    };
  }

  if (specPeriod === "quarterly") {
    const [yPart, qPart] = (specValue || selectedQuarterKey || `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`).split("-Q");
    const y = Number(yPart) || today.getFullYear();
    const qNum = Math.max(1, Math.min(4, Number(qPart) || 1));
    const qIdx = qNum - 1;
    const startMonth = qIdx * 3;
    const startDate = new Date(y, startMonth, 1);
    const endDate = new Date(y, startMonth + 3, 0);
    const startStr = toLocalIsoDate(startDate);
    const endStr = toLocalIsoDate(endDate);
    const daysInRange = Math.max(1, Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1);

    const prevTotalQ = y * 4 + qIdx - 1;
    const prevYear = Math.floor(prevTotalQ / 4);
    const prevQIdx = ((prevTotalQ % 4) + 4) % 4;
    const prevStartDate = new Date(prevYear, prevQIdx * 3, 1);
    const prevEndDate = new Date(prevYear, prevQIdx * 3 + 3, 0);
    const prevStartStr = toLocalIsoDate(prevStartDate);
    const prevEndStr = toLocalIsoDate(prevEndDate);

    const isInProgress = today >= startDate && today <= endDate;
    const elapsedDays = isInProgress
      ? Math.max(1, Math.min(daysInRange, Math.floor((today - startDate) / (1000 * 60 * 60 * 24)) + 1))
      : daysInRange;

    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    const prevMeetings = allSessions.filter(s => s.date && s.date >= prevStartStr && s.date <= prevEndStr);

    return {
      startStr,
      endStr,
      prevStartStr,
      prevEndStr,
      prevLabel: formatQuarterFullLabel(prevQIdx + 1, prevYear),
      label: formatQuarterFullLabel(qNum, y),
      daysInRange,
      elapsedDays,
      isInProgress,
      periodMeetings: meetings,
      prevMeetings
    };
  }

  const y = Number(specValue || selectedYearValue) || today.getFullYear();
  const startDate = new Date(y, 0, 1);
  const endDate = new Date(y, 11, 31);
  const startStr = `${y}-01-01`;
  const endStr = `${y}-12-31`;
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  const daysInRange = isLeap ? 366 : 365;

  const prevStartStr = `${y - 1}-01-01`;
  const prevEndStr = `${y - 1}-12-31`;

  const isInProgress = today >= startDate && today <= endDate;
  const elapsedDays = isInProgress
    ? Math.max(1, Math.min(daysInRange, Math.floor((today - startDate) / (1000 * 60 * 60 * 24)) + 1))
    : daysInRange;

  const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
  const prevMeetings = allSessions.filter(s => s.date && s.date >= prevStartStr && s.date <= prevEndStr);

  return {
    startStr,
    endStr,
    prevStartStr,
    prevEndStr,
    prevLabel: `Year ${y - 1}`,
    label: `Year ${y}`,
    daysInRange,
    elapsedDays,
    isInProgress,
    periodMeetings: meetings,
    prevMeetings
  };
}

function getSelectedRangeAndMeetings() {
  populatePeriodPickers();
  return getRangeForSpec(analyticsPeriod);
}

function findVerifiedMemberByLookup(memberId, lookupName) {
  if (memberId) {
    const byId = allDisciples.find(d => d.id === memberId && isDisciplerInvolvement(d.involvement));
    if (byId) return byId;
  }

  const lookupVariants = getAliasVariantsForValue(lookupName);
  if (lookupVariants.size === 0) return null;

  if (isAjIvyLabel(lookupName)) {
    const ivyVerified = allDisciples.find(d =>
      isDisciplerInvolvement(d.involvement) &&
      (isAjIvyLabel(d.fullName) ||
        isAjIvyLabel(`${d.firstName || ""} ${d.lastName || ""}`) ||
        isAjIvyLabel(`${d.lastName || ""}, ${d.firstName || ""}`) ||
        isAjIvyLabel(d.nickname))
    );
    if (ivyVerified) return ivyVerified;
  }

  return allDisciples.find(d => {
    if (!isDisciplerInvolvement(d.involvement)) return false;
    const mVariants = getMemberAliasVariants(d);
    return Array.from(mVariants).some(v => lookupVariants.has(v));
  }) || null;
}

function canonicalizeLeaderName(rawLeader) {
  const trimmed = String(rawLeader || "").trim();
  if (!trimmed) return "Unassigned";

  const verifiedMatch = findVerifiedMemberByLookup(null, trimmed);
  if (verifiedMatch) {
    const { first, last, nick } = getParsedNames(verifiedMatch);
    const full = `${first} ${last}`.trim();
    return nick ? `${nick} (${full})` : (full || trimmed);
  }

  if (isAjIvyLabel(trimmed)) {
    return "AJ Ivy (Allan John)";
  }

  return trimmed;
}

function resolveVerifiedDisciplerForSession(session, explicitMember = null) {
  const member = explicitMember || allDisciples.find(d => d.id === session.discipleId);
  const rawLeader = (session.mentor || session.disciplerName || member?.discipler || "").trim();

  const directVerified = findVerifiedMemberByLookup(null, rawLeader);
  if (directVerified) {
    const canonName = canonicalizeLeaderName(rawLeader);
    return {
      member: directVerified,
      name: canonName,
      nickname: getNicknameOnlyName(directVerified, canonName),
      involvement: directVerified.involvement
    };
  }

  if (member && member.discipler) {
    const assignedVerified = findVerifiedMemberByLookup(null, member.discipler);
    if (assignedVerified) {
      const canonName = canonicalizeLeaderName(member.discipler);
      return {
        member: assignedVerified,
        name: canonName,
        nickname: getNicknameOnlyName(assignedVerified, canonName),
        involvement: assignedVerified.involvement
      };
    }
  }

  return null;
}

function resolveLeaderForSession(session, explicitMember = null) {
  const verified = resolveVerifiedDisciplerForSession(session, explicitMember);
  if (verified) return verified.name;
  const member = explicitMember || allDisciples.find(d => d.id === session.discipleId);
  const raw = (session.mentor || session.disciplerName || member?.discipler || "Unassigned").trim();
  return raw || "Unassigned";
}

function findMemberByLookup(memberId, lookupName) {
  if (memberId) {
    const byId = allDisciples.find(d => d.id === memberId);
    if (byId) return byId;
  }
  const lookupVariants = getAliasVariantsForValue(lookupName);
  if (lookupVariants.size === 0) return null;

  return allDisciples.find(d => {
    const mVariants = getMemberAliasVariants(d);
    return Array.from(mVariants).some(v => lookupVariants.has(v));
  }) || null;
}

function doesLeaderMatchMember(sessionLeader, member, fallbackName = "") {
  const leaderVariants = getAliasVariantsForValue(sessionLeader);
  if (leaderVariants.size === 0) return false;

  const targetVariants = getMemberAliasVariants(member, fallbackName);
  return Array.from(targetVariants).some(v => leaderVariants.has(v));
}

function buildLeaderRankMap(meetingsList) {
  const counts = new Map();
  (meetingsList || []).forEach(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const verified = resolveVerifiedDisciplerForSession(s, member);
    if (!verified) return;
    const key = verified.member ? `member:${verified.member.id}` : `name:${verified.name.toLowerCase()}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const rankMap = new Map();
  sorted.forEach(([key, count], idx) => rankMap.set(key, { rank: idx + 1, count }));
  return rankMap;
}

function buildDiscipleRankMap(meetingsList) {
  const counts = new Map();
  (meetingsList || []).forEach(s => {
    if (!s.discipleId) return;
    counts.set(s.discipleId, (counts.get(s.discipleId) || 0) + 1);
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const rankMap = new Map();
  sorted.forEach(([id, count], idx) => rankMap.set(id, { rank: idx + 1, count }));
  return rankMap;
}

function buildSnapshotFromRange(rangeInfo, periodKey = analyticsPeriod) {
  const {
    startStr,
    endStr,
    prevStartStr,
    prevEndStr,
    prevLabel,
    label,
    daysInRange,
    elapsedDays,
    isInProgress,
    periodMeetings,
    prevMeetings
  } = rangeInfo;

  const prevLeaderRanks = buildLeaderRankMap(prevMeetings);
  const prevDiscipleRanks = buildDiscipleRankMap(prevMeetings);

  const disciplerMap = new Map();
  let unverifiedSessionCount = 0;

  periodMeetings.forEach(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const verified = resolveVerifiedDisciplerForSession(s, member);
    if (!verified) {
      unverifiedSessionCount += 1;
      return;
    }

    const matchedMember = verified.member;
    const leaderName = verified.name;
    const key = matchedMember ? `member:${matchedMember.id}` : `name:${leaderName.toLowerCase()}`;
    const prevInfo = prevLeaderRanks.get(key);

    const current = disciplerMap.get(key) || {
      key,
      name: matchedMember ? formatDisplayName(matchedMember).primary : leaderName,
      nickname: matchedMember ? getNicknameOnlyName(matchedMember, leaderName) : leaderName,
      lookupName: leaderName,
      memberId: matchedMember?.id || null,
      involvement: matchedMember?.involvement || "Discipler",
      count: 0,
      prevCount: prevInfo ? prevInfo.count : 0,
      prevRank: prevInfo ? prevInfo.rank : null,
      reachedIds: new Set(),
      oneOnOne: 0,
      group: 0,
      mentoring: 0,
      mass: 0
    };
    current.count += 1;
    if (s.discipleId) current.reachedIds.add(s.discipleId);
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mass") current.mass += 1;
    else if (kind === "mentoring") current.mentoring += 1;
    else if (kind === "group") current.group += 1;
    else current.oneOnOne += 1;
    disciplerMap.set(key, current);
  });

  const rankedDisciplers = Array.from(disciplerMap.values())
    .sort((a, b) => b.count - a.count)
    .map((item, idx) => ({
      ...item,
      currentRank: idx + 1,
      uniqueReachedCount: item.reachedIds.size,
      rankDelta: item.prevRank ? item.prevRank - (idx + 1) : null
    }));

  const topDisciplers = rankedDisciplers.slice(0, 10);
  const honorableDisciplers = rankedDisciplers.slice(10, 13);

  const discipleMap = new Map();
  periodMeetings.forEach(s => {
    if (!s.discipleId) return;
    const m = allDisciples.find(d => d.id === s.discipleId);
    const prevInfo = prevDiscipleRanks.get(s.discipleId);

    const current = discipleMap.get(s.discipleId) || {
      key: `member:${s.discipleId}`,
      name: formatDisplayName(m).primary,
      nickname: getNicknameOnlyName(m),
      lookupName: formatDisplayName(m).primary,
      discipler: m?.discipler ? canonicalizeLeaderName(m.discipler) : "—",
      involvement: m?.involvement || "Disciple",
      memberId: s.discipleId,
      count: 0,
      prevCount: prevInfo ? prevInfo.count : 0,
      prevRank: prevInfo ? prevInfo.rank : null,
      oneOnOne: 0,
      group: 0,
      mentoring: 0,
      mass: 0
    };
    current.count += 1;
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mass") current.mass += 1;
    else if (kind === "mentoring") current.mentoring += 1;
    else if (kind === "group") current.group += 1;
    else current.oneOnOne += 1;
    discipleMap.set(s.discipleId, current);
  });

  const rankedDisciples = Array.from(discipleMap.values())
    .sort((a, b) => b.count - a.count)
    .map((item, idx) => ({
      ...item,
      currentRank: idx + 1,
      rankDelta: item.prevRank ? item.prevRank - (idx + 1) : null
    }));

  const topDisciples = rankedDisciples.slice(0, 10);
  const honorableDisciples = rankedDisciples.slice(10, 13);

  const formatCounts = summarizeMeetingFormats(periodMeetings);
  const prevFormatCounts = summarizeMeetingFormats(prevMeetings);
  const uniqueSessionsCount = countUniqueSessions(periodMeetings);
  const prevUniqueSessionsCount = countUniqueSessions(prevMeetings);

  const priorSessionDates = new Set(
    allSessions
      .filter(s => s.date && startStr && s.date < startStr && s.discipleId)
      .map(s => s.discipleId)
  );
  const periodReachedIds = new Set(periodMeetings.map(s => s.discipleId).filter(Boolean));
  let newReachedCount = 0;
  let returningReachedCount = 0;
  periodReachedIds.forEach(id => {
    if (!startStr || !priorSessionDates.has(id)) newReachedCount += 1;
    else returningReachedCount += 1;
  });

  const prevReachedIds = new Set(prevMeetings.map(s => s.discipleId).filter(Boolean));
  const photoSessionsCount = periodMeetings.filter(s => getPhotosForSession(s).length > 0).length;

  const pacePercent = daysInRange > 0 ? Math.min(100, Math.round((elapsedDays / daysInRange) * 100)) : 100;
  const paceLabel = periodKey === "all"
    ? "Cumulative History"
    : (isInProgress ? `${pacePercent}% of period elapsed (${elapsedDays}/${daysInRange}d)` : `Completed (${daysInRange}d)`);

  return {
    period: periodKey,
    startStr,
    endStr,
    prevStartStr,
    prevEndStr,
    prevLabel,
    label,
    daysInRange,
    elapsedDays,
    isInProgress,
    pacePercent,
    paceLabel,
    formatCounts,
    prevFormatCounts,
    uniqueSessionsCount,
    prevUniqueSessionsCount,
    uniqueReachedCount: periodReachedIds.size,
    newReachedCount,
    returningReachedCount,
    prevReachedCount: prevReachedIds.size,
    photoSessionsCount,
    unverifiedSessionCount,
    periodSessions: periodMeetings,
    periodMeetings,
    prevMeetings,
    allDisciplerSummaries: rankedDisciplers,
    topDisciplers,
    honorableDisciplers,
    topDisciples,
    honorableDisciples
  };
}

function getAnalyticsSnapshot() {
  return buildSnapshotFromRange(getSelectedRangeAndMeetings(), analyticsPeriod);
}

function getRankBadgeStyle(rankIndex) {
  if (rankIndex === 0) {
    return {
      rowClass: "bg-amber-50/70 hover:bg-amber-100/60",
      badgeClass: "bg-amber-100 text-amber-900 border border-amber-300",
      pillClass: "bg-amber-100 text-amber-950 border border-amber-300"
    };
  }
  if (rankIndex === 1) {
    return {
      rowClass: "bg-sky-50/60 hover:bg-sky-100/60",
      badgeClass: "bg-sky-100 text-sky-900 border border-sky-300",
      pillClass: "bg-sky-100 text-sky-900 border border-sky-300"
    };
  }
  if (rankIndex === 2) {
    return {
      rowClass: "bg-indigo-50/45 hover:bg-indigo-100/50",
      badgeClass: "bg-indigo-100 text-indigo-900 border border-indigo-300",
      pillClass: "bg-indigo-100 text-indigo-900 border border-indigo-300"
    };
  }
  return {
    rowClass: "hover:bg-slate-50",
    badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
    pillClass: "bg-slate-100 text-slate-800"
  };
}

function renderRankMovementPill(item) {
  if (analyticsPeriod === "all") return "";
  if (typeof item.rankDelta === "number" && item.rankDelta !== 0) {
    if (item.rankDelta > 0) {
      return `<span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">▲ +${item.rankDelta}</span>`;
    }
    return `<span class="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">▼ ${item.rankDelta}</span>`;
  }
  if (!item.prevRank && item.count > 0) {
    return `<span class="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">NEW</span>`;
  }
  return `<span class="text-[10px] font-semibold text-slate-400">—</span>`;
}

function renderLeaderListHTML(items, startRankIndex, roleKind) {
  return items.map((item, idx) => {
    const absIdx = startRankIndex + idx;
    const rankNum = absIdx + 1;
    const style = getRankBadgeStyle(absIdx);
    const badgeHtml = isDisciplerInvolvement(item.involvement)
      ? renderVerifiedBadge(item.involvement, "sm", false)
      : "";
    const movementHtml = renderRankMovementPill(item);
    const prevDeltaText = analyticsPeriod !== "all"
      ? ` · ${item.count - (item.prevCount || 0) >= 0 ? "+" : ""}${item.count - (item.prevCount || 0)} vs prev`
      : "";
    const reachText = roleKind === "discipler" && typeof item.uniqueReachedCount === "number"
      ? ` · ${item.uniqueReachedCount} ${item.uniqueReachedCount === 1 ? "person" : "people"}`
      : "";
    const subLine = roleKind === "disciple" && item.discipler
      ? `<p class="text-[11px] text-slate-400">Discipler: ${escapeHtml(item.discipler)}${prevDeltaText}</p>`
      : `<p class="text-[11px] text-slate-400">${escapeHtml(item.involvement || "Discipler")}${reachText}${prevDeltaText}</p>`;

    return `
      <button
        type="button"
        data-overview-kind="${roleKind}"
        data-overview-member-id="${escapeHtml(item.memberId || "")}"
        data-overview-name="${escapeHtml(item.lookupName || item.name)}"
        class="w-full text-left px-5 py-3 flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${style.rowClass}"
      >
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${style.badgeClass}">${rankNum}</span>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
              <p class="font-semibold text-slate-800 truncate">${escapeHtml(item.name)}</p>
              ${badgeHtml}
              ${movementHtml}
            </div>
            ${subLine}
          </div>
        </div>
        <div class="text-right shrink-0 space-y-1">
          <span class="text-xs font-bold ${style.pillClass} px-2.5 py-0.5 rounded-full inline-block">${item.count} ${item.count === 1 ? "meeting" : "meetings"}</span>
          <div>${renderThreeTypePills(item, true)}</div>
        </div>
      </button>
    `;
  }).join("");
}

// ============================================================
// CLOSING REPORT BAR (MONTH END / QUARTER END / YEAR-END PDFS)
// ============================================================
function ensureClosingReportsBar() {
  const analyticsView = document.getElementById("view-analytics");
  if (!analyticsView) return null;

  let bar = document.getElementById("closing-reports-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "closing-reports-bar";
    bar.className = "bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl border border-slate-800 p-4 sm:p-5 mb-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4";
    bar.innerHTML = `
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400 text-slate-950">Official Closing PDFs</span>
          <span id="closing-report-target-label" class="text-xs font-semibold text-amber-200"></span>
        </div>
        <p class="text-xs text-slate-300">Generate a formal closing PDF for the selected Month, Quarter, or Year. Year-End automatically includes Month-by-Month and Quarter-by-Quarter reports.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" id="pdf-month-end-btn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 transition cursor-pointer">
          Month End PDF
        </button>
        <button type="button" id="pdf-quarter-end-btn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer">
          Quarter End PDF
        </button>
        <button type="button" id="pdf-year-end-btn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-500 hover:bg-indigo-400 text-white transition cursor-pointer">
          Year-End PDF (w/ Months &amp; Quarters)
        </button>
      </div>
    `;

    const typePanel = ensureTypeBreakdownVisualContainer();
    if (typePanel && typePanel.parentElement) {
      typePanel.insertAdjacentElement("afterend", bar);
    } else {
      analyticsView.insertBefore(bar, analyticsView.firstChild);
    }

    document.getElementById("pdf-month-end-btn")?.addEventListener("click", () => {
      generateClosingPdfReport("month-end");
    });
    document.getElementById("pdf-quarter-end-btn")?.addEventListener("click", () => {
      generateClosingPdfReport("quarter-end");
    });
    document.getElementById("pdf-year-end-btn")?.addEventListener("click", () => {
      generateClosingPdfReport("year-end");
    });
  }

  const now = new Date();
  const activeYm = selectedMonthValue || toLocalIsoDate(now).slice(0, 7);
  const [yStr, mStr] = activeYm.split("-");
  const mName = new Date(Number(yStr) || now.getFullYear(), (Number(mStr) || (now.getMonth() + 1)) - 1, 1)
    .toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const activeQ = selectedQuarterKey || `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  const [qyStr, qnStr] = activeQ.split("-Q");
  const qName = formatQuarterFullLabel(Number(qnStr) || 1, Number(qyStr) || now.getFullYear());

  const activeY = selectedYearValue || String(now.getFullYear());

  const targetLabelEl = document.getElementById("closing-report-target-label");
  if (targetLabelEl) {
    targetLabelEl.textContent = `Month: ${mName} · Quarter: ${qName} · Year: ${activeY}`;
  }

  return bar;
}

function renderAnalytics() {
  enhanceAppSurfacesPalette();
  updatePeriodPickerVisibility();
  const snap = getAnalyticsSnapshot();
  const {
    label,
    prevLabel,
    daysInRange,
    elapsedDays,
    formatCounts,
    periodMeetings,
    prevMeetings,
    uniqueSessionsCount,
    newReachedCount,
    returningReachedCount,
    prevReachedCount,
    photoSessionsCount,
    unverifiedSessionCount,
    paceLabel,
    topDisciplers,
    honorableDisciplers,
    topDisciples,
    honorableDisciples
  } = snap;

  const visualContainer = ensureTypeBreakdownVisualContainer();
  if (visualContainer) {
    visualContainer.outerHTML = renderThreeTypeVisualPanel(formatCounts, label, {
      uniqueSessionsCount,
      newReachedCount,
      returningReachedCount,
      photoSessionsCount,
      unverifiedSessionCount,
      paceLabel
    });
  }

  ensureClosingReportsBar();

  const totalDisciples = allDisciples.length;
  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = totalDisciples ? Math.round((activeCount / totalDisciples) * 100) : 0;
  const uniqueReached = new Set(periodMeetings.map(s => s.discipleId).filter(Boolean)).size;

  const totalDiscEl = document.getElementById("ana-total-disciples");
  if (totalDiscEl) totalDiscEl.textContent = totalDisciples;
  const totalDiscSubEl = document.getElementById("ana-total-disciples-sub");
  if (totalDiscSubEl) {
    totalDiscSubEl.innerHTML = `${uniqueReached} reached (${newReachedCount} new · ${returningReachedCount} ret.) ${analyticsPeriod !== "all" ? formatDeltaBadge(uniqueReached, prevReachedCount, { suffix: " reached" }) : ""}`;
  }

  document.getElementById("ana-period-count").textContent = periodMeetings.length;
  const periodLabelEl = document.getElementById("ana-period-label");
  if (periodLabelEl) {
    const popHtml = analyticsPeriod !== "all"
      ? `<div class="mb-1.5 flex flex-wrap items-center gap-1.5">${formatDeltaBadge(periodMeetings.length, prevMeetings.length)}<span class="text-[10px] text-slate-400">vs ${escapeHtml(prevLabel)}</span></div>`
      : "";
    periodLabelEl.innerHTML = `
      <span class="block text-xs font-semibold text-slate-600 mb-1">${escapeHtml(label)} · ${uniqueSessionsCount} gatherings</span>
      ${popHtml}
      ${renderThreeTypePills(formatCounts, true)}
    `;
  }

  document.getElementById("ana-active-rate").textContent = `${activeRate}%`;
  const reachedPctOfMaster = totalDisciples > 0 ? Math.round((uniqueReached / totalDisciples) * 100) : 0;
  document.getElementById("ana-active-sub").textContent = `${activeCount} status-Active · ${reachedPctOfMaster}% reached in period`;

  const avgEl = document.getElementById("ana-average-value");
  const avgSubEl = document.getElementById("ana-average-sub");
  if (avgEl && avgSubEl) {
    const divisorDays = Math.max(1, elapsedDays);
    let avgDisplay = "0.0";
    let avgSub = "";
    if (analyticsPeriod === "weekly") {
      avgDisplay = (periodMeetings.length / divisorDays).toFixed(1);
      avgSub = `Per elapsed day (${divisorDays}d)`;
    } else if (analyticsPeriod === "monthly") {
      const weeks = Math.max(1, divisorDays / 7);
      avgDisplay = (periodMeetings.length / weeks).toFixed(1);
      avgSub = `Per week (${divisorDays}/${daysInRange}d)`;
    } else if (analyticsPeriod === "quarterly") {
      const months = Math.max(1, divisorDays / 30);
      avgDisplay = (periodMeetings.length / months).toFixed(1);
      avgSub = `Per month (${divisorDays}/${daysInRange}d)`;
    } else if (analyticsPeriod === "yearly") {
      const months = Math.max(1, divisorDays / 30.4);
      avgDisplay = (periodMeetings.length / months).toFixed(1);
      avgSub = `Per month (${divisorDays}/${daysInRange}d)`;
    } else {
      const weeks = Math.max(1, divisorDays / 7);
      avgDisplay = (periodMeetings.length / weeks).toFixed(1);
      avgSub = "Meetings per active week";
    }
    avgEl.textContent = avgDisplay;
    avgSubEl.textContent = avgSub;
  }

  const ratioEl = document.getElementById("ana-ratio-value");
  const ratioSubEl = document.getElementById("ana-ratio-sub");
  if (ratioEl && ratioSubEl) {
    const disciplersCount = allDisciples.filter(d => isDisciplerInvolvement(d.involvement)).length;
    const disciplesOnlyCount = allDisciples.filter(d => {
      const inv = (d.involvement || "Disciple").toLowerCase();
      return inv === "disciple" || inv === "kids disciple";
    }).length;

    if (disciplersCount > 0) {
      const perDiscipler = (disciplesOnlyCount / disciplersCount).toFixed(1);
      ratioEl.textContent = `1 : ${perDiscipler}`;
      ratioSubEl.textContent = `${disciplersCount} Disciplers : ${disciplesOnlyCount} Disciples`;
    } else {
      ratioEl.textContent = `0 : ${disciplesOnlyCount}`;
      ratioSubEl.textContent = `0 Disciplers : ${disciplesOnlyCount} Disciples`;
    }
  }

  const topDiscList = document.getElementById("top-disciplers-list");
  const honDiscWrap = document.getElementById("honorable-disciplers-wrap");
  const honDiscList = document.getElementById("honorable-disciplers-list");

  topDiscList.innerHTML = topDisciplers.length
    ? renderLeaderListHTML(topDisciplers, 0, "discipler")
    : `<p class="px-5 py-6 text-xs text-slate-400">No verified discipler activity in this timeframe.</p>`;

  if (honDiscWrap && honDiscList) {
    if (honorableDisciplers.length > 0) {
      honDiscWrap.classList.remove("hidden");
      honDiscList.innerHTML = renderLeaderListHTML(honorableDisciplers, 10, "discipler");
    } else {
      honDiscWrap.classList.add("hidden");
      honDiscList.innerHTML = "";
    }
  }

  const topMenteeList = document.getElementById("top-disciples-list");
  const honMenteeWrap = document.getElementById("honorable-disciples-wrap");
  const honMenteeList = document.getElementById("honorable-disciples-list");

  topMenteeList.innerHTML = topDisciples.length
    ? renderLeaderListHTML(topDisciples, 0, "disciple")
    : `<p class="px-5 py-6 text-xs text-slate-400">No disciple activity in this timeframe.</p>`;

  if (honMenteeWrap && honMenteeList) {
    if (honorableDisciples.length > 0) {
      honMenteeWrap.classList.remove("hidden");
      honMenteeList.innerHTML = renderLeaderListHTML(honorableDisciples, 10, "disciple");
    } else {
      honMenteeWrap.classList.add("hidden");
      honMenteeList.innerHTML = "";
    }
  }

  renderAnalyticsCharts(snap);
}

function buildTrendBuckets(snap) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = toLocalIsoDate(today);

  if (analyticsPeriod === "all") {
    const labels = [];
    const counts = [];
    const oneOnOneCounts = [];
    const groupCounts = [];
    const mentoringCounts = [];
    const massCounts = [];
    const highlightFlags = [];

    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      labels.push(d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }));
      const bucketMeetings = allSessions.filter(s => (s.date || "").startsWith(ym));
      const f = summarizeMeetingFormats(bucketMeetings);
      counts.push(filterMeetingsByType(bucketMeetings).length);
      oneOnOneCounts.push(f.oneOnOne);
      groupCounts.push(f.group);
      mentoringCounts.push(f.mentoring);
      massCounts.push(f.mass);
      highlightFlags.push(i === 0);
    }
    return {
      labels,
      counts,
      oneOnOneCounts,
      groupCounts,
      mentoringCounts,
      massCounts,
      highlightFlags,
      title: "Discipleship History (Last 12 Months)",
      subtitle: "Cumulative monthly meeting volume across all time"
    };
  }

  if (analyticsPeriod === "weekly") {
    const [y, m, d] = snap.startStr.split("-").map(Number);
    const start = new Date(y, m - 1, d);
    const labels = [];
    const counts = [];
    const oneOnOneCounts = [];
    const groupCounts = [];
    const mentoringCounts = [];
    const massCounts = [];
    const highlightFlags = [];

    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      const iso = toLocalIsoDate(day);
      labels.push(day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
      const bucketMeetings = allSessions.filter(s => s.date === iso);
      const f = summarizeMeetingFormats(bucketMeetings);
      counts.push(filterMeetingsByType(bucketMeetings).length);
      oneOnOneCounts.push(f.oneOnOne);
      groupCounts.push(f.group);
      mentoringCounts.push(f.mentoring);
      massCounts.push(f.mass);
      highlightFlags.push(iso === todayStr);
    }
    return {
      labels,
      counts,
      oneOnOneCounts,
      groupCounts,
      mentoringCounts,
      massCounts,
      highlightFlags,
      title: `Daily Discipleship Breakdown (${snap.label})`,
      subtitle: "Monday through Sunday activity for the selected week"
    };
  }

  if (analyticsPeriod === "monthly") {
    const [y, m] = (selectedMonthValue || todayStr.slice(0, 7)).split("-").map(Number);
    const labels = [];
    const counts = [];
    const oneOnOneCounts = [];
    const groupCounts = [];
    const mentoringCounts = [];
    const massCounts = [];
    const highlightFlags = [];

    for (let offset = -3; offset <= 3; offset++) {
      const d = new Date(y, m - 1 + offset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      labels.push(d.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
      const bucketMeetings = allSessions.filter(s => (s.date || "").startsWith(ym));
      const f = summarizeMeetingFormats(bucketMeetings);
      counts.push(filterMeetingsByType(bucketMeetings).length);
      oneOnOneCounts.push(f.oneOnOne);
      groupCounts.push(f.group);
      mentoringCounts.push(f.mentoring);
      massCounts.push(f.mass);
      highlightFlags.push(offset === 0);
    }
    return {
      labels,
      counts,
      oneOnOneCounts,
      groupCounts,
      mentoringCounts,
      massCounts,
      highlightFlags,
      title: `Discipleship History (${snap.label} Centered)`,
      subtitle: "3 prior months, selected month in gold, and 3 following months"
    };
  }

  if (analyticsPeriod === "quarterly") {
    const [yPart, qPart] = (selectedQuarterKey || `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`).split("-Q");
    const y = Number(yPart) || today.getFullYear();
    const qIdx = (Number(qPart) || 1) - 1;
    const startMonth = qIdx * 3;
    const labels = [];
    const counts = [];
    const oneOnOneCounts = [];
    const groupCounts = [];
    const mentoringCounts = [];
    const massCounts = [];
    const highlightFlags = [];

    for (let mOffset = 0; mOffset < 3; mOffset++) {
      const d = new Date(y, startMonth + mOffset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      labels.push(d.toLocaleDateString("en-US", { month: "long", year: "numeric" }));
      const bucketMeetings = allSessions.filter(s => (s.date || "").startsWith(ym));
      const f = summarizeMeetingFormats(bucketMeetings);
      counts.push(filterMeetingsByType(bucketMeetings).length);
      oneOnOneCounts.push(f.oneOnOne);
      groupCounts.push(f.group);
      mentoringCounts.push(f.mentoring);
      massCounts.push(f.mass);
      highlightFlags.push(ym === todayStr.slice(0, 7));
    }
    return {
      labels,
      counts,
      oneOnOneCounts,
      groupCounts,
      mentoringCounts,
      massCounts,
      highlightFlags,
      title: `${snap.label} — Monthly Progression`,
      subtitle: "Breakdown across the 3 months in the selected quarter"
    };
  }

  const y = Number(selectedYearValue) || today.getFullYear();
  const labels = [];
  const counts = [];
  const oneOnOneCounts = [];
  const groupCounts = [];
  const mentoringCounts = [];
  const massCounts = [];
  const highlightFlags = [];

  for (let m = 0; m < 12; m++) {
    const d = new Date(y, m, 1);
    const ym = `${y}-${String(m + 1).padStart(2, "0")}`;
    labels.push(d.toLocaleDateString("en-US", { month: "short" }));
    const bucketMeetings = allSessions.filter(s => (s.date || "").startsWith(ym));
    const f = summarizeMeetingFormats(bucketMeetings);
    counts.push(filterMeetingsByType(bucketMeetings).length);
    oneOnOneCounts.push(f.oneOnOne);
    groupCounts.push(f.group);
    mentoringCounts.push(f.mentoring);
    massCounts.push(f.mass);
    highlightFlags.push(ym === todayStr.slice(0, 7));
  }
  return {
    labels,
    counts,
    oneOnOneCounts,
    groupCounts,
    mentoringCounts,
    massCounts,
    highlightFlags,
    title: `Year ${y} — Monthly Discipleship Overview`,
    subtitle: "January through December activity for the selected year"
  };
}

function ensureChartFilterControls() {
  const trendCanvas = document.getElementById("meetings-trend-chart");
  if (trendCanvas) {
    const card = trendCanvas.closest(".bg-white") || trendCanvas.parentElement?.parentElement;
    if (card && !card.querySelector("#trend-chart-controls")) {
      const bar = document.createElement("div");
      bar.id = "trend-chart-controls";
      bar.className = "flex flex-wrap items-center justify-between gap-2 mb-3";
      bar.innerHTML = `
        <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
          <button type="button" data-trend-filter="all" class="trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">All</button>
          <button type="button" data-trend-filter="one-on-one" class="trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">1-on-1</button>
          <button type="button" data-trend-filter="group" class="trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Group</button>
          <button type="button" data-trend-filter="mentoring" class="trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Mentoring</button>
          <button type="button" data-trend-filter="mass" class="trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Mass</button>
        </div>
        <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
          <button type="button" data-trend-shape="bar" class="trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">Bar</button>
          <button type="button" data-trend-shape="line" class="trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Line</button>
        </div>
      `;
      const chartWrap = trendCanvas.parentElement;
      card.insertBefore(bar, chartWrap);

      bar.querySelectorAll(".trend-filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          trendTypeFilter = btn.dataset.trendFilter;
          renderAnalyticsCharts(getAnalyticsSnapshot());
        });
      });

      bar.querySelectorAll(".trend-shape-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          trendChartShape = btn.dataset.trendShape;
          renderAnalyticsCharts(getAnalyticsSnapshot());
        });
      });
    }

    document.querySelectorAll(".trend-filter-btn").forEach(btn => {
      const active = btn.dataset.trendFilter === trendTypeFilter;
      btn.className = active
        ? "trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
        : "trend-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
    });

    document.querySelectorAll(".trend-shape-btn").forEach(btn => {
      const active = btn.dataset.trendShape === trendChartShape;
      btn.className = active
        ? "trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
        : "trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
    });
  }

  const donutCanvas = document.getElementById("involvement-donut-chart");
  if (donutCanvas) {
    const card = donutCanvas.closest(".bg-white") || donutCanvas.parentElement?.parentElement;
    if (card && !card.querySelector("#donut-mode-controls")) {
      const bar = document.createElement("div");
      bar.id = "donut-mode-controls";
      bar.className = "flex items-center justify-between gap-2 mb-3";
      bar.innerHTML = `
        <span id="donut-card-caption" class="text-[11px] font-medium text-slate-500">Period Format Split</span>
        <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
          <button type="button" data-donut-mode="format" class="donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">Format Mix</button>
          <button type="button" data-donut-mode="involvement" class="donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Master Roles</button>
        </div>
      `;
      const chartWrap = donutCanvas.parentElement;
      card.insertBefore(bar, chartWrap);

      bar.querySelectorAll(".donut-mode-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          donutChartMode = btn.dataset.donutMode;
          renderAnalyticsCharts(getAnalyticsSnapshot());
        });
      });
    }

    document.querySelectorAll(".donut-mode-btn").forEach(btn => {
      const active = btn.dataset.donutMode === donutChartMode;
      btn.className = active
        ? "donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
        : "donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
    });

    const captionEl = document.getElementById("donut-card-caption");
    if (captionEl) {
      captionEl.textContent = donutChartMode === "format" ? "1-on-1 vs Group vs Mentoring vs Mass" : "Masterlist Roles Breakdown";
    }
  }
}

function renderAnalyticsCharts(snap) {
  if (typeof Chart === "undefined") return;
  ensureChartFilterControls();

  const {
    labels,
    counts,
    oneOnOneCounts,
    groupCounts,
    mentoringCounts,
    massCounts,
    highlightFlags,
    title,
    subtitle
  } = buildTrendBuckets(snap);

  const titleEl = document.getElementById("trend-chart-title");
  const subtitleEl = document.getElementById("trend-chart-subtitle");
  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) subtitleEl.textContent = subtitle;

  const trendCtx = document.getElementById("meetings-trend-chart");
  if (trendCtx) {
    if (trendChart) trendChart.destroy();

    let datasets = [];
    if (trendTypeFilter === "all") {
      if (trendChartShape === "line") {
        datasets = [
          {
            label: "Total Meetings",
            data: counts,
            borderColor: "#0f172a",
            backgroundColor: "rgba(15, 23, 42, 0.12)",
            borderWidth: 2.5,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: highlightFlags.map(h => (h ? "#f59e0b" : "#0f172a"))
          }
        ];
      } else {
        datasets = [
          {
            label: "1-on-1",
            data: oneOnOneCounts,
            backgroundColor: "#0ea5e9",
            borderRadius: 4,
            maxBarThickness: 34
          },
          {
            label: "Group",
            data: groupCounts,
            backgroundColor: "#f59e0b",
            borderRadius: 4,
            maxBarThickness: 34
          },
          {
            label: "Mentoring",
            data: mentoringCounts,
            backgroundColor: "#6366f1",
            borderRadius: 4,
            maxBarThickness: 34
          },
          {
            label: "Mass",
            data: massCounts,
            backgroundColor: "#9333ea",
            borderRadius: 4,
            maxBarThickness: 34
          }
        ];
      }
    } else {
      const seriesStyle = trendTypeFilter === "mass"
        ? { label: "Mass Discipleship", color: "#9333ea", soft: "rgba(147, 51, 234, 0.14)" }
        : (trendTypeFilter === "mentoring"
          ? { label: "Mentoring", color: "#6366f1", soft: "rgba(99, 102, 241, 0.14)" }
          : (trendTypeFilter === "group"
            ? { label: "Group Discipleship", color: "#f59e0b", soft: "rgba(245, 158, 11, 0.16)" }
            : { label: "One-on-One", color: "#0ea5e9", soft: "rgba(14, 165, 233, 0.14)" }));

      datasets = [
        {
          label: seriesStyle.label,
          data: counts,
          backgroundColor: trendChartShape === "line" ? seriesStyle.soft : seriesStyle.color,
          borderColor: seriesStyle.color,
          borderWidth: trendChartShape === "line" ? 2.5 : 0,
          borderRadius: 8,
          maxBarThickness: 36,
          tension: 0.3,
          fill: trendChartShape === "line",
          pointRadius: 4
        }
      ];
    }

    const isStacked = trendTypeFilter === "all" && trendChartShape === "bar";

    trendChart = new Chart(trendCtx, {
      type: trendChartShape,
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: isStacked,
            position: "bottom",
            labels: { boxWidth: 10, padding: 12, font: { size: 11, weight: "600" } }
          }
        },
        scales: {
          x: { stacked: isStacked, grid: { display: false }, ticks: { font: { size: 11 } } },
          y: { stacked: isStacked, beginAtZero: true, ticks: { stepSize: 1, font: { size: 11 } }, grid: { color: "#f1f5f9" } }
        }
      }
    });
  }

  const donutCtx = document.getElementById("involvement-donut-chart");
  if (donutCtx) {
    if (donutChart) donutChart.destroy();

    if (donutChartMode === "format") {
      const f = snap.formatCounts || { oneOnOne: 0, group: 0, mentoring: 0, mass: 0 };
      const hasAny = f.oneOnOne + f.group + f.mentoring + (f.mass || 0) > 0;
      donutChart = new Chart(donutCtx, {
        type: "doughnut",
        data: {
          labels: hasAny
            ? ["One-on-One", "Group Discipleship", "Mentoring", "Mass Discipleship"]
            : ["No Meetings Yet"],
          datasets: [{
            data: hasAny ? [f.oneOnOne, f.group, f.mentoring, f.mass || 0] : [1],
            backgroundColor: hasAny ? ["#0ea5e9", "#f59e0b", "#6366f1", "#9333ea"] : ["#e2e8f0"],
            borderWidth: 2,
            borderColor: "#ffffff"
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "66%",
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 10, padding: 12, font: { size: 11, weight: "600" } } }
          }
        }
      });
    } else {
      const invCounts = {
        "Disciple Making Disciple": 0,
        "Discipler": 0,
        "Disciple": 0,
        "Kids Disciple": 0
      };
      allDisciples.forEach(d => {
        const key = d.involvement || "Disciple";
        invCounts[key] = (invCounts[key] || 0) + 1;
      });

      donutChart = new Chart(donutCtx, {
        type: "doughnut",
        data: {
          labels: Object.keys(invCounts),
          datasets: [{
            data: Object.values(invCounts),
            backgroundColor: ["#0f172a", "#0284c7", "#10b981", "#f59e0b"],
            borderWidth: 2,
            borderColor: "#ffffff"
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "66%",
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 10, padding: 12, font: { size: 11, weight: "600" } } }
          }
        }
      });
    }
  }
}

// ============================================================
// ANALYTICS ROW CLICK -> PERSON OVERVIEW MODAL
// ============================================================
const personOverviewModal = document.getElementById("person-overview-modal");

function getDiscipleRoleHistory(member, fallbackName) {
  const targetVariants = getMemberAliasVariants(member, fallbackName);
  return allSessions
    .filter(s => {
      if (!s.date) return false;
      if (member && (
        s.discipleId === member.id ||
        (Array.isArray(s.mentees) && s.mentees.includes(member.id)) ||
        (Array.isArray(s.attendeeIds) && s.attendeeIds.includes(member.id))
      )) {
        return true;
      }
      if (!member && targetVariants.size > 0) {
        const m = allDisciples.find(d => d.id === s.discipleId);
        const mVariants = getMemberAliasVariants(m);
        return Array.from(targetVariants).some(v => mVariants.has(v));
      }
      return false;
    })
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function getDisciplerRoleHistory(member, fallbackName) {
  const targetVariants = getMemberAliasVariants(member, fallbackName);
  if (targetVariants.size === 0) return [];

  return allSessions
    .filter(s => {
      if (!s.date) return false;
      if (member && s.discipleId === member.id) return false;
      const m = allDisciples.find(d => d.id === s.discipleId);
      const leaderRaw = (s.mentor || s.disciplerName || m?.discipler || "").trim();
      return doesLeaderMatchMember(leaderRaw, member, fallbackName);
    })
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function renderOverviewMeetingCards(meetings, perspective) {
  if (!meetings || meetings.length === 0) {
    return `<p class="text-xs text-slate-400 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3 text-center">No meetings recorded in this role.</p>`;
  }

  return meetings.map(s => {
    const activity = escapeHtml(getSessionActivityLabel(s));
    const dateStr = formatReadableDate(s.date);
    const discipleMember = allDisciples.find(d => d.id === s.discipleId);
    const discipleDisplay = escapeHtml(formatDisplayName(discipleMember).primary);
    const leaderDisplay = escapeHtml(resolveLeaderForSession(s, discipleMember));
    const photos = getPhotosForSession(s);

    const counterpartHtml = perspective === "discipler"
      ? `<p class="text-[11px] text-slate-500 mt-1">Disciple / Mentee: <strong class="text-slate-700">${discipleDisplay}</strong></p>`
      : `<p class="text-[11px] text-slate-500 mt-1">Discipler / Mentor: <strong class="text-slate-700">${leaderDisplay}</strong></p>`;

    return `
      <div class="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            ${getMeetingTypeBadge(s.meetingType)}
            <span class="text-xs font-bold text-slate-900 truncate">${activity}</span>
            ${photos.length > 0 ? `<span class="text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.5 rounded">${photos.length} photo${photos.length > 1 ? "s" : ""}</span>` : ""}
          </div>
          ${counterpartHtml}
        </div>
        <span class="text-xs font-semibold text-slate-500 shrink-0">${dateStr}</span>
      </div>
    `;
  }).join("");
}

function openPersonOverviewModal({ kind, memberId, name }) {
  const { startStr, endStr, label } = getSelectedRangeAndMeetings();
  const member = findMemberByLookup(memberId, name);
  const displayName = member ? formatDisplayName(member).primary : (name || "Unknown");
  const fullName = member ? getFullLegalName(member) : (name || "Unknown");

  document.getElementById("overview-person-name").textContent = displayName;
  const badgeEl = document.getElementById("overview-person-badge");
  badgeEl.textContent = member?.involvement || (kind === "discipler" ? "Discipler" : "Disciple");
  badgeEl.className = "px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300";

  const asDiscipleAll = getDiscipleRoleHistory(member, name);
  const asDisciplerAll = getDisciplerRoleHistory(member, name);

  const combinedMap = new Map();
  [...asDiscipleAll, ...asDisciplerAll].forEach(s => {
    combinedMap.set(s.id || `${s.date}_${s.discipleId}_${s.activity}`, s);
  });
  const combinedAll = Array.from(combinedMap.values());
  const periodMeetings = combinedAll.filter(s => s.date >= startStr && s.date <= endStr);

  document.getElementById("overview-person-meta").textContent = member
    ? `Full Name: ${fullName} · Timeframe: ${label}`
    : `Timeframe: ${label}`;

  document.getElementById("overview-period-meetings").textContent = periodMeetings.length;
  document.getElementById("overview-alltime-meetings").textContent = combinedAll.length;

  const statusTextEl = document.getElementById("overview-status-text");
  if (member) {
    const act = getComputedActivity(member);
    statusTextEl.textContent = act.effectiveStatus;
    statusTextEl.className = `text-sm font-extrabold mt-1.5 ${
      act.effectiveStatus === "Active"
        ? "text-emerald-700"
        : act.effectiveStatus === "Inactive"
          ? "text-amber-700"
          : act.effectiveStatus === "For Evaluation"
            ? "text-rose-700"
            : "text-slate-600"
    }`;
  } else {
    statusTextEl.textContent = "Leader";
    statusTextEl.className = "text-sm font-extrabold text-slate-700 mt-1.5";
  }

  document.getElementById("overview-rel-name").textContent = displayName;
  const assignedDiscipler = member?.discipler ? canonicalizeLeaderName(member.discipler) : "Unassigned";
  document.getElementById("overview-rel-discipler").textContent = assignedDiscipler;

  const activityToDisciplerEl = document.getElementById("overview-rel-activity-to-discipler");
  if (member && assignedDiscipler !== "Unassigned") {
    const act = getComputedActivity(member);
    const lastMeet = getEffectiveLastMeeting(member);
    const lastMeetText = lastMeet ? ` (Last meet: ${formatReadableDate(lastMeet)})` : " (No meetings yet)";
    activityToDisciplerEl.textContent = `${act.effectiveStatus}${lastMeetText}`;
  } else if (member) {
    activityToDisciplerEl.textContent = "No assigned discipler";
  } else {
    activityToDisciplerEl.textContent = "—";
  }

  const handledDisciples = allDisciples.filter(d => {
    if (member && d.id === member.id) return false;
    return doesLeaderMatchMember(d.discipler, member, name);
  });

  const relDisciplesEl = document.getElementById("overview-rel-disciples");
  if (handledDisciples.length > 0) {
    relDisciplesEl.textContent = handledDisciples
      .map(d => formatDisplayName(d).primary)
      .sort((a, b) => a.localeCompare(b))
      .join(", ");
  } else {
    relDisciplesEl.textContent = "None assigned yet";
  }

  document.getElementById("overview-history-as-disciple").innerHTML = renderOverviewMeetingCards(asDiscipleAll, "disciple");
  document.getElementById("overview-history-as-discipler").innerHTML = renderOverviewMeetingCards(asDisciplerAll, "discipler");

  personOverviewModal.classList.remove("hidden");
}

function handleOverviewListClick(e) {
  const btn = e.target.closest("[data-overview-kind]");
  if (!btn) return;
  openPersonOverviewModal({
    kind: btn.dataset.overviewKind,
    memberId: btn.dataset.overviewMemberId,
    name: btn.dataset.overviewName
  });
}

document.getElementById("top-disciplers-list")?.addEventListener("click", handleOverviewListClick);
document.getElementById("honorable-disciplers-list")?.addEventListener("click", handleOverviewListClick);
document.getElementById("top-disciples-list")?.addEventListener("click", handleOverviewListClick);
document.getElementById("honorable-disciples-list")?.addEventListener("click", handleOverviewListClick);
document.getElementById("close-person-overview-btn")?.addEventListener("click", () => {
  personOverviewModal.classList.add("hidden");
});
personOverviewModal?.addEventListener("click", (e) => {
  if (e.target === personOverviewModal) personOverviewModal.classList.add("hidden");
});

// ============================================================
// EXECUTIVE PDF, CSV & JSON ANALYTICS EXPORTS + CLOSING PDFS
// ============================================================
function createPdfLayoutHelpers(docPdf, reportHeaderTitle) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const generatedStamp = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric"
  });

  const drawHeaderBanner = (titleText, subText) => {
    docPdf.setFillColor(15, 23, 42);
    docPdf.rect(0, 0, pageWidth, 30, "F");
    docPdf.setFillColor(245, 158, 11);
    docPdf.rect(0, 30, pageWidth, 1.5, "F");

    docPdf.setTextColor(255, 255, 255);
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(14.5);
    docPdf.text(titleText, marginX, 13.5);

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8.5);
    docPdf.setTextColor(203, 213, 225);
    docPdf.text(subText, marginX, 22);
    return 40;
  };

  const drawSectionHeading = (title, yPos) => {
    let nextY = yPos;
    if (nextY > pageHeight - 36) {
      docPdf.addPage();
      nextY = 20;
    }
    docPdf.setFillColor(245, 158, 11);
    docPdf.rect(marginX, nextY - 3.6, 2.5, 4.8, "F");
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(10.5);
    docPdf.setTextColor(15, 23, 42);
    docPdf.text(title, marginX + 5.5, nextY);
    return nextY + 4.5;
  };

  const drawKpiRow = (cards, yPos) => {
    const gap = 3.5;
    const cardW = (contentWidth - gap * (cards.length - 1)) / cards.length;
    const cardH = 22;

    cards.forEach((card, i) => {
      const x = marginX + i * (cardW + gap);
      docPdf.setFillColor(248, 250, 252);
      docPdf.setDrawColor(226, 232, 240);
      docPdf.roundedRect(x, yPos, cardW, cardH, 2.2, 2.2, "FD");

      docPdf.setFont("helvetica", "bold");
      docPdf.setFontSize(6.8);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(card.label.toUpperCase(), x + 3.2, yPos + 5.8);

      docPdf.setFont("helvetica", "bold");
      docPdf.setFontSize(13);
      docPdf.setTextColor(15, 23, 42);
      docPdf.text(String(card.value), x + 3.2, yPos + 13.5);

      docPdf.setFont("helvetica", "normal");
      docPdf.setFontSize(6.6);
      docPdf.setTextColor(71, 85, 105);
      const subText = docPdf.splitTextToSize(String(card.sub || ""), cardW - 6.4)[0] || "";
      docPdf.text(subText, x + 3.2, yPos + 19);
    });

    return yPos + cardH + 8;
  };

  const renderSnapshotSection = (snapObj, startY, sectionPrefix = "") => {
    let cursorY = startY;
    const fCounts = snapObj.formatCounts || { oneOnOne: 0, group: 0, mentoring: 0, mass: 0 };
    const totalMeetings = snapObj.periodMeetings.length;
    const totalMembers = allDisciples.length;
    const activeMembers = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
    const inactiveMembers = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Inactive").length;
    const evalMembers = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "For Evaluation").length;
    const noDataMembers = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "No Data").length;
    const activePct = totalMembers > 0 ? Math.round((activeMembers / totalMembers) * 100) : 0;

    cursorY = drawSectionHeading(`${sectionPrefix}Executive Summary — ${snapObj.label}`, cursorY);

    cursorY = drawKpiRow([
      {
        label: "Total Members",
        value: totalMembers,
        sub: `${snapObj.uniqueReachedCount} reached in period`
      },
      {
        label: "Period Attendances",
        value: totalMeetings,
        sub: `${snapObj.uniqueSessionsCount} gatherings`
      },
      {
        label: "Active Roster Rate",
        value: `${activePct}%`,
        sub: `${activeMembers} Active · ${inactiveMembers} Inact`
      },
      {
        label: "Reach Retention",
        value: `${snapObj.newReachedCount} / ${snapObj.returningReachedCount}`,
        sub: "New vs Returning"
      }
    ], cursorY);

    cursorY = drawSectionHeading(`${sectionPrefix}Discipleship Format & Roster Distribution`, cursorY);

    const pctStr = (v) => (totalMeetings > 0 ? `${Math.round((v / totalMeetings) * 100)}%` : "0%");
    docPdf.autoTable({
      startY: cursorY,
      head: [["Format Category", "Attendance Logs", "Share", "Roster Status Breakdown", "Count"]],
      body: [
        ["One-on-One Discipleship", String(fCounts.oneOnOne), pctStr(fCounts.oneOnOne), "Active (< 3 mos)", String(activeMembers)],
        ["Group Discipleship", String(fCounts.group), pctStr(fCounts.group), "Inactive (3–11 mos)", String(inactiveMembers)],
        ["Same-Gender Mentoring", String(fCounts.mentoring), pctStr(fCounts.mentoring), "For Evaluation (12+ mos)", String(evalMembers)],
        ["Mass Discipleship", String(fCounts.mass || 0), pctStr(fCounts.mass || 0), "No Data (0 meetings)", String(noDataMembers)]
      ],
      styles: { fontSize: 8.2, cellPadding: 2.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: marginX, right: marginX }
    });
    cursorY = docPdf.lastAutoTable.finalY + 8;

    cursorY = drawSectionHeading(`${sectionPrefix}Most Active Disciplers / Mentors (${snapObj.label})`, cursorY);

    const combinedDisciplers = [...(snapObj.topDisciplers || []), ...(snapObj.honorableDisciplers || [])];
    const disciplerRows = combinedDisciplers.map((d, i) => [
      `#${i + 1}`,
      d.nickname || d.name,
      d.involvement || "Discipler",
      String(d.oneOnOne || 0),
      String(d.group || 0),
      String(d.mentoring || 0),
      String(d.mass || 0),
      String(d.uniqueReachedCount || 0),
      String(d.count)
    ]);

    docPdf.autoTable({
      startY: cursorY,
      head: [["Rank", "Discipler / Mentor", "Role", "1-on-1", "Group", "Mentoring", "Mass", "Reached", "Total"]],
      body: disciplerRows.length ? disciplerRows : [["—", "No verified discipler activity recorded in this period.", "—", "0", "0", "0", "0", "0", "0"]],
      styles: { fontSize: 7.8, cellPadding: 2.5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: marginX, right: marginX }
    });
    cursorY = docPdf.lastAutoTable.finalY + 8;

    cursorY = drawSectionHeading(`${sectionPrefix}Most Active Disciples / Mentees (${snapObj.label})`, cursorY);

    const combinedDisciples = [...(snapObj.topDisciples || []), ...(snapObj.honorableDisciples || [])];
    const discipleRows = combinedDisciples.map((d, i) => [
      `#${i + 1}`,
      d.nickname || d.name,
      d.discipler || "Unassigned",
      String(d.oneOnOne || 0),
      String(d.group || 0),
      String(d.mentoring || 0),
      String(d.mass || 0),
      String(d.count)
    ]);

    docPdf.autoTable({
      startY: cursorY,
      head: [["Rank", "Disciple / Mentee", "Assigned Discipler", "1-on-1", "Group", "Mentoring", "Mass", "Total"]],
      body: discipleRows.length ? discipleRows : [["—", "No disciple activity recorded in this period.", "—", "0", "0", "0", "0", "0"]],
      styles: { fontSize: 7.8, cellPadding: 2.5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: marginX, right: marginX }
    });
    cursorY = docPdf.lastAutoTable.finalY + 8;

    cursorY = drawSectionHeading(`${sectionPrefix}Discipleship Meeting Log (${snapObj.label})`, cursorY);

    const sessionRows = [...snapObj.periodMeetings]
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .map(s => {
        const member = allDisciples.find(d => d.id === s.discipleId);
        const typeLabel = s.meetingType === "mass"
          ? "Mass"
          : (s.meetingType === "mentoring" ? "Mentoring" : (s.meetingType === "group" ? "Group" : "1-on-1"));
        return [
          formatReadableDate(s.date),
          typeLabel,
          getNicknameOnlyName(member, "Unknown"),
          resolveLeaderForSession(s, member),
          getSessionActivityLabel(s)
        ];
      });

    docPdf.autoTable({
      startY: cursorY,
      head: [["Date", "Format", "Disciple / Mentee", "Discipler / Mentor", "Activity / Topic"]],
      body: sessionRows.length ? sessionRows : [["—", "—", "No meetings logged during this period.", "—", "—"]],
      styles: { fontSize: 7.6, cellPadding: 2.3, textColor: [30, 41, 59] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: marginX, right: marginX }
    });

    return docPdf.lastAutoTable.finalY + 10;
  };

  const applyPageFooters = () => {
    const totalPages = docPdf.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      docPdf.setPage(p);
      docPdf.setDrawColor(226, 232, 240);
      docPdf.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11);
      docPdf.setFont("helvetica", "normal");
      docPdf.setFontSize(7.2);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(`CBC Family Cavite — ${reportHeaderTitle} · Generated ${generatedStamp}`, marginX, pageHeight - 6.5);
      docPdf.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 6.5, { align: "right" });
    }
  };

  return { marginX, drawHeaderBanner, drawSectionHeading, renderSnapshotSection, applyPageFooters };
}

function generateClosingPdfReport(reportKind) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    return showDialog("PDF library is still loading. Please try again in a moment.", "Library Loading");
  }

  populatePeriodPickers();
  const now = new Date();
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  if (reportKind === "month-end") {
    const ym = selectedMonthValue || toLocalIsoDate(now).slice(0, 7);
    const rangeInfo = getRangeForSpec("monthly", ym);
    const snap = buildSnapshotFromRange(rangeInfo, "monthly");
    const helpers = createPdfLayoutHelpers(docPdf, `Month-End Closing Report (${snap.label})`);
    let cursorY = helpers.drawHeaderBanner(
      "CBC Family Cavite — Month-End Closing Report",
      `Period: ${snap.label} (${snap.startStr} to ${snap.endStr}) · Official Ministry Record`
    );
    helpers.renderSnapshotSection(snap, cursorY);
    helpers.applyPageFooters();
    docPdf.save(`CBC_Cavite_Month_End_Report_${ym}.pdf`);
    return;
  }

  if (reportKind === "quarter-end") {
    const qKey = selectedQuarterKey || `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
    const [yPart, qPart] = qKey.split("-Q");
    const yearNum = Number(yPart) || now.getFullYear();
    const qNum = Math.max(1, Math.min(4, Number(qPart) || 1));
    const qRange = getRangeForSpec("quarterly", qKey);
    const qSnap = buildSnapshotFromRange(qRange, "quarterly");

    const helpers = createPdfLayoutHelpers(docPdf, `Quarter-End Closing Report (${qSnap.label})`);
    let cursorY = helpers.drawHeaderBanner(
      "CBC Family Cavite — Quarter-End Closing Report",
      `Period: ${qSnap.label} (${qSnap.startStr} to ${qSnap.endStr}) · Includes Monthly Breakdown`
    );

    cursorY = helpers.renderSnapshotSection(qSnap, cursorY, "Quarter Overview · ");

    docPdf.addPage();
    cursorY = helpers.drawHeaderBanner(
      `CBC Family Cavite — ${qSnap.label} Monthly Reports`,
      `Month-by-Month Breakdown for ${qSnap.label}`
    );

    const startMonthIdx = (qNum - 1) * 3;
    const monthSummaryRows = [];
    for (let mOffset = 0; mOffset < 3; mOffset++) {
      const mDate = new Date(yearNum, startMonthIdx + mOffset, 1);
      const ym = `${mDate.getFullYear()}-${String(mDate.getMonth() + 1).padStart(2, "0")}`;
      const mSnap = buildSnapshotFromRange(getRangeForSpec("monthly", ym), "monthly");
      monthSummaryRows.push([
        mSnap.label,
        String(mSnap.uniqueSessionsCount),
        String(mSnap.formatCounts.oneOnOne),
        String(mSnap.formatCounts.group),
        String(mSnap.formatCounts.mentoring),
        String(mSnap.formatCounts.mass || 0),
        String(mSnap.uniqueReachedCount),
        String(mSnap.periodMeetings.length)
      ]);
    }

    cursorY = helpers.drawSectionHeading(`${qSnap.label} — Month-by-Month Comparison`, cursorY);
    docPdf.autoTable({
      startY: cursorY,
      head: [["Month", "Gatherings", "1-on-1", "Group", "Mentoring", "Mass", "Unique Reached", "Total Attendances"]],
      body: monthSummaryRows,
      styles: { fontSize: 8.2, cellPadding: 2.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: helpers.marginX, right: helpers.marginX }
    });
    cursorY = docPdf.lastAutoTable.finalY + 8;

    for (let mOffset = 0; mOffset < 3; mOffset++) {
      const mDate = new Date(yearNum, startMonthIdx + mOffset, 1);
      const ym = `${mDate.getFullYear()}-${String(mDate.getMonth() + 1).padStart(2, "0")}`;
      const mSnap = buildSnapshotFromRange(getRangeForSpec("monthly", ym), "monthly");
      docPdf.addPage();
      const mHeaderY = helpers.drawHeaderBanner(
        `CBC Family Cavite — Monthly Report: ${mSnap.label}`,
        `Part of ${qSnap.label} Closing Package (${mSnap.startStr} to ${mSnap.endStr})`
      );
      helpers.renderSnapshotSection(mSnap, mHeaderY);
    }

    helpers.applyPageFooters();
    docPdf.save(`CBC_Cavite_Quarter_End_Report_${qKey}.pdf`);
    return;
  }

  // YEAR-END CLOSING REPORT (Includes Annual Summary + All 4 Quarters + All 12 Months)
  const yearNum = Number(selectedYearValue) || now.getFullYear();
  const yRange = getRangeForSpec("yearly", String(yearNum));
  const ySnap = buildSnapshotFromRange(yRange, "yearly");

  const helpers = createPdfLayoutHelpers(docPdf, `Year-End Closing Report (${yearNum})`);
  let cursorY = helpers.drawHeaderBanner(
    `CBC Family Cavite — ${yearNum} Year-End Closing Report`,
    `Full Annual Summary + Quarter-by-Quarter & Month-by-Month Reports (${yearNum}-01-01 to ${yearNum}-12-31)`
  );

  cursorY = helpers.renderSnapshotSection(ySnap, cursorY, "Annual Overview · ");

  // Quarterly Rollup Table
  docPdf.addPage();
  cursorY = helpers.drawHeaderBanner(
    `CBC Family Cavite — ${yearNum} Quarter-by-Quarter Summary`,
    `Comparison of Q1, Q2, Q3, and Q4 for Year ${yearNum}`
  );

  const quarterSnaps = [];
  const quarterSummaryRows = [];
  for (let q = 1; q <= 4; q++) {
    const qKey = `${yearNum}-Q${q}`;
    const qSnap = buildSnapshotFromRange(getRangeForSpec("quarterly", qKey), "quarterly");
    quarterSnaps.push(qSnap);
    quarterSummaryRows.push([
      qSnap.label,
      String(qSnap.uniqueSessionsCount),
      String(qSnap.formatCounts.oneOnOne),
      String(qSnap.formatCounts.group),
      String(qSnap.formatCounts.mentoring),
      String(qSnap.formatCounts.mass || 0),
      String(qSnap.uniqueReachedCount),
      String(qSnap.periodMeetings.length)
    ]);
  }

  cursorY = helpers.drawSectionHeading(`Year ${yearNum} — Quarterly Performance Matrix`, cursorY);
  docPdf.autoTable({
    startY: cursorY,
    head: [["Quarter", "Gatherings", "1-on-1", "Group", "Mentoring", "Mass", "Unique Reached", "Total Attendances"]],
    body: quarterSummaryRows,
    styles: { fontSize: 8.2, cellPadding: 2.8, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: helpers.marginX, right: helpers.marginX }
  });
  cursorY = docPdf.lastAutoTable.finalY + 8;

  // Monthly Rollup Table for all 12 Months
  const monthSnaps = [];
  const monthSummaryRows = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${yearNum}-${String(m).padStart(2, "0")}`;
    const mSnap = buildSnapshotFromRange(getRangeForSpec("monthly", ym), "monthly");
    monthSnaps.push(mSnap);
    monthSummaryRows.push([
      mSnap.label,
      String(mSnap.uniqueSessionsCount),
      String(mSnap.formatCounts.oneOnOne),
      String(mSnap.formatCounts.group),
      String(mSnap.formatCounts.mentoring),
      String(mSnap.formatCounts.mass || 0),
      String(mSnap.uniqueReachedCount),
      String(mSnap.periodMeetings.length)
    ]);
  }

  cursorY = helpers.drawSectionHeading(`Year ${yearNum} — Month-by-Month Performance Matrix`, cursorY);
  docPdf.autoTable({
    startY: cursorY,
    head: [["Month", "Gatherings", "1-on-1", "Group", "Mentoring", "Mass", "Unique Reached", "Total Attendances"]],
    body: monthSummaryRows,
    styles: { fontSize: 7.8, cellPadding: 2.4, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: helpers.marginX, right: helpers.marginX }
  });

  // Detailed Quarter Reports (Q1 - Q4)
  quarterSnaps.forEach(qSnap => {
    docPdf.addPage();
    const qHeaderY = helpers.drawHeaderBanner(
      `CBC Family Cavite — Quarterly Report: ${qSnap.label}`,
      `Year ${yearNum} Year-End Package (${qSnap.startStr} to ${qSnap.endStr})`
    );
    helpers.renderSnapshotSection(qSnap, qHeaderY);
  });

  // Detailed Monthly Reports (January - December)
  monthSnaps.forEach(mSnap => {
    docPdf.addPage();
    const mHeaderY = helpers.drawHeaderBanner(
      `CBC Family Cavite — Monthly Report: ${mSnap.label}`,
      `Year ${yearNum} Year-End Package (${mSnap.startStr} to ${mSnap.endStr})`
    );
    helpers.renderSnapshotSection(mSnap, mHeaderY);
  });

  helpers.applyPageFooters();
  docPdf.save(`CBC_Cavite_Year_End_Full_Report_${yearNum}.pdf`);
}

document.getElementById("export-analytics-pdf").addEventListener("click", () => {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    return showDialog("PDF library is still loading. Please try again in a moment.", "Library Loading");
  }

  const snap = getAnalyticsSnapshot();
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const helpers = createPdfLayoutHelpers(docPdf, `Discipleship Analytics (${snap.label})`);

  const cursorY = helpers.drawHeaderBanner(
    "CBC Family Cavite — Discipleship Analytics Report",
    `Period: ${snap.label} · ${snap.paceLabel}`
  );
  helpers.renderSnapshotSection(snap, cursorY);
  helpers.applyPageFooters();
  docPdf.save(`CBC_Cavite_Discipleship_Report_${snap.label.replace(/[^a-zA-Z0-9]+/g, "_")}.pdf`);
});

document.getElementById("export-analytics-csv").addEventListener("click", () => {
  const { label, periodMeetings } = getAnalyticsSnapshot();
  const rows = [
    ["Report Period", label],
    ["Date", "Format", "Disciple Nickname", "Disciple Full Name", "Discipler / Mentor", "Activity / Topic", "Photos Count"],
    ...periodMeetings.map(s => {
      const m = allDisciples.find(d => d.id === s.discipleId);
      const typeLabel = s.meetingType === "mass"
        ? "Mass"
        : (s.meetingType === "mentoring" ? "Mentoring" : (s.meetingType === "group" ? "Group" : "1-on-1"));
      return [
        s.date,
        typeLabel,
        getNicknameOnlyName(m, "Unknown"),
        getFullLegalName(m),
        resolveLeaderForSession(s, m),
        getSessionActivityLabel(s),
        getPhotosForSession(s).length
      ];
    })
  ];
  const csvContent = "data:text/csv;charset=utf-8," + rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.setAttribute("href", encodeURI(csvContent));
  link.setAttribute("download", `CBC_Cavite_Discipleship_${label.replace(/[^a-zA-Z0-9]+/g, "_")}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

document.getElementById("export-analytics-json").addEventListener("click", () => {
  const snap = getAnalyticsSnapshot();
  const payload = {
    church: "CBC Family Cavite",
    generatedAt: new Date().toISOString(),
    period: snap.label,
    summary: {
      totalMembers: allDisciples.length,
      periodMeetingsCount: snap.periodMeetings.length,
      uniqueGatheringsCount: snap.uniqueSessionsCount,
      uniqueReachedCount: snap.uniqueReachedCount,
      newReachedCount: snap.newReachedCount,
      returningReachedCount: snap.returningReachedCount,
      formatBreakdown: snap.formatCounts,
      topDisciplers: snap.topDisciplers,
      honorableDisciplers: snap.honorableDisciplers,
      topDisciples: snap.topDisciples,
      honorableDisciples: snap.honorableDisciples
    },
    meetings: snap.periodMeetings
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `CBC_Cavite_Discipleship_${snap.label.replace(/[^a-zA-Z0-9]+/g, "_")}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

// ============================================================
// 3. MASTER LIST VIEW
// ============================================================
const mlSearchInput = document.getElementById("ml-search-input");
const mlFilterInvolvement = document.getElementById("ml-filter-involvement");
const mlFilterActivity = document.getElementById("ml-filter-activity");
const mlViewTableBtn = document.getElementById("ml-view-table");
const mlViewCardsBtn = document.getElementById("ml-view-cards");

mlSearchInput.addEventListener("input", renderMasterList);
mlFilterInvolvement.addEventListener("change", renderMasterList);
mlFilterActivity.addEventListener("change", renderMasterList);

mlViewTableBtn.addEventListener("click", () => {
  masterListViewMode = "table";
  mlViewTableBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  mlViewCardsBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
  renderMasterList();
});

mlViewCardsBtn.addEventListener("click", () => {
  masterListViewMode = "cards";
  mlViewCardsBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  mlViewTableBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
  renderMasterList();
});

function getFilteredMasterList() {
  const q = mlSearchInput.value.trim().toLowerCase();
  const invFilter = mlFilterInvolvement.value;
  const actFilter = mlFilterActivity.value;

  return allDisciples.filter(d => {
    const { first, last, nick } = getParsedNames(d);
    const matchesSearch = !q ||
      first.toLowerCase().includes(q) ||
      last.toLowerCase().includes(q) ||
      nick.toLowerCase().includes(q) ||
      (d.discipler || "").toLowerCase().includes(q) ||
      (d.gender || "").toLowerCase().includes(q);

    const inv = d.involvement || "Disciple";
    const matchesInv = invFilter === "ALL" || inv === invFilter;

    const { effectiveStatus } = getComputedActivity(d);
    const matchesAct = actFilter === "ALL" || effectiveStatus === actFilter;

    return matchesSearch && matchesInv && matchesAct;
  });
}

function getInvolvementPillClass(inv) {
  if (inv === "Disciple Making Disciple") return "bg-slate-900 text-amber-300";
  if (inv === "Discipler") return "bg-sky-50 text-sky-700 border border-sky-200";
  if (inv === "Kids Disciple") return "bg-amber-50 text-amber-800 border border-amber-200";
  return "bg-slate-100 text-slate-700";
}

function renderMasterList() {
  enhanceMasterListSectionContrast();

  const filtered = getFilteredMasterList();
  const tableContainer = document.getElementById("ml-table-container");
  const cardsContainer = document.getElementById("ml-cards-container");
  const tbody = document.getElementById("ml-table-body");

  if (masterListViewMode === "table") {
    tableContainer.classList.remove("hidden");
    cardsContainer.classList.add("hidden");

    const tableEl = tableContainer.querySelector("table");
    const theadRow = tableEl?.querySelector("thead tr");
    if (theadRow && !theadRow.querySelector("th[data-col='gender']")) {
      const ths = theadRow.querySelectorAll("th");
      const genderTh = document.createElement("th");
      genderTh.dataset.col = "gender";
      genderTh.className = "p-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500";
      genderTh.textContent = "Gender";
      if (ths.length >= 3) {
        ths[2].insertAdjacentElement("afterend", genderTh);
      } else {
        theadRow.appendChild(genderTh);
      }
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-xs text-slate-400">No members match the selected filters.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const { primary, secondary } = formatDisplayName(d);
      const inv = d.involvement || "Disciple";
      const act = getComputedActivity(d);
      const lastMeet = getEffectiveLastMeeting(d);
      const timeSince = getTimeSinceLastMeet(lastMeet);
      const safeId = escapeHtml(d.id);

      return `
        <tr data-open-id="${safeId}" class="ml-table-row cursor-pointer">
          <td class="p-3.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <p class="font-semibold text-slate-900">${escapeHtml(primary)}</p>
              ${renderVerifiedBadge(inv, "sm", false)}
            </div>
            ${secondary ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(secondary)}</p>` : ""}
          </td>
          <td class="p-3.5 text-slate-700 font-medium">${escapeHtml(d.discipler || "Unassigned")}</td>
          <td class="p-3.5"><span class="px-2.5 py-1 rounded-md text-xs font-semibold ${getInvolvementPillClass(inv)}">${escapeHtml(inv)}</span></td>
          <td class="p-3.5">${renderGenderBadge(d.gender, true)}</td>
          <td class="p-3.5">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${act.badgeClass}">${act.effectiveStatus}</span>
          </td>
          <td class="p-3.5 text-xs font-medium text-slate-700">${formatReadableDate(lastMeet)}</td>
          <td class="p-3.5 text-xs text-slate-500">${timeSince.text}</td>
        </tr>
      `;
    }).join("");
  } else {
    tableContainer.classList.add("hidden");
    cardsContainer.classList.remove("hidden");

    if (filtered.length === 0) {
      cardsContainer.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No members match the selected filters.</div>`;
      return;
    }

    cardsContainer.innerHTML = filtered.map(d => {
      const { primary, secondary } = formatDisplayName(d);
      const inv = d.involvement || "Disciple";
      const act = getComputedActivity(d);
      const lastMeet = getEffectiveLastMeeting(d);
      const timeSince = getTimeSinceLastMeet(lastMeet);
      const safeId = escapeHtml(d.id);
      const memberSessions = getDiscipleMeetings(d.id);

      return `
        <div data-open-id="${safeId}" class="notion-card bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 cursor-pointer">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h4 class="font-bold text-sm text-slate-900 leading-snug truncate">${escapeHtml(primary)}</h4>
                  ${renderVerifiedBadge(inv, "sm", false)}
                </div>
                ${secondary ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(secondary)}</p>` : ""}
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${act.cardBadgeClass}">${act.effectiveStatus}</span>
            </div>

            <div class="mt-3 pt-2.5 border-t border-slate-100 space-y-1 text-xs text-slate-600">
              <p><span class="text-slate-400">Discipler:</span> <strong class="font-semibold text-slate-800">${escapeHtml(d.discipler || "Unassigned")}</strong></p>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded text-[11px] font-semibold ${getInvolvementPillClass(inv)}">${escapeHtml(inv)}</span>
                ${renderGenderBadge(d.gender, true)}
              </div>
              <p><span class="text-slate-400">Recent Meet:</span> ${formatReadableDate(lastMeet)}</p>
              <p><span class="text-slate-400">Since Last Meet:</span> <span class="font-medium text-slate-700">${timeSince.text}</span></p>
            </div>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
            <span>${memberSessions.length} logged ${memberSessions.length === 1 ? "meeting" : "meetings"}</span>
            <span class="font-semibold text-amber-600">View profile &rarr;</span>
          </div>
        </div>
      `;
    }).join("");
  }
}

document.getElementById("ml-table-body").addEventListener("click", (e) => {
  const openTarget = e.target.closest("[data-open-id]");
  if (openTarget) openMemberProfileModal(openTarget.dataset.openId);
});

document.getElementById("ml-cards-container").addEventListener("click", (e) => {
  const openTarget = e.target.closest("[data-open-id]");
  if (openTarget) openMemberProfileModal(openTarget.dataset.openId);
});

document.getElementById("member-add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const firstName = document.getElementById("add-firstName").value.trim();
  const lastName = document.getElementById("add-lastName").value.trim();
  const nickname = document.getElementById("add-nickname").value.trim();
  const rawDiscipler = document.getElementById("add-discipler").value.trim();
  const discipler = rawDiscipler && rawDiscipler !== "Unassigned"
    ? canonicalizeLeaderName(rawDiscipler)
    : "Unassigned";
  const involvement = document.getElementById("add-involvement").value;
  const gender = normalizeGenderValue(document.getElementById("add-gender")?.value);

  if (!firstName || !lastName) return;
  if (!gender) return showDialog("Please select Male or Female.", "Gender Required");

  if (discipler !== "Unassigned") {
    await saveDisciplerNameToDatabase(discipler);
  }

  await addDoc(collection(db, "disciples"), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname,
    discipler,
    involvement,
    gender,
    createdAt: serverTimestamp()
  });

  e.target.reset();
  refreshAllDisciplerDropdowns("Unassigned");
});

// ============================================================
// INSTAGRAM-STYLE MEMBER PROFILE MODAL (NO @USERNAME, PHOTOS-ONLY GRID)
// ============================================================
const profileModal = document.getElementById("member-profile-modal");
let activeProfileMemberId = null;

function openMemberProfileModal(memberId) {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;

  activeProfileMemberId = memberId;
  const { first, last, nick } = getParsedNames(member);
  const fullLegalName = `${first} ${last}`.trim() || member.fullName || "Member";
  const inv = member.involvement || "Disciple";
  const act = getComputedActivity(member);
  const lastMeet = getEffectiveLastMeeting(member);
  const timeSince = getTimeSinceLastMeet(lastMeet);

  const initials = `${first.charAt(0) || ""}${last.charAt(0) || ""}`.toUpperCase() || "M";
  const memberMeetings = getDiscipleMeetings(memberId)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const photoItems = [];
  memberMeetings.forEach(s => {
    const photos = getPhotosForSession(s);
    photos.forEach(p => {
      photoItems.push({
        id: p.id,
        name: p.name || "Meetup Photo",
        webViewLink: p.webViewLink || `https://drive.google.com/file/d/${p.id}/view`,
        date: s.date,
        activity: getSessionActivityLabel(s)
      });
    });
  });

  // Top Header: Verified badge only (No @username/handle)
  const verifiedSlot = document.getElementById("ig-verified-badge-slot");
  if (verifiedSlot) {
    verifiedSlot.innerHTML = renderVerifiedBadge(inv, "md", true);
  }

  document.getElementById("ig-avatar-initials").textContent = initials;
  document.getElementById("ig-stat-meetings").textContent = memberMeetings.length;
  document.getElementById("ig-stat-photos").textContent = photoItems.length;
  document.getElementById("ig-stat-discipler").textContent = member.discipler || "Unassigned";

  document.getElementById("ig-fullname").textContent = fullLegalName;

  const nickPill = document.getElementById("ig-nickname-pill");
  if (nick) {
    nickPill.textContent = nick;
    nickPill.classList.remove("hidden");
  } else {
    nickPill.classList.add("hidden");
  }

  const roleBadge = document.getElementById("ig-role-badge");
  roleBadge.textContent = inv;
  roleBadge.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getInvolvementPillClass(inv)}`;

  const genderBadgeSlot = document.getElementById("ig-gender-badge");
  if (genderBadgeSlot) {
    genderBadgeSlot.innerHTML = renderGenderBadge(member.gender, true);
  }

  const statusBadge = document.getElementById("ig-status-badge");
  statusBadge.textContent = act.effectiveStatus;
  statusBadge.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${act.badgeClass}`;

  document.getElementById("ig-last-meet").textContent = formatReadableDate(lastMeet);
  document.getElementById("ig-time-since").textContent = timeSince.text;

  // Render 3-Column IG Square Photo Grid ONLY (Hover displays Activity & Date centered)
  const photoGrid = document.getElementById("ig-photo-grid");
  if (photoItems.length === 0) {
    photoGrid.innerHTML = `
      <div class="col-span-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-10 px-4 text-center">
        <p class="text-xs font-semibold text-slate-600">No photos shared yet</p>
        <p class="text-[11px] text-slate-400 mt-1">Photos uploaded to this disciple's meetings will appear in this 3-column grid.</p>
      </div>
    `;
  } else {
    photoGrid.innerHTML = photoItems.map(p => {
      const thumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.id)}&sz=w600`;
      const fullUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.id)}&sz=w2000`;
      const safeActivity = escapeHtml(p.activity);
      const safeDate = escapeHtml(formatReadableDate(p.date));
      const fullCaption = escapeHtml(`${p.activity} — ${formatReadableDate(p.date)}`);

      return `
        <button
          type="button"
          data-ig-photo-src="${fullUrl}"
          data-ig-photo-caption="${fullCaption}"
          data-ig-photo-link="${escapeHtml(p.webViewLink)}"
          class="ig-grid-item group relative block w-full focus:outline-none cursor-pointer"
        >
          <img
            src="${thumbUrl}"
            alt="${fullCaption}"
            loading="lazy"
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div class="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center p-2.5 text-center text-white">
            <span class="text-xs font-extrabold leading-snug line-clamp-2 drop-shadow-xs">${safeActivity}</span>
            <span class="text-[10px] font-medium text-amber-200 mt-1">${safeDate}</span>
          </div>
        </button>
      `;
    }).join("");
  }

  profileModal.classList.remove("hidden");
}

function closeMemberProfileModal() {
  profileModal.classList.add("hidden");
  activeProfileMemberId = null;
}

document.getElementById("close-profile-modal-btn").addEventListener("click", closeMemberProfileModal);
profileModal.addEventListener("click", (e) => {
  if (e.target === profileModal) closeMemberProfileModal();
});

document.getElementById("ig-edit-member-btn").addEventListener("click", () => {
  if (!activeProfileMemberId) return;
  const targetId = activeProfileMemberId;
  closeMemberProfileModal();
  openMemberEditModal(targetId);
});

document.getElementById("ig-delete-member-btn").addEventListener("click", async () => {
  if (!activeProfileMemberId) return;
  const targetId = activeProfileMemberId;
  const member = allDisciples.find(d => d.id === targetId);
  const label = member ? formatDisplayName(member).primary : "this member";

  const confirmed = await showConfirm(
    `Are you sure you want to delete "${label}" from the master list?`,
    "Delete Member",
    "Delete",
    "danger"
  );
  if (confirmed) {
    await deleteDoc(doc(db, "disciples", targetId));
    closeMemberProfileModal();
  }
});

document.getElementById("ig-photo-grid").addEventListener("click", (e) => {
  const tile = e.target.closest("[data-ig-photo-src]");
  if (!tile) return;
  openPhotoLightbox({
    src: tile.dataset.igPhotoSrc,
    caption: tile.dataset.igPhotoCaption,
    driveUrl: tile.dataset.igPhotoLink
  });
});

// ============================================================
// MEMBER DETAIL & EDIT DRAWER
// ============================================================
const memberModal = document.getElementById("member-edit-modal");

function refreshMemberDrawerActivityPreview() {
  const id = document.getElementById("edit-member-id").value;
  const member = allDisciples.find(d => d.id === id);
  if (!member) return;

  const recentDate = getEffectiveLastMeeting(member);
  const act = getComputedActivity(member);
  const timeSince = getTimeSinceLastMeet(recentDate);

  document.getElementById("edit-recentMeeting-display").textContent = formatReadableDate(recentDate);
  document.getElementById("edit-daysSince-display").textContent = recentDate ? `(${timeSince.text})` : "(No meetings on calendar)";

  const badge = document.getElementById("edit-status-badge");
  badge.textContent = act.effectiveStatus;
  badge.className = `px-3 py-1 rounded-full text-xs font-semibold ${act.badgeClass}`;
  document.getElementById("edit-status-reason").textContent = act.reason;
}

function renderMemberSessionsList(memberId) {
  const listEl = document.getElementById("edit-sessions-list");
  const countEl = document.getElementById("edit-sessions-count");
  const memberSessions = getDiscipleMeetings(memberId)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  countEl.textContent = `${memberSessions.length} ${memberSessions.length === 1 ? "meeting" : "meetings"}`;

  if (memberSessions.length === 0) {
    listEl.innerHTML = `<p class="text-xs text-slate-400 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-4 text-center">No logged meetings for this member yet.</p>`;
    return;
  }

  listEl.innerHTML = memberSessions.map(s => {
    const photos = getPhotosForSession(s);
    const thumbsHtml = photos.length > 0
      ? `<div class="mt-2.5 flex flex-wrap gap-2">${photos.map(p => {
          const thumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.id)}&sz=w300`;
          const fullUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.id)}&sz=w2000`;
          const webLink = escapeHtml(p.webViewLink || `https://drive.google.com/file/d/${p.id}/view`);
          const caption = escapeHtml(`${getSessionActivityLabel(s)} — ${formatReadableDate(s.date)}`);
          return `
            <button type="button" data-lightbox-src="${fullUrl}" data-lightbox-caption="${caption}" data-lightbox-link="${webLink}" class="group relative w-14 h-14 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer">
              <img src="${thumbUrl}" alt="${caption}" class="w-full h-full object-cover group-hover:scale-105 transition-transform" />
            </button>
          `;
        }).join("")}</div>`
      : "";

    const batchNotice = isBatchMeetingType(s.meetingType)
      ? `<span class="text-[10px] font-medium text-slate-400 ml-1">(Synced batch)</span>`
      : "";

    return `
      <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${getMeetingTypeBadge(s.meetingType)}
              <span class="text-xs font-bold text-slate-900">${escapeHtml(getSessionActivityLabel(s))}</span>
              <span class="text-xs text-slate-500">· ${formatReadableDate(s.date)}</span>
              ${batchNotice}
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-edit-session-id="${escapeHtml(s.id)}" class="text-[11px] font-semibold text-amber-600 hover:text-amber-700 cursor-pointer">Edit</button>
            <button type="button" data-del-session-id="${escapeHtml(s.id)}" class="text-[11px] font-semibold text-rose-500 hover:text-rose-700 cursor-pointer">Delete</button>
          </div>
        </div>
        ${thumbsHtml}
      </div>
    `;
  }).join("");
}

function openMemberEditModal(memberId) {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;

  const { first, last, nick } = getParsedNames(member);
  document.getElementById("edit-member-id").value = member.id;
  document.getElementById("edit-firstName").value = first;
  document.getElementById("edit-lastName").value = last;
  document.getElementById("edit-nickname").value = nick;
  const disciplerVal = member.discipler ? canonicalizeLeaderName(member.discipler) : "Unassigned";
  document.getElementById("edit-discipler").value = disciplerVal;
  refreshAllDisciplerDropdowns(disciplerVal);
  document.getElementById("edit-involvement").value = member.involvement || "Disciple";
  const editGenderEl = document.getElementById("edit-gender");
  if (editGenderEl) editGenderEl.value = normalizeGenderValue(member.gender);

  const initials = `${first.charAt(0) || ""}${last.charAt(0) || ""}`.toUpperCase() || "M";
  document.getElementById("edit-avatar-initials").textContent = initials;
  document.getElementById("edit-card-header-title").textContent = formatDisplayName(member).primary;

  refreshMemberDrawerActivityPreview();
  renderMemberSessionsList(member.id);
  memberModal.classList.remove("hidden");
}

function closeMemberEditModal() {
  memberModal.classList.add("hidden");
}

document.getElementById("close-member-modal-btn").addEventListener("click", closeMemberEditModal);
document.getElementById("cancel-member-modal-btn").addEventListener("click", closeMemberEditModal);
memberModal.addEventListener("click", (e) => {
  if (e.target === memberModal) closeMemberEditModal();
});

document.getElementById("edit-log-calendar-btn").addEventListener("click", () => {
  const memberId = document.getElementById("edit-member-id").value;
  closeMemberEditModal();
  switchTab("calendar");
  openEventModalForCreate(toLocalIsoDate(new Date()), memberId);
});

document.getElementById("edit-sessions-list").addEventListener("click", async (e) => {
  const photoBtn = e.target.closest("[data-lightbox-src]");
  if (photoBtn) {
    openPhotoLightbox({
      src: photoBtn.dataset.lightboxSrc,
      caption: photoBtn.dataset.lightboxCaption,
      driveUrl: photoBtn.dataset.lightboxLink
    });
    return;
  }

  const editBtn = e.target.closest("[data-edit-session-id]");
  if (editBtn) {
    const session = allSessions.find(s => s.id === editBtn.dataset.editSessionId);
    if (session) {
      closeMemberEditModal();
      switchTab("calendar");
      openEventModalForEdit(session);
    }
    return;
  }

  const delBtn = e.target.closest("[data-del-session-id]");
  if (!delBtn) return;

  const session = allSessions.find(s => s.id === delBtn.dataset.delSessionId);
  if (!session) return;

  if (isBatchMeetingType(session.meetingType)) {
    const batchKey = getGroupBatchKey(session);
    const matchingDocs = allSessions.filter(s => s.meetingType === session.meetingType && getGroupBatchKey(s) === batchKey);
    const batchNoun = session.meetingType === "mass" ? "Mass Discipleship" : (session.meetingType === "mentoring" ? "Mentoring" : "Group");
    const confirmed = await showConfirm(
      `This meeting is part of a ${batchNoun} session (${matchingDocs.length} attendees). Deleting it will remove the event and any attached Drive photos for all attendees. Continue?`,
      `Delete ${batchNoun} Meeting`,
      "Delete All",
      "danger"
    );
    if (confirmed) {
      const photoIds = matchingDocs.flatMap(d => (d.drivePhotos || []).map(p => p.id));
      try {
        await deleteDrivePhotosByIds(photoIds);
      } catch (err) {
        console.warn("Could not delete Drive photos:", err);
      }
      const batch = writeBatch(db);
      matchingDocs.forEach(d => batch.delete(doc(db, "sessions", d.id)));
      await batch.commit();
      const memberId = document.getElementById("edit-member-id").value;
      renderMemberSessionsList(memberId);
      refreshMemberDrawerActivityPreview();
    }
    return;
  }

  const confirmed = await showConfirm(
    "Delete this logged meeting and any attached Google Drive photos?",
    "Delete Meeting",
    "Delete",
    "danger"
  );
  if (confirmed) {
    const photoIds = (session.drivePhotos || []).map(p => p.id);
    try {
      await deleteDrivePhotosByIds(photoIds);
    } catch (err) {
      console.warn("Could not delete Drive photos:", err);
    }
    await deleteDoc(doc(db, "sessions", delBtn.dataset.delSessionId));
    const memberId = document.getElementById("edit-member-id").value;
    renderMemberSessionsList(memberId);
    refreshMemberDrawerActivityPreview();
  }
});

document.getElementById("member-edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("edit-member-id").value;
  const firstName = document.getElementById("edit-firstName").value.trim();
  const lastName = document.getElementById("edit-lastName").value.trim();
  const nickname = document.getElementById("edit-nickname").value.trim();
  const rawDiscipler = document.getElementById("edit-discipler").value.trim();
  const discipler = rawDiscipler && rawDiscipler !== "Unassigned"
    ? canonicalizeLeaderName(rawDiscipler)
    : "Unassigned";
  const involvement = document.getElementById("edit-involvement").value;
  const gender = normalizeGenderValue(document.getElementById("edit-gender")?.value);

  if (!gender) return showDialog("Please select Male or Female.", "Gender Required");

  if (discipler !== "Unassigned") {
    await saveDisciplerNameToDatabase(discipler);
  }

  await updateDoc(doc(db, "disciples", id), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname,
    discipler,
    involvement,
    gender
  });

  closeMemberEditModal();
});

document.getElementById("edit-delete-member").addEventListener("click", async () => {
  const id = document.getElementById("edit-member-id").value;
  const confirmed = await showConfirm(
    "Delete this member from the master list?",
    "Delete Member",
    "Delete",
    "danger"
  );
  if (confirmed) {
    await deleteDoc(doc(db, "disciples", id));
    closeMemberEditModal();
  }
});

// CSV Bulk Importer
document.getElementById("csv-upload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (event) => {
    const lines = event.target.result.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return;
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    let imported = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)?.map(v => v.replace(/^"|"$/g, "").trim()) || [];
      if (!cols.length) continue;

      const row = {};
      headers.forEach((h, idx) => row[h] = cols[idx] || "");

      let firstName = row["first name"] || row["firstname"] || "";
      let lastName = row["last name"] || row["lastname"] || "";
      const fullName = row["full name"] || row["name"] || `${lastName}, ${firstName}`;
      if ((!firstName || !lastName) && fullName.includes(",")) {
        const parts = fullName.split(",");
        lastName = parts[0].trim();
        firstName = parts[1]?.trim() || "";
      }

      const rawDisc = (row["discipler"] || "Unassigned").trim();
      const normalizedDisc = rawDisc && rawDisc.toLowerCase() !== "unassigned"
        ? canonicalizeLeaderName(rawDisc)
        : "Unassigned";

      await addDoc(collection(db, "disciples"), {
        firstName,
        lastName,
        fullName: lastName && firstName ? `${lastName}, ${firstName}` : fullName,
        nickname: row["nickname"] || "",
        discipler: normalizedDisc,
        involvement: row["involvement"] || "Disciple",
        gender: normalizeGenderValue(row["gender"] || row["sex"] || ""),
        createdAt: serverTimestamp()
      });
      imported++;
    }
    showDialog(`Successfully imported ${imported} members into the Master List.`, "CSV Import Complete", "success");
    e.target.value = "";
  };
  reader.readAsText(file);
});

// ============================================================
// 4. CALENDAR OF MEETINGS & CENTRAL GOOGLE DRIVE PHOTO ATTACHMENTS
// ============================================================
const eventModal = document.getElementById("event-modal");
const deleteEventBtn = document.getElementById("delete-event-btn");
const photoInput = document.getElementById("ev-photo-input");
const photoDropzone = document.getElementById("ev-photo-dropzone");
const savedPhotosGrid = document.getElementById("ev-saved-photos-grid");
const pendingPhotosGrid = document.getElementById("ev-pending-photos-grid");
const uploadStatusEl = document.getElementById("ev-upload-status");
const evSubmitBtn = document.getElementById("ev-submit-btn");

let pendingPhotoFiles = [];
let existingSavedPhotos = [];
let photosMarkedForDeletion = [];

function renderPhotoAttachmentGrids() {
  if (existingSavedPhotos.length > 0) {
    savedPhotosGrid.classList.remove("hidden");
    savedPhotosGrid.innerHTML = existingSavedPhotos.map((photo, idx) => {
      const thumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(photo.id)}&sz=w300`;
      const fullUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(photo.id)}&sz=w2000`;
      const webLink = escapeHtml(photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`);
      return `
        <div class="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square group">
          <img src="${thumbUrl}" alt="Saved photo" class="w-full h-full object-cover" />
          <div class="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
            <button type="button" data-modal-preview-src="${fullUrl}" data-modal-preview-link="${webLink}" class="px-2 py-1 rounded bg-white text-slate-900 text-[10px] font-bold cursor-pointer">View</button>
            <button type="button" data-remove-saved-idx="${idx}" class="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer">Remove</button>
          </div>
        </div>
      `;
    }).join("");
  } else {
    savedPhotosGrid.classList.add("hidden");
    savedPhotosGrid.innerHTML = "";
  }

  if (pendingPhotoFiles.length > 0) {
    pendingPhotosGrid.classList.remove("hidden");
    pendingPhotosGrid.innerHTML = pendingPhotoFiles.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      return `
        <div class="relative rounded-xl overflow-hidden border-2 border-amber-400 bg-amber-50 aspect-square group">
          <img src="${previewUrl}" alt="New photo" class="w-full h-full object-cover" />
          <span class="absolute top-1 left-1 bg-amber-400 text-slate-950 text-[9px] font-extrabold px-1.5 py-0.5 rounded">NEW</span>
          <button type="button" data-remove-pending-idx="${idx}" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/80 text-white text-xs font-bold flex items-center justify-center hover:bg-rose-600 cursor-pointer">&times;</button>
        </div>
      `;
    }).join("");
  } else {
    pendingPhotosGrid.classList.add("hidden");
    pendingPhotosGrid.innerHTML = "";
  }
}

function addPendingPhotos(fileList) {
  const validImages = Array.from(fileList || []).filter(f => f.type.startsWith("image/"));
  if (validImages.length === 0) return;
  pendingPhotoFiles.push(...validImages);
  renderPhotoAttachmentGrids();
}

photoDropzone.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", (e) => {
  addPendingPhotos(e.target.files);
  e.target.value = "";
});

photoDropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  photoDropzone.classList.add("drag-over");
});
photoDropzone.addEventListener("dragleave", () => {
  photoDropzone.classList.remove("drag-over");
});
photoDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  photoDropzone.classList.remove("drag-over");
  addPendingPhotos(e.dataTransfer.files);
});

savedPhotosGrid.addEventListener("click", (e) => {
  const prevBtn = e.target.closest("[data-modal-preview-src]");
  if (prevBtn) {
    openPhotoLightbox({
      src: prevBtn.dataset.modalPreviewSrc,
      caption: "Attached Meetup Photo",
      driveUrl: prevBtn.dataset.modalPreviewLink
    });
    return;
  }
  const remBtn = e.target.closest("[data-remove-saved-idx]");
  if (remBtn) {
    const idx = Number(remBtn.dataset.removeSavedIdx);
    const removedPhoto = existingSavedPhotos[idx];
    if (removedPhoto && removedPhoto.id) {
      photosMarkedForDeletion.push(removedPhoto.id);
    }
    existingSavedPhotos.splice(idx, 1);
    renderPhotoAttachmentGrids();
  }
});

pendingPhotosGrid.addEventListener("click", (e) => {
  const remBtn = e.target.closest("[data-remove-pending-idx]");
  if (remBtn) {
    pendingPhotoFiles.splice(Number(remBtn.dataset.removePendingIdx), 1);
    renderPhotoAttachmentGrids();
  }
});

// Lightbox Controls
const lightboxModal = document.getElementById("photo-lightbox-modal");
function openPhotoLightbox({ src, caption, driveUrl }) {
  document.getElementById("lightbox-img").src = src;
  document.getElementById("lightbox-caption").textContent = caption || "Meetup Photo";
  document.getElementById("lightbox-drive-link").href = driveUrl || "#";
  lightboxModal.classList.remove("hidden");
}
document.getElementById("close-lightbox-btn").addEventListener("click", () => lightboxModal.classList.add("hidden"));
lightboxModal.addEventListener("click", (e) => {
  if (e.target === lightboxModal) lightboxModal.classList.add("hidden");
});

function renderCalendar() {
  enhanceAppSurfacesPalette();
  const calEl = document.getElementById("fullcalendar-el");
  const events = [];
  const groupedCalendarMap = new Map();

  allSessions.forEach(s => {
    if (!s.date) return;

    if (isBatchMeetingType(s.meetingType)) {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const leaderName = resolveLeaderForSession(s, member);
      const batchKey = getGroupBatchKey(s);

      if (!groupedCalendarMap.has(batchKey)) {
        const entry = {
          type: s.meetingType,
          batchKey,
          leaderName,
          date: s.date,
          activity: getSessionActivityLabel(s),
          sessions: [],
          photos: []
        };
        groupedCalendarMap.set(batchKey, entry);
      }

      const entry = groupedCalendarMap.get(batchKey);
      entry.sessions.push(s);
      if (entry.photos.length === 0) {
        const foundPhotos = getPhotosForSession(s);
        if (foundPhotos.length > 0) entry.photos = foundPhotos;
      }
      return;
    }

    const member = allDisciples.find(d => d.id === s.discipleId);
    const { primary } = formatDisplayName(member);
    const activityLabel = getSessionActivityLabel(s);
    const photoCount = getPhotosForSession(s).length;
    const photoBadge = photoCount > 0 ? ` [${photoCount} photo${photoCount > 1 ? "s" : ""}]` : "";

    events.push({
      id: s.id,
      title: `${primary} — ${activityLabel}${photoBadge}`,
      start: s.date,
      allDay: true,
      backgroundColor: "#fef3c7",
      borderColor: "#f59e0b",
      textColor: "#78350f",
      extendedProps: { session: s }
    });
  });

  groupedCalendarMap.forEach(grp => {
    const isMentoring = grp.type === "mentoring";
    const isMass = grp.type === "mass";
    const photoCount = grp.photos.length;
    const photoBadge = photoCount > 0 ? ` [${photoCount} photo${photoCount > 1 ? "s" : ""}]` : "";
    const attendeeCount = grp.sessions.length;
    const prefix = isMass ? "MASS" : (isMentoring ? "MENTOR" : "GROUP");

    events.push({
      id: grp.batchKey,
      title: `${prefix}: ${grp.leaderName} (${attendeeCount}) — ${grp.activity}${photoBadge}`,
      start: grp.date,
      allDay: true,
      backgroundColor: isMass ? "#f3e8ff" : (isMentoring ? "#e0e7ff" : "#e0f2fe"),
      borderColor: isMass ? "#9333ea" : (isMentoring ? "#6366f1" : "#0284c7"),
      textColor: isMass ? "#581c87" : (isMentoring ? "#312e81" : "#0c4a6e"),
      extendedProps: {
        session: grp.sessions[0],
        groupSessions: grp.sessions
      }
    });
  });

  if (!calendarInstance) {
    calendarInstance = new FullCalendar.Calendar(calEl, {
      initialView: "dayGridMonth",
      height: "auto",
      headerToolbar: {
        left: "prev,next today",
        center: "title",
        right: "dayGridMonth,listMonth"
      },
      events,
      dateClick(info) {
        openEventModalForCreate(info.dateStr);
      },
      eventClick(info) {
        const { session, groupSessions } = info.event.extendedProps;
        if (session) openEventModalForEdit(session, groupSessions || null);
      }
    });
    calendarInstance.render();
  } else {
    calendarInstance.removeAllEvents();
    calendarInstance.addEventSource(events);
  }
}

function resetModalPhotoState() {
  pendingPhotoFiles = [];
  existingSavedPhotos = [];
  photosMarkedForDeletion = [];
  uploadStatusEl.classList.add("hidden");
  uploadStatusEl.textContent = "";
  evSubmitBtn.disabled = false;
  renderPhotoAttachmentGrids();
}

function openEventModalForCreate(dateStr = "", prefillDiscipleId = "") {
  resetModalPhotoState();
  document.getElementById("event-modal-title").textContent = "Schedule Discipleship Meetup";
  document.getElementById("ev-id").value = "";
  document.getElementById("ev-group-batch-id").value = "";
  document.getElementById("ev-type-wrapper").classList.remove("hidden");

  setModalMeetingType("one-on-one");
  modalDisciplePicker.setById(prefillDiscipleId);
  modalGroupPicker.reset();
  modalMentoringPicker.reset();
  modalMassPicker.reset();
  if (document.getElementById("ev-mass-topic")) document.getElementById("ev-mass-topic").value = "";
  if (document.getElementById("ev-mass-session-num")) document.getElementById("ev-mass-session-num").value = "";

  document.getElementById("ev-date").value = dateStr || toLocalIsoDate(new Date());
  setModalActivity("Lesson");
  deleteEventBtn.classList.add("hidden");
  eventModal.classList.remove("hidden");
}

function openEventModalForEdit(session, groupSessions = null) {
  resetModalPhotoState();
  const isGroup = session.meetingType === "group";
  const isMentoring = session.meetingType === "mentoring";
  const isMass = session.meetingType === "mass";
  const isBatch = isGroup || isMentoring || isMass;

  document.getElementById("event-modal-title").textContent = isMass
    ? "Edit Mass Discipleship"
    : (isMentoring
      ? "Edit Mentoring Lesson"
      : (isGroup ? "Edit Group Discipleship" : "Edit Discipleship Meetup"));

  document.getElementById("ev-id").value = isBatch ? "" : session.id;
  document.getElementById("ev-group-batch-id").value = isBatch ? getGroupBatchKey(session) : "";
  document.getElementById("ev-type-wrapper").classList.add("hidden");

  if (isMass) {
    setModalMeetingType("mass");
    const matchingDocs = groupSessions || allSessions.filter(
      s => s.meetingType === "mass" && getGroupBatchKey(s) === getGroupBatchKey(session)
    );
    const leaderName = resolveLeaderForSession(session);
    const attendeeIds = matchingDocs.map(s => s.discipleId);
    modalMassPicker.setLeaderAndAttendees(leaderName, attendeeIds);
    if (document.getElementById("ev-mass-topic")) document.getElementById("ev-mass-topic").value = session.topic || "";
    if (document.getElementById("ev-mass-session-num")) document.getElementById("ev-mass-session-num").value = session.sessionNumber || "";
  } else if (isMentoring) {
    setModalMeetingType("mentoring");
    const matchingDocs = groupSessions || allSessions.filter(
      s => s.meetingType === "mentoring" && getGroupBatchKey(s) === getGroupBatchKey(session)
    );
    const mentorName = resolveLeaderForSession(session);
    const attendeeIds = matchingDocs.map(s => s.discipleId);
    modalMentoringPicker.setLeaderAndAttendees(mentorName, attendeeIds);
  } else if (isGroup) {
    setModalMeetingType("group");
    const matchingDocs = groupSessions || allSessions.filter(
      s => s.meetingType === "group" && getGroupBatchKey(s) === getGroupBatchKey(session)
    );
    const disciplerName = resolveLeaderForSession(session);
    const attendeeIds = matchingDocs.map(s => s.discipleId);
    modalGroupPicker.setDisciplerAndAttendees(disciplerName, attendeeIds);
  } else {
    setModalMeetingType("one-on-one");
    modalDisciplePicker.setById(session.discipleId);
  }

  document.getElementById("ev-date").value = session.date;
  setModalActivity((isMentoring || isMass) ? "Lesson" : (session.activity || "Lesson"));

  existingSavedPhotos = getPhotosForSession(session).map(p => ({ ...p }));
  renderPhotoAttachmentGrids();

  deleteEventBtn.classList.remove("hidden");
  eventModal.classList.remove("hidden");
}

document.getElementById("cal-new-event-btn").addEventListener("click", () => {
  openEventModalForCreate(toLocalIsoDate(new Date()));
});

document.getElementById("close-event-modal").addEventListener("click", () => eventModal.classList.add("hidden"));
document.getElementById("cancel-event-modal").addEventListener("click", () => eventModal.classList.add("hidden"));

document.getElementById("event-modal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const existingId = document.getElementById("ev-id").value;
  const existingBatchKey = document.getElementById("ev-group-batch-id").value;
  const meetingType = document.getElementById("ev-meeting-type").value;
  const date = document.getElementById("ev-date").value;
  const isMentoring = meetingType === "mentoring";
  const isGroup = meetingType === "group";
  const isMass = meetingType === "mass";
  const isBatch = isGroup || isMentoring || isMass;

  const massTopic = isMass ? (document.getElementById("ev-mass-topic")?.value || "").trim() : "";
  const massSessionNum = isMass ? (document.getElementById("ev-mass-session-num")?.value || "").trim() : "";
  const activity = isMass
    ? formatMassTopicLabel(massTopic, massSessionNum)
    : (isMentoring ? "Lesson" : document.getElementById("ev-activity").value);
  const monthKey = (date || "").slice(0, 7);

  let discipleId = "";
  let disciplerName = "";
  let selectedBatchIds = [];

  if (isMass) {
    disciplerName = modalMassPicker.getLeaderName();
    if (!disciplerName) return showDialog("Please select a Mass Discipler.", "Missing Mass Discipler");
    await saveDisciplerNameToDatabase(disciplerName);
    if (!massTopic) return showDialog("Please enter the Mass Discipleship Topic.", "Missing Topic");
    if (!massSessionNum) return showDialog("Please enter the Session Number.", "Missing Session Number");
    selectedBatchIds = modalMassPicker.getSelectedIds();
    if (selectedBatchIds.length === 0) {
      return showDialog("Please check at least one disciple who attended the Mass Discipleship.", "No Disciples Checked");
    }
  } else if (isMentoring) {
    disciplerName = modalMentoringPicker.getLeaderName();
    if (!disciplerName) return showDialog("Please select a mentor.", "Missing Mentor");
    const mentorMember = findMemberByLookup(null, disciplerName);
    if (!normalizeGenderValue(mentorMember?.gender)) {
      return showDialog("Please set Male or Female for this mentor in the Master List first.", "Gender Required");
    }
    selectedBatchIds = modalMentoringPicker.getSelectedIds();
    if (selectedBatchIds.length === 0) {
      return showDialog("Please check at least one same-gender disciple who attended the mentoring lesson.", "No Disciples Checked");
    }
  } else if (isGroup) {
    disciplerName = modalGroupPicker.getDisciplerName();
    if (!disciplerName) return showDialog("Please select a discipler from the choices.", "Missing Discipler");
    await saveDisciplerNameToDatabase(disciplerName);
    selectedBatchIds = modalGroupPicker.getSelectedDiscipleIds();
    if (selectedBatchIds.length === 0) {
      return showDialog("Please check at least one disciple who attended.", "No Attendees Checked");
    }
  } else {
    discipleId = document.getElementById("ev-disciple").value;
    if (!discipleId) return showDialog("Please select a disciple from the search suggestions.", "Missing Disciple");
    const memberObj = allDisciples.find(d => d.id === discipleId);
    disciplerName = memberObj?.discipler ? canonicalizeLeaderName(memberObj.discipler) : "Unassigned";
  }

  try {
    evSubmitBtn.disabled = true;

    if (photosMarkedForDeletion.length > 0) {
      uploadStatusEl.textContent = `Removing ${photosMarkedForDeletion.length} photo(s) from Google Drive...`;
      uploadStatusEl.classList.remove("hidden");
      await deleteDrivePhotosByIds(photosMarkedForDeletion);
      photosMarkedForDeletion = [];
    }

    const newlyUploadedPhotos = [];
    if (pendingPhotoFiles.length > 0) {
      const targetDiscipleMember = !isBatch ? allDisciples.find(d => d.id === discipleId) : null;
      const targetDiscipleNick = targetDiscipleMember ? getNicknameOnlyName(targetDiscipleMember, "Disciple") : "";

      for (let i = 0; i < pendingPhotoFiles.length; i++) {
        uploadStatusEl.textContent = `Uploading photo ${i + 1} of ${pendingPhotoFiles.length} to central Google Drive...`;
        uploadStatusEl.classList.remove("hidden");

        const uploaded = await uploadSingleFileToCentralDrive(pendingPhotoFiles[i], {
          meetingType,
          dateStr: date,
          activity,
          disciplerName,
          discipleName: targetDiscipleNick,
          topic: massTopic,
          sessionNumber: massSessionNum,
          index: i,
          totalCount: pendingPhotoFiles.length
        });
        newlyUploadedPhotos.push(uploaded);
      }
    }

    const finalDrivePhotos = [...existingSavedPhotos, ...newlyUploadedPhotos];

    if (isBatch) {
      const batch = writeBatch(db);
      const batchIdToUse = existingBatchKey || `${isMass ? "mass" : (isMentoring ? "mtr" : "grp")}_${Date.now()}`;

      if (existingBatchKey) {
        const oldDocs = allSessions.filter(s => s.meetingType === meetingType && getGroupBatchKey(s) === existingBatchKey);
        oldDocs.forEach(oldDoc => batch.delete(doc(db, "sessions", oldDoc.id)));
      }

      const mentorMember = isMentoring ? findMemberByLookup(null, disciplerName) : null;
      const mentorGender = normalizeGenderValue(mentorMember?.gender);

      selectedBatchIds.forEach((attendeeId, index) => {
        const newRef = doc(collection(db, "sessions"));
        const baseDoc = {
          discipleId: attendeeId,
          attendeeIds: selectedBatchIds,
          attendeeCount: selectedBatchIds.length,
          disciplerName,
          meetingType,
          groupBatchId: batchIdToUse,
          date,
          monthKey,
          activity,
          drivePhotos: index === 0 ? finalDrivePhotos : [],
          updatedAt: serverTimestamp()
        };
        if (isMentoring) {
          baseDoc.mentor = disciplerName;
          baseDoc.mentorGender = mentorGender;
          baseDoc.mentees = selectedBatchIds;
        }
        if (isMass) {
          baseDoc.topic = massTopic;
          baseDoc.sessionNumber = massSessionNum;
        }
        batch.set(newRef, baseDoc);
      });

      await batch.commit();
    } else if (existingId) {
      await updateDoc(doc(db, "sessions", existingId), {
        discipleId,
        attendeeIds: [discipleId],
        attendeeCount: 1,
        meetingType: "one-on-one",
        date,
        monthKey,
        activity,
        drivePhotos: finalDrivePhotos
      });
    } else {
      await addDoc(collection(db, "sessions"), {
        discipleId,
        attendeeIds: [discipleId],
        attendeeCount: 1,
        meetingType: "one-on-one",
        date,
        monthKey,
        activity,
        drivePhotos: finalDrivePhotos,
        createdAt: serverTimestamp()
      });
    }

    resetModalPhotoState();
    eventModal.classList.add("hidden");
  } catch (err) {
    console.error("Save error:", err);
    uploadStatusEl.textContent = err.message || "Photo upload failed. Please try again.";
    uploadStatusEl.classList.remove("hidden");
    evSubmitBtn.disabled = false;
  }
});

deleteEventBtn.addEventListener("click", async () => {
  const existingId = document.getElementById("ev-id").value;
  const existingBatchKey = document.getElementById("ev-group-batch-id").value;
  const meetingType = document.getElementById("ev-meeting-type").value;

  if (existingBatchKey && isBatchMeetingType(meetingType)) {
    const matchingDocs = allSessions.filter(s => s.meetingType === meetingType && getGroupBatchKey(s) === existingBatchKey);
    const batchNoun = meetingType === "mass" ? "Mass Discipleship" : (meetingType === "mentoring" ? "Mentoring" : "Group Discipleship");
    const confirmed = await showConfirm(
      `Remove this ${batchNoun} event and its Drive photos for all ${matchingDocs.length} attendees?`,
      `Delete ${batchNoun}`,
      "Delete All",
      "danger"
    );
    if (confirmed) {
      const photoIds = [
        ...matchingDocs.flatMap(d => (d.drivePhotos || []).map(p => p.id)),
        ...photosMarkedForDeletion
      ];
      try {
        await deleteDrivePhotosByIds(photoIds);
      } catch (err) {
        console.warn("Could not delete Drive photos:", err);
      }
      const batch = writeBatch(db);
      matchingDocs.forEach(d => batch.delete(doc(db, "sessions", d.id)));
      await batch.commit();
      resetModalPhotoState();
      eventModal.classList.add("hidden");
    }
    return;
  }

  if (!existingId) return;
  const confirmed = await showConfirm(
    "Remove this meeting from the calendar and delete its attached Drive photos?",
    "Delete Meeting",
    "Delete",
    "danger"
  );
  if (confirmed) {
    const targetSession = allSessions.find(s => s.id === existingId);
    const photoIds = [
      ...(targetSession?.drivePhotos || []).map(p => p.id),
      ...photosMarkedForDeletion
    ];
    try {
      await deleteDrivePhotosByIds(photoIds);
    } catch (err) {
      console.warn("Could not delete Drive photos:", err);
    }
    await deleteDoc(doc(db, "sessions", existingId));
    resetModalPhotoState();
    eventModal.classList.add("hidden");
  }
});
