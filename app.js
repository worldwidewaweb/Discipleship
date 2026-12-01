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

enableIndexedDbPersistence(db).catch((err) => {
  console.warn("Offline persistence warning:", err.code);
});

// Global State
let allDisciples = [];
let allSessions = [];
let activeTab = "masterlist";
let notionSubView = "board";
let calendarSubView = "grid";
let currentCalDate = new Date(); // Tracks viewed month/year
let currentDrawerDiscipleId = null;

// DOM Elements
const form = document.getElementById("disciple-form");
const tableBody = document.getElementById("disciples-table-body");
const searchInput = document.getElementById("search-input");
const roleFilter = document.getElementById("filter-involvement");
const nameFormatSelect = document.getElementById("name-format");
const csvUpload = document.getElementById("csv-upload");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");

// Tabs & Views
const tabBtnMasterlist = document.getElementById("tab-btn-masterlist");
const tabBtnNotion = document.getElementById("tab-btn-notion");
const tabBtnCalendar = document.getElementById("tab-btn-calendar");
const viewMasterlist = document.getElementById("view-masterlist");
const viewNotion = document.getElementById("view-notion");
const viewCalendar = document.getElementById("view-calendar");

// Notion Sub-views
const notionSubBoardBtn = document.getElementById("notion-sub-board");
const notionSubDisciplerBtn = document.getElementById("notion-sub-discipler");
const notionBoardContainer = document.getElementById("notion-board-container");
const notionGroupedContainer = document.getElementById("notion-grouped-container");

// Calendar Elements
const calMonthLabel = document.getElementById("cal-month-label");
const calDaysGrid = document.getElementById("calendar-days-grid");
const calGridWrapper = document.getElementById("calendar-grid-wrapper");
const calSimpleWrapper = document.getElementById("calendar-simple-wrapper");
const calSubGridBtn = document.getElementById("cal-sub-grid");
const calSubSimpleBtn = document.getElementById("cal-sub-simple");
const simpleStatusFilter = document.getElementById("simple-status-filter");

// Meetup Modal Elements
const meetupModal = document.getElementById("meetup-modal");
const meetupForm = document.getElementById("calendar-meetup-form");
const meetupDiscipleSelect = document.getElementById("meetup-disciple-select");
const meetupDateInput = document.getElementById("meetup-date-input");

// Drawer Elements
const drawer = document.getElementById("notion-drawer");
const drawerBackdrop = document.getElementById("notion-drawer-backdrop");
const closeDrawerBtn = document.getElementById("close-drawer-btn");
const drawerEditForm = document.getElementById("drawer-edit-form");
const sessionLogForm = document.getElementById("session-log-form");
const sessionLogsList = document.getElementById("session-logs-list");

// Auth Listeners
loginBtn.addEventListener("click", () => signInWithPopup(auth, provider));
logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginBtn.classList.add("hidden");
    logoutBtn.classList.remove("hidden");
    listenToData();
  } else {
    loginBtn.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-500">Please sign in with Google to view and manage the CBC Cavite Masterlist.</td></tr>`;
  }
});

// ==========================================
// MAIN TAB NAVIGATION
// ==========================================
function switchMainTab(tab) {
  activeTab = tab;
  viewMasterlist.classList.toggle("hidden", tab !== "masterlist");
  viewNotion.classList.toggle("hidden", tab !== "notion");
  viewCalendar.classList.toggle("hidden", tab !== "calendar");

  const activeClass = "tab-btn py-3.5 text-sm font-semibold border-b-2 border-indigo-600 text-indigo-700 flex items-center gap-2";
  const inactiveClass = "tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-800 flex items-center gap-2";

  tabBtnMasterlist.className = tab === "masterlist" ? activeClass : inactiveClass;
  tabBtnNotion.className = tab === "notion" ? activeClass : inactiveClass;
  tabBtnCalendar.className = tab === "calendar" ? activeClass : inactiveClass;

  applyFilters();
}

tabBtnMasterlist.addEventListener("click", () => switchMainTab("masterlist"));
tabBtnNotion.addEventListener("click", () => switchMainTab("notion"));
tabBtnCalendar.addEventListener("click", () => switchMainTab("calendar"));

// Notion Sub-view Switching
notionSubBoardBtn.addEventListener("click", () => {
  notionSubView = "board";
  notionBoardContainer.classList.remove("hidden");
  notionGroupedContainer.classList.add("hidden");
  notionSubBoardBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs";
  notionSubDisciplerBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  applyFilters();
});

notionSubDisciplerBtn.addEventListener("click", () => {
  notionSubView = "grouped";
  notionGroupedContainer.classList.remove("hidden");
  notionBoardContainer.classList.add("hidden");
  notionSubDisciplerBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs";
  notionSubBoardBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  applyFilters();
});

// Calendar Sub-view Switching (Grid vs Simplified)
calSubGridBtn.addEventListener("click", () => {
  calendarSubView = "grid";
  calGridWrapper.classList.remove("hidden");
  calSimpleWrapper.classList.add("hidden");
  calSubGridBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs";
  calSubSimpleBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  applyFilters();
});

calSubSimpleBtn.addEventListener("click", () => {
  calendarSubView = "simple";
  calSimpleWrapper.classList.remove("hidden");
  calGridWrapper.classList.add("hidden");
  calSubSimpleBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs";
  calSubGridBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900";
  applyFilters();
});

// Calendar Month Navigation
document.getElementById("cal-prev-month").addEventListener("click", () => {
  currentCalDate = new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() - 1, 1);
  applyFilters();
});
document.getElementById("cal-next-month").addEventListener("click", () => {
  currentCalDate = new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() + 1, 1);
  applyFilters();
});
document.getElementById("cal-today-btn").addEventListener("click", () => {
  currentCalDate = new Date();
  applyFilters();
});
simpleStatusFilter.addEventListener("change", applyFilters);

// ==========================================
// NAME PARSING & FORMATTING HELPERS
// ==========================================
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
      return { primary: nick || first || lastFirst, secondary: firstLast ? `${firstLast}` : "" };
    case "nicknameFull":
      return { primary: nick ? `${nick} (${firstLast})` : firstLast, secondary: "" };
    case "lastFirst":
    default:
      return { primary: lastFirst, secondary: nick ? `Nickname: ${nick}` : "" };
  }
}

// ==========================================
// FIRESTORE REAL-TIME LISTENERS & CRUD
// ==========================================
function listenToData() {
  onSnapshot(query(collection(db, "disciples"), orderBy("fullName", "asc")), (snapshot) => {
    allDisciples = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    populateMemberDropdown();
    updateStats();
    applyFilters();
  });

  onSnapshot(collection(db, "sessions"), (snapshot) => {
    allSessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    updateStats();
    applyFilters();
    if (currentDrawerDiscipleId) renderDrawerSessions(currentDrawerDiscipleId);
  });
}

function updateStats() {
  document.getElementById("stat-total").textContent = allDisciples.length;
  document.getElementById("stat-leaders").textContent = allDisciples.filter(d => 
    d.involvement === "Disciple Making Disciple" || d.involvement === "Discipler"
  ).length;
  document.getElementById("stat-followup").textContent = allDisciples.filter(d => 
    d.activity && d.activity !== "Active"
  ).length;

  // Count meetups in currently viewed month
  const year = currentCalDate.getFullYear();
  const monthPrefix = `${year}-${String(currentCalDate.getMonth() + 1).padStart(2, "0")}`;
  const monthMeetups = allSessions.filter(s => (s.date || "").startsWith(monthPrefix));
  document.getElementById("stat-meetups").textContent = monthMeetups.length;
}

function populateMemberDropdown() {
  meetupDiscipleSelect.innerHTML = allDisciples.map(d => {
    const { primary } = formatDisplayName(d);
    return `<option value="${d.id}">${primary} (${d.discipler || "No Discipler"})</option>`;
  }).join("");
}

// Create Member Record
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("Please sign in first.");

  const firstName = document.getElementById("firstName").value.trim();
  const lastName = document.getElementById("lastName").value.trim();
  const nickname = document.getElementById("nickname").value.trim();

  try {
    await addDoc(collection(db, "disciples"), {
      firstName,
      lastName,
      fullName: `${lastName}, ${firstName}`,
      nickname: nickname || firstName,
      discipler: document.getElementById("discipler").value.trim(),
      involvement: document.getElementById("involvement").value,
      whiteLesson: false,
      massDiscipleship: "Pending",
      activity: document.getElementById("activity").value,
      updatedAt: serverTimestamp()
    });
    form.reset();
  } catch (error) {
    console.error("Error adding record:", error);
    alert("Failed to save record.");
  }
});

// CSV Import
csvUpload.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file || !auth.currentUser) return alert("Please sign in before importing a CSV.");

  const reader = new FileReader();
  reader.onload = async (event) => {
    const lines = event.target.result.split(/\r?\n/).filter(line => line.trim() !== "");
    if (lines.length < 2) return alert("CSV file appears empty.");

    const parseCSVRow = (row) => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let char of row) {
        if (char === '"') inQuotes = !inQuotes;
        else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ""; }
        else current += char;
      }
      result.push(current.trim());
      return result;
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
      const newDocRef = doc(collection(db, "disciples"));

      batch.set(newDocRef, {
        firstName: parsed.first,
        lastName: parsed.last,
        fullName: `${parsed.last}, ${parsed.first}`.replace(/^,\s*/, ""),
        sex: getCol("sex") || "",
        nickname: getCol("nickname") || parsed.first,
        discipler: getCol("discipler") || "Unassigned",
        involvement: getCol("involvement") || "Disciple",
        whiteLesson: getCol("white lesson").toUpperCase() === "TRUE",
        massDiscipleship: getCol("mass discipleship") || "Pending",
        activity: getCol("activity") || getCol("column 1") || "Active",
        updatedAt: serverTimestamp()
      });
      count++;
    }

    try {
      await batch.commit();
      alert(`Successfully imported ${count} records into Firestore!`);
      csvUpload.value = "";
    } catch (err) {
      console.error("Batch import failed:", err);
      alert("Import failed.");
    }
  };
  reader.readAsText(file);
});

// Filter & Render Router
function applyFilters() {
  const term = searchInput.value.toLowerCase();
  const role = roleFilter.value;

  const filtered = allDisciples.filter(d => {
    const matchesSearch = 
      (d.fullName || "").toLowerCase().includes(term) ||
      (d.firstName || "").toLowerCase().includes(term) ||
      (d.lastName || "").toLowerCase().includes(term) ||
      (d.nickname || "").toLowerCase().includes(term) ||
      (d.discipler || "").toLowerCase().includes(term);
    const matchesRole = role === "ALL" || d.involvement === role;
    return matchesSearch && matchesRole;
  });

  populateMemberDropdown();
  updateStats();

  if (activeTab === "masterlist") {
    renderMasterlistTable(filtered);
  } else if (activeTab === "notion") {
    renderNotionView(filtered);
  } else if (activeTab === "calendar") {
    renderCalendarTab(filtered);
  }
}

searchInput.addEventListener("input", applyFilters);
roleFilter.addEventListener("change", applyFilters);
nameFormatSelect.addEventListener("change", applyFilters);

// ==========================================
// TAB 1: MASTERLIST TABLE
// ==========================================
function renderMasterlistTable(list) {
  tableBody.innerHTML = "";
  list.forEach((d) => {
    const { primary, secondary } = formatDisplayName(d);
    const isConditional = d.activity && d.activity !== "Active";
    const statusBadge = isConditional 
      ? `<span class="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-medium">${d.activity}</span>`
      : `<span class="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">Active</span>`;

    const roleColor = d.involvement === "Disciple Making Disciple" ? "bg-purple-100 text-purple-800" :
                      d.involvement === "Discipler" ? "bg-indigo-100 text-indigo-700" : "bg-sky-50 text-sky-700";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td class="p-4">
        <div class="font-semibold text-slate-900">${primary}</div>
        ${secondary ? `<div class="text-xs text-slate-500">${secondary}</div>` : ""}
      </td>
      <td class="p-4 text-slate-700 font-medium">${d.discipler || "-"}</td>
      <td class="p-4">
        <span class="px-2.5 py-1 ${roleColor} rounded-md text-xs font-medium">${d.involvement || "Disciple"}</span>
      </td>
      <td class="p-4 text-xs space-y-1">
        <button data-action="toggle-white" data-id="${d.id}" class="hover:underline ${d.whiteLesson ? 'text-emerald-600 font-semibold' : 'text-slate-400'}">
          ${d.whiteLesson ? '☑ White Lesson' : '☐ White Lesson'}
        </button>
        <div class="text-slate-500">Mass Disc: <span class="font-medium text-slate-700">${d.massDiscipleship || 'Pending'}</span></div>
      </td>
      <td class="p-4">${statusBadge}</td>
      <td class="p-4 text-right space-x-2">
        <button data-action="open-drawer" data-id="${d.id}" class="text-indigo-600 hover:underline text-xs font-semibold">Edit / Notes</button>
        <button data-action="delete" data-id="${d.id}" class="text-rose-600 hover:underline text-xs font-medium">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

// ==========================================
// TAB 2: NOTION MONITORING VIEW
// ==========================================
function renderNotionView(list) {
  if (notionSubView === "board") {
    const columns = [
      { title: "Kids Disciple", badge: "bg-teal-100 text-teal-800" },
      { title: "Disciple", badge: "bg-sky-100 text-sky-800" },
      { title: "Discipler", badge: "bg-indigo-100 text-indigo-800" },
      { title: "Disciple Making Disciple", badge: "bg-purple-100 text-purple-800" }
    ];

    notionBoardContainer.innerHTML = columns.map(col => {
      const items = list.filter(d => (d.involvement || "Disciple") === col.title);
      const cardsHtml = items.map(d => {
        const { primary, secondary } = formatDisplayName(d);
        const statusDot = d.activity && d.activity !== "Active" ? "bg-amber-400" : "bg-emerald-500";
        return `
          <div data-action="open-drawer" data-id="${d.id}" class="notion-card cursor-pointer bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-2">
            <div class="flex justify-between items-start gap-2">
              <p class="font-semibold text-sm text-slate-900 leading-snug">${primary}</p>
              <span class="w-2 h-2 rounded-full ${statusDot} mt-1.5 shrink-0" title="${d.activity || 'Active'}"></span>
            </div>
            ${secondary ? `<p class="text-xs text-slate-500">${secondary}</p>` : ""}
            <div class="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
              <span>Discipler: <strong class="text-slate-700">${d.discipler || "-"}</strong></span>
              <span>${d.whiteLesson ? "☑ White" : "☐ White"}</span>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-slate-100/80 p-3 rounded-xl border border-slate-200/80 space-y-2.5">
          <div class="flex items-center justify-between px-1">
            <span class="px-2 py-0.5 rounded text-xs font-semibold ${col.badge}">${col.title}</span>
            <span class="text-xs font-bold text-slate-400">${items.length}</span>
          </div>
          <div class="space-y-2.5">
            ${cardsHtml || `<p class="text-xs text-slate-400 text-center py-4">No members</p>`}
          </div>
        </div>
      `;
    }).join("");
  } else {
    const groups = {};
    list.forEach(d => {
      const key = d.discipler || "Unassigned";
      if (!groups[key]) groups[key] = [];
      groups[key].push(d);
    });

    notionGroupedContainer.innerHTML = Object.keys(groups).sort().map(disciplerName => {
      const members = groups[disciplerName];
      const rowsHtml = members.map(d => {
        const { primary } = formatDisplayName(d);
        return `
          <div data-action="open-drawer" data-id="${d.id}" class="cursor-pointer flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 border-t border-slate-100 text-sm">
            <div class="flex items-center gap-3">
              <span class="font-medium text-slate-900">${primary}</span>
              <span class="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">${d.involvement}</span>
            </div>
            <div class="flex items-center gap-4 text-xs text-slate-500">
              <span>${d.whiteLesson ? "☑ White Lesson" : "☐ White Lesson"}</span>
              <span class="${d.activity && d.activity !== 'Active' ? 'text-amber-600 font-semibold' : 'text-emerald-600'}">${d.activity || 'Active'}</span>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
          <div class="bg-slate-50 px-4 py-2.5 flex justify-between items-center">
            <div class="flex items-center gap-2">
              <span class="text-xs uppercase tracking-wider text-slate-400 font-bold">Discipler:</span>
              <span class="font-bold text-slate-800 text-sm">${disciplerName}</span>
            </div>
            <span class="text-xs bg-indigo-100 text-indigo-700 font-semibold px-2 py-0.5 rounded-full">${members.length} disciples</span>
          </div>
          <div>${rowsHtml}</div>
        </div>
      `;
    }).join("");
  }
}

// ==========================================
// TAB 3: MEETUP CALENDAR & SIMPLIFIED VIEW
// ==========================================
function renderCalendarTab(filteredMembers) {
  const year = currentCalDate.getFullYear();
  const month = currentCalDate.getMonth();
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  calMonthLabel.textContent = `${monthNames[month]} ${year}`;
  document.getElementById("simple-month-name").textContent = `${monthNames[month]} ${year}`;

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const filteredIds = new Set(filteredMembers.map(m => m.id));
  const monthSessions = allSessions
    .filter(s => (s.date || "").startsWith(monthPrefix) && filteredIds.has(s.discipleId))
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  if (calendarSubView === "grid") {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = new Date().toISOString().split("T")[0];

    let cellsHtml = "";
    // Leading blank days
    for (let i = 0; i < firstDayIndex; i++) {
      cellsHtml += `<div class="min-h-[115px] bg-slate-50/60 p-2"></div>`;
    }

    // Month days
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${monthPrefix}-${String(day).padStart(2, "0")}`;
      const dayEvents = monthSessions.filter(s => s.date === dateStr);
      const isToday = dateStr === todayStr;

      const pillsHtml = dayEvents.map(ev => {
        const member = allDisciples.find(d => d.id === ev.discipleId);
        const { primary } = formatDisplayName(member);
        return `
          <div data-action="open-drawer" data-id="${ev.discipleId}" title="${primary} — ${ev.topic}" class="cursor-pointer bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 rounded px-1.5 py-0.5 text-[11px] truncate font-medium">
            <span class="font-bold">${primary}:</span> ${ev.topic}
          </div>
        `;
      }).join("");

      cellsHtml += `
        <div class="min-h-[115px] bg-white p-2 flex flex-col justify-between group hover:bg-slate-50/70 transition">
          <div>
            <div class="flex justify-between items-center mb-1.5">
              <span class="text-xs font-semibold ${isToday ? 'bg-indigo-600 text-white w-6 h-6 rounded-full flex items-center justify-center' : 'text-slate-600'}">${day}</span>
              <button data-action="add-meetup-date" data-date="${dateStr}" class="opacity-0 group-hover:opacity-100 text-[11px] bg-indigo-600 text-white px-1.5 py-0.5 rounded hover:bg-indigo-700 transition">
                + Add
              </button>
            </div>
            <div class="space-y-1 max-h-[82px] overflow-y-auto">
              ${pillsHtml}
            </div>
          </div>
        </div>
      `;
    }
    calDaysGrid.innerHTML = cellsHtml;
  } else {
    // Simplified View
    document.getElementById("simple-month-count").textContent = `${monthSessions.length} meetups`;

    // Left panel: Clean chronological list
    const simpleListEl = document.getElementById("simple-meetups-list");
    if (monthSessions.length === 0) {
      simpleListEl.innerHTML = `<p class="text-xs text-slate-400 italic py-4 text-center">No meetups scheduled or logged for ${monthNames[month]}.</p>`;
    } else {
      simpleListEl.innerHTML = monthSessions.map(ev => {
        const member = allDisciples.find(d => d.id === ev.discipleId);
        const { primary } = formatDisplayName(member);
        const dayNum = ev.date.split("-")[2];
        return `
          <div class="flex items-start justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-white transition">
            <div data-action="open-drawer" data-id="${ev.discipleId}" class="cursor-pointer flex items-start gap-2.5">
              <div class="bg-indigo-100 text-indigo-800 font-bold text-xs px-2 py-1 rounded text-center shrink-0">
                ${monthNames[month].slice(0, 3)} ${dayNum}
              </div>
              <div>
                <p class="text-xs font-bold text-slate-900">${primary}</p>
                <p class="text-[11px] text-slate-600">${ev.topic}</p>
              </div>
            </div>
            <button data-action="delete-session" data-id="${ev.id}" class="text-slate-400 hover:text-rose-600 text-xs px-1" title="Remove meetup">&times;</button>
          </div>
        `;
      }).join("");
    }

    // Right panel: Simplified Member Check-in Status (Met vs Not Yet Met)
    const statusMode = simpleStatusFilter.value;
    const checklistEl = document.getElementById("simple-checklist-container");

    const rows = filteredMembers.map(member => {
      const memberSessions = monthSessions.filter(s => s.discipleId === member.id);
      const hasMet = memberSessions.length > 0;
      if (statusMode === "MET" && !hasMet) return "";
      if (statusMode === "PENDING" && hasMet) return "";

      const { primary } = formatDisplayName(member);
      const datesText = memberSessions.map(s => s.date.slice(5)).join(", "); // e.g., "12-04, 12-18"

      return `
        <div class="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-50">
          <div data-action="open-drawer" data-id="${member.id}" class="cursor-pointer flex items-center gap-2.5">
            <span class="w-2.5 h-2.5 rounded-full ${hasMet ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
            <div>
              <p class="text-sm font-medium text-slate-900">${primary}</p>
              <p class="text-[11px] text-slate-500">Discipler: ${member.discipler || "-"}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            ${hasMet 
              ? `<span class="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">✓ ${datesText}</span>` 
              : `<span class="text-xs text-slate-400">Pending</span>`
            }
            <button data-action="quick-log-member" data-id="${member.id}" class="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold px-2.5 py-1 rounded-md">
              + Log
            </button>
          </div>
        </div>
      `;
    }).join("");

    checklistEl.innerHTML = rows || `<p class="text-xs text-slate-400 text-center py-6">No matching members.</p>`;
  }
}

// ==========================================
// MEETUP MODAL CONTROLS
// ==========================================
function openMeetupModal({ date = "", discipleId = "" } = {}) {
  if (allDisciples.length === 0) return alert("Please add or import members first.");
  populateMemberDropdown();
  if (discipleId) meetupDiscipleSelect.value = discipleId;
  meetupDateInput.value = date || new Date().toISOString().split("T")[0];
  meetupModal.classList.remove("hidden");
}

function closeMeetupModal() {
  meetupModal.classList.add("hidden");
  meetupForm.reset();
}

document.getElementById("open-meetup-modal-btn").addEventListener("click", () => openMeetupModal());
document.getElementById("close-meetup-modal-btn").addEventListener("click", closeMeetupModal);
document.getElementById("cancel-meetup-modal-btn").addEventListener("click", closeMeetupModal);

meetupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("Please sign in first.");

  try {
    await addDoc(collection(db, "sessions"), {
      discipleId: meetupDiscipleSelect.value,
      date: meetupDateInput.value,
      topic: document.getElementById("meetup-topic-input").value.trim(),
      notes: document.getElementById("meetup-notes-input").value.trim(),
      createdAt: serverTimestamp()
    });
    closeMeetupModal();
  } catch (err) {
    console.error("Failed to save meetup:", err);
    alert("Could not save meetup.");
  }
});

// ==========================================
// EVENT DELEGATION FOR ALL BUTTONS & CARDS
// ==========================================
document.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;

  const action = target.dataset.action;
  const id = target.dataset.id;

  if (action === "open-drawer") {
    openNotionDrawer(id);
  } else if (action === "add-meetup-date") {
    openMeetupModal({ date: target.dataset.date });
  } else if (action === "quick-log-member") {
    openMeetupModal({ discipleId: id });
  } else if (action === "delete-session") {
    if (confirm("Delete this meetup entry?")) {
      await deleteDoc(doc(db, "sessions", id));
    }
  } else if (action === "toggle-white") {
    const member = allDisciples.find(d => d.id === id);
    if (member) {
      await updateDoc(doc(db, "disciples", id), {
        whiteLesson: !member.whiteLesson,
        updatedAt: serverTimestamp()
      });
    }
  } else if (action === "delete") {
    if (confirm("Remove this person from the masterlist?")) {
      await deleteDoc(doc(db, "disciples", id));
    }
  }
});

// ==========================================
// NOTION SIDE-PEEK DRAWER & SESSION LOGS
// ==========================================
function openNotionDrawer(id) {
  const member = allDisciples.find(d => d.id === id);
  if (!member) return;

  currentDrawerDiscipleId = id;
  const { first, last, nick } = getParsedNames(member);
  document.getElementById("drawer-id").value = member.id;
  document.getElementById("drawer-nickname").value = nick;
  document.getElementById("drawer-firstName").value = first;
  document.getElementById("drawer-lastName").value = last;
  document.getElementById("drawer-discipler").value = member.discipler || "";
  document.getElementById("drawer-involvement").value = member.involvement || "Disciple";
  document.getElementById("drawer-activity").value = member.activity || "Active";
  document.getElementById("drawer-whiteLesson").checked = !!member.whiteLesson;
  document.getElementById("drawer-massDiscipleship").value = member.massDiscipleship || "";
  document.getElementById("session-date").valueAsDate = new Date();

  renderDrawerSessions(id);

  drawerBackdrop.classList.remove("hidden");
  drawer.classList.remove("translate-x-full");
}

function closeNotionDrawer() {
  drawer.classList.add("translate-x-full");
  drawerBackdrop.classList.add("hidden");
  currentDrawerDiscipleId = null;
}

closeDrawerBtn.addEventListener("click", closeNotionDrawer);
drawerBackdrop.addEventListener("click", closeNotionDrawer);

drawerEditForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("drawer-id").value;
  const firstName = document.getElementById("drawer-firstName").value.trim();
  const lastName = document.getElementById("drawer-lastName").value.trim();
  const nickname = document.getElementById("drawer-nickname").value.trim();

  try {
    await updateDoc(doc(db, "disciples", id), {
      firstName,
      lastName,
      fullName: `${lastName}, ${firstName}`,
      nickname: nickname || firstName,
      discipler: document.getElementById("drawer-discipler").value.trim(),
      involvement: document.getElementById("drawer-involvement").value,
      activity: document.getElementById("drawer-activity").value,
      whiteLesson: document.getElementById("drawer-whiteLesson").checked,
      massDiscipleship: document.getElementById("drawer-massDiscipleship").value.trim(),
      updatedAt: serverTimestamp()
    });
    closeNotionDrawer();
  } catch (err) {
    console.error("Failed to save properties:", err);
    alert("Could not save changes.");
  }
});

function renderDrawerSessions(discipleId) {
  const logs = allSessions
    .filter(s => s.discipleId === discipleId)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  if (logs.length === 0) {
    sessionLogsList.innerHTML = `<p class="text-xs text-slate-400 italic">No 1-on-1 sessions logged yet.</p>`;
    return;
  }

  sessionLogsList.innerHTML = logs.map(log => `
    <div class="p-3 rounded-lg border border-slate-200 bg-white text-xs space-y-1">
      <div class="flex justify-between font-semibold text-slate-800">
        <span>${log.topic}</span>
        <span class="text-indigo-600">${log.date}</span>
      </div>
      ${log.notes ? `<p class="text-slate-600 leading-relaxed">${log.notes}</p>` : ""}
    </div>
  `).join("");
}

sessionLogForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const discipleId = document.getElementById("drawer-id").value;
  if (!discipleId) return;

  try {
    await addDoc(collection(db, "sessions"), {
      discipleId,
      date: document.getElementById("session-date").value,
      topic: document.getElementById("session-topic").value.trim(),
      notes: document.getElementById("session-notes").value.trim(),
      createdAt: serverTimestamp()
    });
    document.getElementById("session-topic").value = "";
    document.getElementById("session-notes").value = "";
  } catch (err) {
    console.error("Error logging session:", err);
    alert("Failed to save session note.");
  }
});
