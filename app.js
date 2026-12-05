import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, setDoc, serverTimestamp, query, orderBy, writeBatch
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

// ============================================================
// VERIFIED BADGE BASE64 ASSET
// ============================================================
const VERIFIED_BADGE_SRC = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAACXBIWXMAAAsTAAALEwEAmpwYAAAH4ElEQVR4nO2dd2wcxRfHh84ftB+9w4/eJQidoPPMmSIEAiQsREeAEKIdTUQQShBVBAQBUYwQBt+MTxwdRAlBhCpRQhMEQpMoojqJ7dt5u+dz7ga9PTfK9d19Y99+pe9f1o13P+92b2f2vTeMxYoVK1asWLFixbJAQul5QkFvUnnbBTVm52Pu1kJBt1AwN6gxp6WSyj2IK10UCgyXetiH9ihs0ex4iTRsiQHlUuf9MZUudkj3kGCPeproyJfMGlzBYgQ12WOBODStN6t3rJnZ3EZcwW1Cavef4wkJXyV6zJrhns0UlFBwy79gTQ6E0tq/PfU5m1QaI/nY0AYInisN1ceCOdGeneUSfc5eQulCNWgT32DtIOREz8B6Y58/+OH+tYXSs7iEwXrGwKsq0evsQXvWliix0KwqFCyqC/7fvVwoPVsofZ1QMNDw56V+rytrVmHtLiH1lU3AD8RcwqWsnXVYr/f/8r2dKABKA89427O2lDErcQULqOBPBAFex2Nh7Sau4Fxq+ONBSOuz2HTUkeml63T2weadKr8jVzCD9zlCKDgmqZxT6n1iEdF4OVf6dJGG45PK6UymYT+Rzu2GM+iZavB/119vVmY2S0h9Dz7JcKm/5lL/whUMWQDVBGqc1Eno50p/zyV8LKS+j9kiLuEzckAq8oB8yGwRfivIgajIvYTZIiHhTwuAmCiNt1pmi4TSHjUQEb1zzKKlBNN2V4DSRSuejvAxjRqGIHIia9ai5s8Oz7hbUYMQRG7kHUVowgkLNQhB5GQmvxM1f9bRBwdQgxBUTut9qPkznLqTg1A07lBuwoZXicdRgxBETkp9NDV/lkzrM6hBCCJzqU8jhS+U28UVLG3fAACu6KYinw/4b7IkvEoNQFhirvRbPD20c+jgMdL+ixSpHeqTFrZZahfTXWZ0m9VCgc/7nN0xk4D8RJX1/jTRB/sGBh4jWs65Kaf3xYbalnqknLvUYgZesk/v7b/9oT4hFaxPfMY1XU+7UQTiOyEd3hR8ruAOLvUKalgiYJ/0rGt+cUrmp6GiOeEpN5JVUy713c0EoIcalgjYJz/nmt+ckhnT9wNFc9yTEVwJCrobD4B0txnNTDbTwWe84Jl+mIA/pm+XF82xT4QXBD8PNeNt23AAykHQD1KDEwH47Bc9M+D9G/6YFvcXzRGZkP6/1PewZoU5Pf+ZYz+FfO5LnhnMV4aPyiwuhPT/tddKgcnknB8zFX3ey57JDVeH3/NZIcy0xztYq0pk9aa1Ch5s9MWvegYKleHjX+7/aDhE+Fof1uts3HIA/KtAwVxqoKIBX7KgNvx7PwwP/qhvYUEpoXIbYhoGNVhRh2e9njf5FZVvOcWSMXPfCxc+pmYenh1cnwUpLuHmMG8XVy3MtzzONW/mTaFYGf6KkjE3vxv6Nz+cGjSsySqXBQV7sBfNL98uRorGB9jsODe8nffHqCT825y3Ww9yHR7AVB0WhkbrsQKHP6Zmg3DjO3n/211JOO61LQS3MeurQ4E/GoDZYcFvNgh4S8H7eiXhLWn2G1HB959+rg0Ffmd2+bpcwrIgDvKox6HqzLRQNHX9Jtz9wbD/RFNJ3ogxl78WHXw/ABIGA/8BRnEJNwR5oKkFnnFHKsOrdSXMqwP+ZRHDnxSEm8L4AW68FjekIHR/UqiC3hhnuGQunO+RwPcttRPYJAwlJNwa1sGmGgzCQzXg49LD+a8Qwh8PAtw+ZSZhqTqD0Pt5dfj4u3LOixbAL18FbssLcSgu9Z1RHPDlr+VNvkoQStXX1MxSt2TOfMES+OPW81qCj+nXUS7EpWpcCZX0J5TMac9H8marIWMiA6bvt/Ltvzfqg041GITfdcmc+px98MeDoPQDTcHHImWqVJRUnUH4OVfyMxyoIVe3LjTVfk0oeIjywFM1gvDjUDGa1JIgLOGRhgOAqRRj/dtsC8IPg9GklARhTO1p+s0Yz7gHcwlf2hSEb5ZFlkrSuiV8kUjDgSyg1MRh6iAsWRZuCklw1gVMTcRGhCwodUpnTy71+1QndcErnjk6az98TOXElE4WYlF2irLLlbDVfvqOnhVJHzp8rLKh25WwxvrN6EtW/ZZj+vSg3hGIqekBLFghbXmGhWoWgDAUxgJFRi1sQUYNQhC5Q8Kx1PxZMu10tG0A0k6Smj/WEcygBiHovD81f4blmRaAMBTuzOR2peZfTmG3AIYgMO5PQM1/tHN5mwagZ6KDO5nKxdu0q6aCKgALzarMBrVl5bzULrNFQsGv5EBUtOYK/mC2CFsWt+EV8B2zRU3ugGGmuD9ltggbWeM6uN/CWEL/VK+sFBWqXvzG5OWrfVFL5adRPR1hoYK/iVo6txu2hPf7y6XheL9VfAjFHqJZuBIGsaU+rmthi32c3WPLfZzjYAt+Nh2FmyYIC+CXrc9h7SihYD41fK5gYVtuYYJKZLxtSecQUruJXm8H1s7iEi6lu/frK1i7qytrVmmyFdpAuWjQr1tr5gd9kTVLCdRKqNwu9eahYkYG5txMLgXFLuaYkVB3FY/UI6GljkxVcQVzaoAHzLfH3hWVxsDiOByn1iZCgddwTQd1Zc3qQsHnlbazxWfyRqp6quyquiTezraChIL9J/rU+bur9mKT2GbHG99XeHSLFVw271TuzGCPepqJY7NABT2tgK+wyUQ3V/quoMaMFStWrFixYsWKxVrQX2qqFL5OBWieAAAAAElFTkSuQmCC";

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// ============================================================
// KNOWN ALIAS MAPPINGS (AJ IVY & VERIFIED DISCIPLERS ONLY)
// ============================================================
const AJ_IVY_ALIASES = new Set([
  "aj",
  "aj ivy",
  "ivy, aj",
  "allan john",
  "allan john ivy",
  "aj ivy (allan john)",
  "allan john (aj ivy)"
]);

function isAjIvyLabel(rawValue) {
  const cleaned = String(rawValue || "").trim().toLowerCase();
  if (!cleaned) return false;
  if (cleaned.includes("avante")) return false;
  if (AJ_IVY_ALIASES.has(cleaned)) return true;
  if (cleaned.includes("ivy") && (cleaned.includes("aj") || cleaned.includes("allan john"))) {
    return true;
  }
  return false;
}

function getAliasVariantsForValue(rawValue) {
  const cleaned = String(rawValue || "").trim().toLowerCase();
  if (!cleaned) return new Set();

  const variants = new Set([cleaned]);
  if (isAjIvyLabel(cleaned)) {
    AJ_IVY_ALIASES.forEach(a => variants.add(a));
  }
  return variants;
}

function getMemberAliasVariants(member, fallbackName = "") {
  const variants = new Set();
  const addWithAliases = (val) => {
    const v = String(val || "").trim().toLowerCase();
    if (!v) return;
    getAliasVariantsForValue(v).forEach(x => variants.add(x));
  };

  if (fallbackName) addWithAliases(fallbackName);

  if (member) {
    const { first, last, nick } = getParsedNames(member);
    const full = `${first} ${last}`.trim();
    const lastFirst = last && first ? `${last}, ${first}`.trim() : "";

    addWithAliases(member.fullName);
    addWithAliases(full);
    addWithAliases(lastFirst);
    addWithAliases(nick);
    addWithAliases(first);
    if (nick && full) addWithAliases(`${nick} (${full})`);
  }

  return variants;
}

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
// HTML ESCAPING HELPER (XSS PROTECTION) & VERIFIED BADGE
// ============================================================
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isDisciplerInvolvement(involvement) {
  const inv = String(involvement || "").trim().toLowerCase();
  return inv === "discipler" || inv === "disciple making disciple";
}

function isVerifiedDisciplerMember(member) {
  return Boolean(member && isDisciplerInvolvement(member.involvement));
}

function renderVerifiedBadge(involvement, size = "sm", showLabel = false) {
  if (!isDisciplerInvolvement(involvement)) return "";
  const pxSize = size === "md" ? 20 : 16;
  const textClass = size === "md" ? "text-[11px]" : "text-[10px]";
  return `
    <span
      title="Verified Discipler"
      class="inline-flex items-center gap-1 font-semibold text-sky-600 shrink-0 align-middle ${textClass}"
    >
      <img
        src="${VERIFIED_BADGE_SRC}"
        alt="Verified"
        width="${pxSize}"
        height="${pxSize}"
        class="w-4 h-4 ${size === "md" ? "sm:w-5 sm:h-5" : ""} object-contain shrink-0 inline-block"
      />
      ${showLabel ? "<span>Verified</span>" : ""}
    </span>
  `;
}

// ============================================================
// GLOBAL UI POLISH OUTSIDE THE INSTAGRAM PROFILE CARD
// ============================================================
function enhanceAppSurfacesPalette() {
  // Dashboard quick-log & recent activity cards
  const dashQuickForm = document.getElementById("dash-meeting-form");
  if (dashQuickForm && dashQuickForm.dataset.uiPolished !== "true") {
    dashQuickForm.dataset.uiPolished = "true";
    const quickCard = dashQuickForm.closest(".bg-white") || dashQuickForm.parentElement;
    if (quickCard) {
      quickCard.classList.add(
        "bg-gradient-to-br",
        "from-sky-50/55",
        "via-white",
        "to-amber-50/55",
        "border-sky-200/80",
        "shadow-xs"
      );
    }
  }

  const dashRecentList = document.getElementById("dash-recent-meetings-list");
  if (dashRecentList && dashRecentList.dataset.uiPolished !== "true") {
    dashRecentList.dataset.uiPolished = "true";
    const recentCard = dashRecentList.closest(".bg-white") || dashRecentList.parentElement;
    if (recentCard) {
      recentCard.classList.add(
        "bg-gradient-to-br",
        "from-white",
        "via-white",
        "to-indigo-50/35",
        "border-slate-200/90",
        "shadow-xs"
      );
    }
  }

  // Master List toolbar & view switcher
  const mlTableBtn = document.getElementById("ml-view-table");
  const mlToggleWrap = mlTableBtn?.parentElement;
  if (mlToggleWrap && mlToggleWrap.dataset.uiPolished !== "true") {
    mlToggleWrap.dataset.uiPolished = "true";
    mlToggleWrap.classList.remove("bg-slate-100");
    mlToggleWrap.classList.add("bg-sky-50/90", "border", "border-sky-200/75");
  }

  // Calendar card framing
  const calEl = document.getElementById("fullcalendar-el");
  if (calEl && calEl.dataset.uiPolished !== "true") {
    calEl.dataset.uiPolished = "true";
    const calCard = calEl.closest(".bg-white") || calEl.parentElement;
    if (calCard) {
      calCard.classList.add(
        "bg-gradient-to-br",
        "from-sky-50/40",
        "via-white",
        "to-amber-50/45",
        "border-sky-200/75",
        "shadow-xs"
      );
    }
  }
}

function enhanceMasterListSectionContrast() {
  enhanceAppSurfacesPalette();
  const searchInput = document.getElementById("ml-search-input");
  const addForm = document.getElementById("member-add-form");

  if (searchInput && searchInput.dataset.contrastEnhanced !== "true") {
    searchInput.dataset.contrastEnhanced = "true";
    const filterContainer = searchInput.closest(".bg-white") || searchInput.parentElement?.parentElement;
    if (filterContainer) {
      filterContainer.classList.add(
        "bg-gradient-to-r",
        "from-sky-50/55",
        "via-white",
        "to-indigo-50/45",
        "border-sky-200/80",
        "shadow-xs",
        "relative"
      );
      if (!filterContainer.querySelector(".ml-section-tag-search")) {
        const headerBar = document.createElement("div");
        headerBar.className = "ml-section-tag-search flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-sky-100";
        headerBar.innerHTML = `
          <div class="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-900">
            <svg class="w-3.5 h-3.5 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
            </svg>
            <span>Search &amp; Filter Master List</span>
          </div>
          <span class="text-[11px] font-medium text-sky-700/80">Find existing members</span>
        `;
        filterContainer.insertBefore(headerBar, filterContainer.firstChild);
      }
    }
  }

  if (addForm && addForm.dataset.contrastEnhanced !== "true") {
    addForm.dataset.contrastEnhanced = "true";
    const addContainer = addForm.closest(".bg-white") || addForm.parentElement;
    if (addContainer) {
      addContainer.classList.remove("bg-white", "border-slate-200", "border-slate-200/90");
      addContainer.classList.add(
        "bg-gradient-to-br",
        "from-amber-50/85",
        "via-white",
        "to-orange-50/50",
        "border-amber-300/90",
        "ring-1",
        "ring-amber-200/60",
        "shadow-xs"
      );

      if (!addContainer.querySelector(".ml-section-tag-add")) {
        const addHeader = document.createElement("div");
        addHeader.className = "ml-section-tag-add flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-amber-200/70";
        addHeader.innerHTML = `
          <div class="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
            <span class="w-4 h-4 rounded-md bg-amber-400 text-slate-950 inline-flex items-center justify-center font-black text-xs">+</span>
            <span>Register New Member</span>
          </div>
          <span class="text-[11px] font-medium text-amber-800/80">Add to database</span>
        `;
        addContainer.insertBefore(addHeader, addContainer.firstChild);
      }
    }
  }
}

// ============================================================
// DISCIPLERS DIRECTORY (FIRESTORE `disciplers` + VERIFIED MEMBERS)
// ============================================================
let savedDisciplerDocs = [];

function normalizeDisciplerDocId(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || `discipler_${Date.now()}`;
}

async function saveDisciplerNameToDatabase(rawName) {
  const cleaned = String(rawName || "").trim();
  if (!cleaned || cleaned.toLowerCase() === "unassigned") return null;
  if (!auth.currentUser) return cleaned;

  const canonical = canonicalizeLeaderName(cleaned);
  const existsAlready = getDisciplerChoices().some(
    choice => choice.toLowerCase() === canonical.toLowerCase() || choice.toLowerCase() === cleaned.toLowerCase()
  );
  if (existsAlready) return canonical;

  const docId = normalizeDisciplerDocId(canonical);
  try {
    await setDoc(doc(db, "disciplers", docId), {
      name: canonical,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (err) {
    console.warn("Could not save discipler to directory:", err);
  }
  return canonical;
}

function getDisciplerChoices() {
  const choicesSet = new Set();

  allDisciples.forEach(d => {
    if (!isVerifiedDisciplerMember(d)) return;
    const { first, last, nick } = getParsedNames(d);
    const full = `${first} ${last}`.trim();
    const label = nick ? `${nick} (${full})` : full;
    if (label) choicesSet.add(canonicalizeLeaderName(label));
  });

  savedDisciplerDocs.forEach(item => {
    const n = (item.name || "").trim();
    if (!n || n.toLowerCase() === "unassigned") return;
    const matched = findMemberByLookup(null, n);
    if (matched && isVerifiedDisciplerMember(matched)) {
      choicesSet.add(canonicalizeLeaderName(n));
    }
  });

  return Array.from(choicesSet).sort((a, b) => a.localeCompare(b));
}

function convertDisciplerInputToDropdown(inputEl, { includeUnassigned = false, allowAddNew = true } = {}) {
  if (!inputEl) return null;
  if (inputEl.dataset.disciplerDropdownEnhanced === "true") {
    return inputEl.parentElement.querySelector("select.discipler-choice-select");
  }

  inputEl.dataset.disciplerDropdownEnhanced = "true";
  inputEl.classList.add("hidden");

  const wrapper = document.createElement("div");
  wrapper.className = "space-y-1.5";

  const selectEl = document.createElement("select");
  selectEl.className = "discipler-choice-select w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer";

  const addRow = document.createElement("div");
  addRow.className = "hidden flex items-center gap-1.5 pt-0.5";

  const newInput = document.createElement("input");
  newInput.type = "text";
  newInput.placeholder = "New discipler name...";
  newInput.className = "flex-1 px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs bg-amber-50/40 text-slate-900 focus:outline-none";

  const addSaveBtn = document.createElement("button");
  addSaveBtn.type = "button";
  addSaveBtn.textContent = "Save";
  addSaveBtn.className = "px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer";

  const addCancelBtn = document.createElement("button");
  addCancelBtn.type = "button";
  addCancelBtn.textContent = "Cancel";
  addCancelBtn.className = "px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer";

  addRow.append(newInput, addSaveBtn, addCancelBtn);
  inputEl.parentNode.insertBefore(wrapper, inputEl.nextSibling);
  wrapper.append(selectEl);
  if (allowAddNew) wrapper.append(addRow);

  const syncToHiddenInput = () => {
    inputEl.value = selectEl.value;
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const commitNewDiscipler = async () => {
    const val = newInput.value.trim();
    if (!val) return;
    const savedName = await saveDisciplerNameToDatabase(val);
    const chosen = savedName || canonicalizeLeaderName(val);
    addRow.classList.add("hidden");
    newInput.value = "";
    refreshAllDisciplerDropdowns(chosen);
  };

  selectEl.addEventListener("change", () => {
    if (allowAddNew && selectEl.value === "__ADD_NEW_DISCIPLER__") {
      selectEl.value = inputEl.value || "";
      addRow.classList.remove("hidden");
      newInput.focus();
      return;
    }
    syncToHiddenInput();
  });

  addSaveBtn.addEventListener("click", commitNewDiscipler);
  newInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitNewDiscipler();
    } else if (e.key === "Escape") {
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
      options.push({ value: "", label: "Select Discipler..." });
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
  convertDisciplerInputToDropdown(document.getElementById("add-discipler"), { includeUnassigned: true, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("edit-discipler"), { includeUnassigned: true, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("dash-group-discipler-search"), { includeUnassigned: false, allowAddNew: true });
  convertDisciplerInputToDropdown(document.getElementById("ev-group-discipler-search"), { includeUnassigned: false, allowAddNew: true });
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
let selectedMonthValue = toLocalIsoDate(new Date()).slice(0, 7);
let selectedWeekStart = "";
let selectedQuarterKey = "";
let selectedYearValue = String(new Date().getFullYear());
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

function getAtHandle(d) {
  if (!d) return "@member";
  const { first, last, nick } = getParsedNames(d);
  const raw = (nick || first || last || "member").trim();
  return `@${raw}`;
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

function toLocalIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getSessionActivityLabel(session) {
  if (session.meetingType === "mentoring") return "Lesson";
  if (session.activity) return session.activity;
  const lesson = (session.lesson || "").trim();
  const topic = (session.topic || "").trim();
  if (lesson && topic) return `${lesson} — ${topic}`;
  return lesson || topic || "Meet-up";
}

function getMeetingTypeLabelText(meetingType) {
  if (meetingType === "mentoring") return "Mentoring";
  if (meetingType === "group") return "Group Discipleship";
  return "One-on-One";
}

function getMeetingTypeBadge(meetingType) {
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

function summarizeMeetingFormats(meetings) {
  let oneOnOne = 0;
  let group = 0;
  let mentoring = 0;

  (meetings || []).forEach(s => {
    if (s.meetingType === "mentoring") mentoring += 1;
    else if (s.meetingType === "group") group += 1;
    else oneOnOne += 1;
  });

  return { oneOnOne, group, mentoring };
}

function renderThreeTypePills({ oneOnOne = 0, group = 0, mentoring = 0 }, compact = false) {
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
    </span>
  `;
}

function renderThreeTypeVisualPanel(formatCounts, periodLabel) {
  const total = Math.max(0, formatCounts.oneOnOne + formatCounts.group + formatCounts.mentoring);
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
    }
  ];

  return `
    <div id="type-breakdown-visual" class="bg-gradient-to-br from-white via-sky-50/25 to-amber-50/35 rounded-2xl border border-sky-200/80 p-5 shadow-2xs mb-6">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Discipleship Format Breakdown</h3>
          <p class="text-xs text-slate-500">Distribution across One-on-One, Group Discipleship, and Mentoring (${escapeHtml(periodLabel)})</p>
        </div>
        <span class="text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-full">${total} Total Logged</span>
      </div>

      <div class="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex mb-4">
        <div class="bg-sky-500 h-full transition-all duration-300" style="width: ${pct(formatCounts.oneOnOne)}%" title="One-on-One: ${formatCounts.oneOnOne}"></div>
        <div class="bg-amber-500 h-full transition-all duration-300" style="width: ${pct(formatCounts.group)}%" title="Group Discipleship: ${formatCounts.group}"></div>
        <div class="bg-indigo-600 h-full transition-all duration-300" style="width: ${pct(formatCounts.mentoring)}%" title="Mentoring: ${formatCounts.mentoring}"></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
  mode = "group"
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
  const leaderNoun = isMentoring ? "mentor" : "discipler";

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

    const leaderVariants = getAliasVariantsForValue(leaderName);
    const candidates = isMentoring
      ? allDisciples.filter(d => {
          if (leaderVariants.size === 0) return true;
          const mVariants = getMemberAliasVariants(d);
          return !Array.from(mVariants).some(v => leaderVariants.has(v));
        })
      : allDisciples.filter(d => {
          const dVariants = getAliasVariantsForValue(d.discipler);
          return Array.from(dVariants).some(v => leaderVariants.has(v));
        });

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
    renderChecklistForLeader(current);
  };

  searchInput.addEventListener("change", syncHandler);
  searchInput.addEventListener("input", syncHandler);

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
      const sel = searchInput.parentElement?.querySelector("select.discipler-choice-select");
      if (sel && typeof sel._syncFromInput === "function") sel._syncFromInput("");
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
      ? "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
      : "dash-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition cursor-pointer";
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
      ? "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-2xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
      : "ev-type-btn py-2 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 transition cursor-pointer";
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
  const monthMeetings = allSessions.filter(s => (s.date || "").startsWith(monthPrefix));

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
  document.getElementById("dash-stat-total-meetings").textContent = `${allSessions.length} all-time logged`;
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
// 2. ANALYTICS VIEW (ALL / WEEK / MONTH / QUARTER / YEARLY + OVERVIEW)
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

function getSelectedRangeAndMeetings() {
  populatePeriodPickers();

  if (analyticsPeriod === "all") {
    const meetings = allSessions.filter(s => Boolean(s.date));
    return {
      startStr: "",
      endStr: "",
      label: "All Time",
      daysInRange: Math.max(1, new Set(meetings.map(s => s.date)).size || 30),
      periodMeetings: meetings
    };
  }

  if (analyticsPeriod === "weekly") {
    const startStr = selectedWeekStart || toLocalIsoDate(getMondayOfDate(new Date()));
    const [y, m, d] = startStr.split("-").map(Number);
    const endDate = new Date(y, m - 1, d + 6);
    const endStr = toLocalIsoDate(endDate);
    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    const label = `${new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${endDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
    return { startStr, endStr, label, daysInRange: 7, periodMeetings: meetings };
  }

  if (analyticsPeriod === "monthly") {
    const ym = selectedMonthValue || toLocalIsoDate(new Date()).slice(0, 7);
    const [yStr, mStr] = ym.split("-");
    const y = Number(yStr) || new Date().getFullYear();
    const m = Number(mStr) || (new Date().getMonth() + 1);
    const startStr = `${y}-${String(m).padStart(2, "0")}-01`;
    const daysInMonth = new Date(y, m, 0).getDate();
    const endStr = `${y}-${String(m).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    const label = new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { startStr, endStr, label, daysInRange: daysInMonth, periodMeetings: meetings };
  }

  if (analyticsPeriod === "quarterly") {
    const [yPart, qPart] = (selectedQuarterKey || `${new Date().getFullYear()}-Q${Math.floor(new Date().getMonth() / 3) + 1}`).split("-Q");
    const y = Number(yPart) || new Date().getFullYear();
    const qNum = Math.max(1, Math.min(4, Number(qPart) || 1));
    const qIdx = qNum - 1;
    const startMonth = qIdx * 3;
    const startDate = new Date(y, startMonth, 1);
    const endDate = new Date(y, startMonth + 3, 0);
    const startStr = toLocalIsoDate(startDate);
    const endStr = toLocalIsoDate(endDate);
    const daysInRange = Math.max(1, Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1);
    const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
    return { startStr, endStr, label: formatQuarterFullLabel(qNum, y), daysInRange, periodMeetings: meetings };
  }

  const y = Number(selectedYearValue) || new Date().getFullYear();
  const startStr = `${y}-01-01`;
  const endStr = `${y}-12-31`;
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  const meetings = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
  return { startStr, endStr, label: `Year ${y}`, daysInRange: isLeap ? 366 : 365, periodMeetings: meetings };
}

function findVerifiedMemberByLookup(memberId, lookupName) {
  if (memberId) {
    const byId = allDisciples.find(d => d.id === memberId && isVerifiedDisciplerMember(d));
    if (byId) return byId;
  }

  const lookupVariants = getAliasVariantsForValue(lookupName);
  if (lookupVariants.size === 0) return null;

  if (isAjIvyLabel(lookupName)) {
    const ivyVerified = allDisciples.find(d =>
      isVerifiedDisciplerMember(d) &&
      (isAjIvyLabel(d.fullName) ||
        isAjIvyLabel(`${d.firstName || ""} ${d.lastName || ""}`) ||
        isAjIvyLabel(`${d.lastName || ""}, ${d.firstName || ""}`) ||
        isAjIvyLabel(d.nickname))
    );
    if (ivyVerified) return ivyVerified;
  }

  return allDisciples.find(d => {
    if (!isVerifiedDisciplerMember(d)) return false;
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

function getAnalyticsSnapshot() {
  const { startStr, endStr, label, daysInRange, periodMeetings } = getSelectedRangeAndMeetings();

  const disciplerMap = new Map();
  periodMeetings.forEach(s => {
    const member = allDisciples.find(d => d.id === s.discipleId);
    const verified = resolveVerifiedDisciplerForSession(s, member);
    if (!verified) return;

    const matchedMember = verified.member;
    const leaderName = verified.name;
    const key = matchedMember ? `member:${matchedMember.id}` : `name:${leaderName.toLowerCase()}`;

    const current = disciplerMap.get(key) || {
      key,
      name: matchedMember ? formatDisplayName(matchedMember).primary : leaderName,
      nickname: matchedMember ? getNicknameOnlyName(matchedMember, leaderName) : leaderName,
      lookupName: leaderName,
      memberId: matchedMember?.id || null,
      involvement: matchedMember?.involvement || "Discipler",
      count: 0,
      oneOnOne: 0,
      group: 0,
      mentoring: 0
    };
    current.count += 1;
    if (s.meetingType === "mentoring") current.mentoring += 1;
    else if (s.meetingType === "group") current.group += 1;
    else current.oneOnOne += 1;
    disciplerMap.set(key, current);
  });

  const rankedDisciplers = Array.from(disciplerMap.values()).sort((a, b) => b.count - a.count);
  const topDisciplers = rankedDisciplers.slice(0, 10);
  const honorableDisciplers = rankedDisciplers.slice(10, 13);

  const discipleMap = new Map();
  periodMeetings.forEach(s => {
    if (!s.discipleId) return;
    const m = allDisciples.find(d => d.id === s.discipleId);
    const current = discipleMap.get(s.discipleId) || {
      key: `member:${s.discipleId}`,
      name: formatDisplayName(m).primary,
      nickname: getNicknameOnlyName(m),
      lookupName: formatDisplayName(m).primary,
      discipler: m?.discipler ? canonicalizeLeaderName(m.discipler) : "—",
      involvement: m?.involvement || "Disciple",
      memberId: s.discipleId,
      count: 0,
      oneOnOne: 0,
      group: 0,
      mentoring: 0
    };
    current.count += 1;
    if (s.meetingType === "mentoring") current.mentoring += 1;
    else if (s.meetingType === "group") current.group += 1;
    else current.oneOnOne += 1;
    discipleMap.set(s.discipleId, current);
  });

  const rankedDisciples = Array.from(discipleMap.values()).sort((a, b) => b.count - a.count);
  const topDisciples = rankedDisciples.slice(0, 10);
  const honorableDisciples = rankedDisciples.slice(10, 13);

  const formatCounts = summarizeMeetingFormats(periodMeetings);

  return {
    period: analyticsPeriod,
    startStr,
    endStr,
    label,
    daysInRange,
    formatCounts,
    periodSessions: periodMeetings,
    periodMeetings,
    allDisciplerSummaries: Array.from(disciplerMap.values()),
    topDisciplers,
    honorableDisciplers,
    topDisciples,
    honorableDisciples
  };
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

function renderLeaderListHTML(items, startRankIndex, roleKind) {
  return items.map((item, idx) => {
    const absIdx = startRankIndex + idx;
    const rankNum = absIdx + 1;
    const style = getRankBadgeStyle(absIdx);
    const badgeHtml = isDisciplerInvolvement(item.involvement)
      ? renderVerifiedBadge(item.involvement, "sm", false)
      : "";
    const subLine = roleKind === "disciple" && item.discipler
      ? `<p class="text-[11px] text-slate-400">Discipler: ${escapeHtml(item.discipler)}</p>`
      : "";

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
            <div class="flex items-center gap-1.5 min-w-0">
              <p class="font-semibold text-slate-800 truncate">${escapeHtml(item.name)}</p>
              ${badgeHtml}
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

function renderAnalytics() {
  enhanceAppSurfacesPalette();
  updatePeriodPickerVisibility();
  const {
    label,
    daysInRange,
    formatCounts,
    periodMeetings,
    topDisciplers,
    honorableDisciplers,
    topDisciples,
    honorableDisciples
  } = getAnalyticsSnapshot();

  const visualContainer = ensureTypeBreakdownVisualContainer();
  if (visualContainer) {
    visualContainer.outerHTML = renderThreeTypeVisualPanel(formatCounts, label);
  }

  const totalDisciples = allDisciples.length;
  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = totalDisciples ? Math.round((activeCount / totalDisciples) * 100) : 0;
  const uniqueReached = new Set(periodMeetings.map(s => s.discipleId).filter(Boolean)).size;

  const totalDiscEl = document.getElementById("ana-total-disciples");
  if (totalDiscEl) totalDiscEl.textContent = totalDisciples;
  const totalDiscSubEl = document.getElementById("ana-total-disciples-sub");
  if (totalDiscSubEl) totalDiscSubEl.textContent = `${uniqueReached} reached in period`;

  document.getElementById("ana-period-count").textContent = periodMeetings.length;
  const periodLabelEl = document.getElementById("ana-period-label");
  if (periodLabelEl) {
    periodLabelEl.innerHTML = `<span class="block text-xs font-semibold text-slate-600 mb-1">${escapeHtml(label)}</span>${renderThreeTypePills(formatCounts, true)}`;
  }

  document.getElementById("ana-active-rate").textContent = `${activeRate}%`;
  document.getElementById("ana-active-sub").textContent = `${activeCount} of ${totalDisciples} members Active`;

  const avgEl = document.getElementById("ana-average-value");
  const avgSubEl = document.getElementById("ana-average-sub");
  if (avgEl && avgSubEl) {
    let avgDisplay = "0.0";
    let avgSub = "";
    if (analyticsPeriod === "weekly") {
      avgDisplay = (periodMeetings.length / 7).toFixed(1);
      avgSub = "Meetings per day (7d)";
    } else if (analyticsPeriod === "monthly") {
      const weeks = Math.max(1, daysInRange / 7);
      avgDisplay = (periodMeetings.length / weeks).toFixed(1);
      avgSub = "Meetings per week";
    } else if (analyticsPeriod === "quarterly") {
      avgDisplay = (periodMeetings.length / 3).toFixed(1);
      avgSub = "Meetings per month (3m)";
    } else if (analyticsPeriod === "yearly") {
      avgDisplay = (periodMeetings.length / 12).toFixed(1);
      avgSub = "Meetings per month (12m)";
    } else {
      const activeMonths = Math.max(1, new Set(periodMeetings.map(s => (s.date || "").slice(0, 7)).filter(Boolean)).size);
      avgDisplay = (periodMeetings.length / activeMonths).toFixed(1);
      avgSub = `Across ${activeMonths} active mo`;
    }
    avgEl.textContent = avgDisplay;
    avgSubEl.textContent = avgSub;
  }

  const ratioEl = document.getElementById("ana-ratio-value");
  const ratioSubEl = document.getElementById("ana-ratio-sub");
  if (ratioEl && ratioSubEl) {
    const disciplerRoleCount = allDisciples.filter(d => isDisciplerInvolvement(d.involvement)).length;
    const distinctLeadersInPeriod = new Set(
      periodMeetings.map(s => resolveVerifiedDisciplerForSession(s)?.name).filter(Boolean)
    ).size;
    const ratioLeaderBase = disciplerRoleCount > 0 ? disciplerRoleCount : Math.max(1, distinctLeadersInPeriod);
    const discipleToLeaderRatio = totalDisciples > 0 ? (totalDisciples / ratioLeaderBase).toFixed(1) : "0.0";

    ratioEl.textContent = `1 : ${discipleToLeaderRatio}`;
    ratioSubEl.textContent = `${disciplerRoleCount} verified leaders · ${uniqueReached}/${totalDisciples} met`;
  }

  const anaKpis = [
    { el: totalDiscEl, tint: "from-sky-50/75 via-white to-white border-sky-200/80" },
    { el: document.getElementById("ana-period-count"), tint: "from-amber-50/80 via-white to-white border-amber-200/80" },
    { el: document.getElementById("ana-active-rate"), tint: "from-emerald-50/75 via-white to-white border-emerald-200/80" },
    { el: avgEl, tint: "from-indigo-50/70 via-white to-white border-indigo-200/80" },
    { el: ratioEl, tint: "from-sky-50/60 via-white to-indigo-50/40 border-sky-200/80" }
  ];
  anaKpis.forEach(({ el, tint }) => {
    const card = el?.closest(".bg-white");
    if (card && card.dataset.anaKpiPolished !== "true") {
      card.dataset.anaKpiPolished = "true";
      card.classList.remove("bg-white", "border-slate-200", "border-slate-200/90");
      card.classList.add("bg-gradient-to-br", "shadow-2xs", ...tint.split(" "));
    }
  });

  const topDiscListEl = document.getElementById("top-disciplers-list");
  const honDiscWrapEl = document.getElementById("honorable-disciplers-wrap");
  const honDiscListEl = document.getElementById("honorable-disciplers-list");

  topDiscListEl.innerHTML = topDisciplers.length
    ? renderLeaderListHTML(topDisciplers, 0, "discipler")
    : `<p class="text-xs text-slate-400 p-6 text-center">No verified discipler meetings logged in this timeframe.</p>`;

  if (honorableDisciplers.length > 0 && honDiscWrapEl && honDiscListEl) {
    honDiscWrapEl.classList.remove("hidden");
    honDiscListEl.innerHTML = renderLeaderListHTML(honorableDisciplers, 10, "discipler");
  } else if (honDiscWrapEl) {
    honDiscWrapEl.classList.add("hidden");
  }

  const topDisListEl = document.getElementById("top-disciples-list");
  const honDisWrapEl = document.getElementById("honorable-disciples-wrap");
  const honDisListEl = document.getElementById("honorable-disciples-list");

  topDisListEl.innerHTML = topDisciples.length
    ? renderLeaderListHTML(topDisciples, 0, "disciple")
    : `<p class="text-xs text-slate-400 p-6 text-center">No meetings logged in this timeframe.</p>`;

  if (honorableDisciples.length > 0 && honDisWrapEl && honDisListEl) {
    honDisWrapEl.classList.remove("hidden");
    honDisListEl.innerHTML = renderLeaderListHTML(honorableDisciples, 10, "disciple");
  } else if (honDisWrapEl) {
    honDisWrapEl.classList.add("hidden");
  }

  renderCharts();
}

// ============================================================
// LOGICALLY PRESENTED TREND CHART (NO FUTURE UNHAPPENED PERIODS)
// ============================================================
function buildHistoricalBuckets(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const currentMonday = getMondayOfDate(today);
  const currentWeekKey = toLocalIsoDate(currentMonday);
  const currentQIndex = today.getFullYear() * 4 + Math.floor(today.getMonth() / 3);
  const currentYear = today.getFullYear();

  const buckets = [];

  if (period === "weekly") {
    const selectedMonday = selectedWeekStart
      ? (() => {
          const [y, m, d] = selectedWeekStart.split("-").map(Number);
          return new Date(y, m - 1, d);
        })()
      : currentMonday;

    const maxMonday = selectedMonday > currentMonday ? selectedMonday : currentMonday;
    const windowCount = 8;
    const startAnchor = new Date(maxMonday);
    startAnchor.setDate(maxMonday.getDate() - (windowCount - 1) * 7);

    for (let i = 0; i < windowCount; i++) {
      const start = new Date(startAnchor);
      start.setDate(startAnchor.getDate() + i * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startStr = toLocalIsoDate(start);
      const endStr = toLocalIsoDate(end);
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const shortLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      buckets.push({
        label: shortLabel,
        count: matching.length,
        breakdown,
        isSelected: startStr === toLocalIsoDate(selectedMonday),
        isCurrent: startStr === currentWeekKey
      });
    }

    const isViewingPast = toLocalIsoDate(selectedMonday) < currentWeekKey;
    return {
      title: isViewingPast
        ? "Weekly Discipleship Comparison (Past to Current Week)"
        : "Weekly Discipleship History (Last 8 Weeks)",
      subtitle: isViewingPast
        ? "Comparing selected past week (gold) against earlier and more recent weeks through current"
        : "Current week highlighted in gold alongside previous weeks",
      buckets
    };
  }

  if (period === "monthly" || period === "all") {
    const [selYStr, selMStr] = (selectedMonthValue || currentMonthKey).split("-");
    const selYear = Number(selYStr) || today.getFullYear();
    const selMonthIdx = (Number(selMStr) || (today.getMonth() + 1)) - 1;
    const selMonthKey = `${selYear}-${String(selMonthIdx + 1).padStart(2, "0")}`;

    const maxTotalMonths = Math.max(
      selYear * 12 + selMonthIdx,
      today.getFullYear() * 12 + today.getMonth()
    );
    const windowCount = 9;
    const startTotalMonths = maxTotalMonths - (windowCount - 1);

    for (let mTotal = startTotalMonths; mTotal <= maxTotalMonths; mTotal++) {
      const year = Math.floor(mTotal / 12);
      const monthIdx = ((mTotal % 12) + 12) % 12;
      const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const matching = allSessions.filter(s => (s.date || "").startsWith(ym));
      const breakdown = summarizeMeetingFormats(matching);
      const monthName = new Date(year, monthIdx, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({
        label: monthName,
        count: matching.length,
        breakdown,
        isSelected: period !== "all" && ym === selMonthKey,
        isCurrent: ym === currentMonthKey
      });
    }

    const isViewingPast = period !== "all" && selMonthKey < currentMonthKey;
    return {
      title: period === "all"
        ? "Monthly Discipleship History (Through Current Month)"
        : (isViewingPast
          ? "Monthly Discipleship Comparison (Past to Current Month)"
          : "Monthly Discipleship History (Through Current Month)"),
      subtitle: period === "all"
        ? "All-time KPIs active above · Only recorded/current months shown"
        : (isViewingPast
          ? "Selected past month (gold) compared with earlier and more recent months up to current"
          : "Selected/current month highlighted in gold"),
      buckets
    };
  }

  if (period === "quarterly") {
    const [yPart, qPart] = (selectedQuarterKey || `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`).split("-Q");
    const selYear = Number(yPart) || today.getFullYear();
    const selQ = Math.max(0, Math.min(3, (Number(qPart) || 1) - 1));
    const selTotalQ = selYear * 4 + selQ;
    const selKey = `${selYear}-Q${selQ + 1}`;
    const curKey = `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`;

    const maxTotalQ = Math.max(selTotalQ, currentQIndex);
    const windowCount = 6;
    const startTotalQ = maxTotalQ - (windowCount - 1);

    for (let totalQ = startTotalQ; totalQ <= maxTotalQ; totalQ++) {
      const year = Math.floor(totalQ / 4);
      const qIdx = ((totalQ % 4) + 4) % 4;
      const startMonth = qIdx * 3;
      const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
      const endStr = toLocalIsoDate(new Date(year, startMonth + 3, 0));
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const key = `${year}-Q${qIdx + 1}`;
      buckets.push({
        label: `Q${qIdx + 1} ${year}`,
        count: matching.length,
        breakdown,
        isSelected: key === selKey,
        isCurrent: key === curKey
      });
    }

    const isViewingPast = selTotalQ < currentQIndex;
    return {
      title: isViewingPast
        ? "Quarterly Discipleship Comparison (Past to Current Quarter)"
        : "Quarterly Discipleship History (Through Current Quarter)",
      subtitle: isViewingPast
        ? "Selected past quarter (gold) compared with earlier and more recent quarters up to current"
        : "Selected/current quarter highlighted in gold",
      buckets
    };
  }

  const selYear = Number(selectedYearValue) || currentYear;
  const maxYear = Math.max(selYear, currentYear);
  const windowCount = 5;
  const startYear = maxYear - (windowCount - 1);

  for (let year = startYear; year <= maxYear; year++) {
    const matching = allSessions.filter(s => (s.date || "").startsWith(`${year}-`));
    const breakdown = summarizeMeetingFormats(matching);
    buckets.push({
      label: String(year),
      count: matching.length,
      breakdown,
      isSelected: year === selYear,
      isCurrent: year === currentYear
    });
  }

  const isViewingPast = selYear < currentYear;
  return {
    title: isViewingPast
      ? "Yearly Discipleship Comparison (Past to Current Year)"
      : "Yearly Discipleship History (Through Current Year)",
    subtitle: isViewingPast
      ? "Selected past year (gold) compared with earlier and more recent years up to current"
      : "Selected/current year highlighted in gold",
    buckets
  };
}

// ============================================================
// OVERVIEW MODAL FOR CLICKED TOP 10 / HONORABLE MENTION PERSON
// ============================================================
const personOverviewModal = document.getElementById("person-overview-modal");
const closePersonOverviewBtn = document.getElementById("close-person-overview-btn");

function openPersonOverview({ kind, memberId, lookupName }) {
  if (!personOverviewModal) return;

  const { startStr, endStr, label } = getSelectedRangeAndMeetings();
  const matchedMember = findMemberByLookup(memberId, lookupName);

  const displayName = matchedMember
    ? formatDisplayName(matchedMember).primary
    : (lookupName || "Member");

  const asDiscipleSessions = matchedMember
    ? getDiscipleMeetings(matchedMember.id).sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    : [];

  const asDisciplerSessions = allSessions
    .filter(s => doesLeaderMatchMember(resolveLeaderForSession(s), matchedMember, lookupName || displayName))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const uniqueAllMap = new Map();
  [...asDiscipleSessions, ...asDisciplerSessions].forEach(s => uniqueAllMap.set(s.id, s));
  const uniqueAllSessions = Array.from(uniqueAllMap.values());

  const inPeriodSessions = uniqueAllSessions.filter(s =>
    (!startStr && !endStr) || ((s.date || "") >= startStr && (s.date || "") <= endStr)
  );

  const assignedDisciplerName = (matchedMember?.discipler || "").trim();
  const assignedDisciplerMember = assignedDisciplerName ? findMemberByLookup(null, assignedDisciplerName) : null;
  const formattedDiscipler = assignedDisciplerMember
    ? formatDisplayName(assignedDisciplerMember).primary
    : (assignedDisciplerName ? canonicalizeLeaderName(assignedDisciplerName) : "Unassigned");

  const sessionsWithDiscipler = asDiscipleSessions.filter(s => {
    if (!assignedDisciplerName || assignedDisciplerName.toLowerCase() === "unassigned") return true;
    return doesLeaderMatchMember(resolveLeaderForSession(s), assignedDisciplerMember, assignedDisciplerName);
  });

  const latestWithDiscipler = sessionsWithDiscipler[0] || asDiscipleSessions[0] || null;
  const activityToDisciplerText = latestWithDiscipler
    ? `${getSessionActivityLabel(latestWithDiscipler)} on ${formatReadableDate(latestWithDiscipler.date)} (${sessionsWithDiscipler.length} total)`
    : "No recorded activity yet";

  const disciplesSet = new Set();
  allDisciples.forEach(d => {
    if (doesLeaderMatchMember(d.discipler, matchedMember, lookupName || displayName)) {
      disciplesSet.add(formatDisplayName(d).primary);
    }
  });
  asDisciplerSessions.forEach(s => {
    if (!s.discipleId) return;
    const dMember = allDisciples.find(d => d.id === s.discipleId);
    if (dMember && dMember.id !== matchedMember?.id) {
      disciplesSet.add(formatDisplayName(dMember).primary);
    }
  });
  const disciplesListText = disciplesSet.size > 0
    ? Array.from(disciplesSet).sort((a, b) => a.localeCompare(b)).join(", ")
    : "None assigned";

  const roleText = matchedMember?.involvement || (kind === "discipler" ? "Discipler / Mentor" : "Disciple");
  const nameEl = document.getElementById("overview-person-name");
  if (nameEl) {
    nameEl.innerHTML = `${escapeHtml(displayName)} ${isDisciplerInvolvement(roleText) ? renderVerifiedBadge(roleText, "md", false) : ""}`;
  }
  document.getElementById("overview-person-badge").textContent = roleText;
  document.getElementById("overview-person-meta").textContent = `Timeframe: ${label}`;

  document.getElementById("overview-period-meetings").textContent = inPeriodSessions.length;
  document.getElementById("overview-alltime-meetings").textContent = uniqueAllSessions.length;

  const statusInfo = matchedMember
    ? getComputedActivity(matchedMember)
    : { effectiveStatus: uniqueAllSessions.length > 0 ? "Active" : "No Data" };
  document.getElementById("overview-status-text").textContent = statusInfo.effectiveStatus;

  const relNameEl = document.getElementById("overview-rel-name");
  const relDisciplerEl = document.getElementById("overview-rel-discipler");
  const relActivityEl = document.getElementById("overview-rel-activity-to-discipler");
  const relDisciplesEl = document.getElementById("overview-rel-disciples");

  if (relNameEl) relNameEl.textContent = displayName;
  if (relDisciplerEl) relDisciplerEl.textContent = formattedDiscipler;
  if (relActivityEl) relActivityEl.textContent = activityToDisciplerText;
  if (relDisciplesEl) relDisciplesEl.textContent = disciplesListText;

  const asDiscipleEl = document.getElementById("overview-history-as-disciple");
  if (asDiscipleEl) {
    asDiscipleEl.innerHTML = asDiscipleSessions.length
      ? asDiscipleSessions.map(s => {
          const inRange = (!startStr && !endStr) || ((s.date || "") >= startStr && (s.date || "") <= endStr);
          const leaderRaw = resolveLeaderForSession(s);
          const leaderMember = findMemberByLookup(null, leaderRaw);
          const leaderDisplay = leaderMember ? formatDisplayName(leaderMember).primary : leaderRaw;
          return `
            <div class="p-3 rounded-xl border ${inRange ? "border-amber-200 bg-amber-50/40" : "border-slate-200 bg-white"} flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-xs font-bold text-slate-900">${escapeHtml(getSessionActivityLabel(s))}</span>
                  ${getMeetingTypeBadge(s.meetingType)}
                  ${inRange ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">In Period</span>` : ""}
                </div>
                <p class="text-[11px] text-slate-500 mt-0.5">Led by: <strong class="text-slate-700">${escapeHtml(leaderDisplay)}</strong></p>
              </div>
              <span class="text-xs font-semibold text-slate-700 shrink-0">${formatReadableDate(s.date)}</span>
            </div>
          `;
        }).join("")
      : `<p class="text-xs text-slate-400 text-center py-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">No meeting records as a disciple.</p>`;
  }

  const asDisciplerEl = document.getElementById("overview-history-as-discipler");
  if (asDisciplerEl) {
    asDisciplerEl.innerHTML = asDisciplerSessions.length
      ? asDisciplerSessions.map(s => {
          const inRange = (!startStr && !endStr) || ((s.date || "") >= startStr && (s.date || "") <= endStr);
          const discipleMember = allDisciples.find(d => d.id === s.discipleId);
          const discipleDisplay = formatDisplayName(discipleMember).primary;
          return `
            <div class="p-3 rounded-xl border ${inRange ? "border-amber-200 bg-amber-50/40" : "border-slate-200 bg-white"} flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-xs font-bold text-slate-900">${escapeHtml(getSessionActivityLabel(s))}</span>
                  ${getMeetingTypeBadge(s.meetingType)}
                  ${inRange ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">In Period</span>` : ""}
                </div>
                <p class="text-[11px] text-slate-500 mt-0.5">Disciple / Mentee: <strong class="text-slate-700">${escapeHtml(discipleDisplay)}</strong></p>
              </div>
              <span class="text-xs font-semibold text-slate-700 shrink-0">${formatReadableDate(s.date)}</span>
            </div>
          `;
        }).join("")
      : `<p class="text-xs text-slate-400 text-center py-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">No meeting records as a discipler or DMD.</p>`;
  }

  personOverviewModal.classList.remove("hidden");
}

function closePersonOverview() {
  if (personOverviewModal) personOverviewModal.classList.add("hidden");
}

if (closePersonOverviewBtn) closePersonOverviewBtn.addEventListener("click", closePersonOverview);
if (personOverviewModal) {
  personOverviewModal.addEventListener("click", (e) => {
    if (e.target === personOverviewModal) closePersonOverview();
  });
}

document.getElementById("view-analytics").addEventListener("click", (e) => {
  const rowBtn = e.target.closest("[data-overview-kind]");
  if (!rowBtn) return;
  openPersonOverview({
    kind: rowBtn.dataset.overviewKind,
    memberId: rowBtn.dataset.overviewMemberId,
    lookupName: rowBtn.dataset.overviewName
  });
});

function renderCharts() {
  const history = buildHistoricalBuckets(analyticsPeriod);
  const titleEl = document.getElementById("trend-chart-title");
  const subtitleEl = document.getElementById("trend-chart-subtitle");
  if (titleEl) titleEl.textContent = history.title;
  if (subtitleEl) subtitleEl.textContent = history.subtitle;

  const labels = history.buckets.map(b => b.label);
  const values = history.buckets.map(b => b.count);
  const bgColors = history.buckets.map(b => b.isSelected ? "#f59e0b" : "#0284c7");
  const hoverColors = history.buckets.map(b => b.isSelected ? "#d97706" : "#4f46e5");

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
            afterLabel: (ctx) => {
              const b = history.buckets[ctx.dataIndex];
              if (!b) return "";
              const bd = b.breakdown
                ? `${b.breakdown.oneOnOne} 1-on-1 · ${b.breakdown.group} Group · ${b.breakdown.mentoring} Mentoring`
                : "";
              const tag = b.isSelected ? "★ Selected Period" : (b.isCurrent ? "● Current Period" : "");
              return [bd, tag].filter(Boolean);
            }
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
        backgroundColor: ["#7c3aed", "#4f46e5", "#0284c7", "#f59e0b"],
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

function getLogoDataUrl(maxSize = 512) {
  const img = document.getElementById("church-logo-img");
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const scale = maxSize ? Math.min(1, maxSize / Math.max(w, h)) : 1;
    const outW = Math.max(1, Math.round(w * scale));
    const outH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, outW, outH);

    return canvas.toDataURL("image/png");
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

function buildMeetingSummaryOverviewRows(allDisciplerSummaries) {
  const rows = (allDisciplerSummaries || [])
    .slice()
    .sort((a, b) =>
      (b.count || 0) - (a.count || 0) ||
      (a.nickname || a.name).localeCompare(b.nickname || b.name)
    )
    .map(item => [
      item.nickname || item.name,
      String(item.oneOnOne || 0),
      String(item.group || 0),
      String(item.mentoring || 0),
      String(item.count || 0)
    ]);

  return rows.length > 0
    ? rows
    : [["No verified discipler meetings recorded", "0", "0", "0", "0"]];
}

function buildSectionRowsByType(meetings, targetType) {
  const allMeetingsList = meetings || [];
  const filtered = allMeetingsList
    .filter(s => (s.meetingType || "one-on-one") === targetType);

  if (filtered.length === 0) return [];

  if (targetType === "one-on-one") {
    return filtered
      .map(s => {
        const leaderRaw = resolveLeaderForSession(s);
        const leaderMember = findMemberByLookup(null, leaderRaw);
        const leaderNickname = leaderMember ? getNicknameOnlyName(leaderMember, leaderRaw) : leaderRaw;

        const discipleMember = allDisciples.find(d => d.id === s.discipleId);
        const discipleFullName = getFullLegalName(discipleMember);

        return {
          date: s.date || "",
          row: [
            formatReadableDate(s.date),
            leaderNickname,
            discipleFullName
          ]
        };
      })
      .sort((a, b) =>
        a.date.localeCompare(b.date) ||
        a.row[1].localeCompare(b.row[1]) ||
        a.row[2].localeCompare(b.row[2])
      )
      .map(item => item.row);
  }

  const batchMap = new Map();
  filtered.forEach(s => {
    const leaderRaw = resolveLeaderForSession(s);
    const leaderMember = findMemberByLookup(null, leaderRaw);
    const leaderName = leaderMember
      ? (targetType === "mentoring" ? formatDisplayName(leaderMember).primary : getNicknameOnlyName(leaderMember, leaderRaw))
      : leaderRaw;

    const batchKey = getGroupBatchKey(s);
    const attendeeMember = allDisciples.find(d => d.id === s.discipleId);
    const attendeeFullName = getFullLegalName(attendeeMember);

    if (!batchMap.has(batchKey)) {
      batchMap.set(batchKey, {
        date: s.date || "",
        leaderName,
        attendees: new Set()
      });
    }

    const entry = batchMap.get(batchKey);
    if (attendeeFullName && attendeeFullName !== "Unknown Member") {
      entry.attendees.add(attendeeFullName);
    }
  });

  return Array.from(batchMap.values())
    .sort((a, b) =>
      a.date.localeCompare(b.date) ||
      a.leaderName.localeCompare(b.leaderName)
    )
    .map(item => {
      const sortedAttendees = Array.from(item.attendees)
        .sort((a, b) => a.localeCompare(b))
        .join(", ");

      return [
        formatReadableDate(item.date),
        item.leaderName,
        sortedAttendees || "—"
      ];
    });
}

document.getElementById("export-analytics-pdf").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const { label, formatCounts, periodMeetings, allDisciplerSummaries } = getAnalyticsSnapshot();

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

  const logoData = getLogoDataUrl(400);
  const logoSize = 22;
  const textStartX = logoData ? margin + logoSize + 4 : margin;
  if (logoData) docPdf.addImage(logoData, "PNG", margin, 7, logoSize, logoSize);

  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(14.5);
  docPdf.text("Community Baptist Church Family — Cavite", textStartX, 13.5);

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(10.5);
  docPdf.setTextColor(251, 191, 36);
  docPdf.text("Discipleship Ministry", textStartX, 20.5);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8.8);
  docPdf.setTextColor(203, 213, 225);
  docPdf.text(`Discipleship Analytics & Monitoring Report  •  ${label}`, textStartX, 27.5);

  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = allDisciples.length ? Math.round((activeCount / allDisciples.length) * 100) : 0;
  const uniqueReached = new Set(periodMeetings.map(s => s.discipleId)).size;

  const kpis = [
    { title: "TOTAL MASTERLIST", value: String(allDisciples.length), sub: `${activeCount} Active members` },
    {
      title: "PERIOD MEETINGS",
      value: String(periodMeetings.length),
      sub: `${formatCounts.oneOnOne} 1-on-1 · ${formatCounts.group} Group · ${formatCounts.mentoring} Mentoring`
    },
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
    docPdf.setFontSize(6.6);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(kpi.sub, x + 3, yPos + 19.5);
  });

  yPos += 29;
  const historyMeta = buildHistoricalBuckets(analyticsPeriod);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text(historyMeta.title, margin, yPos);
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
  docPdf.text(`Meeting Summary Overview (${label})`, margin, yPos);

  docPdf.autoTable({
    startY: yPos + 3,
    margin: { left: margin, right: margin },
    head: [["Verified Discipler", "1-on-1", "Group", "Mentoring", "Total Meetings"]],
    body: buildMeetingSummaryOverviewRows(allDisciplerSummaries),
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.2, fontStyle: "bold" },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { cellWidth: 20, halign: "right" },
      2: { cellWidth: 20, halign: "right" },
      3: { cellWidth: 24, halign: "right" },
      4: { cellWidth: 28, halign: "right" }
    }
  });

  const sections = [
    {
      type: "one-on-one",
      heading: `One-on-One Discipleship (${label})`,
      emptyMessage: "No one-on-one recorded",
      leaderHeader: "Discipler",
      attendeeHeader: "Disciple",
      headerColor: [2, 132, 199]
    },
    {
      type: "group",
      heading: `Group Discipleship (${label})`,
      emptyMessage: "No group discipleship recorded",
      leaderHeader: "Discipler",
      attendeeHeader: "Disciples",
      headerColor: [180, 83, 9]
    },
    {
      type: "mentoring",
      heading: `Mentoring (${label})`,
      emptyMessage: "No mentoring recorded",
      leaderHeader: "Mentor",
      attendeeHeader: "Mentees",
      headerColor: [67, 56, 202]
    }
  ];

  let nextY = docPdf.lastAutoTable.finalY + 8;

  sections.forEach(sec => {
    nextY = docPdf.lastAutoTable.finalY + 8;
    if (nextY > pageHeight - 36) {
      docPdf.addPage();
      nextY = 18;
    }

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(11);
    docPdf.setTextColor(15, 23, 42);
    docPdf.text(sec.heading, margin, nextY);

    const rows = buildSectionRowsByType(periodMeetings, sec.type);
    docPdf.autoTable({
      startY: nextY + 3,
      margin: { left: margin, right: margin },
      head: [["Date", sec.leaderHeader, sec.attendeeHeader]],
      body: rows.length > 0
        ? rows
        : [[sec.emptyMessage, "—", "—"]],
      theme: "grid",
      headStyles: { fillColor: sec.headerColor, textColor: 255, fontSize: 8.2, fontStyle: "bold" },
      bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
      columnStyles: {
        0: { cellWidth: 38 },
        1: { cellWidth: 42 },
        2: { cellWidth: "auto" }
      }
    });
  });

  let signY = docPdf.lastAutoTable.finalY + 10;
  if (signY > pageHeight - 46) {
    docPdf.addPage();
    signY = 22;
  }

  docPdf.setFont("helvetica", "italic");
  docPdf.setFontSize(9);
  docPdf.setTextColor(51, 65, 85);
  docPdf.text(`This file is the official and final data for the ${label}.`, margin, signY);

  signY += 5.5;
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(100, 116, 139);
  docPdf.text(`Date Generated: ${generatedDate}`, margin, signY);

  signY += 14;
  docPdf.setDrawColor(148, 163, 184);
  docPdf.line(margin, signY, margin + 68, signY);

  signY += 5;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(10);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text("Jareb Uriel F. Lipata", margin, signY);

  signY += 4.5;
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9);
  docPdf.setTextColor(100, 116, 139);
  docPdf.text("Discipleship Director", margin, signY);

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
  const { label, formatCounts, topDisciplers, topDisciples } = getAnalyticsSnapshot();
  let csv = `CBC Family Cavite Discipleship Analytics (${label}) — ${formatCounts.oneOnOne} 1-on-1, ${formatCounts.group} Group, ${formatCounts.mentoring} Mentoring\n\n`;
  csv += "VERIFIED DISCIPLERS / MENTORS\nDiscipler / Mentor,1-on-1,Group,Mentoring,Total Meetings\n";
  topDisciplers.forEach((d) => {
    csv += `"${d.name.replace(/"/g, '""')}",${d.oneOnOne || 0},${d.group || 0},${d.mentoring || 0},${d.count}\n`;
  });
  csv += "\nDISCIPLES / MENTEES\nDisciple / Mentee,Discipler,1-on-1,Group,Mentoring,Total Meetings\n";
  topDisciples.forEach((d) => {
    csv += `"${d.name.replace(/"/g, '""')}","${d.discipler.replace(/"/g, '""')}",${d.oneOnOne || 0},${d.group || 0},${d.mentoring || 0},${d.count}\n`;
  });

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
// 3. MASTER LIST (CLEAN READ-ONLY + CENTERED INSTAGRAM POP-OUT)
// ============================================================
document.getElementById("ml-view-table").addEventListener("click", () => {
  masterListViewMode = "table";
  document.getElementById("ml-table-container").classList.remove("hidden");
  document.getElementById("ml-cards-container").classList.add("hidden");
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
  renderMasterList();
});

document.getElementById("ml-view-cards").addEventListener("click", () => {
  masterListViewMode = "cards";
  document.getElementById("ml-cards-container").classList.remove("hidden");
  document.getElementById("ml-table-container").classList.add("hidden");
  document.getElementById("ml-view-cards").className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  document.getElementById("ml-view-table").className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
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
  const discipler = document.getElementById("add-discipler").value.trim();
  const involvement = document.getElementById("add-involvement").value;

  if (discipler && discipler.toLowerCase() !== "unassigned") {
    await saveDisciplerNameToDatabase(discipler);
  }
  if (isDisciplerInvolvement(involvement)) {
    const label = nickname ? `${nickname} (${firstName} ${lastName})` : `${firstName} ${lastName}`;
    await saveDisciplerNameToDatabase(label);
  }

  await addDoc(collection(db, "disciples"), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname: nickname || firstName,
    discipler,
    involvement,
    updatedAt: serverTimestamp()
  });
  e.target.reset();
  refreshAllDisciplerDropdowns("Unassigned");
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
  enhanceMasterListSectionContrast();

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
      const verifiedHtml = renderVerifiedBadge(d.involvement, "sm", false);

      return `
        <tr class="ml-table-row hover:bg-amber-50/45 transition-colors">
          <td class="p-3.5">
            <div class="flex items-center gap-1.5 font-semibold text-slate-900">
              <span>${escapeHtml(primary)}</span>
              ${verifiedHtml}
            </div>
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
            <button data-action="open-edit-card" data-id="${escapeHtml(d.id)}" class="btn-interactive inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-indigo-600 text-sky-900 hover:text-white border border-sky-200/80 transition cursor-pointer">
              Profile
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
        const verifiedHtml = renderVerifiedBadge(d.involvement, "sm", false);

        return `
          <div data-action="open-edit-card" data-id="${escapeHtml(d.id)}" class="notion-card cursor-pointer bg-white p-4 rounded-xl border border-slate-200 hover:border-amber-300 shadow-2xs space-y-2.5">
            <div class="flex justify-between items-start gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <p class="font-bold text-sm text-slate-900 leading-snug truncate">${escapeHtml(primary)}</p>
                ${verifiedHtml}
              </div>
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
              <span class="text-[11px] font-semibold text-sky-700 hover:text-amber-600">View Profile &rarr;</span>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-gradient-to-b from-slate-100/90 to-sky-50/40 p-3 rounded-xl border border-slate-200/90 space-y-2.5">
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
      const leaderName = resolveLeaderForSession(s, member);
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
  enhanceAppSurfacesPalette();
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
  initAllDisciplerDropdowns();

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
    if (!disciplerName) return showDialog("Please select a discipler from the choices.", "Missing Discipler");
    await saveDisciplerNameToDatabase(disciplerName);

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
// CENTERED INSTAGRAM PROFILE POP-OUT MODAL + ROLE SELECTOR
// ============================================================
const memberEditModal = document.getElementById("member-edit-modal");
let activeEditMemberId = null;
let isProfileEditing = false;
let activeProfilePerspective = "disciple";

function isMemberDisciplerRole(member) {
  if (!member) return false;
  if (isDisciplerInvolvement(member.involvement)) return true;
  return allSessions.some(s => {
    const verified = resolveVerifiedDisciplerForSession(s);
    return verified && verified.member?.id === member.id;
  });
}

function getLedMeetingsForMember(member) {
  if (!member || !isVerifiedDisciplerMember(member)) return [];
  const rawLed = allSessions.filter(s => {
    if (!s.date) return false;
    const verified = resolveVerifiedDisciplerForSession(s);
    return verified && verified.member?.id === member.id;
  });

  const deduped = [];
  const batchMap = new Map();

  rawLed.forEach(s => {
    if (isBatchMeetingType(s.meetingType)) {
      const key = getGroupBatchKey(s);
      if (!batchMap.has(key)) {
        const attendeeNames = [];
        const dMem = allDisciples.find(d => d.id === s.discipleId);
        if (dMem) attendeeNames.push(getNicknameOnlyName(dMem));
        const entry = {
          ...s,
          _attendeeNames: attendeeNames
        };
        batchMap.set(key, entry);
        deduped.push(entry);
      } else {
        const entry = batchMap.get(key);
        const dMem = allDisciples.find(d => d.id === s.discipleId);
        if (dMem) entry._attendeeNames.push(getNicknameOnlyName(dMem));
      }
    } else {
      const dMem = allDisciples.find(d => d.id === s.discipleId);
      deduped.push({
        ...s,
        _attendeeNames: dMem ? [getNicknameOnlyName(dMem)] : []
      });
    }
  });

  return deduped.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

function styleMemberModalAsCenteredPopout() {
  if (!memberEditModal) return;
  memberEditModal.className = "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6";

  const panel = memberEditModal.firstElementChild;
  if (panel) {
    panel.className = "w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden";
  }

  const formEl = document.getElementById("member-edit-form");
  if (formEl) {
    Array.from(formEl.children).forEach(child => {
      if (child.id === "ig-profile-header-card" || child.id === "ig-role-selector-bar") return;
      if (child.querySelector && child.querySelector("#edit-sessions-list")) return;
      if (child.querySelector && (
        child.querySelector("#edit-firstName") ||
        child.querySelector("#edit-lastName") ||
        child.querySelector("#edit-nickname") ||
        child.querySelector("#edit-discipler") ||
        child.querySelector("#edit-involvement") ||
        child.querySelector("#edit-recentMeeting-display")
      )) {
        child.classList.add("hidden");
      }
    });
  }

  const cancelBtn = document.getElementById("cancel-member-modal-btn");
  const submitBtn = formEl ? formEl.querySelector("button[type='submit']") : null;
  if (cancelBtn && submitBtn && cancelBtn.parentElement !== submitBtn.parentElement) {
    cancelBtn.className = "px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer";
    submitBtn.parentElement.insertBefore(cancelBtn, submitBtn);
  }
}

function getEditableProfileInputs() {
  return [
    document.getElementById("edit-firstName"),
    document.getElementById("edit-lastName"),
    document.getElementById("edit-nickname"),
    document.getElementById("edit-discipler"),
    document.getElementById("edit-involvement")
  ].filter(Boolean);
}

function setProfileEditMode(editing, memberSnapshot = null) {
  isProfileEditing = Boolean(editing);

  const editEditorBox = document.getElementById("ig-edit-fields-box");
  const penToggleBtn = document.getElementById("ig-pen-edit-btn");
  const lockHintEl = document.getElementById("ig-edit-lock-hint");
  const saveMemberBtn = document.querySelector("#member-edit-form button[type='submit']");
  const cancelMemberBtn = document.getElementById("cancel-member-modal-btn");
  const deleteMemberBtn = document.getElementById("edit-delete-member");

  if (memberSnapshot) {
    const { first, last, nick } = getParsedNames(memberSnapshot);
    const fEl = document.getElementById("edit-firstName");
    const lEl = document.getElementById("edit-lastName");
    const nEl = document.getElementById("edit-nickname");
    const dEl = document.getElementById("edit-discipler");
    const iEl = document.getElementById("edit-involvement");
    if (fEl) fEl.value = first;
    if (lEl) lEl.value = last;
    if (nEl) nEl.value = nick;
    if (dEl) dEl.value = memberSnapshot.discipler || "Unassigned";
    if (iEl) iEl.value = memberSnapshot.involvement || "Disciple";
  }

  getEditableProfileInputs().forEach(input => {
    input.disabled = !isProfileEditing;
    const sel = input.parentElement?.querySelector("select.discipler-choice-select");
    if (sel) {
      sel.disabled = !isProfileEditing;
      if (typeof sel._syncFromInput === "function") sel._syncFromInput(input.value);
    }
  });

  if (editEditorBox) {
    editEditorBox.classList.toggle("hidden", !isProfileEditing);
  }

  if (penToggleBtn) {
    penToggleBtn.innerHTML = isProfileEditing
      ? `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6L6 18M6 6l12 12"/></svg><span>Cancel Edit</span>`
      : `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><span>Edit Profile</span>`;
    penToggleBtn.className = isProfileEditing
      ? "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 shadow-2xs transition cursor-pointer"
      : "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs transition cursor-pointer";
  }

  if (lockHintEl) {
    lockHintEl.classList.toggle("hidden", !isProfileEditing);
  }

  if (saveMemberBtn) {
    saveMemberBtn.classList.toggle("hidden", !isProfileEditing);
  }
  if (cancelMemberBtn) {
    cancelMemberBtn.textContent = isProfileEditing ? "Cancel" : "Close";
  }
  if (deleteMemberBtn) {
    deleteMemberBtn.classList.toggle("hidden", !isProfileEditing);
  }
}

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

  const profileMember = allDisciples.find(d => d.id === activeEditMemberId);
  openPhotoLightbox({
    src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
    caption: `${getAtHandle(profileMember)} · ${getMeetingTypeLabelText(session.meetingType)} (${formatReadableDate(session.date)})`,
    driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
  });
});

function ensureInstagramProfileHeader(member, activeLogs, activePhotos, {
  showRoleSelector = false,
  perspective = "disciple",
  ledCount = 0,
  attendedCount = 0
} = {}) {
  const formEl = document.getElementById("member-edit-form");
  const sessionsListEl = document.getElementById("edit-sessions-list");
  if (!formEl) return;

  ["edit-firstName", "edit-lastName", "edit-nickname", "edit-discipler", "edit-involvement"].forEach(oldId => {
    const existingEl = document.getElementById(oldId);
    if (existingEl && !existingEl.closest("#ig-edit-fields-box")) {
      const container = existingEl.closest(".grid") || existingEl.parentElement;
      if (container) container.remove();
    }
  });

  const { first, last } = getParsedNames(member);
  const handle = getAtHandle(member);
  const fullName = getFullLegalName(member);
  const bioInvolvement = member.involvement || "Disciple";
  const disciplerName = member.discipler || "Unassigned";
  const verifiedBadgeHtml = renderVerifiedBadge(bioInvolvement, "md", false);

  const latestInView = activeLogs[0]?.date || "";
  const sinceInfo = getTimeSinceLastMeet(latestInView);
  const { effectiveStatus, badgeClass } = getComputedActivity(member);
  const initials = `${(first[0] || "").toUpperCase()}${(last[0] || "").toUpperCase()}` || "M";

  const isDisciplerPerspective = perspective === "discipler";
  const meetingsStatLabel = isDisciplerPerspective
    ? (activeLogs.length === 1 ? "meeting led" : "meetings led")
    : (activeLogs.length === 1 ? "meeting" : "meetings");
  const lastMetLabel = isDisciplerPerspective ? "Last led:" : "Last met:";

  let igHeader = document.getElementById("ig-profile-header-card");
  if (!igHeader) {
    igHeader = document.createElement("div");
    igHeader.id = "ig-profile-header-card";
    formEl.insertBefore(igHeader, formEl.firstChild);
  }

  igHeader.className = "rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-4";
  igHeader.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
      <div class="shrink-0 self-start sm:self-center">
        <div class="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-tr from-amber-500 via-sky-500 to-indigo-600 shadow-sm">
          <div id="edit-avatar-initials" class="w-full h-full rounded-full bg-slate-900 text-white font-extrabold text-2xl flex items-center justify-center border-2 border-white">
            ${escapeHtml(initials)}
          </div>
        </div>
      </div>

      <div class="flex-1 min-w-0 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <h4 id="ig-profile-handle" class="text-lg font-extrabold text-slate-900 tracking-tight truncate">${escapeHtml(handle)}</h4>
            ${verifiedBadgeHtml}
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeClass}">${escapeHtml(effectiveStatus)}</span>
          </div>
          <button type="button" id="ig-pen-edit-btn" title="Toggle edit mode" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs transition cursor-pointer"></button>
        </div>

        <div class="flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-slate-700">
          <span><strong class="font-extrabold text-slate-900">${activeLogs.length}</strong> ${meetingsStatLabel}</span>
          <span><strong class="font-extrabold text-slate-900">${activePhotos.length}</strong> ${activePhotos.length === 1 ? "photo" : "photos"}</span>
          <span class="truncate">${lastMetLabel} <strong class="font-semibold text-slate-900">${escapeHtml(sinceInfo.text)}</strong></span>
        </div>

        <div class="space-y-0.5">
          <p id="ig-profile-fullname" class="text-sm font-bold text-slate-900">${escapeHtml(fullName)}</p>
          <p id="ig-profile-bio" class="text-xs text-slate-600 leading-relaxed">
            <span class="font-semibold text-slate-800">${escapeHtml(bioInvolvement)}</span>
            <span class="text-slate-400 mx-1.5">•</span>
            <span>Discipler: <strong class="font-semibold text-slate-800">${escapeHtml(disciplerName)}</strong></span>
          </p>
        </div>
      </div>
    </div>

    <div id="ig-edit-fields-box" class="hidden pt-4 border-t border-slate-100 space-y-3">
      <p id="ig-edit-lock-hint" class="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/80 px-3 py-1.5 rounded-lg">
        Editing unlocked — update fields and click Save Profile below.
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">First Name</label>
          <input type="text" id="edit-firstName" required class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
          <input type="text" id="edit-lastName" required class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nickname (@handle)</label>
          <input type="text" id="edit-nickname" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Discipler</label>
          <input type="text" id="edit-discipler" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Bio / Involvement</label>
          <select id="edit-involvement" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white">
            <option value="Kids Disciple">Kids Disciple</option>
            <option value="Disciple">Disciple</option>
            <option value="Discipler">Discipler</option>
            <option value="Disciple Making Disciple">Disciple Making Disciple</option>
          </select>
        </div>
      </div>
    </div>
  `;

  convertDisciplerInputToDropdown(document.getElementById("edit-discipler"), { includeUnassigned: true, allowAddNew: true });

  let roleBar = document.getElementById("ig-role-selector-bar");
  if (!roleBar) {
    roleBar = document.createElement("div");
    roleBar.id = "ig-role-selector-bar";
  }

  const gallerySectionEl = sessionsListEl ? sessionsListEl.parentElement : null;
  if (gallerySectionEl && gallerySectionEl.parentElement) {
    gallerySectionEl.parentElement.insertBefore(roleBar, gallerySectionEl);
  } else {
    igHeader.insertAdjacentElement("afterend", roleBar);
  }

  if (showRoleSelector) {
    roleBar.className = "rounded-2xl border border-slate-200/90 bg-slate-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2";
    roleBar.innerHTML = `
      <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Meeting Role View</span>
      <div class="inline-flex p-1 rounded-xl bg-white border border-slate-200/90 gap-1">
        <button
          type="button"
          data-ig-perspective="discipler"
          class="px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${isDisciplerPerspective ? "bg-indigo-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"}"
        >
          As Discipler (${ledCount})
        </button>
        <button
          type="button"
          data-ig-perspective="disciple"
          class="px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${!isDisciplerPerspective ? "bg-sky-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"}"
        >
          As Disciple (${attendedCount})
        </button>
      </div>
    `;
  } else {
    roleBar.className = "hidden";
    roleBar.innerHTML = "";
  }

  roleBar.querySelectorAll("[data-ig-perspective]").forEach(btn => {
    btn.addEventListener("click", () => {
      const nextPerspective = btn.dataset.igPerspective;
      if (nextPerspective && nextPerspective !== activeProfilePerspective && activeEditMemberId) {
        activeProfilePerspective = nextPerspective;
        renderMemberProfileModalContent(activeEditMemberId, { preserveEditMode: isProfileEditing });
      }
    });
  });

  const penBtn = document.getElementById("ig-pen-edit-btn");
  if (penBtn) {
    penBtn.addEventListener("click", () => {
      const currentMember = allDisciples.find(d => d.id === activeEditMemberId) || member;
      setProfileEditMode(!isProfileEditing, currentMember);
    });
  }
}

function renderMemberProfileModalContent(id, { preserveEditMode = false } = {}) {
  const m = allDisciples.find(d => d.id === id);
  if (!m) return;

  const canBeDiscipler = isMemberDisciplerRole(m);
  if (!canBeDiscipler) {
    activeProfilePerspective = "disciple";
  }

  const ledLogs = canBeDiscipler ? getLedMeetingsForMember(m) : [];
  const attendedLogs = getDiscipleMeetings(id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const isDisciplerView = canBeDiscipler && activeProfilePerspective === "discipler";
  const activeLogs = isDisciplerView ? ledLogs : attendedLogs;

  const allMemberPhotos = [];
  activeLogs.forEach(l => {
    const photos = getPhotosForSession(l);
    photos.forEach((p, pIdx) => {
      allMemberPhotos.push({ photo: p, session: l, photoIndex: pIdx });
    });
  });

  ensureInstagramProfileHeader(m, activeLogs, allMemberPhotos, {
    showRoleSelector: canBeDiscipler,
    perspective: activeProfilePerspective,
    ledCount: ledLogs.length,
    attendedCount: attendedLogs.length
  });

  const headerTitleEl = document.getElementById("edit-card-header-title");
  if (headerTitleEl) {
    headerTitleEl.innerHTML = `${escapeHtml(getAtHandle(m))} ${renderVerifiedBadge(m.involvement, "sm", false)}`;
  }
  document.getElementById("edit-member-id").value = m.id;

  setProfileEditMode(preserveEditMode ? isProfileEditing : false, m);

  const countBadge = document.getElementById("edit-sessions-count");
  if (countBadge) {
    const roleTag = canBeDiscipler
      ? (isDisciplerView ? "As Discipler · " : "As Disciple · ")
      : "";
    countBadge.textContent = `${roleTag}${allMemberPhotos.length} ${allMemberPhotos.length === 1 ? "photo" : "photos"} · ${activeLogs.length} ${activeLogs.length === 1 ? "meeting" : "meetings"}`;
  }

  const igPhotoGridHtml = allMemberPhotos.length > 0
    ? `
      <div class="grid grid-cols-3 gap-1 sm:gap-1.5 rounded-xl overflow-hidden">
        ${allMemberPhotos.map(({ photo, session, photoIndex }) => {
          const readableDate = formatReadableDate(session.date);
          const typeText = getMeetingTypeLabelText(session.meetingType);
          const attendeeList = isDisciplerView && Array.isArray(session._attendeeNames) && session._attendeeNames.length > 0
            ? `with ${session._attendeeNames.join(", ")}`
            : getSessionActivityLabel(session);
          return `
            <button
              type="button"
              data-record-photo-session="${escapeHtml(session.id)}"
              data-record-photo-index="${photoIndex}"
              class="group relative aspect-square overflow-hidden bg-slate-900 cursor-zoom-in focus:outline-none"
              title="${escapeHtml(readableDate)} · ${escapeHtml(typeText)}"
            >
              <img
                src="https://drive.google.com/thumbnail?id=${encodeURIComponent(photo.id)}&sz=w900"
                alt="${escapeHtml(typeText)}"
                class="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              />
              <div class="absolute inset-0 bg-slate-950/65 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center p-2.5 text-center text-white">
                <span class="text-xs font-extrabold tracking-tight leading-snug">${escapeHtml(readableDate)}</span>
                <span class="mt-1 inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                  ${escapeHtml(typeText)}
                </span>
                <span class="mt-1 text-[10px] text-slate-200 truncate max-w-full">${escapeHtml(attendeeList)}</span>
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `
    : `<p class="text-xs text-slate-400 italic py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">${isDisciplerView ? "No meeting photos uploaded as a discipler yet." : "No meeting photos uploaded yet."}</p>`;

  const photoLessLogs = activeLogs.filter(l => getPhotosForSession(l).length === 0);
  const photoLessHtml = photoLessLogs.length > 0
    ? `
      <div class="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
        <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Other Logged Meetings (No Photo)</p>
        ${photoLessLogs.map(l => {
          const isMentoring = l.meetingType === "mentoring";
          const counterpartText = isDisciplerView
            ? `${isMentoring ? "Mentees" : "Disciple"}: <strong class="font-semibold text-slate-700">${escapeHtml((l._attendeeNames || []).join(", ") || "—")}</strong>`
            : `${isMentoring ? "Mentor" : "Discipler"}: <strong class="font-semibold text-slate-700">${escapeHtml(l.mentor || l.disciplerName || m.discipler || "—")}</strong>`;
          return `
            <div class="px-3 py-2 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                <span class="text-xs font-bold text-slate-800">${escapeHtml(getSessionActivityLabel(l))}</span>
                ${getMeetingTypeBadge(l.meetingType)}
                <span class="text-[11px] text-slate-500">· ${counterpartText}</span>
              </div>
              <span class="text-xs font-semibold text-slate-600 shrink-0">${formatReadableDate(l.date)}</span>
            </div>
          `;
        }).join("")}
      </div>
    `
    : "";

  document.getElementById("edit-sessions-list").innerHTML = igPhotoGridHtml + photoLessHtml;
}

function openMemberEditModal(id) {
  const m = allDisciples.find(d => d.id === id);
  if (!m) return;
  activeEditMemberId = id;
  activeProfilePerspective = isMemberDisciplerRole(m) ? "discipler" : "disciple";

  styleMemberModalAsCenteredPopout();
  renderMemberProfileModalContent(id, { preserveEditMode: false });

  memberEditModal.classList.remove("hidden");
}

function closeMemberEditModal() {
  memberEditModal.classList.add("hidden");
  activeEditMemberId = null;
  isProfileEditing = false;
}

document.getElementById("close-member-modal-btn").addEventListener("click", closeMemberEditModal);
document.getElementById("cancel-member-modal-btn").addEventListener("click", () => {
  if (isProfileEditing && activeEditMemberId) {
    const m = allDisciples.find(d => d.id === activeEditMemberId);
    setProfileEditMode(false, m || null);
  } else {
    closeMemberEditModal();
  }
});
memberEditModal.addEventListener("click", (e) => { if (e.target === memberEditModal) closeMemberEditModal(); });

document.getElementById("member-edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isProfileEditing) return;
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const id = document.getElementById("edit-member-id").value;
  const firstName = document.getElementById("edit-firstName").value.trim();
  const lastName = document.getElementById("edit-lastName").value.trim();
  const nickname = document.getElementById("edit-nickname").value.trim();
  const discipler = document.getElementById("edit-discipler").value.trim();
  const involvement = document.getElementById("edit-involvement").value;

  if (discipler && discipler.toLowerCase() !== "unassigned") {
    await saveDisciplerNameToDatabase(discipler);
  }
  if (isDisciplerInvolvement(involvement)) {
    const label = nickname ? `${nickname} (${firstName} ${lastName})` : `${firstName} ${lastName}`;
    await saveDisciplerNameToDatabase(label);
  }

  await updateDoc(doc(db, "disciples", id), {
    firstName,
    lastName,
    fullName: `${lastName}, ${firstName}`,
    nickname: nickname || firstName,
    discipler,
    involvement,
    updatedAt: serverTimestamp()
  });
  setProfileEditMode(false);
  closeMemberEditModal();
});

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
    const disciplersToSave = new Set();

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
      const nickname = getCol("nickname") || parsed.first;
      const discipler = getCol("discipler") || "Unassigned";
      const involvement = getCol("involvement") || "Disciple";

      if (discipler && discipler.toLowerCase() !== "unassigned") {
        disciplersToSave.add(canonicalizeLeaderName(discipler));
      }
      if (isDisciplerInvolvement(involvement)) {
        const label = nickname ? `${nickname} (${parsed.first} ${parsed.last})` : `${parsed.first} ${parsed.last}`;
        disciplersToSave.add(canonicalizeLeaderName(label));
      }

      recordsToCreate.push({
        firstName: parsed.first,
        lastName: parsed.last,
        fullName: `${parsed.last}, ${parsed.first}`.replace(/^,\s*/, ""),
        nickname,
        discipler,
        involvement,
        updatedAt: serverTimestamp()
      });
    }

    for (const dName of disciplersToSave) {
      await saveDisciplerNameToDatabase(dName);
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
