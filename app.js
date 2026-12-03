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
  populateDiscipleSelects();
  renderCurrentView();
});

// ============================================================
// NAME FORMATTING & LAST MEETING HELPERS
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

function getEffectiveLastMeeting(member) {
  const memberSessions = allSessions
    .filter(s => s.discipleId === member.id && s.date)
    .map(s => s.date)
    .sort((a, b) => b.localeCompare(a));

  const latestSessionDate = memberSessions[0] || "";
  const manualDate = member.lastMeeting || "";

  if (latestSessionDate && manualDate) {
    return latestSessionDate > manualDate ? latestSessionDate : manualDate;
  }
  return latestSessionDate || manualDate || "";
}

function normalizeActivity(val) {
  return (val || "").toLowerCase() === "inactive" ? "Inactive" : "Active";
}

// ============================================================
// REAL-TIME FIRESTORE SYNC
// ============================================================
function startRealtimeSync() {
  onSnapshot(query(collection(db, "disciples"), orderBy("fullName", "asc")), (snap) => {
    allDisciples = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    populateDiscipleSelects();
    renderCurrentView();
  });

  onSnapshot(collection(db, "sessions"), (snap) => {
    allSessions = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderCurrentView();
  });
}

function populateDiscipleSelects() {
  const optionsHtml = allDisciples.map(d => {
    const { primary } = formatDisplayName(d);
    return `<option value="${d.id}">${primary} — Discipler: ${d.discipler || "None"}</option>`;
  }).join("");

  document.getElementById("dash-meeting-disciple").innerHTML = optionsHtml;
  document.getElementById("ev-disciple").innerHTML = optionsHtml;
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
  const date = document.getElementById("dash-meeting-date").value;
  const startTime = document.getElementById("dash-meeting-start").value;
  const endTime = document.getElementById("dash-meeting-end").value;
  const topic = document.getElementById("dash-meeting-topic").value.trim();
  const notes = document.getElementById("dash-meeting-notes").value.trim();

  try {
    await addDoc(collection(db, "sessions"), {
      discipleId,
      date,
      startTime,
      endTime,
      topic,
      notes,
      createdAt: serverTimestamp()
    });
    await updateDoc(doc(db, "disciples", discipleId), {
      lastMeeting: date,
      updatedAt: serverTimestamp()
    });
    document.getElementById("dash-meeting-topic").value = "";
    document.getElementById("dash-meeting-notes").value = "";
  } catch (err) {
    console.error(err);
    alert("Failed to save meeting.");
  }
});

function renderDashboard() {
  const total = allDisciples.length;
  const activeCount = allDisciples.filter(d => normalizeActivity(d.activity) === "Active").length;
  const inactiveCount = total - activeCount;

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
  document.getElementById("dash-stat-inactive-sub").textContent = `${inactiveCount} Inactive`;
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
          <div class="flex items-center gap-2">
            <span class="font-semibold text-sm text-slate-900">${primary}</span>
            <span class="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-medium">Discipler: ${member?.discipler || "—"}</span>
          </div>
          <p class="text-xs text-slate-700 mt-0.5 font-medium">${s.topic}</p>
          ${s.notes ? `<p class="text-xs text-slate-500 mt-0.5">${s.notes}</p>` : ""}
        </div>
        <div class="text-right shrink-0">
          <span class="text-xs font-bold text-slate-700">${s.date}</span>
          ${s.startTime ? `<p class="text-[11px] text-slate-400">${s.startTime}</p>` : ""}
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

  const activeCount = allDisciples.filter(d => normalizeActivity(d.activity) === "Active").length;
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

  // 1. Branded Executive Header Banner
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

  // 2. KPI Summary Cards
  const activeCount = allDisciples.filter(d => normalizeActivity(d.activity) === "Active").length;
  const activeRate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  const uniqueReached = new Set(periodSessions.map(s => s.discipleId)).size;

  const kpis = [
    { title: "TOTAL MASTERLIST", value: String(allDisciples.length), sub: `${activeCount} Active members` },
    { title: "PERIOD MEETINGS", value: String(periodSessions.length), sub: label },
    { title: "ACTIVE RATE", value: `${activeRate}%`, sub: `${allDisciples.length - activeCount} Inactive` },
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

  // 3. Embed High-Res Charts Side-by-Side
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

  // 4. Top 10 Most Active Disciplers Table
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

  // 5. Top 10 Most Active Disciples Table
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

  // 6. Recent Discipleship Meetings Log Table
  nextY = docPdf.lastAutoTable.finalY + 9;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Discipleship Meeting Log (Selected Period)", margin, nextY);

  const sortedSessions = [...periodSessions].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  docPdf.autoTable({
    startY: nextY + 3,
    margin: { left: margin, right: margin },
    head: [["Date", "Disciple", "Discipler", "Topic / Lesson", "Notes"]],
    body: sortedSessions.length
      ? sortedSessions.map(s => {
          const m = allDisciples.find(d => d.id === s.discipleId);
          return [
            s.date || "—",
            formatDisplayName(m).primary,
            m?.discipler || "—",
            s.topic || "—",
            s.notes || "—"
          ];
        })
      : [["—", "No meetings logged in this timeframe", "—", "—", "—"]],
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8, fontStyle: "bold" },
    bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 38 }, 2: { cellWidth: 30 } }
  });

  // 7. Footer with Automatic Page Numbers
  const totalPages = docPdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    docPdf.setPage(p);
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8);
    docPdf.setText
