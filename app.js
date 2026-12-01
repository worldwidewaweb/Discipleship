import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getFirestore, collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, query, orderBy, enableIndexedDbPersistence 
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Enable Offline Persistence
enableIndexedDbPersistence(db).catch((err) => {
  console.warn("Offline persistence warning:", err.code);
});

// DOM Elements
const form = document.getElementById("disciple-form");
const tableBody = document.getElementById("disciples-table-body");
const searchInput = document.getElementById("search-input");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");

let allDisciples = [];

// Authentication Listeners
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
    tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-500">Please sign in to access discipleship records.</td></tr>`;
  }
});

// Create Record
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return alert("You must be signed in to add records.");

  const data = {
    fullName: document.getElementById("fullName").value.trim(),
    mentorName: document.getElementById("mentorName").value.trim(),
    stage: document.getElementById("stage").value,
    status: document.getElementById("status").value,
    updatedAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "disciples"), data);
    form.reset();
  } catch (error) {
    console.error("Error adding disciple:", error);
    alert("Failed to save record. Check Firestore permissions.");
  }
});

// Real-time Read & Stats Update
function listenToDisciples() {
  const q = query(collection(db, "disciples"), orderBy("fullName", "asc"));
  onSnapshot(q, (snapshot) => {
    allDisciples = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    updateStats(allDisciples);
    renderTable(allDisciples);
  });
}

function updateStats(list) {
  document.getElementById("stat-total").textContent = list.length;
  document.getElementById("stat-active").textContent = list.filter(d => d.status === "Active").length;
  document.getElementById("stat-followup").textContent = list.filter(d => d.status === "Needs Follow-up").length;
}

function renderTable(list) {
  tableBody.innerHTML = "";
  list.forEach((d) => {
    const dateStr = d.updatedAt ? new Date(d.updatedAt.seconds * 1000).toLocaleDateString() : "Just now";
    const badgeColor = d.status === "Active" ? "bg-emerald-100 text-emerald-700" : 
                       d.status === "Needs Follow-up" ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-700";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td class="p-4 font-medium text-slate-900">${d.fullName}</td>
      <td class="p-4 text-slate-600">${d.mentorName}</td>
      <td class="p-4"><span class="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-medium">${d.stage}</span></td>
      <td class="p-4"><span class="px-2.5 py-1 ${badgeColor} rounded-full text-xs font-medium">${d.status}</span></td>
      <td class="p-4 text-slate-500 text-xs">${dateStr}</td>
      <td class="p-4 text-right space-x-2">
        <button onclick="advanceStage('${d.id}', '${d.stage}')" class="text-indigo-600 hover:underline text-xs font-medium">Advance Stage</button>
        <button onclick="deleteRecord('${d.id}')" class="text-rose-600 hover:underline text-xs font-medium">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

// Search Filter
searchInput.addEventListener("input", (e) => {
  const term = e.target.value.toLowerCase();
  const filtered = allDisciples.filter(d => 
    d.fullName.toLowerCase().includes(term) || d.mentorName.toLowerCase().includes(term)
  );
  renderTable(filtered);
});

// Global Actions for Inline Buttons
window.advanceStage = async (id, currentStage) => {
  const stages = ["New Believer", "Foundations", "Growing", "Leader-in-Training"];
  const nextIndex = stages.indexOf(currentStage) + 1;
  if (nextIndex < stages.length) {
    await updateDoc(doc(db, "disciples", id), {
      stage: stages[nextIndex],
      updatedAt: serverTimestamp()
    });
  } else {
    alert("Disciple is already at Leader-in-Training stage!");
  }
};

window.deleteRecord = async (id) => {
  if (confirm("Remove this disciple record?")) {
    await deleteDoc(doc(db, "disciples", id));
  }
};
