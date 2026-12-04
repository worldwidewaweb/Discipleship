import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, query, orderBy, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// CBC Cavite Discipleship Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyDO-TCxY0FTUtCoFFRw41qhMIIClOCXEgE",
  authDomain: "cbc-cavite-discipleship.firebaseapp.com",
  projectId: "cbc-cavite-discipleship",
  storageBucket: "cbc-cavite-discipleship.firebasestorage.app",
  messagingSenderId: "603239193095",
  appId: "1:603239193095:web:4f48bd3e5d3c3d854b28a2",
  measurementId: "G-XWSJVES3TL"
};

// ============================================================
// CENTRAL GOOGLE DRIVE WEBHOOK CONFIG (GOOGLE APPS SCRIPT)
// ============================================================
const APPS_SCRIPT_UPLOAD_URL = "https://script.google.com/macros/s/AKfycby0rWnJQ263DHwGQhfzvzPqn8td6GANko-hcmCMJ_akKUYjaBGCEv-voi4XGz1LWD41tg/exec";

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// ============================================================
// CUSTOM DIALOG BOX HELPERS (ALERT & CONFIRM REPLACEMENT)
// ============================================================
function openAppDialog({ title = "Notice", message = "", confirmText = "OK", cancelText = "Cancel", showCancel = false, tone = "amber" }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById("app-dialog-backdrop");
    const titleEl = document.getElementById("app-dialog-title");
    const msgEl = document.getElementById("app-dialog-message");
    const iconEl = document.getElementById("app-dialog-icon");
    const confirmBtn = document.getElementById("app-dialog-confirm");
    const cancelBtn = document.getElementById("app-dialog-cancel");

    if (!backdrop) {
      resolve(showCancel ? window.confirm(message) : (window.alert(message), true));
      return;
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    confirmBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.toggle("hidden", !showCancel);

    if (tone === "danger") {
      iconEl.className = "w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 font-bold text-lg";
      iconEl.textContent = "!";
      confirmBtn.className = "px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer";
    } else if (tone === "success") {
      iconEl.className = "w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold text-lg";
      iconEl.textContent = "✓";
      confirmBtn.className = "px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer";
    } else {
      iconEl.className = "w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 font-bold text-lg";
      iconEl.textContent = "!";
      confirmBtn.className = "px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer";
    }

    backdrop.classList.remove("hidden");
    confirmBtn.focus();

    const cleanup = (result) => {
      backdrop.classList.add("hidden");
      confirmBtn.removeEventListener("click", onConfirm);
      cancelBtn.removeEventListener("click", onCancel);
      backdrop.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKey);
      resolve(result);
    };

    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (e) => { if (e.target === backdrop) cleanup(false); };
    const onKey = (e) => {
      if (e.key === "Escape") cleanup(false);
      if (e.key === "Enter") cleanup(true);
    };

    confirmBtn.addEventListener("click", onConfirm);
    cancelBtn.addEventListener("click", onCancel);
    backdrop.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKey);
  });
}

const showDialog = (message, title = "Notice", tone = "amber") =>
  openAppDialog({ title, message, confirmText: "OK", showCancel: false, tone });

const showConfirm = (message, title = "Confirm Action", confirmText = "Confirm", tone = "danger") =>
  openAppDialog({ title, message, confirmText, cancelText: "Cancel", showCancel: true, tone });

// ============================================================
// HTML ESCAPING HELPER (XSS PROTECTION)
// ============================================================
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
  return meetingType === "group" || meetingType === "mentoring";
}

async function uploadSingleFileToCentralDrive(file, {
  meetingType,
  dateStr,
  activity,
  disciplerName,
  discipleName = "",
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
  const safeActivity = sanitizeDrivePart(isMentoring ? "Lesson" : activity, "Meet-up");
  const safeDate = sanitizeDrivePart(dateStr, new Date().toISOString().slice(0, 10));
  const ext = getFileExtension(file);
  const countSuffix = totalCount > 1 ? `_${index + 1}` : "";

  const fileName = (isGroup || isMentoring)
    ? `${safeLeader}_${safeActivity}_${safeDate}${countSuffix}${ext}`
    : `${safeDisciple}_${safeLeader}_${safeActivity}_${safeDate}${countSuffix}${ext}`;

  const subFolder = isMentoring
    ? "Mentoring"
    : (isGroup ? "Group Discipleship" : safeDisciple);
  const monthYearFolder = formatMonthYearFolder(safeDate);
  const base64Data = await fileToBase64(file);

  const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      idToken,
      meetingType,
      disciplerFolder: safeLeader,
      subFolder,
      monthYearFolder,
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
      ? "main-tab-btn py-3.5 text-sm font-semibold border-b-2 border-amber-500 text-slate-900 whitespace-nowrap inline-flex items-center gap-2 transition-colors"
      : "main-tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-900 whitespace-nowrap inline-flex items-center gap-2 transition-colors";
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

function getNicknameLabel(d) {
  if (!d) return "";
  const { first, last, nick } = getParsedNames(d);
  const full = `${first} ${last}`.trim();
  return nick ? `${nick} (${full})` : full;
}

// Counts One-on-One, Group Discipleship, and Mentoring meetings equally for a disciple
function getDiscipleMeetings(memberId) {
  return allSessions.filter(s =>
    s.date && (
      s.discipleId === memberId ||
      (Array.isArray(s.mentees) && s.mentees.includes(memberId))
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

function getSessionActivityLabel(session) {
  if (session.meetingType === "mentoring") return "Lesson";
  if (session.activity) return session.activity;
  const lesson = (session.lesson || "").trim();
  const topic = (session.topic || "").trim();
  if (lesson && topic) return `${lesson} — ${topic}`;
  return lesson || topic || "Meet-up";
}

function getMeetingTypeBadge(meetingType) {
  if (meetingType === "mentoring") {
    return `<span class="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-300 px-1.5 py-0.5 rounded">Mentoring</span>`;
  }
  if (meetingType === "group") {
    return `<span class="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded">Group</span>`;
  }
  return `<span class="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">1-on-1</span>`;
}

function getGroupBatchKey(session) {
  const member = allDisciples.find(d => d.id === session.discipleId);
  const leaderName = (session.mentor || session.disciplerName || member?.discipler || "Unassigned").trim();
  const prefix = session.meetingType === "mentoring" ? "mtr" : "grp";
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
    disciplerInput.value = member.discipler || "Unassigned";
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
          <button type="button" data-pick-id="${escapeHtml(m.id)}" class="w-full text-left px-3.5 py-2 hover:bg-amber-50/70 transition flex items-center justify-between gap-2">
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
      }
    }
  };
}

// ============================================================
// GROUP DISCIPLESHIP & MENTORING: LEADER PICKER & CHECKLIST
// ============================================================
function setupBatchLeaderWorkflow({
  searchInputId,
  hiddenValueId,
  suggestionsBoxId,
  checklistBoxId,
  countSpanId,
  selectAllBtnId,
  clearAllBtnId,
  mode = "group" // "group" | "mentoring"
}) {
  const searchInput = document.getElementById(searchInputId);
  const hiddenValue = document.getElementById(hiddenValueId);
  const suggestionsBox = document.getElementById(suggestionsBoxId);
  const checklistBox = document.getElementById(checklistBoxId);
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
  const memberPlural = isMentoring ? "mentees" : "disciples";
  const memberSingular = isMentoring ? "mentee" : "disciple";
  const leaderNoun = isMentoring ? "mentor" : "discipler";

  function getAvailableLeaders() {
    if (isMentoring) {
      // Anyone can be a mentor: combine disciplers, past mentors from meetings, and masterlist members
      const namesSet = new Set();
      allDisciples.forEach(d => {
        const leader = (d.discipler || "").trim();
        if (leader && leader.toLowerCase() !== "unassigned") namesSet.add(leader);
        const { first, last, nick } = getParsedNames(d);
        const full = `${first} ${last}`.trim();
        if (full) namesSet.add(nick ? `${nick} (${full})` : full);
      });
      allSessions.forEach(s => {
        const pastMentor = (s.mentor || "").trim();
        if (pastMentor) namesSet.add(pastMentor);
      });
      return Array.from(namesSet)
        .map(name => ({ name, count: allDisciples.length }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    const map = new Map();
    allDisciples.forEach(d => {
      const leader = (d.discipler || "").trim();
      if (!leader || leader.toLowerCase() === "unassigned") return;
      map.set(leader, (map.get(leader) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function updateSelectedCount() {
    const checked = checklistBox.querySelectorAll("input[type='checkbox']:checked").length;
    if (countSpan) countSpan.textContent = `(${checked} selected)`;
  }

  function renderChecklistForLeader(leaderName, preselectedIds = null) {
    if (!isMentoring && !leaderName) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">Select a ${leaderNoun} above to load ${memberPlural}.</p>`;
      if (selectAllBtn) selectAllBtn.classList.add("hidden");
      if (clearAllBtn) clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    const normalizedLeader = (leaderName || "").trim().toLowerCase();
    const candidates = isMentoring
      ? allDisciples.filter(d => {
          if (!normalizedLeader) return true;
          const { first, last, nick } = getParsedNames(d);
          const full = `${first} ${last}`.trim().toLowerCase();
          const label = (nick ? `${nick} (${full})` : full).toLowerCase();
          return full !== normalizedLeader && label !== normalizedLeader && (nick || "").toLowerCase() !== normalizedLeader;
        })
      : allDisciples.filter(d => (d.discipler || "").trim().toLowerCase() === normalizedLeader);

    const sortedCandidates = [...candidates].sort((a, b) => {
      const nickA = (a.nickname || a.firstName || "").toLowerCase();
      const nickB = (b.nickname || b.firstName || "").toLowerCase();
      return nickA.localeCompare(nickB);
    });

    if (sortedCandidates.length === 0) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No ${memberPlural} available${leaderName ? ` for ${escapeHtml(leaderName)}` : ""}.</p>`;
      if (selectAllBtn) selectAllBtn.classList.add("hidden");
      if (clearAllBtn) clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    if (selectAllBtn) selectAllBtn.classList.remove("hidden");
    if (clearAllBtn) clearAllBtn.classList.remove("hidden");

    const currentChecked = preselectedIds
      ? new Set(preselectedIds)
      : new Set(Array.from(checklistBox.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value));

    checklistBox.innerHTML = sortedCandidates.map(m => {
      const { first, last, nick } = getParsedNames(m);
      const displayNick = escapeHtml(nick || first);
      const fullName = escapeHtml(`${first} ${last}`.trim());
      const badgeText = isMentoring
        ? escapeHtml(m.discipler ? `Discipler: ${m.discipler}` : (m.involvement || "Member"))
        : escapeHtml(m.involvement || "Disciple");
      const isChecked = currentChecked.has(m.id) ? "checked" : "";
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
    hiddenValue.value = name;
    searchInput.value = name;
    suggestionsBox.classList.add("hidden");
    renderChecklistForLeader(name, preselectedIds);
  }

  function renderLeaderSuggestions(queryText = "") {
    const q = queryText.trim().toLowerCase();
    const matches = getAvailableLeaders()
      .filter(item => item.name.toLowerCase().includes(q))
      .slice(0, 15);

    if (matches.length === 0) {
      if (isMentoring && queryText.trim()) {
        suggestionsBox.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-indigo-700 bg-indigo-50/60">Using custom mentor: <strong>${escapeHtml(queryText.trim())}</strong></div>`;
        suggestionsBox.classList.remove("hidden");
      } else {
        suggestionsBox.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-slate-400">No matching ${leaderNoun} found.</div>`;
        suggestionsBox.classList.remove("hidden");
      }
      return;
    }

    suggestionsBox.innerHTML = matches.map(item => `
      <button type="button" data-pick-leader="${escapeHtml(item.name)}" class="w-full text-left px-3.5 py-2 hover:bg-amber-50/70 transition flex items-center justify-between gap-2">
        <span class="font-bold text-xs text-slate-900">${escapeHtml(item.name)}</span>
        ${isMentoring ? "" : `<span class="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">${item.count} ${item.count === 1 ? memberSingular : memberPlural}</span>`}
      </button>
    `).join("");
    suggestionsBox.classList.remove("hidden");
  }

  searchInput.addEventListener("focus", () => renderLeaderSuggestions(searchInput.value));
  searchInput.addEventListener("input", () => {
    hiddenValue.value = searchInput.value.trim();
    renderLeaderSuggestions(searchInput.value);
    renderChecklistForLeader(searchInput.value.trim());
  });

  suggestionsBox.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick-leader]");
    if (btn) selectLeader(btn.dataset.pickLeader);
  });

  checklistBox.addEventListener("change", updateSelectedCount);
  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => { cb.checked = true; });
      updateSelectedCount();
    });
  }
  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", () => {
      checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => { cb.checked = false; });
      updateSelectedCount();
    });
  }

  document.addEventListener("click", (e) => {
    if (!searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
      suggestionsBox.classList.add("hidden");
    }
  });

  return {
    setLeaderAndAttendees(leaderName, attendeeIds = []) {
      selectLeader(leaderName, attendeeIds);
    },
    setDisciplerAndAttendees(disciplerName, attendeeIds = []) {
      selectLeader(disciplerName, attendeeIds);
    },
    getSelectedIds() {
      return Array.from(checklistBox.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value);
    },
    getSelectedDiscipleIds() {
      return Array.from(checklistBox.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value);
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
      renderChecklistForLeader("", []);
    }
  };
}

// Initialize Pickers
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
  countSpanId: "dash-mentoring-selected-count",
  selectAllBtnId: "dash-mentoring-select-all",
  clearAllBtnId: "dash-mentoring-clear-all",
  mode: "mentoring"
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
  countSpanId: "ev-mentoring-selected-count",
  selectAllBtnId: "ev-mentoring-select-all",
  clearAllBtnId: "ev-mentoring-clear-all",
  mode: "mentoring"
});

// ============================================================
// MEETUP FORMAT & ACTIVITY PILL TOGGLES
// ============================================================
function setDashMeetingType(type) {
  document.getElementById("dash-meeting-type").value = type;
  const isOneOnOne = type === "one-on-one";
  const isGroup = type === "group";
  const isMentoring = type === "mentoring";

  document.getElementById("dash-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("dash-group-section").classList.toggle("hidden", !isGroup);
  const mentoringSec = document.getElementById("dash-mentoring-section");
  if (mentoringSec) mentoringSec.classList.toggle("hidden", !isMentoring);

  if (isMentoring) {
    dashMentoringPicker.setLeaderAndAttendees(dashMentoringPicker.getLeaderName(), dashMentoringPicker.getSelectedIds());
  }

  const activityWrapper = document.getElementById("dash-activity-wrapper");
  if (activityWrapper) activityWrapper.classList.toggle("hidden", isMentoring);
  if (isMentoring) setDashActivity("Lesson");

  document.querySelectorAll(".dash-type-btn").forEach(btn => {
    const active = btn.dataset.dashType === type;
    btn.className = active
      ? "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition"
      : "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition";
  });

  const submitLabel = document.querySelector("#dash-submit-btn span");
  if (submitLabel) {
    submitLabel.textContent = isMentoring
      ? "Save Mentoring Lesson"
      : (isGroup ? "Save Group Discipleship Meeting" : "Save One-on-One Meeting");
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
      ? "dash-activity-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition"
      : "dash-activity-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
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

  document.getElementById("ev-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("ev-group-section").classList.toggle("hidden", !isGroup);
  const mentoringSec = document.getElementById("ev-mentoring-section");
  if (mentoringSec) mentoringSec.classList.toggle("hidden", !isMentoring);

  if (isMentoring) {
    modalMentoringPicker.setLeaderAndAttendees(modalMentoringPicker.getLeaderName(), modalMentoringPicker.getSelectedIds());
  }

  const activityWrapper = document.getElementById("ev-activity-wrapper");
  if (activityWrapper) activityWrapper.classList.toggle("hidden", isMentoring);
  if (isMentoring) setModalActivity("Lesson");

  document.querySelectorAll(".ev-type-btn").forEach(btn => {
    const active = btn.dataset.evType === type;
    btn.className = active
      ? "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition"
      : "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition";
  });

  const isEditing = Boolean(document.getElementById("ev-id").value || document.getElementById("ev-group-batch-id").value);
  document.getElementById("ev-submit-btn").textContent = isEditing
    ? "Save Changes"
    : (isMentoring ? "Save Mentoring Lesson" : (isGroup ? "Save Group Meeting" : "Save Event"));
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
      ? "ev-activity-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs transition"
      : "ev-activity-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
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
    if (document.getElementById("dash-meeting-type")?.value === "mentoring") {
      dashMentoringPicker.setLeaderAndAttendees(dashMentoringPicker.getLeaderName(), dashMentoringPicker.getSelectedIds());
    }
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
  const activity = meetingType === "mentoring" ? "Lesson" : document.getElementById("dash-meeting-activity").value;

  try {
    if (meetingType === "one-on-one") {
      const discipleId = document.getElementById("dash-meeting-disciple").value;
      if (!discipleId) return showDialog("Please select a disciple from the nickname suggestions.", "Missing Disciple");

      await addDoc(collection(db, "sessions"), {
        discipleId,
        meetingType: "one-on-one",
        date,
        activity,
        createdAt: serverTimestamp()
      });

      dashDisciplePicker.setById("");
    } else if (meetingType === "mentoring") {
      const mentor = dashMentoringPicker.getLeaderName();
      if (!mentor) return showDialog("Please enter or select a mentor name.", "Missing Mentor");

      const mentees = dashMentoringPicker.getSelectedIds();
      if (mentees.length === 0) {
        return showDialog("Please check at least one mentee who attended the mentoring lesson.", "No Mentees Checked");
      }

      const batch = writeBatch(db);
      const groupBatchId = `mtr_${Date.now()}`;

      mentees.forEach(menteeId => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId: menteeId,
          mentor,
          mentees,
          disciplerName: mentor,
          meetingType: "mentoring",
          groupBatchId,
          date,
          activity: "Lesson",
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
      dashMentoringPicker.reset();
    } else {
      const disciplerName = dashGroupPicker.getDisciplerName();
      if (!disciplerName) return showDialog("Please select a discipler from the suggestions.", "Missing Discipler");

      const selectedIds = dashGroupPicker.getSelectedDiscipleIds();
      if (selectedIds.length === 0) {
        return showDialog("Please check at least one disciple who attended the group discipleship.", "No Attendees Checked");
      }

      const batch = writeBatch(db);
      const groupBatchId = `grp_${Date.now()}`;

      // Each disciple in the group receives an equal meeting record
      selectedIds.forEach(discipleId => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId,
          disciplerName,
          meetingType: "group",
          groupBatchId,
          date,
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
  const captionPrefix = session.meetingType === "mentoring"
    ? `Mentoring — ${session.mentor || session.disciplerName || "Mentor"}`
    : (session.meetingType === "group"
      ? `Group — ${session.disciplerName || "Discipler"}`
      : formatDisplayName(allDisciples.find(d => d.id === session.discipleId)).primary);

  openPhotoLightbox({
    src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
    caption: `${captionPrefix} · ${getSessionActivityLabel(session)} (${formatReadableDate(session.date)})`,
    driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
  });
});

function renderDashboard() {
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
  const monthMeetings = allSessions.filter(s => (s.date || "").startsWith(monthPrefix));

  const disciplerCounts = {};
  monthMeetings.forEach(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const leader = s.mentor || member?.discipler || s.disciplerName || "Unassigned";
    disciplerCounts[leader] = (disciplerCounts[leader] || 0) + 1;
  });
  const topLeaderEntry = Object.entries(disciplerCounts).sort((a, b) => b[1] - a[1])[0];

  document.getElementById("dash-stat-total").textContent = total;
  document.getElementById("dash-stat-active").textContent = activeCount;
  document.getElementById("dash-stat-inactive-sub").textContent = `${inactiveCount} Inactive · ${evalCount} Eval · ${noDataCount} No Data`;
  document.getElementById("dash-stat-month-meetings").textContent = monthMeetings.length;
  document.getElementById("dash-stat-total-meetings").textContent = `${allSessions.length} all-time logged`;
  document.getElementById("dash-stat-top-discipler").textContent = topLeaderEntry ? topLeaderEntry[0] : "—";
  document.getElementById("dash-stat-top-count").textContent = topLeaderEntry ? `${topLeaderEntry[1]} meetups led` : "0 meetups led";

  const feedItems = [];
  const groupedFeedMap = new Map();

  allSessions.forEach(s => {
    if (!s.date) return;
    if (isBatchMeetingType(s.meetingType)) {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const leaderName = (s.mentor || s.disciplerName || member?.discipler || "Unassigned").trim();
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
      const attendeeNames = item.sessions
        .map(s => formatDisplayName(allDisciples.find(d => d.id === s.discipleId)).primary)
        .sort((a, b) => a.localeCompare(b));
      const photoCount = item.photos.length;
      const refSessionId = escapeHtml(item.sessions[0]?.id || "");
      const leaderRoleLabel = isMentoring ? "Mentor" : "Discipler";
      const memberPlural = attendeeNames.length === 1
        ? (isMentoring ? "mentee" : "disciple")
        : (isMentoring ? "mentees" : "disciples");
      const listPrefix = isMentoring ? "Mentees:" : "Disciples:";

      return `
        <div class="py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70 px-2 rounded-lg transition-colors">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-sm text-slate-900">${leaderRoleLabel}: ${escapeHtml(item.leaderName)}</span>
              ${getMeetingTypeBadge(item.type)}
              <span class="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">${attendeeNames.length} ${memberPlural} (+1 meeting each)</span>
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
            <span class="text-xs font-bold text-slate-700">${formatReadableDate(item.date)}</span>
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
      <div class="py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70 px-2 rounded-lg transition-colors">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold text-sm text-slate-900">${escapeHtml(primary)}</span>
            ${getMeetingTypeBadge(s.meetingType)}
            <span class="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">Discipler: ${escapeHtml(member?.discipler || s.disciplerName || "—")}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span class="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded">${escapeHtml(activityLabel)}</span>
            ${photos.length > 0 ? `<button type="button" data-dash-photo-session="${escapeHtml(s.id)}" class="text-[10px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-2 py-0.5 rounded transition cursor-pointer">${photos.length} photo${photos.length > 1 ? "s" : ""} · View</button>` : ""}
          </div>
        </div>
        <div class="text-right shrink-0">
          <span class="text-xs font-bold text-slate-700">${formatReadableDate(s.date)}</span>
        </div>
      </div>
    `;
  }).join("");
}

// ============================================================
// 2. ANALYTICS VIEW & EXECUTIVE PDF/CSV/JSON DOWNLOADS
// ============================================================
document.querySelectorAll(".period-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    analyticsPeriod = btn.dataset.period;
    document.querySelectorAll(".period-btn").forEach(b => {
      b.className = b.dataset.period === analyticsPeriod
        ? "period-btn px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs transition"
        : "period-btn px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 transition";
    });
    renderAnalytics();
  });
});

function toLocalIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPeriodCutoffDate(period) {
  const now = new Date();
  const d = new Date(now);
  switch (period) {
    case "weekly": d.setDate(now.getDate() - 7); return { cutoff: toLocalIsoDate(d), label: "Last 7 Days" };
    case "monthly": d.setMonth(now.getMonth() - 1); return { cutoff: toLocalIsoDate(d), label: "Last 30 Days" };
    case "quarterly": d.setMonth(now.getMonth() - 3); return { cutoff: toLocalIsoDate(d), label: "Last 3 Months (Quarter)" };
    case "halfYear": d.setMonth(now.getMonth() - 6); return { cutoff: toLocalIsoDate(d), label: "Last 6 Months (Half Year)" };
    case "yearly":
    default: d.setFullYear(now.getFullYear() - 1); return { cutoff: toLocalIsoDate(d), label: "Last 12 Months (Yearly)" };
  }
}

function buildHistoricalBuckets(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets = [];

  if (period === "weekly") {
    for (let i = 7; i >= 0; i--) {
      const end = new Date(today);
      end.setDate(today.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);

      const startStr = toLocalIsoDate(start);
      const endStr = toLocalIsoDate(end);
      const count = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr).length;
      const shortLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });

      buckets.push({ label: i === 0 ? `${shortLabel} (Now)` : shortLabel, count, isSelected: i === 0 });
    }
    return {
      title: "Weekly Discipleship History (Last 8 Weeks)",
      subtitle: "Comparing previous 7-day periods — current window highlighted in gold",
      buckets
    };
  }

  if (period === "monthly") {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const count = allSessions.filter(s => (s.date || "").startsWith(ym)).length;
      const monthName = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({ label: monthName, count, isSelected: i === 0 });
    }
    return {
      title: "Monthly Discipleship History (Last 12 Months)",
      subtitle: "Comparing previous months — current month highlighted in gold",
      buckets
    };
  }

  if (period === "quarterly") {
    const curQ = Math.floor(today.getMonth() / 3);
    for (let i = 7; i >= 0; i--) {
      const totalQ = today.getFullYear() * 4 + curQ - i;
      const year = Math.floor(totalQ / 4);
      const qIdx = ((totalQ % 4) + 4) % 4;
      const startMonth = qIdx * 3;
      const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
      const endStr = toLocalIsoDate(new Date(year, startMonth + 3, 0));
      const count = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr).length;
      buckets.push({ label: `Q${qIdx + 1} ${year}`, count, isSelected: i === 0 });
    }
    return {
      title: "Quarterly Discipleship History (Last 8 Quarters)",
      subtitle: "Comparing previous quarters — current quarter highlighted in gold",
      buckets
    };
  }

  if (period === "halfYear") {
    const curH = today.getMonth() < 6 ? 0 : 1;
    for (let i = 5; i >= 0; i--) {
      const totalH = today.getFullYear() * 2 + curH - i;
      const year = Math.floor(totalH / 2);
      const hIdx = ((totalH % 2) + 2) % 2;
      const startMonth = hIdx * 6;
      const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
      const endStr = toLocalIsoDate(new Date(year, startMonth + 6, 0));
      const count = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr).length;
      buckets.push({ label: `H${hIdx + 1} ${year}`, count, isSelected: i === 0 });
    }
    return {
      title: "Half-Year Discipleship History (Last 3 Years)",
      subtitle: "Comparing previous 6-month halves — current half-year highlighted in gold",
      buckets
    };
  }

  const curYear = today.getFullYear();
  for (let i = 4; i >= 0; i--) {
    const year = curYear - i;
    const prefix = `${year}-`;
    const count = allSessions.filter(s => (s.date || "").startsWith(prefix)).length;
    buckets.push({ label: String(year), count, isSelected: i === 0 });
  }
  return {
    title: "Yearly Discipleship History (Last 5 Years)",
    subtitle: "Comparing previous years — current year highlighted in gold",
    buckets
  };
}

function getAnalyticsSnapshot() {
  const { cutoff, label } = getPeriodCutoffDate(analyticsPeriod);
  const periodMeetings = allSessions.filter(s => (s.date || "") >= cutoff);

  const disciplerMap = {};
  periodMeetings.forEach(s => {
    const m = allDisciples.find(d => d.id === s.discipleId);
    const leader = s.mentor || m?.discipler || s.disciplerName || "Unassigned";
    disciplerMap[leader] = (disciplerMap[leader] || 0) + 1;
  });
  const topDisciplers = Object.entries(disciplerMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Counts One-on-One, Group Discipleship, and Mentoring meetings equally for each disciple
  const discipleMap = {};
  periodMeetings.forEach(s => {
    if (s.discipleId) {
      discipleMap[s.discipleId] = (discipleMap[s.discipleId] || 0) + 1;
    }
  });
  const topDisciples = Object.entries(discipleMap)
    .map(([id, count]) => {
      const m = allDisciples.find(d => d.id === id);
      return { name: formatDisplayName(m).primary, discipler: m?.discipler || "—", count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return { cutoff, label, periodSessions: periodMeetings, periodMeetings, topDisciplers, topDisciples };
}

function renderAnalytics() {
  const { label, periodMeetings, topDisciplers, topDisciples } = getAnalyticsSnapshot();

  document.getElementById("ana-period-count").textContent = periodMeetings.length;
  document.getElementById("ana-period-label").textContent = label;

  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const rate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  document.getElementById("ana-active-rate").textContent = `${rate}%`;
  document.getElementById("ana-active-sub").textContent = `${activeCount} of ${allDisciples.length} members Active`;

  const uniqueReached = new Set(periodMeetings.map(s => s.discipleId)).size;
  document.getElementById("ana-unique-disciples").textContent = uniqueReached;

  document.getElementById("top-disciplers-list").innerHTML = topDisciplers.length
    ? topDisciplers.map((item, idx) => `
      <div class="px-5 py-2.5 flex items-center justify-between text-sm hover:bg-slate-50 transition-colors">
        <div class="flex items-center gap-3">
          <span class="w-6 h-6 rounded-full ${idx === 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'} font-bold text-xs flex items-center justify-center">${idx + 1}</span>
          <span class="font-semibold text-slate-800">${escapeHtml(item.name)}</span>
        </div>
        <span class="text-xs font-bold bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-full">${item.count} ${item.count === 1 ? "meeting" : "meetings"}</span>
      </div>
    `).join("")
    : `<p class="text-xs text-slate-400 p-6 text-center">No meetings logged in this timeframe.</p>`;

  document.getElementById("top-disciples-list").innerHTML = topDisciples.length
    ? topDisciples.map((item, idx) => `
      <div class="px-5 py-2.5 flex items-center justify-between text-sm hover:bg-slate-50 transition-colors">
        <div class="flex items-center gap-3">
          <span class="w-6 h-6 rounded-full ${idx === 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'} font-bold text-xs flex items-center justify-center">${idx + 1}</span>
          <div>
            <p class="font-semibold text-slate-800">${escapeHtml(item.name)}</p>
            <p class="text-[11px] text-slate-400">Discipler: ${escapeHtml(item.discipler)}</p>
          </div>
        </div>
        <span class="text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full">${item.count} ${item.count === 1 ? "meeting" : "meetings"}</span>
      </div>
    `).join("")
    : `<p class="text-xs text-slate-400 p-6 text-center">No meetings logged in this timeframe.</p>`;

  renderCharts();
}

function renderCharts() {
  const history = buildHistoricalBuckets(analyticsPeriod);
  const titleEl = document.getElementById("trend-chart-title");
  const subtitleEl = document.getElementById("trend-chart-subtitle");
  if (titleEl) titleEl.textContent = history.title;
  if (subtitleEl) subtitleEl.textContent = history.subtitle;

  const labels = history.buckets.map(b => b.label);
  const values = history.buckets.map(b => b.count);
  const bgColors = history.buckets.map(b => b.isSelected ? "#f59e0b" : "#0f172a");
  const hoverColors = history.buckets.map(b => b.isSelected ? "#d97706" : "#334155");

  const trendCtx = document.getElementById("meetings-trend-chart");
  if (trendChart) trendChart.destroy();
  trendChart = new Chart(trendCtx, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Discipleship Meetings",
        data: values,
        backgroundColor: bgColors,
        hoverBackgroundColor: hoverColors,
        borderRadius: 6,
        maxBarThickness: 42
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            afterLabel: (ctx) => history.buckets[ctx.dataIndex]?.isSelected ? "★ Currently Selected Period" : ""
          }
        }
      },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } },
        x: { grid: { display: false } }
      }
    }
  });

  const roles = ["Disciple Making Disciple", "Discipler", "Disciple", "Kids Disciple"];
  const roleCounts = roles.map(r => allDisciples.filter(d => (d.involvement || "Disciple") === r).length);

  const donutCtx = document.getElementById("involvement-donut-chart");
  if (donutChart) donutChart.destroy();
  donutChart = new Chart(donutCtx, {
    type: "doughnut",
    data: {
      labels: roles,
      datasets: [{
        data: roleCounts,
        backgroundColor: ["#7c3aed", "#0f172a", "#0284c7", "#f59e0b"],
        borderWidth: 2,
        borderColor: "#ffffff"
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "60%",
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 11, font: { size: 11 } } }
      }
    }
  });
}

function getLogoDataUrl({ maxSize = 512, bgColor = null, mimeType = "image/png", quality = 0.92 } = {}) {
  const img = document.getElementById("church-logo-img");
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tempCtx = tempCanvas.getContext("2d");
    tempCtx.drawImage(img, 0, 0);

    const pixels = tempCtx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2], a = pixels[idx + 3];
        const isGoldPixel = a > 50 && r > 180 && g > 130 && b < 110;
        if (isGoldPixel) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const hasBounds = maxX > minX && maxY > minY;
    const cropX = hasBounds ? minX : 0;
    const cropY = hasBounds ? minY : 0;
    const cropW = hasBounds ? maxX - minX + 1 : w;
    const cropH = hasBounds ? maxY - minY + 1 : h;
    const rawSize = Math.max(cropW, cropH);
    const outSize = maxSize ? Math.min(rawSize, maxSize) : rawSize;
    const scale = outSize / rawSize;
    const drawW = Math.round(cropW * scale);
    const drawH = Math.round(cropH * scale);
    const drawX = Math.floor((outSize - drawW) / 2);
    const drawY = Math.floor((outSize - drawH) / 2);

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outSize;
    outCanvas.height = outSize;
    const outCtx = outCanvas.getContext("2d");
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";

    if (bgColor) {
      outCtx.fillStyle = bgColor;
      outCtx.fillRect(0, 0, outSize, outSize);
    }

    if (hasBounds) {
      outCtx.save();
      outCtx.beginPath();
      outCtx.arc(outSize / 2, outSize / 2, (outSize / 2) * 0.97, 0, Math.PI * 2);
      outCtx.closePath();
      outCtx.clip();

      outCtx.fillStyle = "#ffffff";
      outCtx.fillRect(0, 0, outSize, outSize);
      outCtx.drawImage(tempCanvas, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);
      outCtx.restore();
    } else {
      outCtx.drawImage(tempCanvas, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);
    }

    return outCanvas.toDataURL(mimeType, quality);
  } catch {
    return null;
  }
}

function getCompressedChartDataUrl(sourceCanvas, maxWidth = 1400, quality = 0.88) {
  if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) return null;
  const scale = sourceCanvas.width > maxWidth ? maxWidth / sourceCanvas.width : 1;
  const targetW = Math.round(sourceCanvas.width * scale);
  const targetH = Math.round(sourceCanvas.height * scale);

  const offscreen = document.createElement("canvas");
  offscreen.width = targetW;
  offscreen.height = targetH;
  const ctx = offscreen.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

  return offscreen.toDataURL("image/jpeg", quality);
}

function applyCroppedLogoToUI() {
  const navImg = document.getElementById("church-logo-img");
  const gateImg = document.getElementById("login-gate-logo");
  const faviconEl = document.getElementById("site-favicon");
  const appleIconEl = document.getElementById("site-apple-icon");

  const updateImages = () => {
    const cleanDataUrl = getLogoDataUrl();
    if (!cleanDataUrl) return;
    if (navImg && !navImg.dataset.cropped) {
      navImg.dataset.cropped = "true";
      navImg.src = cleanDataUrl;
    }
    if (gateImg && !gateImg.dataset.cropped) {
      gateImg.dataset.cropped = "true";
      gateImg.src = cleanDataUrl;
    }
    if (faviconEl) faviconEl.href = cleanDataUrl;
    if (appleIconEl) appleIconEl.href = cleanDataUrl;
  };

  if (navImg) {
    if (navImg.complete && navImg.naturalWidth > 0) updateImages();
    else navImg.addEventListener("load", updateImages, { once: true });
  }
}

applyCroppedLogoToUI();

document.getElementById("export-analytics-pdf").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const { label, periodMeetings, topDisciplers, topDisciples } = getAnalyticsSnapshot();

  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 14;
  const generatedDate = new Date().toLocaleDateString("en-PH", {
    year: "numeric", month: "long", day: "numeric"
  });

  docPdf.setFillColor(15, 23, 42);
  docPdf.rect(0, 0, pageWidth, 36, "F");
  docPdf.setFillColor(245, 184, 26);
  docPdf.rect(0, 35, pageWidth, 1.5, "F");

  const logoData = getLogoDataUrl({ maxSize: 320, bgColor: "#0f172a", mimeType: "image/jpeg", quality: 0.9 });
  const textStartX = logoData ? margin + 27 : margin;
  if (logoData) docPdf.addImage(logoData, "JPEG", margin, 6.5, 23, 23);

  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(15);
  docPdf.text("COMMUNITY BAPTIST CHURCH - FAMILY CAVITE", textStartX, 14);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(10);
  docPdf.setTextColor(251, 191, 36);
  docPdf.text(`Discipleship Analytics & Monitoring Report  •  ${label}`, textStartX, 21);
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(203, 213, 225);
  docPdf.text(`Generated on ${generatedDate}`, textStartX, 28);

  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  const uniqueReached = new Set(periodMeetings.map(s => s.discipleId)).size;

  const kpis = [
    { title: "TOTAL MASTERLIST", value: String(allDisciples.length), sub: `${activeCount} Active members` },
    { title: "PERIOD MEETINGS", value: String(periodMeetings.length), sub: label },
    { title: "ACTIVE RATE", value: `${activeRate}%`, sub: `${allDisciples.length - activeCount} Non-active` },
    { title: "UNIQUE REACHED", value: String(uniqueReached), sub: "Disciples mentored" }
  ];

  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  let yPos = 44;

  kpis.forEach((kpi, i) => {
    const x = margin + i * (cardWidth + cardGap);
    docPdf.setFillColor(248, 250, 252);
    docPdf.setDrawColor(226, 232, 240);
    docPdf.roundedRect(x, yPos, cardWidth, 22, 2, 2, "FD");

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(7);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(kpi.title, x + 3, yPos + 6);

    docPdf.setFontSize(14);
    docPdf.setTextColor(15, 23, 42);
    docPdf.text(kpi.value, x + 3, yPos + 14);

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(7);
    docPdf.setTextColor(148, 163, 184);
    docPdf.text(kpi.sub, x + 3, yPos + 19.5);
  });

  yPos += 29;
  const historyMeta = buildHistoricalBuckets(analyticsPeriod);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text(`${historyMeta.title} (Gold = Selected)`, margin, yPos);
  yPos += 3;

  const trendCanvas = document.getElementById("meetings-trend-chart");
  const trendImg = getCompressedChartDataUrl(trendCanvas, 1400, 0.88);
  if (trendImg) {
    const fullChartWidth = pageWidth - margin * 2;
    docPdf.setDrawColor(226, 232, 240);
    docPdf.roundedRect(margin, yPos, fullChartWidth, 54, 2, 2, "S");
    docPdf.addImage(trendImg, "JPEG", margin + 2, yPos + 2, fullChartWidth - 4, 50);
    yPos += 62;
  }

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Most Active Disciplers / Mentors (Top 10)", margin, yPos);

  docPdf.autoTable({
    startY: yPos + 3,
    margin: { left: margin, right: margin },
    head: [["Rank", "Discipler / Mentor Name", "Meetings Led"]],
    body: topDisciplers.length
      ? topDisciplers.map((d, idx) => [`#${idx + 1}`, d.name, `${d.count} ${d.count === 1 ? "meeting" : "meetings"}`])
      : [["—", "No meetings recorded in this period", "0"]],
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 18 }, 2: { cellWidth: 35, halign: "right" } }
  });

  let nextY = docPdf.lastAutoTable.finalY + 9;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Most Active Disciples / Mentees (Top 10)", margin, nextY);

  docPdf.autoTable({
    startY: nextY + 3,
    margin: { left: margin, right: margin },
    head: [["Rank", "Disciple / Mentee Name", "Assigned Discipler", "Meetings Attended"]],
    body: topDisciples.length
      ? topDisciples.map((d, idx) => [`#${idx + 1}`, d.name, d.discipler, `${d.count} ${d.count === 1 ? "meeting" : "meetings"}`])
      : [["—", "No meetings recorded in this period", "—", "0"]],
    theme: "striped",
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 18 }, 3: { cellWidth: 38, halign: "right" } }
  });

  nextY = docPdf.lastAutoTable.finalY + 9;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Discipleship Meeting Log (Selected Period)", margin, nextY);

  const sortedMeetings = [...periodMeetings].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  docPdf.autoTable({
    startY: nextY + 3,
    margin: { left: margin, right: margin },
    head: [["Date", "Format", "Disciple / Mentee", "Discipler / Mentor", "Activity"]],
    body: sortedMeetings.length
      ? sortedMeetings.map(s => {
          const m = allDisciples.find(d => d.id === s.discipleId);
          const formatLabel = s.meetingType === "mentoring"
            ? "Mentoring"
            : (s.meetingType === "group" ? "Group" : "1-on-1");
          return [
            s.date || "—",
            formatLabel,
            formatDisplayName(m).primary,
            s.mentor || m?.discipler || s.disciplerName || "—",
            getSessionActivityLabel(s)
          ];
        })
      : [["—", "—", "No meetings logged in this timeframe", "—", "—"]],
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8, fontStyle: "bold" },
    bodyStyles: { fontSize: 7.8, textColor: [51, 65, 85] },
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 22 }, 2: { cellWidth: 42 }, 3: { cellWidth: 36 } }
  });

  const totalPages = docPdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    docPdf.setPage(p);
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8);
    docPdf.setTextColor(148, 163, 184);
    docPdf.text("CBC Family Cavite Discipleship Monitoring System — Confidential Ministry Report", margin, pageHeight - 8);
    docPdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 18, pageHeight - 8);
  }

  docPdf.save(`CBC_Family_Cavite_Report_${analyticsPeriod}_${new Date().toISOString().slice(0, 10)}.pdf`);
});

document.getElementById("export-analytics-csv").addEventListener("click", () => {
  const { label, topDisciplers, topDisciples } = getAnalyticsSnapshot();
  let csv = `CBC Family Cavite Discipleship Analytics (${label})\n\n`;
  csv += "TOP 10 DISCIPLERS / MENTORS\nRank,Discipler / Mentor,Meetings Led\n";
  topDisciplers.forEach((d, i) => { csv += `${i + 1},"${d.name.replace(/"/g, '""')}",${d.count}\n`; });
  csv += "\nTOP 10 DISCIPLES / MENTEES\nRank,Disciple / Mentee,Discipler,Meetings Attended\n";
  topDisciples.forEach((d, i) => { csv += `${i + 1},"${d.name.replace(/"/g, '""')}","${d.discipler.replace(/"/g, '""')}",${d.count}\n`; });

  downloadFile(csv, `CBC_Family_Cavite_Analytics_${analyticsPeriod}.csv`, "text/csv");
});

document.getElementById("export-analytics-json").addEventListener("click", () => {
  const snapshot = getAnalyticsSnapshot();
  downloadFile(JSON.stringify(snapshot, null, 2), `CBC_Family_Cavite_Analytics_${analyticsPeriod}.json`, "application/json");
});

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================
// 3. MASTER LIST (CLEAN READ-ONLY + RIGHT-SIDE EDIT DRAWER)
// ============================================================
document.getElementById("ml-view-table").addEventListener("click", () => {
  masterListViewMode = "table";
  document.getElementById("ml-table-container").classList.remove("hidden");
  document.getElementById("ml-cards-container").classList.add("hidden");
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition";
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition";
  renderMasterList();
});

document.getElementById("ml-view-cards").addEventListener("click", () => {
  masterListViewMode = "cards";
  document.getElementById("ml-cards-container").classList.remove("hidden");
  document.getElementById("ml-table-container").classList.add("hidden");
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition";
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition";
  renderMasterList();
});

["ml-filter-involvement", "ml-filter-activity"].forEach(id => {
  document.getElementById(id).addEventListener("change", renderMasterList);
});
document.getElementById("ml-search-input").addEventListener("input", renderMasterList);

document.getElementById("member-add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const firstName = document.getElementById("add-firstName").value.trim();
  const lastName = document.getElementById("add-lastName").value.trim();
  const nickname = document.getElementById("add-nickname").value.trim();

  await addDoc(collection(db, "disciples"), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname: nickname || firstName,
    discipler: document.getElementById("add-discipler").value.trim(),
    involvement: document.getElementById("add-involvement").value,
    updatedAt: serverTimestamp()
  });
  e.target.reset();
});

function getInvolvementPillClass(involvement) {
  switch (involvement) {
    case "Disciple Making Disciple": return "bg-purple-50 text-purple-800 border border-purple-200";
    case "Discipler": return "bg-indigo-50 text-indigo-800 border border-indigo-200";
    case "Kids Disciple": return "bg-teal-50 text-teal-800 border border-teal-200";
    default: return "bg-sky-50 text-sky-800 border border-sky-200";
  }
}

function renderMasterList() {
  const term = document.getElementById("ml-search-input").value.toLowerCase();
  const roleFilter = document.getElementById("ml-filter-involvement").value;
  const actFilter = document.getElementById("ml-filter-activity").value;

  const filtered = allDisciples.filter(d => {
    const matchesSearch =
      (d.fullName || "").toLowerCase().includes(term) ||
      (d.firstName || "").toLowerCase().includes(term) ||
      (d.lastName || "").toLowerCase().includes(term) ||
      (d.nickname || "").toLowerCase().includes(term) ||
      (d.discipler || "").toLowerCase().includes(term);
    const matchesRole = roleFilter === "ALL" || d.involvement === roleFilter;
    const { effectiveStatus } = getComputedActivity(d);
    const matchesAct = actFilter === "ALL" || effectiveStatus === actFilter;
    return matchesSearch && matchesRole && matchesAct;
  });

  if (masterListViewMode === "table") {
    const tbody = document.getElementById("ml-table-body");
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-xs text-slate-400">No members match your current filters.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const { primary, secondary } = formatDisplayName(d);
      const lastMeet = getEffectiveLastMeeting(d);
      const sinceInfo = getTimeSinceLastMeet(lastMeet);
      const { effectiveStatus, reason, badgeClass } = getComputedActivity(d);
      const roleClass = getInvolvementPillClass(d.involvement);

      return `
        <tr class="ml-table-row">
          <td class="p-3.5">
            <div class="font-semibold text-slate-900">${escapeHtml(primary)}</div>
            ${secondary ? `<div class="text-[11px] text-slate-400">${escapeHtml(secondary)}</div>` : ""}
          </td>
          <td class="p-3.5 text-xs font-medium text-slate-700">
            ${escapeHtml(d.discipler || "—")}
          </td>
          <td class="p-3.5">
            <span class="px-2.5 py-0.5 rounded-md text-xs font-medium ${roleClass}">
              ${escapeHtml(d.involvement || "Disciple")}
            </span>
          </td>
          <td class="p-3.5 text-xs font-medium text-slate-700">
            ${formatReadableDate(lastMeet)}
          </td>
          <td class="p-3.5 text-xs text-slate-500">
            ${escapeHtml(sinceInfo.text)}
          </td>
          <td class="p-3.5">
            <div class="flex flex-col items-start gap-0.5">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeClass}">
                ${escapeHtml(effectiveStatus)}
              </span>
              <span class="text-[10px] text-slate-400">${escapeHtml(reason)}</span>
            </div>
          </td>
          <td class="p-3.5 text-right">
            <button data-action="open-edit-card" data-id="${escapeHtml(d.id)}" class="btn-interactive inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-900 text-slate-800 hover:text-white">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
              </svg>
              Edit All
            </button>
          </td>
        </tr>
      `;
    }).join("");
  } else {
    const columns = [
      { title: "Kids Disciple", pill: "bg-teal-100 text-teal-800" },
      { title: "Disciple", pill: "bg-sky-100 text-sky-800" },
      { title: "Discipler", pill: "bg-indigo-100 text-indigo-800" },
      { title: "Disciple Making Disciple", pill: "bg-purple-100 text-purple-800" }
    ];

    document.getElementById("ml-cards-container").innerHTML = columns.map(col => {
      const items = filtered.filter(d => (d.involvement || "Disciple") === col.title);
      const cardsHtml = items.map(d => {
        const { primary, secondary } = formatDisplayName(d);
        const lastMeet = getEffectiveLastMeeting(d);
        const sinceInfo = getTimeSinceLastMeet(lastMeet);
        const { effectiveStatus, cardBadgeClass } = getComputedActivity(d);

        return `
          <div data-action="open-edit-card" data-id="${escapeHtml(d.id)}" class="notion-card cursor-pointer bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
            <div class="flex justify-between items-start gap-2">
              <p class="font-bold text-sm text-slate-900 leading-snug">${escapeHtml(primary)}</p>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${cardBadgeClass}">${escapeHtml(effectiveStatus)}</span>
            </div>
            ${secondary ? `<p class="text-[11px] text-slate-400">${escapeHtml(secondary)}</p>` : ""}
            <div class="pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
              <div class="flex justify-between">
                <span class="text-slate-400">Discipler:</span>
                <span class="font-semibold text-slate-800">${escapeHtml(d.discipler || "—")}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Recent Meeting:</span>
                <span class="font-medium text-slate-800">${formatReadableDate(lastMeet)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Elapsed:</span>
                <span class="text-slate-500">${escapeHtml(sinceInfo.text)}</span>
              </div>
            </div>
            <div class="pt-1 flex justify-end">
              <span class="text-[11px] font-semibold text-slate-700 hover:text-amber-600">Edit All &rarr;</span>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-slate-100/90 p-3 rounded-xl border border-slate-200/90 space-y-2.5">
          <div class="flex justify-between items-center px-1">
            <span class="px-2.5 py-0.5 rounded text-xs font-bold ${col.pill}">${escapeHtml(col.title)}</span>
            <span class="text-xs font-bold text-slate-400">${items.length}</span>
          </div>
          <div class="space-y-2.5">${cardsHtml || `<p class="text-xs text-slate-400 text-center py-6">No members</p>`}</div>
        </div>
      `;
    }).join("");
  }
}

// ============================================================
// 4. CALENDAR OF MEETINGS
// ============================================================
function getRoleEventTheme(involvement, meetingType = "one-on-one") {
  if (meetingType === "mentoring") {
    return { pillClass: "bg-indigo-50 text-indigo-950 border-l-4 border-indigo-600 hover:bg-indigo-100" };
  }
  if (meetingType === "group") {
    return { pillClass: "bg-amber-50 text-amber-950 border-l-4 border-amber-500 hover:bg-amber-100" };
  }
  switch (involvement) {
    case "Disciple Making Disciple":
      return { pillClass: "bg-purple-50 text-purple-900 border-l-4 border-purple-600 hover:bg-purple-100" };
    case "Discipler":
      return { pillClass: "bg-indigo-50 text-indigo-900 border-l-4 border-indigo-600 hover:bg-indigo-100" };
    case "Kids Disciple":
      return { pillClass: "bg-teal-50 text-teal-900 border-l-4 border-teal-600 hover:bg-teal-100" };
    default:
      return { pillClass: "bg-sky-50 text-sky-900 border-l-4 border-sky-600 hover:bg-sky-100" };
  }
}

function buildCalendarEvents() {
  const calendarEvents = [];
  const groupedBatches = new Map();

  allSessions.forEach(s => {
    if (!s.date) return;

    if (isBatchMeetingType(s.meetingType)) {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const leaderName = (s.mentor || s.disciplerName || member?.discipler || "Unassigned").trim();
      const batchKey = getGroupBatchKey(s);

      if (!groupedBatches.has(batchKey)) {
        groupedBatches.set(batchKey, {
          groupBatchId: batchKey,
          meetingType: s.meetingType,
          leaderName,
          date: s.date,
          activity: getSessionActivityLabel(s),
          sessions: [],
          drivePhotos: []
        });
      }
      const entry = groupedBatches.get(batchKey);
      entry.sessions.push(s);
      if (Array.isArray(s.drivePhotos) && s.drivePhotos.length > 0 && entry.drivePhotos.length === 0) {
        entry.drivePhotos = s.drivePhotos;
      }
    } else {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const { primary } = formatDisplayName(member);
      const activityText = getSessionActivityLabel(s);

      calendarEvents.push({
        id: s.id,
        title: `${primary} — ${activityText}`,
        start: s.date,
        allDay: true,
        extendedProps: {
          ...s,
          isGroupEvent: false,
          isMentoringEvent: false,
          displayTitle: primary,
          subTitle: activityText,
          involvement: member?.involvement || "Disciple",
          drivePhotos: Array.isArray(s.drivePhotos) ? s.drivePhotos : []
        }
      });
    }
  });

  groupedBatches.forEach((group) => {
    const count = group.sessions.length;
    const isMentoring = group.meetingType === "mentoring";
    const attendeeLabel = isMentoring
      ? `${count} ${count === 1 ? "mentee" : "mentees"}`
      : `${count} ${count === 1 ? "disciple" : "disciples"}`;
    const prefix = isMentoring ? "MTR" : "GRP";

    calendarEvents.push({
      id: group.groupBatchId,
      title: `${prefix} ${group.leaderName} — ${group.activity} (${attendeeLabel})`,
      start: group.date,
      allDay: true,
      extendedProps: {
        isGroupEvent: true,
        isMentoringEvent: isMentoring,
        meetingType: group.meetingType,
        groupBatchId: group.groupBatchId,
        mentor: isMentoring ? group.leaderName : "",
        disciplerName: group.leaderName,
        date: group.date,
        activity: group.activity,
        sessions: group.sessions,
        displayTitle: group.leaderName,
        subTitle: `${group.activity} · ${attendeeLabel}`,
        involvement: isMentoring ? "Mentoring" : "Group",
        drivePhotos: group.drivePhotos
      }
    });
  });

  return calendarEvents;
}

function renderCalendar() {
  const calEl = document.getElementById("fullcalendar-el");
  if (!calEl || !window.FullCalendar) return;

  const events = buildCalendarEvents();

  if (!calendarInstance) {
    calendarInstance = new FullCalendar.Calendar(calEl, {
      initialView: "dayGridMonth",
      height: "auto",
      expandRows: true,
      nowIndicator: true,
      buttonText: { today: "Today", month: "Month", week: "Week", day: "Day", list: "Agenda" },
      headerToolbar: { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth" },
      editable: true,
      selectable: true,
      dayMaxEvents: 4,
      events,
      eventContent: (arg) => {
        const props = arg.event.extendedProps;
        const mType = props.meetingType || (props.isGroupEvent ? "group" : "one-on-one");
        const theme = getRoleEventTheme(props.involvement, mType);
        const badgeHtml = mType === "mentoring"
          ? `<span class="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-950 mr-1">MTR</span>`
          : (mType === "group"
            ? `<span class="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded bg-amber-400/30 text-amber-950 mr-1">GRP</span>`
            : "");
        const photoCount = Array.isArray(props.drivePhotos) ? props.drivePhotos.length : 0;
        const photoTag = photoCount > 0 ? ` · ${photoCount} pic${photoCount > 1 ? "s" : ""}` : "";
        const wrapper = document.createElement("div");
        wrapper.className = `w-full px-2 py-1 rounded-md text-[11px] leading-tight transition cursor-pointer shadow-2xs truncate ${theme.pillClass}`;
        wrapper.innerHTML = `
          <div class="font-bold truncate">${badgeHtml}${escapeHtml(props.displayTitle)}</div>
          <div class="text-[10px] opacity-80 truncate">${escapeHtml(props.subTitle)}${photoTag}</div>
        `;
        return { domNodes: [wrapper] };
      },
      select: (info) => {
        const datePart = info.startStr.split("T")[0];
        openEventModal({ date: datePart });
      },
      eventClick: (info) => openEventModal(info.event.extendedProps),
      eventDrop: async (info) => {
        const newDate = info.event.startStr.split("T")[0];
        const props = info.event.extendedProps;

        if (props.isGroupEvent && Array.isArray(props.sessions)) {
          const batch = writeBatch(db);
          props.sessions.forEach(s => {
            batch.update(doc(db, "sessions", s.id), { date: newDate });
          });
          await batch.commit();
        } else {
          await updateDoc(doc(db, "sessions", info.event.id), { date: newDate });
        }
      }
    });
    calendarInstance.render();
  } else {
    calendarInstance.removeAllEvents();
    calendarInstance.addEventSource(events);
  }

  requestAnimationFrame(() => calendarInstance.updateSize());
}

// ============================================================
// HD PHOTO LIGHTBOX MODAL
// ============================================================
const photoLightboxModal = document.getElementById("photo-lightbox-modal");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxDriveLink = document.getElementById("lightbox-drive-link");
const closeLightboxBtn = document.getElementById("close-lightbox-btn");

function openPhotoLightbox({ src, caption, driveUrl }) {
  lightboxImg.src = src;
  lightboxImg.alt = caption || "Meetup photo";
  lightboxCaption.textContent = caption || "Meetup Photo";
  if (driveUrl) {
    lightboxDriveLink.href = driveUrl;
    lightboxDriveLink.classList.remove("hidden");
  } else {
    lightboxDriveLink.href = "#";
    lightboxDriveLink.classList.add("hidden");
  }
  photoLightboxModal.classList.remove("hidden");
}

function closePhotoLightbox() {
  photoLightboxModal.classList.add("hidden");
  lightboxImg.src = "";
}

closeLightboxBtn.addEventListener("click", closePhotoLightbox);
photoLightboxModal.addEventListener("click", (e) => { if (e.target === photoLightboxModal) closePhotoLightbox(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !photoLightboxModal.classList.contains("hidden")) closePhotoLightbox();
});

// ============================================================
// CALENDAR EVENT MODAL + CENTRAL GOOGLE DRIVE UPLOAD & DELETE
// ============================================================
const eventModal = document.getElementById("event-modal");
const deleteEventBtn = document.getElementById("delete-event-btn");
const photoDropzone = document.getElementById("ev-photo-dropzone");
const photoInput = document.getElementById("ev-photo-input");
const savedPhotosGrid = document.getElementById("ev-saved-photos-grid");
const pendingPhotosGrid = document.getElementById("ev-pending-photos-grid");
const uploadStatusEl = document.getElementById("ev-upload-status");

let activeGroupSessionsForEdit = [];
let existingDrivePhotos = [];
let removedDrivePhotoIds = [];
let pendingPhotoFiles = [];

function renderPhotoGalleries() {
  if (existingDrivePhotos.length === 0) {
    savedPhotosGrid.className = "hidden gap-2 pt-1";
    savedPhotosGrid.innerHTML = "";
  } else {
    const isSingle = existingDrivePhotos.length === 1;
    savedPhotosGrid.className = isSingle
      ? "grid grid-cols-1 gap-2 pt-1"
      : "grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1";
    savedPhotosGrid.innerHTML = existingDrivePhotos.map((photo, idx) => {
      const driveViewUrl = escapeHtml(photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`);
      const hdPreviewUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(photo.id)}&sz=w1600`;
      return `
        <div class="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-950 ${isSingle ? "max-h-80" : "aspect-square"}">
          <button type="button" data-view-saved-photo="${idx}" class="w-full h-full block cursor-zoom-in focus:outline-none" title="Click to view in HD">
            <img src="${hdPreviewUrl}" alt="${escapeHtml(photo.name || "Meetup photo")}" class="w-full ${isSingle ? "max-h-80 object-contain" : "h-full object-cover"}" />
          </button>
          <a href="${driveViewUrl}" data-drive-link="true" target="_blank" rel="noopener noreferrer" title="Open in Google Drive" class="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-slate-900/80 hover:bg-slate-900 text-white text-[10px] font-semibold backdrop-blur-xs transition">
            Drive &#8599;
          </a>
          <button type="button" data-remove-saved-photo="${idx}" title="Remove photo" class="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-rose-600 cursor-pointer">
            &times;
          </button>
        </div>
      `;
    }).join("");
  }

  if (pendingPhotoFiles.length === 0) {
    pendingPhotosGrid.className = "hidden gap-2 pt-1";
    pendingPhotosGrid.innerHTML = "";
  } else {
    const isSinglePending = pendingPhotoFiles.length === 1;
    pendingPhotosGrid.className = isSinglePending
      ? "grid grid-cols-1 gap-2 pt-1"
      : "grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1";
    pendingPhotosGrid.innerHTML = pendingPhotoFiles.map((item, idx) => `
      <div class="relative group rounded-xl overflow-hidden border-2 border-amber-400 bg-amber-50 ${isSinglePending ? "max-h-80" : "aspect-square"}">
        <button type="button" data-view-pending-photo="${idx}" class="w-full h-full block cursor-zoom-in focus:outline-none" title="Click to view in HD">
          <img src="${item.previewUrl}" alt="${escapeHtml(item.file.name)}" class="w-full ${isSinglePending ? "max-h-80 object-contain bg-slate-950" : "h-full object-cover"}" />
        </button>
        <span class="absolute bottom-2 left-2 text-[9px] font-bold bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded pointer-events-none">Ready</span>
        <button type="button" data-remove-pending-photo="${idx}" title="Remove photo" class="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white text-xs flex items-center justify-center hover:bg-rose-600 transition cursor-pointer">
          &times;
        </button>
      </div>
    `).join("");
  }
}

function handleSelectedImageFiles(fileList) {
  const images = Array.from(fileList).filter(f => f.type.startsWith("image/"));
  if (images.length === 0) return;

  images.forEach(file => {
    const previewUrl = URL.createObjectURL(file);
    pendingPhotoFiles.push({ file, previewUrl });
  });
  renderPhotoGalleries();
}

photoDropzone.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", (e) => {
  handleSelectedImageFiles(e.target.files);
  e.target.value = "";
});

photoDropzone.addEventListener("dragover", (e) => { e.preventDefault(); photoDropzone.classList.add("drag-over"); });
photoDropzone.addEventListener("dragleave", () => photoDropzone.classList.remove("drag-over"));
photoDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  photoDropzone.classList.remove("drag-over");
  handleSelectedImageFiles(e.dataTransfer.files);
});

savedPhotosGrid.addEventListener("click", (e) => {
  const removeBtn = e.target.closest("[data-remove-saved-photo]");
  if (removeBtn) {
    const idx = Number(removeBtn.dataset.removeSavedPhoto);
    const [removed] = existingDrivePhotos.splice(idx, 1);
    if (removed?.id) removedDrivePhotoIds.push(removed.id);
    renderPhotoGalleries();
    return;
  }
  if (e.target.closest("[data-drive-link]")) return;

  const viewBtn = e.target.closest("[data-view-saved-photo]");
  if (viewBtn) {
    const photo = existingDrivePhotos[Number(viewBtn.dataset.viewSavedPhoto)];
    if (!photo) return;
    openPhotoLightbox({
      src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
      caption: photo.name || "Meetup Photo",
      driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
    });
  }
});

pendingPhotosGrid.addEventListener("click", (e) => {
  const removeBtn = e.target.closest("[data-remove-pending-photo]");
  if (removeBtn) {
    const [removed] = pendingPhotoFiles.splice(Number(removeBtn.dataset.removePendingPhoto), 1);
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    renderPhotoGalleries();
    return;
  }

  const viewBtn = e.target.closest("[data-view-pending-photo]");
  if (viewBtn) {
    const item = pendingPhotoFiles[Number(viewBtn.dataset.viewPendingPhoto)];
    if (!item) return;
    openPhotoLightbox({ src: item.previewUrl, caption: item.file.name || "Pending Meetup Photo", driveUrl: null });
  }
});

function setUploadStatus(msg) {
  if (!msg) {
    uploadStatusEl.classList.add("hidden");
    uploadStatusEl.textContent = "";
  } else {
    uploadStatusEl.classList.remove("hidden");
    uploadStatusEl.textContent = msg;
  }
}

function openEventModal(ev = {}) {
  const isMentoringEdit = Boolean(ev.isMentoringEvent || (ev.isGroupEvent && ev.meetingType === "mentoring"));
  const isGroupEdit = Boolean(ev.isGroupEvent && !isMentoringEdit);
  const isSingleEdit = Boolean(ev.id && !ev.isGroupEvent);
  const isEditing = isMentoringEdit || isGroupEdit || isSingleEdit;

  document.getElementById("ev-id").value = isSingleEdit ? ev.id : "";
  document.getElementById("ev-group-batch-id").value = (isGroupEdit || isMentoringEdit) ? ev.groupBatchId : "";
  activeGroupSessionsForEdit = (isGroupEdit || isMentoringEdit) ? (ev.sessions || []) : [];

  pendingPhotoFiles.forEach(p => { if (p.previewUrl) URL.revokeObjectURL(p.previewUrl); });
  pendingPhotoFiles = [];
  existingDrivePhotos = Array.isArray(ev.drivePhotos) ? [...ev.drivePhotos] : [];
  removedDrivePhotoIds = [];
  setUploadStatus("");
  renderPhotoGalleries();

  document.getElementById("event-modal-title").textContent = isMentoringEdit
    ? `Mentoring Lesson — ${ev.mentor || ev.disciplerName}`
    : (isGroupEdit
      ? `Group Discipleship — ${ev.disciplerName}`
      : (isSingleEdit ? "Edit One-on-One Meetup" : "Schedule Discipleship Meetup"));

  document.getElementById("ev-type-wrapper").classList.toggle("hidden", isEditing);

  if (isMentoringEdit) {
    setModalMeetingType("mentoring");
    modalDisciplePicker.setById("");
    modalGroupPicker.reset();
    modalMentoringPicker.setLeaderAndAttendees(
      ev.mentor || ev.disciplerName,
      activeGroupSessionsForEdit.map(s => s.discipleId)
    );
  } else if (isGroupEdit) {
    setModalMeetingType("group");
    modalDisciplePicker.setById("");
    modalMentoringPicker.reset();
    modalGroupPicker.setDisciplerAndAttendees(ev.disciplerName, activeGroupSessionsForEdit.map(s => s.discipleId));
  } else {
    setModalMeetingType("one-on-one");
    modalGroupPicker.reset();
    modalMentoringPicker.reset();
    modalDisciplePicker.setById(ev.discipleId || "");
  }

  document.getElementById("ev-date").value = ev.date || new Date().toISOString().split("T")[0];
  setModalActivity(isMentoringEdit ? "Lesson" : (ev.activity || "Lesson"));

  deleteEventBtn.classList.toggle("hidden", !isEditing);
  deleteEventBtn.textContent = isMentoringEdit
    ? "Delete Mentoring Lesson"
    : (isGroupEdit ? "Delete Group Meeting" : "Delete Event");
  eventModal.classList.remove("hidden");
}

function closeEventModal() {
  eventModal.classList.add("hidden");
  activeGroupSessionsForEdit = [];
  pendingPhotoFiles.forEach(p => { if (p.previewUrl) URL.revokeObjectURL(p.previewUrl); });
  pendingPhotoFiles = [];
  existingDrivePhotos = [];
  removedDrivePhotoIds = [];
  setUploadStatus("");
}

document.getElementById("cal-new-event-btn").addEventListener("click", () => openEventModal());
document.getElementById("close-event-modal").addEventListener("click", closeEventModal);
document.getElementById("cancel-event-modal").addEventListener("click", closeEventModal);
eventModal.addEventListener("click", (e) => { if (e.target === eventModal) closeEventModal(); });

document.getElementById("event-modal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const submitBtn = document.getElementById("ev-submit-btn");
  const singleId = document.getElementById("ev-id").value;
  const groupBatchId = document.getElementById("ev-group-batch-id").value;
  const meetingType = document.getElementById("ev-meeting-type").value;
  const date = document.getElementById("ev-date").value;
  const isMentoring = meetingType === "mentoring";
  const activity = isMentoring ? "Lesson" : document.getElementById("ev-activity").value;
  const isGroup = Boolean((groupBatchId && !isMentoring) || meetingType === "group");

  let uploadMeta = null;

  if (isMentoring) {
    const mentor = modalMentoringPicker.getLeaderName();
    if (!mentor) return showDialog("Please enter or select a mentor name.", "Missing Mentor");

    const mentees = modalMentoringPicker.getSelectedIds();
    if (mentees.length === 0) {
      return showDialog(
        groupBatchId
          ? "Please keep at least one mentee checked, or click Delete Mentoring Lesson."
          : "Please check at least one mentee who attended.",
        "No Mentees Checked"
      );
    }

    uploadMeta = { meetingType: "mentoring", dateStr: date, activity: "Lesson", disciplerName: mentor, discipleName: "" };
  } else if (isGroup) {
    const disciplerName = modalGroupPicker.getDisciplerName();
    if (!disciplerName) return showDialog("Please select a discipler from the suggestions.", "Missing Discipler");

    const selectedIds = modalGroupPicker.getSelectedDiscipleIds();
    if (selectedIds.length === 0) {
      return showDialog(
        groupBatchId
          ? "Please keep at least one disciple checked, or click Delete Group Meeting."
          : "Please check at least one disciple who attended.",
        "No Attendees Checked"
      );
    }

    uploadMeta = { meetingType: "group", dateStr: date, activity, disciplerName, discipleName: "" };
  } else {
    const discipleId = document.getElementById("ev-disciple").value;
    if (!discipleId) return showDialog("Please select a disciple from the nickname suggestions.", "Missing Disciple");

    const member = allDisciples.find(d => d.id === discipleId);
    const { first, last, nick } = getParsedNames(member || {});
    const discipleName = `${first} ${last}`.trim() || nick || "Disciple";
    const disciplerName = (member?.discipler || "Unassigned").trim();

    uploadMeta = { meetingType: "one-on-one", dateStr: date, activity, disciplerName, discipleName };
  }

  try {
    submitBtn.disabled = true;

    const newlyUploadedPhotos = [];
    if (pendingPhotoFiles.length > 0) {
      for (let i = 0; i < pendingPhotoFiles.length; i++) {
        setUploadStatus(`Uploading photo ${i + 1} of ${pendingPhotoFiles.length} to central Google Drive...`);
        const uploaded = await uploadSingleFileToCentralDrive(pendingPhotoFiles[i].file, {
          ...uploadMeta,
          index: i,
          totalCount: pendingPhotoFiles.length
        });
        newlyUploadedPhotos.push(uploaded);
      }
    }

    const finalDrivePhotos = [...existingDrivePhotos, ...newlyUploadedPhotos];
    setUploadStatus("Saving meetup to database...");

    if (groupBatchId && isMentoring) {
      const mentor = modalMentoringPicker.getLeaderName();
      const mentees = modalMentoringPicker.getSelectedIds();
      const batch = writeBatch(db);
      const existingByMentee = new Map(activeGroupSessionsForEdit.map(s => [s.discipleId, s]));
      const selectedSet = new Set(mentees);

      mentees.forEach((menteeId) => {
        const existing = existingByMentee.get(menteeId);
        if (existing) {
          batch.update(doc(db, "sessions", existing.id), {
            mentor,
            mentees,
            disciplerName: mentor,
            date,
            activity: "Lesson",
            drivePhotos: finalDrivePhotos
          });
        } else {
          const ref = doc(collection(db, "sessions"));
          batch.set(ref, {
            discipleId: menteeId,
            mentor,
            mentees,
            disciplerName: mentor,
            meetingType: "mentoring",
            groupBatchId,
            date,
            activity: "Lesson",
            drivePhotos: finalDrivePhotos,
            createdAt: serverTimestamp()
          });
        }
      });

      activeGroupSessionsForEdit.forEach(s => {
        if (!selectedSet.has(s.discipleId)) batch.delete(doc(db, "sessions", s.id));
      });

      await batch.commit();
    } else if (groupBatchId) {
      const disciplerName = modalGroupPicker.getDisciplerName();
      const selectedIds = modalGroupPicker.getSelectedDiscipleIds();
      const batch = writeBatch(db);
      const existingByDisciple = new Map(activeGroupSessionsForEdit.map(s => [s.discipleId, s]));
      const selectedSet = new Set(selectedIds);

      selectedIds.forEach((discipleId) => {
        const existing = existingByDisciple.get(discipleId);
        if (existing) {
          batch.update(doc(db, "sessions", existing.id), {
            disciplerName,
            date,
            activity,
            drivePhotos: finalDrivePhotos
          });
        } else {
          const ref = doc(collection(db, "sessions"));
          batch.set(ref, {
            discipleId,
            disciplerName,
            meetingType: "group",
            groupBatchId,
            date,
            activity,
            drivePhotos: finalDrivePhotos,
            createdAt: serverTimestamp()
          });
        }
      });

      activeGroupSessionsForEdit.forEach(s => {
        if (!selectedSet.has(s.discipleId)) batch.delete(doc(db, "sessions", s.id));
      });

      await batch.commit();
    } else if (singleId) {
      const discipleId = document.getElementById("ev-disciple").value;
      await updateDoc(doc(db, "sessions", singleId), {
        discipleId,
        date,
        activity,
        drivePhotos: finalDrivePhotos
      });
    } else if (meetingType === "one-on-one") {
      const discipleId = document.getElementById("ev-disciple").value;
      await addDoc(collection(db, "sessions"), {
        discipleId,
        meetingType: "one-on-one",
        date,
        activity,
        drivePhotos: finalDrivePhotos,
        createdAt: serverTimestamp()
      });
    } else if (meetingType === "mentoring") {
      const mentor = modalMentoringPicker.getLeaderName();
      const mentees = modalMentoringPicker.getSelectedIds();
      const batch = writeBatch(db);
      const newBatchId = `mtr_${Date.now()}`;

      mentees.forEach((menteeId) => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId: menteeId,
          mentor,
          mentees,
          disciplerName: mentor,
          meetingType: "mentoring",
          groupBatchId: newBatchId,
          date,
          activity: "Lesson",
          drivePhotos: finalDrivePhotos,
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
    } else {
      const disciplerName = modalGroupPicker.getDisciplerName();
      const selectedIds = modalGroupPicker.getSelectedDiscipleIds();
      const batch = writeBatch(db);
      const newBatchId = `grp_${Date.now()}`;

      // Each disciple in the group receives an equal meeting record
      selectedIds.forEach((discipleId) => {
        const ref = doc(collection(db, "sessions"));
        batch.set(ref, {
          discipleId,
          disciplerName,
          meetingType: "group",
          groupBatchId: newBatchId,
          date,
          activity,
          drivePhotos: finalDrivePhotos,
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
    }

    if (removedDrivePhotoIds.length > 0) {
      setUploadStatus("Removing detached photo(s) from Google Drive...");
      await deleteDrivePhotosByIds(removedDrivePhotoIds);
    }

    closeEventModal();
  } catch (err) {
    console.error("Save/Upload error:", err);
    showDialog(`Could not save meetup or update Google Drive: ${err.message}`, "Upload / Save Error", "danger");
    setUploadStatus("");
  } finally {
    submitBtn.disabled = false;
  }
});

deleteEventBtn.addEventListener("click", async () => {
  const singleId = document.getElementById("ev-id").value;
  const groupBatchId = document.getElementById("ev-group-batch-id").value;
  const isMentoring = document.getElementById("ev-meeting-type").value === "mentoring";

  if (groupBatchId && activeGroupSessionsForEdit.length > 0) {
    const confirmed = await showConfirm(
      isMentoring
        ? "Remove this entire mentoring lesson and delete its Google Drive photo(s)?"
        : "Remove this entire group discipleship meeting and delete its Google Drive photo(s)?",
      isMentoring ? "Delete Mentoring Lesson" : "Delete Group Meeting",
      isMentoring ? "Delete Lesson" : "Delete Meeting"
    );
    if (!confirmed) return;

    try {
      deleteEventBtn.disabled = true;
      const photoIdsToDelete = [
        ...removedDrivePhotoIds,
        ...existingDrivePhotos.map(p => p.id),
        ...activeGroupSessionsForEdit.flatMap(s => (Array.isArray(s.drivePhotos) ? s.drivePhotos.map(p => p.id) : []))
      ];

      if (photoIdsToDelete.length > 0) {
        setUploadStatus("Deleting photo(s) from Google Drive...");
        await deleteDrivePhotosByIds(photoIdsToDelete);
      }

      setUploadStatus("Removing meeting from database...");
      const batch = writeBatch(db);
      activeGroupSessionsForEdit.forEach(s => batch.delete(doc(db, "sessions", s.id)));
      await batch.commit();
      closeEventModal();
    } catch (err) {
      console.error("Delete batch meeting error:", err);
      showDialog(`Failed to delete meeting/photos: ${err.message}`, "Delete Error", "danger");
      setUploadStatus("");
    } finally {
      deleteEventBtn.disabled = false;
    }
  } else if (singleId) {
    const confirmed = await showConfirm(
      "Remove this scheduled meetup and delete its Google Drive photo(s)?",
      "Delete Meetup",
      "Delete Event"
    );
    if (!confirmed) return;

    try {
      deleteEventBtn.disabled = true;
      const session = allSessions.find(s => s.id === singleId);
      const photoIdsToDelete = [
        ...removedDrivePhotoIds,
        ...existingDrivePhotos.map(p => p.id),
        ...(Array.isArray(session?.drivePhotos) ? session.drivePhotos.map(p => p.id) : [])
      ];

      if (photoIdsToDelete.length > 0) {
        setUploadStatus("Deleting photo(s) from Google Drive...");
        await deleteDrivePhotosByIds(photoIdsToDelete);
      }

      setUploadStatus("Removing event from database...");
      await deleteDoc(doc(db, "sessions", singleId));
      closeEventModal();
    } catch (err) {
      console.error("Delete event error:", err);
      showDialog(`Failed to delete event/photos: ${err.message}`, "Delete Error", "danger");
      setUploadStatus("");
    } finally {
      deleteEventBtn.disabled = false;
    }
  }
});

// ============================================================
// RIGHT-SIDE DRAWER: EDIT ALL MEMBER CARD & MEETING RECORDS
// ============================================================
const memberEditModal = document.getElementById("member-edit-modal");
let activeEditMemberId = null;

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-action='open-edit-card']");
  if (trigger) openMemberEditModal(trigger.dataset.id);
});

document.getElementById("edit-log-calendar-btn").addEventListener("click", () => {
  if (activeEditMemberId) {
    const targetId = activeEditMemberId;
    closeMemberEditModal();
    openEventModal({ discipleId: targetId });
  }
});

document.getElementById("edit-sessions-list").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-record-photo-session]");
  if (!btn) return;
  const session = allSessions.find(s => s.id === btn.dataset.recordPhotoSession);
  if (!session) return;
  const photos = getPhotosForSession(session);
  const photo = photos[Number(btn.dataset.recordPhotoIndex)];
  if (!photo) return;

  openPhotoLightbox({
    src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
    caption: `${getSessionActivityLabel(session)} — ${formatReadableDate(session.date)}`,
    driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
  });
});

function openMemberEditModal(id) {
  const m = allDisciples.find(d => d.id === id);
  if (!m) return;
  activeEditMemberId = id;

  const { first, last, nick } = getParsedNames(m);
  const lastMeet = getEffectiveLastMeeting(m);
  const sinceInfo = getTimeSinceLastMeet(lastMeet);
  const { effectiveStatus, reason, badgeClass } = getComputedActivity(m);
  const initials = `${(first[0] || "").toUpperCase()}${(last[0] || "").toUpperCase()}` || "M";

  document.getElementById("edit-avatar-initials").textContent = initials;
  document.getElementById("edit-card-header-title").textContent = formatDisplayName(m).primary;
  document.getElementById("edit-member-id").value = m.id;
  document.getElementById("edit-firstName").value = first;
  document.getElementById("edit-lastName").value = last;
  document.getElementById("edit-nickname").value = nick;
  document.getElementById("edit-discipler").value = m.discipler || "";
  document.getElementById("edit-involvement").value = m.involvement || "Disciple";
  document.getElementById("edit-recentMeeting-display").textContent = formatReadableDate(lastMeet);
  document.getElementById("edit-daysSince-display").textContent = sinceInfo.text !== "—" ? `(${sinceInfo.text})` : "";

  const statusBadge = document.getElementById("edit-status-badge");
  statusBadge.textContent = effectiveStatus;
  statusBadge.className = `px-3 py-1 rounded-full text-xs font-semibold ${badgeClass}`;
  document.getElementById("edit-status-reason").textContent = reason;

  // Includes One-on-One, Group Discipleship, and Mentoring meetings equally
  const memberLogs = getDiscipleMeetings(id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  document.getElementById("edit-sessions-count").textContent = `${memberLogs.length} ${memberLogs.length === 1 ? "meeting" : "meetings"}`;

  document.getElementById("edit-sessions-list").innerHTML = memberLogs.length
    ? memberLogs.map(l => {
      const photos = getPhotosForSession(l);
      const isMentoring = l.meetingType === "mentoring";
      const leaderLabel = isMentoring ? "Mentor" : "Discipler";
      const leader = escapeHtml(l.mentor || l.disciplerName || m.discipler || "—");
      const photosHtml = photos.length
        ? `
          <div class="mt-2.5 pt-2.5 border-t border-slate-200/70">
            <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Meeting Photos (${photos.length})
            </p>
            <div class="grid ${photos.length === 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3"} gap-2">
              ${photos.map((p, pIdx) => `
                <button
                  type="button"
                  data-record-photo-session="${escapeHtml(l.id)}"
                  data-record-photo-index="${pIdx}"
                  class="group relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-900 cursor-zoom-in focus:outline-none"
                  title="Click to view in HD"
                >
                  <img
                    src="https://drive.google.com/thumbnail?id=${encodeURIComponent(p.id)}&sz=w800"
                    alt="${escapeHtml(p.name || "Meeting photo")}"
                    class="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                  />
                </button>
              `).join("")}
            </div>
          </div>
        `
        : "";

      return `
        <div class="p-3.5 rounded-xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div class="flex justify-between items-start gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs font-bold text-slate-900">${escapeHtml(getSessionActivityLabel(l))}</span>
              ${getMeetingTypeBadge(l.meetingType)}
              <span class="text-[11px] text-slate-500">· ${leaderLabel}: <strong class="font-semibold text-slate-700">${leader}</strong></span>
            </div>
            <span class="text-xs text-slate-700 font-semibold shrink-0">${formatReadableDate(l.date)}</span>
          </div>
          ${photosHtml}
        </div>
      `;
    }).join("")
    : `<p class="text-xs text-slate-400 italic py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">No meetings logged on the Calendar yet — status is No Data.</p>`;

  memberEditModal.classList.remove("hidden");
}

function closeMemberEditModal() {
  memberEditModal.classList.add("hidden");
  activeEditMemberId = null;
}

document.getElementById("close-member-modal-btn").addEventListener("click", closeMemberEditModal);
document.getElementById("cancel-member-modal-btn").addEventListener("click", closeMemberEditModal);
memberEditModal.addEventListener("click", (e) => { if (e.target === memberEditModal) closeMemberEditModal(); });

document.getElementById("member-edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const id = document.getElementById("edit-member-id").value;
  const firstName = document.getElementById("edit-firstName").value.trim();
  const lastName = document.getElementById("edit-lastName").value.trim();
  const nickname = document.getElementById("edit-nickname").value.trim();

  await updateDoc(doc(db, "disciples", id), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname: nickname || firstName,
    discipler: document.getElementById("edit-discipler").value.trim(),
    involvement: document.getElementById("edit-involvement").value,
    updatedAt: serverTimestamp()
  });
  closeMemberEditModal();
});

// Cascading Delete: Deletes the member AND cleans up their orphaned meetings & 1-on-1 Drive photos
document.getElementById("edit-delete-member").addEventListener("click", async () => {
  const id = document.getElementById("edit-member-id").value;
  if (!id) return;

  const memberMeetings = allSessions.filter(s => s.discipleId === id);
  const confirmed = await showConfirm(
    `Permanently remove this member and their ${memberMeetings.length} associated meeting record(s) from the Master List?`,
    "Delete Member",
    "Delete Permanently"
  );
  if (!confirmed) return;

  try {
    const oneOnOnePhotoIds = memberMeetings
      .filter(s => !isBatchMeetingType(s.meetingType) && Array.isArray(s.drivePhotos))
      .flatMap(s => s.drivePhotos.map(p => p.id));

    if (oneOnOnePhotoIds.length > 0) {
      await deleteDrivePhotosByIds(oneOnOnePhotoIds);
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, "disciples", id));
    memberMeetings.forEach(s => batch.delete(doc(db, "sessions", s.id)));
    await batch.commit();

    closeMemberEditModal();
    showDialog("Member and associated records removed.", "Deleted", "success");
  } catch (err) {
    console.error("Delete member error:", err);
    showDialog(`Failed to delete member: ${err.message}`, "Delete Error", "danger");
  }
});

// ============================================================
// CSV IMPORTER (CHUNKED AT 450 OPS PER FIRESTORE BATCH)
// ============================================================
document.getElementById("csv-upload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file || !auth.currentUser) {
    showDialog("Please sign in before importing a CSV.", "Authentication Required");
    return;
  }

  const reader = new FileReader();
  reader.onload = async (event) => {
    const lines = event.target.result.split(/\r?\n/).filter(l => l.trim() !== "");
    if (lines.length < 2) return showDialog("The selected CSV file appears empty.", "Empty CSV");

    const parseCSVRow = (row) => {
      const res = [];
      let cur = "", inQuotes = false;
      for (const ch of row) {
        if (ch === '"') inQuotes = !inQuotes;
        else if (ch === ',' && !inQuotes) { res.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      res.push(cur.trim());
      return res;
    };

    const headers = parseCSVRow(lines[0]).map(h => h.toLowerCase());
    const recordsToCreate = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVRow(lines[i]);
      const getCol = (name) => {
        const idx = headers.findIndex(h => h.includes(name));
        return idx !== -1 && cols[idx] ? cols[idx] : "";
      };

      const lastName = getCol("last name");
      const firstName = getCol("first name");
      const fullName = getCol("full name") || (lastName && firstName ? `${lastName}, ${firstName}` : "");
      if (!fullName) continue;

      const parsed = getParsedNames({ firstName, lastName, fullName });
      recordsToCreate.push({
        firstName: parsed.first,
        lastName: parsed.last,
        fullName: `${parsed.last}, ${parsed.first}`.replace(/^,\s*/, ""),
        nickname: getCol("nickname") || parsed.first,
        discipler: getCol("discipler") || "Unassigned",
        involvement: getCol("involvement") || "Disciple",
        updatedAt: serverTimestamp()
      });
    }

    for (let i = 0; i < recordsToCreate.length; i += 450) {
      const chunk = recordsToCreate.slice(i, i + 450);
      const batch = writeBatch(db);
      chunk.forEach(rec => batch.set(doc(collection(db, "disciples")), rec));
      await batch.commit();
    }

    showDialog(`Imported ${recordsToCreate.length} members into Firestore!`, "Import Complete", "success");
    e.target.value = "";
  };
  reader.readAsText(file);
});

// ============================================================
// ONE-TIME DRIVE FILE RENAME & FOLDER MIGRATION HELPER
// ============================================================
window.migrateExistingDriveFilesAndNames = async function () {
  if (!auth.currentUser) {
    await showDialog("Please sign in first.", "Authentication Required");
    return;
  }

  const processedBatchKeys = new Set();
  const driveItemsToUpdate = [];
  const sessionPhotoMap = new Map();

  for (const s of allSessions) {
    const photos = Array.isArray(s.drivePhotos) ? s.drivePhotos : [];
    if (photos.length === 0) continue;

    const isBatch = isBatchMeetingType(s.meetingType);
    const isMentoring = s.meetingType === "mentoring";
    if (isBatch) {
      const batchKey = getGroupBatchKey(s);
      if (processedBatchKeys.has(batchKey)) continue;
      processedBatchKeys.add(batchKey);
    }

    const member = allDisciples.find(d => d.id === s.discipleId);
    const { first, last, nick } = getParsedNames(member || {});
    const discipleName = sanitizeDrivePart(`${first} ${last}`.trim() || nick, "Disciple");
    const leaderName = sanitizeDrivePart(s.mentor || member?.discipler || s.disciplerName, "Unassigned");
    const safeActivity = sanitizeDrivePart(getSessionActivityLabel(s), "Meet-up");
    const safeDate = sanitizeDrivePart(s.date, new Date().toISOString().slice(0, 10));
    const subFolder = isMentoring
      ? "Mentoring"
      : (s.meetingType === "group" ? "Group Discipleship" : discipleName);
    const monthYearFolder = formatMonthYearFolder(safeDate);

    const updatedPhotos = photos.map((p, idx) => {
      const oldName = p.name || "";
      const dotIdx = oldName.lastIndexOf(".");
      const ext = dotIdx > 0 ? oldName.slice(dotIdx).toLowerCase() : ".jpg";
      const countSuffix = photos.length > 1 ? `_${idx + 1}` : "";

      const newFileName = isBatch
        ? `${leaderName}_${safeActivity}_${safeDate}${countSuffix}${ext}`
        : `${discipleName}_${leaderName}_${safeActivity}_${safeDate}${countSuffix}${ext}`;

      driveItemsToUpdate.push({
        fileId: p.id,
        newFileName,
        disciplerFolder: leaderName,
        subFolder,
        monthYearFolder,
        meetingType: s.meetingType || "one-on-one"
      });

      return { ...p, name: newFileName };
    });

    if (isBatch) {
      const batchKey = getGroupBatchKey(s);
      allSessions
        .filter(item => item.meetingType === s.meetingType && getGroupBatchKey(item) === batchKey)
        .forEach(item => sessionPhotoMap.set(item.id, updatedPhotos));
    } else {
      sessionPhotoMap.set(s.id, updatedPhotos);
    }
  }

  if (driveItemsToUpdate.length === 0) {
    await showDialog("No existing Drive photos found in Firestore meetings.", "Nothing to Migrate");
    return;
  }

  const idToken = await getFirebaseIdToken();
  const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      idToken,
      action: "reorganizeFiles",
      items: driveItemsToUpdate
    })
  });

  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Drive migration failed.");

  const entries = Array.from(sessionPhotoMap.entries());
  for (let i = 0; i < entries.length; i += 450) {
    const batch = writeBatch(db);
    entries.slice(i, i + 450).forEach(([sessionId, updatedPhotos]) => {
      batch.update(doc(db, "sessions", sessionId), { drivePhotos: updatedPhotos });
    });
    await batch.commit();
  }

  await showDialog(`Successfully renamed and organized ${driveItemsToUpdate.length} existing photos!`, "Migration Complete", "success");
};
