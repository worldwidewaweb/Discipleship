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
  return await auth.currentUser.getIdToken();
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
  const safeDiscipler = sanitizeDrivePart(disciplerName, "Unassigned");
  const safeDisciple = sanitizeDrivePart(discipleName, "Disciple");
  const safeActivity = sanitizeDrivePart(activity, "Meet-up");
  const safeDate = sanitizeDrivePart(dateStr, new Date().toISOString().slice(0, 10));
  const ext = getFileExtension(file);
  const countSuffix = totalCount > 1 ? `_${index + 1}` : "";

  const isGroup = meetingType === "group";
  const fileName = isGroup
    ? `${safeDiscipler}_${safeActivity}_${safeDate}${countSuffix}${ext}`
    : `${safeDisciple}_${safeDiscipler}_${safeActivity}_${safeDate}${countSuffix}${ext}`;

  const subFolder = isGroup ? "Group Discipleship" : safeDisciple;
  const monthYearFolder = formatMonthYearFolder(safeDate);
  const base64Data = await fileToBase64(file);

  const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      idToken,
      meetingType,
      disciplerFolder: safeDiscipler,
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

function getEffectiveLastMeeting(member) {
  const memberSessions = allSessions
    .filter(s => s.discipleId === member.id && s.date)
    .map(s => s.date)
    .sort((a, b) => b.localeCompare(a));

  return memberSessions[0] || "";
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
  if (session.activity) return session.activity;
  const lesson = (session.lesson || "").trim();
  const topic = (session.topic || "").trim();
  if (lesson && topic) return `${lesson} — ${topic}`;
  return lesson || topic || "Meet-up";
}

function getMeetingTypeBadge(meetingType) {
  if (meetingType === "group") {
    return `<span class="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded">Group</span>`;
  }
  return `<span class="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">1-on-1</span>`;
}

function getGroupBatchKey(session) {
  const member = allDisciples.find(d => d.id === session.discipleId);
  const disciplerName = (session.disciplerName || member?.discipler || "Unassigned").trim();
  return session.groupBatchId || `grp_${session.date}_${disciplerName}_${getSessionActivityLabel(session)}`;
}

function getPhotosForSession(session) {
  if (!session) return [];
  if (Array.isArray(session.drivePhotos) && session.drivePhotos.length > 0) {
    return session.drivePhotos;
  }
  if (session.meetingType === "group") {
    const targetKey = getGroupBatchKey(session);
    const siblingWithPhotos = allSessions.find(s =>
      s.meetingType === "group" &&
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
// GROUP DISCIPLESHIP: DISCIPLER PICKER & DISCIPLES CHECKLIST
// ============================================================
function setupGroupDisciplerWorkflow({
  searchInputId,
  hiddenValueId,
  suggestionsBoxId,
  checklistBoxId,
  countSpanId,
  selectAllBtnId,
  clearAllBtnId
}) {
  const searchInput = document.getElementById(searchInputId);
  const hiddenValue = document.getElementById(hiddenValueId);
  const suggestionsBox = document.getElementById(suggestionsBoxId);
  const checklistBox = document.getElementById(checklistBoxId);
  const countSpan = document.getElementById(countSpanId);
  const selectAllBtn = document.getElementById(selectAllBtnId);
  const clearAllBtn = document.getElementById(clearAllBtnId);

  function getUniqueDisciplers() {
    const map = new Map();
    allDisciples.forEach(d => {
      const leader = (d.discipler || "").trim();
      if (!leader || leader.toLowerCase() === "unassigned") return;
      map.set(leader, (map.get(leader) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, discipleCount]) => ({ name, discipleCount }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function updateSelectedCount() {
    const checked = checklistBox.querySelectorAll("input[type='checkbox']:checked").length;
    countSpan.textContent = `(${checked} selected)`;
  }

  function renderChecklistForDiscipler(disciplerName, preselectedIds = null) {
    if (!disciplerName) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">Select a discipler above to load their disciples.</p>`;
      selectAllBtn.classList.add("hidden");
      clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    const groupDisciples = allDisciples
      .filter(d => (d.discipler || "").trim().toLowerCase() === disciplerName.trim().toLowerCase())
      .sort((a, b) => {
        const nickA = (a.nickname || a.firstName || "").toLowerCase();
        const nickB = (b.nickname || b.firstName || "").toLowerCase();
        return nickA.localeCompare(nickB);
      });

    if (groupDisciples.length === 0) {
      checklistBox.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No disciples assigned to ${escapeHtml(disciplerName)} yet.</p>`;
      selectAllBtn.classList.add("hidden");
      clearAllBtn.classList.add("hidden");
      updateSelectedCount();
      return;
    }

    selectAllBtn.classList.remove("hidden");
    clearAllBtn.classList.remove("hidden");
    const selectedSet = preselectedIds ? new Set(preselectedIds) : null;

    checklistBox.innerHTML = groupDisciples.map(m => {
      const { first, last, nick } = getParsedNames(m);
      const displayNick = escapeHtml(nick || first);
      const fullName = escapeHtml(`${first} ${last}`.trim());
      const role = escapeHtml(m.involvement || "Disciple");
      const isChecked = selectedSet && selectedSet.has(m.id) ? "checked" : "";
      return `
        <label class="checklist-row flex items-center justify-between gap-2.5 p-2 rounded-lg border border-slate-200/80 bg-white/80 cursor-pointer select-none">
          <div class="flex items-center gap-2.5 min-w-0">
            <input type="checkbox" value="${escapeHtml(m.id)}" ${isChecked} class="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-amber-400 accent-slate-900 cursor-pointer" />
            <div class="truncate">
              <span class="text-xs font-bold text-slate-900">${displayNick}</span>
              <span class="text-[11px] text-slate-400 ml-1">(${fullName})</span>
            </div>
          </div>
          <span class="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded shrink-0">${role}</span>
        </label>
      `;
    }).join("");

    updateSelectedCount();
  }

  function selectDiscipler(name, preselectedIds = null) {
    hiddenValue.value = name;
    searchInput.value = name;
    suggestionsBox.classList.add("hidden");
    renderChecklistForDiscipler(name, preselectedIds);
  }

  function renderDisciplerSuggestions(queryText = "") {
    const q = queryText.trim().toLowerCase();
    const matches = getUniqueDisciplers().filter(item => item.name.toLowerCase().includes(q));

    if (matches.length === 0) {
      suggestionsBox.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-slate-400">No matching discipler found.</div>`;
    } else {
      suggestionsBox.innerHTML = matches.map(item => `
        <button type="button" data-pick-discipler="${escapeHtml(item.name)}" class="w-full text-left px-3.5 py-2 hover:bg-amber-50/70 transition flex items-center justify-between gap-2">
          <span class="font-bold text-xs text-slate-900">${escapeHtml(item.name)}</span>
          <span class="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">${item.discipleCount} ${item.discipleCount === 1 ? "disciple" : "disciples"}</span>
        </button>
      `).join("");
    }
    suggestionsBox.classList.remove("hidden");
  }

  searchInput.addEventListener("focus", () => renderDisciplerSuggestions(searchInput.value));
  searchInput.addEventListener("input", () => {
    hiddenValue.value = "";
    renderDisciplerSuggestions(searchInput.value);
    renderChecklistForDiscipler("");
  });

  suggestionsBox.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick-discipler]");
    if (btn) selectDiscipler(btn.dataset.pickDiscipler);
  });

  checklistBox.addEventListener("change", updateSelectedCount);
  selectAllBtn.addEventListener("click", () => {
    checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => { cb.checked = true; });
    updateSelectedCount();
  });
  clearAllBtn.addEventListener("click", () => {
    checklistBox.querySelectorAll("input[type='checkbox']").forEach(cb => { cb.checked = false; });
    updateSelectedCount();
  });

  document.addEventListener("click", (e) => {
    if (!searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
      suggestionsBox.classList.add("hidden");
    }
  });

  return {
    setDisciplerAndAttendees(disciplerName, attendeeIds = []) {
      selectDiscipler(disciplerName, attendeeIds);
    },
    getSelectedDiscipleIds() {
      return Array.from(checklistBox.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value);
    },
    getDisciplerName() {
      return hiddenValue.value.trim();
    },
    reset() {
      hiddenValue.value = "";
      searchInput.value = "";
      renderChecklistForDiscipler("");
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

const dashGroupPicker = setupGroupDisciplerWorkflow({
  searchInputId: "dash-group-discipler-search",
  hiddenValueId: "dash-group-discipler-value",
  suggestionsBoxId: "dash-group-discipler-suggestions",
  checklistBoxId: "dash-group-checklist",
  countSpanId: "dash-group-selected-count",
  selectAllBtnId: "dash-group-select-all",
  clearAllBtnId: "dash-group-clear-all"
});

const modalDisciplePicker = setupDiscipleAutocomplete({
  searchInputId: "ev-disciple-search",
  hiddenIdInputId: "ev-disciple",
  disciplerInputId: "ev-discipler",
  suggestionsBoxId: "ev-disciple-suggestions"
});

const modalGroupPicker = setupGroupDisciplerWorkflow({
  searchInputId: "ev-group-discipler-search",
  hiddenValueId: "ev-group-discipler-value",
  suggestionsBoxId: "ev-group-discipler-suggestions",
  checklistBoxId: "ev-group-checklist",
  countSpanId: "ev-group-selected-count",
  selectAllBtnId: "ev-group-select-all",
  clearAllBtnId: "ev-group-clear-all"
});

// ============================================================
// MEETUP FORMAT & ACTIVITY PILL TOGGLES
// ============================================================
function setDashMeetingType(type) {
  document.getElementById("dash-meeting-type").value = type;
  const isOneOnOne = type === "one-on-one";

  document.getElementById("dash-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("dash-group-section").classList.toggle("hidden", isOneOnOne);

  document.querySelectorAll(".dash-type-btn").forEach(btn => {
    const active = btn.dataset.dashType === type;
    btn.className = active
      ? "dash-type-btn py-2 px-3 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition"
      : "dash-type-btn py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition";
  });

  document.querySelector("#dash-submit-btn span").textContent = isOneOnOne
    ? "Save One-on-One Meeting"
    : "Save Group Discipleship Attendance";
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

  document.getElementById("ev-one-on-one-section").classList.toggle("hidden", !isOneOnOne);
  document.getElementById("ev-group-section").classList.toggle("hidden", isOneOnOne);

  document.querySelectorAll(".ev-type-btn").forEach(btn => {
    const active = btn.dataset.evType === type;
    btn.className = active
      ? "ev-type-btn py-2 px-3 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition"
      : "ev-type-btn py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition";
  });

  const isEditing = Boolean(document.getElementById("ev-id").value || document.getElementById("ev-group-batch-id").value);
  document.getElementById("ev-submit-btn").textContent = isEditing
    ? "Save Changes"
    : (isOneOnOne ? "Save Event" : "Save Group Attendance");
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
  const activity = document.getElementById("dash-meeting-activity").value;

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
    } else {
      const disciplerName = dashGroupPicker.getDisciplerName();
      if (!disciplerName) return showDialog("Please select a discipler from the suggestions.", "Missing Discipler");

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
  const captionPrefix = session.meetingType === "group"
    ? `Group — ${session.disciplerName || "Discipler"}`
    : formatDisplayName(allDisciples.find(d => d.id === session.discipleId)).primary;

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
    const leader = member?.discipler || s.disciplerName || "Unassigned";
    disciplerCounts[leader] = (disciplerCounts[leader] || 0) + 1;
  });
  const topLeaderEntry = Object.entries(disciplerCounts).sort((a, b) => b[1] - a[1])[0];

  document.getElementById("dash-
