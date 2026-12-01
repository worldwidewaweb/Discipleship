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

// DOM Elements
const form = document.getElementById("disciple-form");
const tableBody = document.getElementById("disciples-table-body");
const searchInput = document.getElementById("search-input");
const roleFilter = document.getElementById("filter-involvement");
const nameFormatSelect = document.getElementById("name-format");
const csvUpload = document.getElementById("csv-upload");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");

// Modal Elements
const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const closeModalBtn = document.getElementById("close-modal-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

let allDisciples = [];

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

// Helper: Extract firstName and lastName even for older records that only saved fullName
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

// Format display name based on dropdown selection
function formatDisplayName(d) {
  const format = nameFormatSelect.value;
  const { first, last, nick } = getParsedNames(d);
  const firstLast = `${first} ${last}`.trim();
  const lastFirst = last && first ? `${last}, ${first}` : (d.fullName || firstLast);

  switch (format) {
    case "firstLast":
      return {
        primary: firstLast || lastFirst,
        secondary: nick ? `Nickname: ${nick}` : ""
      };
    case "nicknameOnly":
      return {
        primary: nick || first || lastFirst,
        secondary: firstLast ? `Full Name: ${firstLast}` : ""
      };
    case "nicknameFull":
      return {
        primary: nick ? `${nick} (${firstLast})` : firstLast,
        secondary: ""
      };
    case "lastFirst":
    default:
      return {
        primary: lastFirst,
        secondary: nick ? `Nickname: ${nick}` : ""
      };
  }
}

// Create Single Record
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("Please sign in first.");

  const firstName = document.getElementById("firstName").value.trim();
  const lastName = document.getElementById("lastName").value.trim();
  const nickname = document.getElementById("nickname").value.trim();

  const data = {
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
  };

  try {
    await addDoc(collection(db, "disciples"), data);
    form.reset();
  } catch (error) {
    console.error("Error adding record:", error);
    alert("Failed to save record. Check Firestore permissions.");
  }
});

// Bulk CSV Import from Google Sheets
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
      alert("Import failed. Check console for details.");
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

  renderTable(filtered);
}

searchInput.addEventListener("input", applyFilters);
roleFilter.addEventListener("change", applyFilters);
nameFormatSelect.addEventListener("change", applyFilters);

function renderTable(list) {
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
      <td class="p-4 text-slate-700 font-medium">${d.discipler}</td>
      <td class="p-4">
        <span class="px-2.5 py-1 ${roleColor} rounded-md text-xs font-medium">${d.involvement}</span>
      </td>
      <td class="p-4 text-xs space-y-1">
        <div>
          <button onclick="toggleWhiteLesson('${d.id}', ${!!d.whiteLesson})" class="hover:underline ${d.whiteLesson ? 'text-emerald-600 font-semibold' : 'text-slate-400'}">
            ${d.whiteLesson ? '☑ White Lesson' : '☐ White Lesson'}
          </button>
        </div>
        <div class="text-slate-500">Mass Disc: <span class="font-medium text-slate-700">${d.massDiscipleship || 'Pending'}</span></div>
      </td>
      <td class="p-4">${statusBadge}</td>
      <td class="p-4 text-right space-x-2">
        <button onclick="openEditModal('${d.id}')" class="text-slate-600 hover:text-indigo-700 hover:underline text-xs font-medium">Edit</button>
        <button onclick="promoteRole('${d.id}', '${d.involvement}')" class="text-indigo-600 hover:underline text-xs font-medium">Promote</button>
        <button onclick="deleteRecord('${d.id}')" class="text-rose-600 hover:underline text-xs font-medium">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

// Edit Modal Controls
window.openEditModal = (id) => {
  const member = allDisciples.find(d => d.id === id);
  if (!member) return;

  const { first, last, nick } = getParsedNames(member);
  document.getElementById("edit-id").value = member.id;
  document.getElementById("edit-firstName").value = first;
  document.getElementById("edit-lastName").value = last;
  document.getElementById("edit-nickname").value = nick;
  document.getElementById("edit-discipler").value = member.discipler || "";
  document.getElementById("edit-activity").value = member.activity || "Active";

  editModal.classList.remove("hidden");
};

const closeModal = () => editModal.classList.add("hidden");
closeModalBtn.addEventListener("click", closeModal);
cancelEditBtn.addEventListener("click", closeModal);

editForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("edit-id").value;
  const firstName = document.getElementById("edit-firstName").value.trim();
  const lastName = document.getElementById("edit-lastName").value.trim();
  const nickname = document.getElementById("edit-nickname").value.trim();

  try {
    await updateDoc(doc(db, "disciples", id), {
      firstName,
      lastName,
      fullName: `${lastName}, ${firstName}`,
      nickname: nickname || firstName,
      discipler: document.getElementById("edit-discipler").value.trim(),
      activity: document.getElementById("edit-activity").value,
      updatedAt: serverTimestamp()
    });
    closeModal();
  } catch (err) {
    console.error("Update failed:", err);
    alert("Could not save changes.");
  }
});

// Interactive Toggles
window.toggleWhiteLesson = async (id, currentVal) => {
  await updateDoc(doc(db, "disciples", id), {
    whiteLesson: !currentVal,
    updatedAt: serverTimestamp()
  });
};

window.promoteRole = async (id, currentRole) => {
  const ladder = ["Kids Disciple", "Disciple", "Discipler", "Disciple Making Disciple"];
  const idx = ladder.indexOf(currentRole);
  const nextRole = idx >= 0 && idx < ladder.length - 1 ? ladder[idx + 1] : "Discipler";
  if (confirm(`Update involvement role to "${nextRole}"?`)) {
    await updateDoc(doc(db, "disciples", id), {
      involvement: nextRole,
      updatedAt: serverTimestamp()
    });
  }
};

window.deleteRecord = async (id) => {
  if (confirm("Remove this person from the masterlist?")) {
    await deleteDoc(doc(db, "disciples", id));
  }
};
