import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getFirestore, collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, query, orderBy, where, enableIndexedDbPersistence, writeBatch 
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

// State
let allDisciples = [];
let activeTab = "masterlist";
let notionSubView = "board";
let unsubscribeSessions = null;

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
const viewMasterlist = document.getElementById("view-masterlist");
const viewNotion = document.getElementById("view-notion");
const notionSubBoardBtn = document.getElementById("notion-sub-board");
const notionSubDisciplerBtn = document.getElementById("notion-sub-discipler");
const notionBoardContainer = document.getElementById("notion-board-container");
const notionGroupedContainer = document.getElementById("notion-grouped-container");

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
    listenToDisciples();
  } else {
    loginBtn.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-500">Please sign in with Google to view and manage the CBC Cavite Masterlist.</td></tr>`;
  }
});

// Tab Switching Logic
tabBtnMasterlist.addEventListener("click", () => {
  activeTab = "masterlist";
  viewMasterlist.classList.remove("hidden");
  viewNotion.classList.add("hidden");
  tabBtnMasterlist.className = "tab-btn py-3.5 text-sm font-semibold border-b-2 border-indigo-600 text-indigo-700 flex items-center gap-2";
  tabBtnNotion.className = "tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-800 flex items-center gap-2";
  applyFilters();
});

tabBtnNotion.addEventListener("click", () => {
  activeTab = "notion";
  viewNotion.classList.remove("hidden");
  viewMasterlist.classList.add("hidden");
  tabBtnNotion.className = "tab-btn py-3.5 text-sm font-semibold border-b-2 border-indigo-600 text-indigo-700 flex items-center gap-2";
  tabBtnMasterlist.className = "tab-btn py-3.5 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-800 flex items-center gap-2";
  applyFilters();
});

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

// Name Parsing & Formatting Helper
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

// Create Record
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
      alert("Import failed. Check console.");
    }
  };
  reader.readAsText(file);
});

// Real-time Listener
function listenToDisciples() {
  const q = query(collection(db, "disciples"), orderBy("fullName", "asc"));
  onSnapshot(q, (snapshot) => {
    allDisciples = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    updateStats(allDisciples);
    applyFilters();
  });
}

function updateStats(list) {
  document.getElementById("stat-total").textContent = list.length;
  document.getElementById("stat-leaders").textContent = list.filter(d => 
    d.involvement === "Disciple Making Disciple" || d.involvement === "Discipler"
  ).length;
  document.getElementById("stat-disciples").textContent = list.filter(d => 
    d.involvement === "Disciple" || d.involvement === "Kids Disciple" || d.involvement?.includes("Kids")
  ).length;
  document.getElementById("stat-followup").textContent = list.filter(d => 
    d.activity && d.activity !== "Active"
  ).length;
}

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

  if (activeTab === "masterlist") {
    renderMasterlistTable(filtered);
  } else {
    renderNotionView(filtered);
  }
}

searchInput.addEventListener("input", applyFilters);
roleFilter.addEventListener("change", applyFilters);
nameFormatSelect.addEventListener("change", applyFilters);

// ==========================================
// RENDER TAB 1: MASTERLIST TABLE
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
// RENDER TAB 2: NOTION MONITORING VIEW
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
    // Grouped by Discipler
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
// EVENT DELEGATION FOR ALL BUTTONS & CARDS
// ==========================================
document.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;

  const action = target.dataset.action;
  const id = target.dataset.id;

  if (action === "open-drawer") {
    openNotionDrawer(id);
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

  // Set default date to today for session log
  document.getElementById("session-date").valueAsDate = new Date();

  loadMemberSessions(id);

  drawerBackdrop.classList.remove("hidden");
  drawer.classList.remove("translate-x-full");
}

function closeNotionDrawer() {
  drawer.classList.add("translate-x-full");
  drawerBackdrop.classList.add("hidden");
  if (unsubscribeSessions) unsubscribeSessions();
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

function loadMemberSessions(discipleId) {
  if (unsubscribeSessions) unsubscribeSessions();
  const q = query(collection(db, "sessions"), where("discipleId", "==", discipleId));
  unsubscribeSessions = onSnapshot(q, (snapshot) => {
    const logs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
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
  });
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
