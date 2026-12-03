import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getFirestore, collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, query, orderBy, enableIndexedDbPersistence, writeBatch 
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

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

enableIndexedDbPersistence(db).catch((err) => console.warn("Offline persistence:", err.code));

// App State
let allDisciples = [];
let allSessions = [];
let activeTab = "dashboard";
let analyticsPeriod = "monthly";
let masterListViewMode = "table"; // "table" | "cards"
let trendChart = null;
let pieChart = null;
let calendarInstance = null;

// Core DOM Refs
const nameFormatSelect = document.getElementById("name-format");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");
const authBanner = document.getElementById("auth-warning-banner");

// Auth Listeners
loginBtn.addEventListener("click", () => signInWithPopup(auth, provider));
logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginBtn.classList.add("hidden");
    logoutBtn.classList.remove("hidden");
    authBanner.classList.add("hidden");
    startRealtimeSync();
  } else {
    loginBtn.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    authBanner.classList.remove("hidden");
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
    btn.className = isTarget
      ? "main-tab-btn py-3.5 text-sm font-semibold border-b-2 border-indigo-600 text-indigo-700 whitespace-nowrap flex items-center gap-2"
      : "main-tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-800 whitespace-nowrap flex items-center gap-2";
  });

  renderCurrentView();
}

document.querySelectorAll(".main-tab-btn, .main-tab-jump").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

nameFormatSelect.addEventListener("change", () => {
  renderCurrentView();
});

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

// Single Source of Truth: Latest meeting date strictly from Calendar `sessions`
function getEffectiveLastMeeting(member) {
  const memberSessions = allSessions
    .filter(s => s.discipleId === member.id && s.date)
    .map(s => s.date)
    .sort((a, b) => b.localeCompare(a));

  return memberSessions[0] || "";
}

// Human-readable elapsed duration + exact month/day calculation
function getTimeSinceLastMeet(dateStr) {
  if (!dateStr) {
    return { totalMonths: null, totalDays: null, text: "—" };
  }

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

  return {
    totalMonths,
    totalDays,
    text: formatted
  };
}

// 4-Tier Global Rule across Whole Master List:
// 1. No meetings yet -> "No Data"
// 2. More than 1 year (> 365 days / >= 12 months) -> "For Evaluation"
// 3. >= 3 months and <= 1 year -> "Inactive"
// 4. < 3 months (or scheduled ahead) -> "Active"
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
      badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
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

function formatLessonTopic(session) {
  const lesson = (session.lesson || "").trim();
  const topic = (session.topic || "").trim();
  if (lesson && topic) return `${lesson} — ${topic}`;
  return lesson || topic || "Discipleship Meetup";
}

// ============================================================
// DISCIPLE NICKNAME AUTOCOMPLETE (SEARCH & SUGGEST)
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
        return (
          nick.toLowerCase().includes(q) ||
          first.toLowerCase().includes(q) ||
          last.toLowerCase().includes(q)
        );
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
        const displayNick = nick || first;
        const fullName = `${first} ${last}`.trim();
        return `
          <button type="button" data-pick-id="${m.id}" class="w-full text-left px-3.5 py-2 hover:bg-indigo-50 transition flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-xs text-slate-900">${displayNick}</span>
              <span class="text-[11px] text-slate-400 ml-1">(${fullName})</span>
            </div>
            <span class="text-[10px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">${m.discipler || "Unassigned"}</span>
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
      if (member) {
        selectMember(member);
      } else {
        hiddenInput.value = "";
        searchInput.value = "";
        disciplerInput.value = "";
      }
    }
  };
}

const dashDisciplePicker = setupDiscipleAutocomplete({
  searchInputId: "dash-disciple-search",
  hiddenIdInputId: "dash-meeting-disciple",
  disciplerInputId: "dash-meeting-discipler",
  suggestionsBoxId: "dash-disciple-suggestions"
});

const modalDisciplePicker = setupDiscipleAutocomplete({
  searchInputId: "ev-disciple-search",
  hiddenIdInputId: "ev-disciple",
  disciplerInputId: "ev-discipler",
  suggestionsBoxId: "ev-disciple-suggestions"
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
  if (!auth.currentUser) return alert("Please sign in first.");

  const discipleId = document.getElementById("dash-meeting-disciple").value;
  if (!discipleId) return alert("Please select a disciple from the nickname suggestions.");

  const date = document.getElementById("dash-meeting-date").value;
  const lesson = document.getElementById("dash-meeting-lesson").value.trim();
  const topic = document.getElementById("dash-meeting-topic").value.trim();

  try {
    await addDoc(collection(db, "sessions"), {
      discipleId,
      date,
      lesson,
      topic,
      createdAt: serverTimestamp()
    });
    dashDisciplePicker.setById("");
    document.getElementById("dash-meeting-lesson").value = "";
    document.getElementById("dash-meeting-topic").value = "";
  } catch (err) {
    console.error(err);
    alert("Failed to save meeting.");
  }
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
    const leader = member?.discipler || "Unassigned";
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

  const recent = [...allSessions]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 8);

  const recentEl = document.getElementById("dash-recent-meetings-list");
  if (recent.length === 0) {
    recentEl.innerHTML = `<p class="text-xs text-slate-400 py-8 text-center">No discipleship meetings recorded yet.</p>`;
    return;
  }

  recentEl.innerHTML = recent.map(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const { primary } = formatDisplayName(member);
    return `
      <div class="py-3 flex items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold text-sm text-slate-900">${primary}</span>
            <span class="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-medium">Discipler: ${member?.discipler || "—"}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            ${s.lesson ? `<span class="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">${s.lesson}</span>` : ""}
            <span class="text-xs text-slate-700 font-medium">${s.topic || ""}</span>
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
        ? "period-btn px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-indigo-700 shadow-2xs"
        : "period-btn px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
    });
    renderAnalytics();
  });
});

function getPeriodCutoffDate(period) {
  const now = new Date();
  const d = new Date(now);
  switch (period) {
    case "weekly": d.setDate(now.getDate() - 7); return { cutoff: d.toISOString().split("T")[0], label: "Last 7 Days" };
    case "monthly": d.setMonth(now.getMonth() - 1); return { cutoff: d.toISOString().split("T")[0], label: "Last 30 Days" };
    case "quarterly": d.setMonth(now.getMonth() - 3); return { cutoff: d.toISOString().split("T")[0], label: "Last 3 Months (Quarter)" };
    case "halfYear": d.setMonth(now.getMonth() - 6); return { cutoff: d.toISOString().split("T")[0], label: "Last 6 Months (Half Year)" };
    case "yearly":
    default: d.setFullYear(now.getFullYear() - 1); return { cutoff: d.toISOString().split("T")[0], label: "Last 12 Months (Yearly)" };
  }
}

function getAnalyticsSnapshot() {
  const { cutoff, label } = getPeriodCutoffDate(analyticsPeriod);
  const periodSessions = allSessions.filter(s => (s.date || "") >= cutoff);

  const disciplerMap = {};
  periodSessions.forEach(s => {
    const m = allDisciples.find(d => d.id === s.discipleId);
    const leader = m?.discipler || "Unassigned";
    disciplerMap[leader] = (disciplerMap[leader] || 0) + 1;
  });
  const topDisciplers = Object.entries(disciplerMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const discipleMap = {};
  periodSessions.forEach(s => {
    discipleMap[s.discipleId] = (discipleMap[s.discipleId] || 0) + 1;
  });
  const topDisciples = Object.entries(discipleMap)
    .map(([id, count]) => {
      const m = allDisciples.find(d => d.id === id);
      return { name: formatDisplayName(m).primary, discipler: m?.discipler || "—", count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return { cutoff, label, periodSessions, topDisciplers, topDisciples };
}

function renderAnalytics() {
  const { label, periodSessions, topDisciplers, topDisciples } = getAnalyticsSnapshot();

  document.getElementById("ana-period-count").textContent = periodSessions.length;
  document.getElementById("ana-period-label").textContent = label;

  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const rate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  document.getElementById("ana-active-rate").textContent = `${rate}%`;
  document.getElementById("ana-active-sub").textContent = `${activeCount} of ${allDisciples.length} members Active`;

  const uniqueReached = new Set(periodSessions.map(s => s.discipleId)).size;
  document.getElementById("ana-unique-disciples").textContent = uniqueReached;

  document.getElementById("top-disciplers-list").innerHTML = topDisciplers.length
    ? topDisciplers.map((item, idx) => `
      <div class="px-5 py-2.5 flex items-center justify-between text-sm">
        <div class="flex items-center gap-3">
          <span class="w-6 h-6 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center">${idx + 1}</span>
          <span class="font-semibold text-slate-800">${item.name}</span>
        </div>
        <span class="text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">${item.count} meetings</span>
      </div>
    `).join("")
    : `<p class="text-xs text-slate-400 p-6 text-center">No meetings logged in this timeframe.</p>`;

  document.getElementById("top-disciples-list").innerHTML = topDisciples.length
    ? topDisciples.map((item, idx) => `
      <div class="px-5 py-2.5 flex items-center justify-between text-sm">
        <div class="flex items-center gap-3">
          <span class="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center">${idx + 1}</span>
          <div>
            <p class="font-semibold text-slate-800">${item.name}</p>
            <p class="text-[11px] text-slate-400">Discipler: ${item.discipler}</p>
          </div>
        </div>
        <span class="text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">${item.count} sessions</span>
      </div>
    `).join("")
    : `<p class="text-xs text-slate-400 p-6 text-center">No sessions logged in this timeframe.</p>`;

  renderCharts(periodSessions);
}

function renderCharts(periodSessions) {
  const monthBuckets = {};
  periodSessions.forEach(s => {
    const ym = (s.date || "").slice(0, 7) || "Unknown";
    monthBuckets[ym] = (monthBuckets[ym] || 0) + 1;
  });
  const sortedKeys = Object.keys(monthBuckets).sort();

  const trendCtx = document.getElementById("meetings-trend-chart");
  if (trendChart) trendChart.destroy();
  trendChart = new Chart(trendCtx, {
    type: "bar",
    data: {
      labels: sortedKeys.length ? sortedKeys : ["No Data"],
      datasets: [{
        label: "Discipleship Meetings",
        data: sortedKeys.length ? sortedKeys.map(k => monthBuckets[k]) : [0],
        backgroundColor: "#4f46e5",
        borderRadius: 6
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });

  const roleCounts = { "Disciple Making Disciple": 0, "Discipler": 0, "Disciple": 0, "Kids Disciple": 0 };
  allDisciples.forEach(d => {
    const r = d.involvement || "Disciple";
    roleCounts[r] = (roleCounts[r] || 0) + 1;
  });

  const pieCtx = document.getElementById("involvement-pie-chart");
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(pieCtx, {
    type: "doughnut",
    data: {
      labels: Object.keys(roleCounts),
      datasets: [{
        data: Object.values(roleCounts),
        backgroundColor: ["#7c3aed", "#4f46e5", "#0284c7", "#0d9488"]
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } } }
  });
}

// Executive Multi-Page PDF Download
document.getElementById("export-analytics-pdf").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { label, periodSessions, topDisciplers, topDisciples } = getAnalyticsSnapshot();

  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 14;
  const generatedDate = new Date().toLocaleDateString("en-PH", {
    year: "numeric", month: "long", day: "numeric"
  });

  docPdf.setFillColor(49, 46, 129);
  docPdf.rect(0, 0, pageWidth, 34, "F");

  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(16);
  docPdf.text("CBC CAVITE DISCIPLESHIP MINISTRY", margin, 14);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(10);
  docPdf.setTextColor(199, 210, 254);
  docPdf.text(`Discipleship Analytics & Monitoring Report  •  ${label}`, margin, 21);
  docPdf.setFontSize(8.5);
  docPdf.text(`Generated on ${generatedDate}`, margin, 28);

  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  const uniqueReached = new Set(periodSessions.map(s => s.discipleId)).size;

  const kpis = [
    { title: "TOTAL MASTERLIST", value: String(allDisciples.length), sub: `${activeCount} Active members` },
    { title: "PERIOD MEETINGS", value: String(periodSessions.length), sub: label },
    { title: "ACTIVE RATE", value: `${activeRate}%`, sub: `${allDisciples.length - activeCount} Non-active` },
    { title: "UNIQUE REACHED", value: String(uniqueReached), sub: "Disciples mentored" }
  ];

  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  let yPos = 42;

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
    docPdf.setTextColor(67, 56, 202);
    docPdf.text(kpi.value, x + 3, yPos + 14);

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(7);
    docPdf.setTextColor(148, 163, 184);
    docPdf.text(kpi.sub, x + 3, yPos + 19.5);
  });

  yPos += 29;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Visual Analytics Overview", margin, yPos);
  yPos += 3;

  const trendCanvas = document.getElementById("meetings-trend-chart");
  const pieCanvas = document.getElementById("involvement-pie-chart");
  if (trendCanvas && pieCanvas) {
    const trendImg = trendCanvas.toDataURL("image/png", 1.0);
    const pieImg = pieCanvas.toDataURL("image/png", 1.0);

    docPdf.setDrawColor(226, 232, 240);
    docPdf.roundedRect(margin, yPos, 114, 54, 2, 2, "S");
    docPdf.addImage(trendImg, "PNG", margin + 2, yPos + 2, 110, 50);

    docPdf.roundedRect(margin + 118, yPos, 64, 54, 2, 2, "S");
    docPdf.addImage(pieImg, "PNG", margin + 120, yPos + 2, 60, 50);
    yPos += 62;
  }

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Most Active Disciplers (Top 10)", margin, yPos);

  docPdf.autoTable({
    startY: yPos + 3,
    margin: { left: margin, right: margin },
    head: [["Rank", "Discipler Name", "Meetings Led"]],
    body: topDisciplers.length
      ? topDisciplers.map((d, idx) => [`#${idx + 1}`, d.name, `${d.count} sessions`])
      : [["—", "No meetings recorded in this period", "0"]],
    theme: "striped",
    headStyles: { fillColor: [67, 56, 202], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 18 }, 2: { cellWidth: 35, halign: "right" } }
  });

  let nextY = docPdf.lastAutoTable.finalY + 9;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Most Active Disciples (Top 10)", margin, nextY);

  docPdf.autoTable({
    startY: nextY + 3,
    margin: { left: margin, right: margin },
    head: [["Rank", "Disciple Name", "Assigned Discipler", "Sessions Attended"]],
    body: topDisciples.length
      ? topDisciples.map((d, idx) => [`#${idx + 1}`, d.name, d.discipler, `${d.count} sessions`])
      : [["—", "No sessions recorded in this period", "—", "0"]],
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

  const sortedSessions = [...periodSessions].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  docPdf.autoTable({
    startY: nextY + 3,
    margin: { left: margin, right: margin },
    head: [["Date", "Disciple", "Discipler", "Lesson", "Topic"]],
    body: sortedSessions.length
      ? sortedSessions.map(s => {
          const m = allDisciples.find(d => d.id === s.discipleId);
          return [
            s.date || "—",
            formatDisplayName(m).primary,
            m?.discipler || "—",
            s.lesson || "—",
            s.topic || "—"
          ];
        })
      : [["—", "No meetings logged in this timeframe", "—", "—", "—"]],
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8, fontStyle: "bold" },
    bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 38 }, 2: { cellWidth: 30 } }
  });

  const totalPages = docPdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    docPdf.setPage(p);
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8);
    docPdf.setTextColor(148, 163, 184);
    docPdf.text("CBC Cavite Discipleship Monitoring System — Confidential Ministry Report", margin, pageHeight - 8);
    docPdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 18, pageHeight - 8);
  }

  docPdf.save(`CBC_Cavite_Discipleship_Report_${analyticsPeriod}_${new Date().toISOString().slice(0, 10)}.pdf`);
});

document.getElementById("export-analytics-csv").addEventListener("click", () => {
  const { label, topDisciplers, topDisciples } = getAnalyticsSnapshot();
  let csv = `CBC Cavite Discipleship Analytics (${label})\n\n`;
  csv += "TOP 10 DISCIPLERS\nRank,Discipler,Meetings Led\n";
  topDisciplers.forEach((d, i) => { csv += `${i + 1},"${d.name}",${d.count}\n`; });
  csv += "\nTOP 10 DISCIPLES\nRank,Disciple,Discipler,Sessions Attended\n";
  topDisciples.forEach((d, i) => { csv += `${i + 1},"${d.name}","${d.discipler}",${d.count}\n`; });

  downloadFile(csv, `CBC_Discipleship_Analytics_${analyticsPeriod}.csv`, "text/csv");
});

document.getElementById("export-analytics-json").addEventListener("click", () => {
  const snapshot = getAnalyticsSnapshot();
  downloadFile(JSON.stringify(snapshot, null, 2), `CBC_Discipleship_Analytics_${analyticsPeriod}.json`, "application/json");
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
// 3. MASTER LIST (4-TIER CALENDAR-SYNCED STATUSES)
// ============================================================
document.getElementById("ml-view-table").addEventListener("click", () => {
  masterListViewMode = "table";
  document.getElementById("ml-table-container").classList.remove("hidden");
  document.getElementById("ml-cards-container").classList.add("hidden");
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-indigo-700 shadow-2xs";
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  renderMasterList();
});

document.getElementById("ml-view-cards").addEventListener("click", () => {
  masterListViewMode = "cards";
  document.getElementById("ml-cards-container").classList.remove("hidden");
  document.getElementById("ml-table-container").classList.add("hidden");
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-indigo-700 shadow-2xs";
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  renderMasterList();
});

["ml-filter-involvement", "ml-filter-activity"].forEach(id => {
  document.getElementById(id).addEventListener("change", renderMasterList);
});
document.getElementById("ml-search-input").addEventListener("input", renderMasterList);

document.getElementById("member-add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("Please sign in first.");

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
    tbody.innerHTML = filtered.map(d => {
      const { primary, secondary } = formatDisplayName(d);
      const lastMeet = getEffectiveLastMeeting(d);
      const sinceInfo = getTimeSinceLastMeet(lastMeet);
      const { effectiveStatus, reason, badgeClass } = getComputedActivity(d);

      return `
        <tr class="hover:bg-slate-50 transition">
          <td class="p-3.5">
            <div class="font-semibold text-slate-900">${primary}</div>
            ${secondary ? `<div class="text-[11px] text-slate-400">${secondary}</div>` : ""}
          </td>
          <td class="p-3.5">
            <input type="text" data-inline="discipler" data-id="${d.id}" value="${d.discipler || ""}" class="border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-2 py-1 text-xs w-32 bg-transparent focus:bg-white" />
          </td>
          <td class="p-3.5">
            <select data-inline="involvement" data-id="${d.id}" class="border border-slate-200 rounded px-2 py-1 text-xs bg-white">
              ${["Kids Disciple", "Disciple", "Discipler", "Disciple Making Disciple"].map(r =>
                `<option value="${r}" ${d.involvement === r ? "selected" : ""}>${r}</option>`
              ).join("")}
            </select>
          </td>
          <td class="p-3.5">
            <div class="flex items-center gap-2">
              <span class="text-xs font-medium text-slate-700">${formatReadableDate(lastMeet)}</span>
              <button data-action="quick-cal-log" data-id="${d.id}" title="Log new meetup on Calendar" class="text-[11px] text-indigo-600 hover:bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                + Meet
              </button>
            </div>
          </td>
          <td class="p-3.5">
            <span class="text-xs text-slate-500">${sinceInfo.text}</span>
          </td>
          <td class="p-3.5">
            <div class="flex flex-col items-start gap-0.5">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeClass}">
                ${effectiveStatus}
              </span>
              <span class="text-[10px] text-slate-400">${reason}</span>
            </div>
          </td>
          <td class="p-3.5 text-right space-x-2">
            <button data-action="open-drawer" data-id="${d.id}" class="text-indigo-600 hover:underline text-xs font-semibold">Edit All</button>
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
          <div data-action="open-drawer" data-id="${d.id}" class="notion-card cursor-pointer bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div class="flex justify-between items-start gap-2">
              <p class="font-bold text-sm text-slate-900 leading-snug">${primary}</p>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${cardBadgeClass}">${effectiveStatus}</span>
            </div>
            ${secondary ? `<p class="text-[11px] text-slate-400">${secondary}</p>` : ""}
            <div class="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
              <div class="flex justify-between">
                <span class="text-slate-400">Discipler:</span>
                <span class="font-semibold text-slate-800">${d.discipler || "—"}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Recent Meeting:</span>
                <span class="font-medium text-indigo-700">${formatReadableDate(lastMeet)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Elapsed:</span>
                <span class="text-slate-500">${sinceInfo.text}</span>
              </div>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-slate-100/90 p-3 rounded-xl border border-slate-200 space-y-2.5">
          <div class="flex justify-between items-center px-1">
            <span class="px-2 py-0.5 rounded text-xs font-bold ${col.pill}">${col.title}</span>
            <span class="text-xs font-bold text-slate-400">${items.length}</span>
          </div>
          <div class="space-y-2.5">${cardsHtml || `<p class="text-xs text-slate-400 text-center py-6">Empty</p>`}</div>
        </div>
      `;
    }).join("");
  }
}

document.addEventListener("change", async (e) => {
  const inlineField = e.target.dataset?.inline;
  const id = e.target.dataset?.id;
  if (!inlineField || !id) return;

  await updateDoc(doc(db, "disciples", id), {
    [inlineField]: e.target.value.trim(),
    updatedAt: serverTimestamp()
  });
});

// ============================================================
// 4. CALENDAR OF MEETINGS (COHESIVE INDIGO & SLATE THEME)
// ============================================================
function getRoleEventTheme(involvement) {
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

function renderCalendar() {
  const calEl = document.getElementById("fullcalendar-el");
  if (!calEl || !window.FullCalendar) return;

  const events = allSessions
    .filter(s => s.date)
    .map(s => {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const { primary } = formatDisplayName(member);

      return {
        id: s.id,
        title: `${primary} — ${formatLessonTopic(s)}`,
        start: s.date,
        allDay: true,
        extendedProps: {
          ...s,
          memberName: primary,
          involvement: member?.involvement || "Disciple",
          lessonTopicText: formatLessonTopic(s)
        }
      };
    });

  if (!calendarInstance) {
    calendarInstance = new FullCalendar.Calendar(calEl, {
      initialView: "dayGridMonth",
      height: "auto",
      expandRows: true,
      nowIndicator: true,
      buttonText: {
        today: "Today",
        month: "Month",
        week: "Week",
        day: "Day",
        list: "Agenda"
      },
      headerToolbar: {
        left: "prev,next today",
        center: "title",
        right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth"
      },
      editable: true,
      selectable: true,
      dayMaxEvents: 3,
      events,
      eventContent: (arg) => {
        const props = arg.event.extendedProps;
        const theme = getRoleEventTheme(props.involvement);
        const wrapper = document.createElement("div");
        wrapper.className = `w-full px-2 py-1 rounded-md text-[11px] leading-tight transition cursor-pointer shadow-2xs truncate ${theme.pillClass}`;
        wrapper.innerHTML = `
          <div class="font-bold truncate">${props.memberName}</div>
          <div class="text-[10px] opacity-80 truncate">${props.lessonTopicText}</div>
        `;
        return { domNodes: [wrapper] };
      },
      select: (info) => {
        const datePart = info.startStr.split("T")[0];
        openEventModal({ date: datePart });
      },
      eventClick: (info) => {
        openEventModal(info.event.extendedProps);
      },
      eventDrop: async (info) => {
        const newDate = info.event.startStr.split("T")[0];
        await updateDoc(doc(db, "sessions", info.event.id), {
          date: newDate
        });
      }
    });
    calendarInstance.render();
  } else {
    calendarInstance.removeAllEvents();
    calendarInstance.addEventSource(events);
  }

  requestAnimationFrame(() => {
    calendarInstance.updateSize();
  });
}

// Event Modal Logic
const eventModal = document.getElementById("event-modal");
const deleteEventBtn = document.getElementById("delete-event-btn");

function openEventModal(ev = {}) {
  document.getElementById("ev-id").value = ev.id || "";
  document.getElementById("event-modal-title").textContent = ev.id ? "Edit Discipleship Meetup" : "Schedule Discipleship Meetup";
  modalDisciplePicker.setById(ev.discipleId || "");
  document.getElementById("ev-date").value = ev.date || new Date().toISOString().split("T")[0];
  document.getElementById("ev-lesson").value = ev.lesson || "";
  document.getElementById("ev-topic").value = ev.topic || "";

  deleteEventBtn.classList.toggle("hidden", !ev.id);
  eventModal.classList.remove("hidden");
}

function closeEventModal() {
  eventModal.classList.add("hidden");
}

document.getElementById("cal-new-event-btn").addEventListener("click", () => openEventModal());
document.getElementById("close-event-modal").addEventListener("click", closeEventModal);
document.getElementById("cancel-event-modal").addEventListener("click", closeEventModal);

document.getElementById("event-modal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("Please sign in first.");

  const id = document.getElementById("ev-id").value;
  const discipleId = document.getElementById("ev-disciple").value;
  if (!discipleId) return alert("Please select a disciple from the nickname suggestions.");

  const payload = {
    discipleId,
    date: document.getElementById("ev-date").value,
    lesson: document.getElementById("ev-lesson").value.trim(),
    topic: document.getElementById("ev-topic").value.trim()
  };

  if (id) {
    await updateDoc(doc(db, "sessions", id), payload);
  } else {
    await addDoc(collection(db, "sessions"), { ...payload, createdAt: serverTimestamp() });
  }
  closeEventModal();
});

deleteEventBtn.addEventListener("click", async () => {
  const id = document.getElementById("ev-id").value;
  if (id && confirm("Remove this scheduled meetup?")) {
    await deleteDoc(doc(db, "sessions", id));
    closeEventModal();
  }
});

// ============================================================
// NOTION SLIDE-OVER DRAWER & QUICK-LOG TRIGGERS
// ============================================================
const drawer = document.getElementById("notion-drawer");
const drawerBackdrop = document.getElementById("notion-drawer-backdrop");
let activeDrawerMemberId = null;

document.addEventListener("click", (e) => {
  const quickCalBtn = e.target.closest("[data-action='quick-cal-log']");
  if (quickCalBtn) {
    e.stopPropagation();
    openEventModal({ discipleId: quickCalBtn.dataset.id });
    return;
  }

  const trigger = e.target.closest("[data-action='open-drawer']");
  if (trigger) openMemberDrawer(trigger.dataset.id);
});

document.getElementById("drawer-log-calendar-btn").addEventListener("click", () => {
  if (activeDrawerMemberId) {
    const targetId = activeDrawerMemberId;
    closeMemberDrawer();
    openEventModal({ discipleId: targetId });
  }
});

function openMemberDrawer(id) {
  const m = allDisciples.find(d => d.id === id);
  if (!m) return;
  activeDrawerMemberId = id;

  const { first, last, nick } = getParsedNames(m);
  const lastMeet = getEffectiveLastMeeting(m);
  const sinceInfo = getTimeSinceLastMeet(lastMeet);
  const { effectiveStatus, reason, badgeClass } = getComputedActivity(m);

  document.getElementById("drawer-id").value = m.id;
  document.getElementById("drawer-nickname").value = nick;
  document.getElementById("drawer-firstName").value = first;
  document.getElementById("drawer-lastName").value = last;
  document.getElementById("drawer-discipler").value = m.discipler || "";
  document.getElementById("drawer-involvement").value = m.involvement || "Disciple";
  document.getElementById("drawer-recentMeeting-display").textContent = formatReadableDate(lastMeet);
  document.getElementById("drawer-daysSince-display").textContent = sinceInfo.text;

  const statusBadge = document.getElementById("drawer-status-badge");
  statusBadge.textContent = effectiveStatus;
  statusBadge.className = `px-2.5 py-1 rounded-full text-xs font-semibold ${badgeClass}`;
  document.getElementById("drawer-status-reason").textContent = reason;

  const memberLogs = allSessions
    .filter(s => s.discipleId === id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  document.getElementById("drawer-sessions-list").innerHTML = memberLogs.length
    ? memberLogs.map(l => `
      <div class="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
        <div class="flex justify-between font-bold text-slate-800">
          <span>${l.lesson || "Lesson"}</span>
          <span class="text-indigo-600">${formatReadableDate(l.date)}</span>
        </div>
        ${l.topic ? `<p class="text-slate-600 mt-1">${l.topic}</p>` : ""}
      </div>
    `).join("")
    : `<p class="text-xs text-slate-400 italic">No meetings logged on the Calendar yet — status is No Data.</p>`;

  drawerBackdrop.classList.remove("hidden");
  drawer.classList.remove("translate-x-full");
}

function closeMemberDrawer() {
  drawer.classList.add("translate-x-full");
  drawerBackdrop.classList.add("hidden");
  activeDrawerMemberId = null;
}

document.getElementById("close-drawer-btn").addEventListener("click", closeMemberDrawer);
drawerBackdrop.addEventListener("click", closeMemberDrawer);

document.getElementById("drawer-edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("drawer-id").value;
  const firstName = document.getElementById("drawer-firstName").value.trim();
  const lastName = document.getElementById("drawer-lastName").value.trim();
  const nickname = document.getElementById("drawer-nickname").value.trim();

  await updateDoc(doc(db, "disciples", id), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname: nickname || firstName,
    discipler: document.getElementById("drawer-discipler").value.trim(),
    involvement: document.getElementById("drawer-involvement").value,
    updatedAt: serverTimestamp()
  });
  closeMemberDrawer();
});

document.getElementById("drawer-delete-member").addEventListener("click", async () => {
  const id = document.getElementById("drawer-id").value;
  if (id && confirm("Permanently remove this member from the Master List?")) {
    await deleteDoc(doc(db, "disciples", id));
    closeMemberDrawer();
  }
});

// CSV Importer
document.getElementById("csv-upload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file || !auth.currentUser) return alert("Please sign in before importing a CSV.");

  const reader = new FileReader();
  reader.onload = async (event) => {
    const lines = event.target.result.split(/\r?\n/).filter(l => l.trim() !== "");
    if (lines.length < 2) return alert("CSV appears empty.");

    const parseCSVRow = (row) => {
      const res = [];
      let cur = "", inQuotes = false;
      for (let ch of row) {
        if (ch === '"') inQuotes = !inQuotes;
        else if (ch === ',' && !inQuotes) { res.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      res.push(cur.trim());
      return res;
    };

    const headers = parseCSVRow(lines[0]).map(h => h.toLowerCase());
    const batch = writeBatch(db);
    let count = 0;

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

      batch.set(doc(collection(db, "disciples")), {
        firstName: parsed.first,
        lastName: parsed.last,
        fullName: `${parsed.last}, ${parsed.first}`.replace(/^,\s*/, ""),
        nickname: getCol("nickname") || parsed.first,
        discipler: getCol("discipler") || "Unassigned",
        involvement: getCol("involvement") || "Disciple",
        updatedAt: serverTimestamp()
      });
      count++;
    }

    await batch.commit();
    alert(`Imported ${count} members into Firestore!`);
    e.target.value = "";
  };
  reader.readAsText(file);
});
