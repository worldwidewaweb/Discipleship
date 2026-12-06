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
const VERIFIED_BADGE_SRC = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAACXBIWXMAAAsTAAALEwEAmpwYAAAH4ElEQVR4nO2dd2wcxRfHh84ftB+9w4/eJQidoPPMmSIEAiQsREeAEKIdTUQQShBVBAQBUYwQBt+MTxwdRAlBhCpRQhMEQpMoojqJ7dt5u+dz7ga9PTfK9d19Y99+pe9f1o13P+92b2f2vTeMxYoVK1asWLFixbJAQul5QkFvUnnbBTVm52Pu1kJBt1AwN6gxp6WSyj2IK10UCgyXetiH9ihs0ex4iTRsiQHlUuf9MZUudkj3kGCPeproyJfMGlzBYgQ12WOBODStN6t3rJnZ3EZcwW1Cavef4wkJXyV6zJrhns0UlFBwy79gTQ6E0tq/PfU5m1QaI/nY0AYInisN1ceCOdGeneUSfc5eQulCNWgT32DtIOREz8B6Y58/+OH+tYXSs7iEwXrGwKsq0evsQXvWliix0KwqFCyqC/7fvVwoPVsofZ1QMNDw56V+rytrVmHtLiH1lU3AD8RcwqWsnXVYr/f/8r2dKABKA89427O2lDErcQULqOBPBAFex2Nh7Sau4Fxq+ONBSOuz2HTUkeml63T2weadKr8jVzCD9zlCKDgmqZxT6n1iEdF4OVf6dJGG45PK6UymYT+Rzu2GM+iZavB/119vVmY2S0h9Dz7JcKm/5lL/whUMWQDVBGqc1Eno50p/zyV8LKS+j9kiLuEzckAq8oB8yGwRfivIgajIvYTZIiHhTwuAmCiNt1pmi4TSHjUQEb1zzKKlBNN2V4DSRSuejvAxjRqGIHIia9ai5s8Oz7hbUYMQRG7kHUVowgkLNQhB5GQmvxM1f9bRBwdQgxBUTut9qPkznLqTg1A07lBuwoZXicdRgxBETkp9NDV/lkzrM6hBCCJzqU8jhS+U28UVLG3fAACu6KYinw/4b7IkvEoNQFhirvRbPD20c+jgMdL+ixSpHeqTFrZZahfTXWZ0m9VCgc/7nN0xk4D8RJX1/jTRB/sGBh4jWs65Kaf3xYbalnqknLvUYgZesk/v7b/9oT4hFaxPfMY1XU+7UQTiOyEd3hR8ruAOLvUKalgiYJ/nmt+cUrmp6GiOeEpN5JVUy713c0EoIcalgjYJz/nmt+ckhnT9wNFc9yTEVwJCrobD4B0txnNTDbTwWe84Jl+mIA/pm+XF82xT4QXBD8PNeNt23AAykHQD1KDEwH47Bc9M+D9G/6YFvcXzRGZkP6/1PewZoU5Pf+ZYz+FfO5LnhnMV4aPyiwuhPT/tddKgcnknB8zFX3ey57JDVeH3/NZIcy0xztYq0pk9aa1Ch5s9MWvegYKleHjX+7/aDhE+Fof1uts3HIA/KtAwVxqoKIBX7KgNvx7PwwP/qhvYUEpoXIbYhoGNVhRh2e9njf5FZVvOcWSMXPfCxc+pmYenh1cnwUpLuHmMG8XVy3MtzzONW/mTaFYGf6KkjE3vxv6Nz+cGjSsySqXBQV7sBfNL98uRorGB9jsODe8nffHqCT825y3Ww9yHR7AVB0WhkbrsQKHP6Zmg3DjO3n/211JOO61LQS3MeurQ4E/GoDZYcFvNgh4S8H7eiXhLWn2G1HB959+rg0Ffmd2+bpcwrIgDvKox6HqzLRQNHX9Jtz9wbD/RFNJ3ogxl78WHXw/ABIGA/8BRnEJNwR5oKkFnnFHKsOrdSXMqwP+ZRHDnxSEm8L4AW68FjekIHR/UqiC3hhnuGQunO+RwPcttRPYJAwlJNwa1sGmGgzCQzXg49LD+a8Qwh8PAtw+ZSZhqTqD0Pt5dfj4u3LOixbAL18FbssLcSgu9Z1RHPDlr+VNvkoQStXX1MxSt2TOfMES+OPW81qCj+nXUS7EpWpcCZX0J5TMac9H8marIWMiA6bvt/Ltvzfqg041GITfdcmc+px98MeDoPQDTcHHImWqVJRUnUH4OVfyMxyoIVe3LjTVfk0oeIjywFM1gvDjUDGa1JIgLOGRhgOAqRRj/dtsC8IPg9GklARhTO1p+s0Yz7gHcwlf2hSEb5ZFlkrSuiV8kUjDgSyg1MRh6iAsWRZuCklw1gVMTcRGhCwodUpnTy71+1QndcErnjk6az98TOXElE4WYlF2irLLlbDVfvqOnhVJHzp8rLKh25WwxvrN6EtW/ZZj+vSg3hGIqekBLFghbXmGhWoWgDAUxgJFRi1sQUYNQhC5Q8Kx1PxZMu10tG0A0k6Smj/WEcygBiHovD81f4blmRaAMBTuzOR2peZfTmG3AIYgMO5PQM1/tHN5mwagZ6KDO5nKxdu0q6aCKgALzarMBrVl5bzULrNFQsGv5EBUtOYK/mC2CFsWt+EV8B2zRU3ugGGmuD9ltggbWeM6uN/CWEL/VK+sFBWqXvzG5OWrfVFL5adRPR1hoYK/iVo6txu2hPf7y6XheL9VfAjFHqJZuBIGsaU+rmthi32c3WPLfZzjYAt+Nh2FmyYIC+CXrc9h7SihYD41fK5gYVtuYYJKZLxtSecQUruJXm8H1s7iEi6lu/frK1i7qytrVmmyFdpAuWjQr1tr5gd9kTVLCdRKqNwu9eahYkYG5txMLgXFLuaYkVB3FY/UI6GljkxVcQVzaoAHzLfH3hWVxsDiOByn1iZCgddwTQd1Zc3qQsHnlbazxWfyRqp6quyquiTezraChIL9J/rU+bur9mKT2GbHG99XeHSLFVw271TuzGCPepqJY7NABT2tgK+wyUQ3V/quoMaMFStWrFixYsWKxVrQX2qqFL5OBWieAAAAAElFTkSuQmCC";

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

  const mlTableBtn = document.getElementById("ml-view-table");
  const mlToggleWrap = mlTableBtn?.parentElement;
  if (mlToggleWrap && mlToggleWrap.dataset.uiPolished !== "true") {
    mlToggleWrap.dataset.uiPolished = "true";
    mlToggleWrap.classList.remove("bg-slate-100");
    mlToggleWrap.classList.add("bg-sky-50/90", "border", "border-sky-200/75");
  }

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
    if (!isDisciplerInvolvement(d.involvement)) return;
    const { first, last, nick } = getParsedNames(d);
    const full = `${first} ${last}`.trim();
    const label = nick ? `${nick} (${full})` : full;
    if (label) choicesSet.add(canonicalizeLeaderName(label));
  });

  savedDisciplerDocs.forEach(item => {
    const n = (item.name || "").trim();
    if (!n || n.toLowerCase() === "unassigned") return;
    const matched = findMemberByLookup(null, n);
    if (matched && isDisciplerInvolvement(matched.involvement)) {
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
let trendTypeFilter = "all"; // "all" | "one-on-one" | "group" | "mentoring"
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

function getAtHandle(d) {
  if (!d) return "@member";
  const { first, last, nick } = getParsedNames(d);
  const raw = (nick || first || last || "member").trim().replace(/\s+/g, "");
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

function normalizeMeetingTypeKey(session) {
  if (session?.meetingType === "mentoring") return "mentoring";
  if (session?.meetingType === "group") return "group";
  return "one-on-one";
}

function summarizeMeetingFormats(meetings) {
  let oneOnOne = 0;
  let group = 0;
  let mentoring = 0;

  (meetings || []).forEach(s => {
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mentoring") mentoring += 1;
    else if (kind === "group") group += 1;
    else oneOnOne += 1;
  });

  return { oneOnOne, group, mentoring };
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

function renderThreeTypeVisualPanel(formatCounts, periodLabel, extras = {}) {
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
    const kpiGrid = document.querySelector("#view-analytics .grid.grid-cols-2.sm\\:grid-cols-3.xl\\:grid-cols-5");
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
    if (activeProfileMemberId && !editModal.classList.contains("hidden")) {
      renderInstagramProfileView(activeProfileMemberId);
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
    if (activeProfileMemberId && !editModal.classList.contains("hidden")) {
      renderInstagramProfileView(activeProfileMemberId);
    }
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
// 2. ANALYTICS VIEW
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
      mentoring: 0
    };
    current.count += 1;
    if (s.discipleId) current.reachedIds.add(s.discipleId);
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mentoring") current.mentoring += 1;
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
      mentoring: 0
    };
    current.count += 1;
    const kind = normalizeMeetingTypeKey(s);
    if (kind === "mentoring") current.mentoring += 1;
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
    ratioSubEl.textContent = `${disciplerRoleCount} verified leaders · ${uniqueSessionsCount} unique sessions`;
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
// TREND CHART CONTROLS (TYPE FILTER [ALL / 1-ON-1 / GROUP / MENTORING] + BAR/LINE SHAPE)
// ============================================================
function ensureChartModeSwitcher() {
  const trendCanvas = document.getElementById("meetings-trend-chart");
  if (!trendCanvas) return null;
  const chartCard = trendCanvas.closest(".bg-white") || trendCanvas.parentElement?.parentElement;
  if (!chartCard) return null;

  let switcher = chartCard.querySelector("#trend-chart-mode-bar");
  if (!switcher) {
    switcher = document.createElement("div");
    switcher.id = "trend-chart-mode-bar";
    switcher.className = "flex flex-wrap items-center justify-between gap-2 mb-3";
    switcher.innerHTML = `
      <div class="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200/80 gap-1">
        <button type="button" data-type-filter="all" class="trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">All Types</button>
        <button type="button" data-type-filter="one-on-one" class="trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">One-on-One</button>
        <button type="button" data-type-filter="group" class="trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Group</button>
        <button type="button" data-type-filter="mentoring" class="trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Mentoring</button>
      </div>
      <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 gap-1">
        <button type="button" data-chart-shape="bar" class="trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">Bar</button>
        <button type="button" data-chart-shape="line" class="trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Line Graph</button>
      </div>
    `;
    const canvasWrap = trendCanvas.parentElement;
    chartCard.insertBefore(switcher, canvasWrap);

    switcher.querySelectorAll(".trend-type-filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        trendTypeFilter = btn.dataset.typeFilter;
        syncChartControlButtons(switcher);
        renderCharts();
      });
    });

    switcher.querySelectorAll(".trend-shape-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        trendChartShape = btn.dataset.chartShape;
        syncChartControlButtons(switcher);
        renderCharts();
      });
    });
  }

  syncChartControlButtons(switcher);
  return switcher;
}

function syncChartControlButtons(switcher) {
  if (!switcher) return;
  switcher.querySelectorAll(".trend-type-filter-btn").forEach(b => {
    b.className = b.dataset.typeFilter === trendTypeFilter
      ? "trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
      : "trend-type-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
  });
  switcher.querySelectorAll(".trend-shape-btn").forEach(b => {
    b.className = b.dataset.chartShape === trendChartShape
      ? "trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
      : "trend-shape-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
  });
}

function ensureDonutModeSwitcher() {
  const donutCanvas = document.getElementById("involvement-donut-chart");
  if (!donutCanvas) return null;
  const donutCard = donutCanvas.closest(".bg-white") || donutCanvas.parentElement?.parentElement;
  if (!donutCard) return null;

  let switcher = donutCard.querySelector("#donut-mode-bar");
  if (!switcher) {
    switcher = document.createElement("div");
    switcher.id = "donut-mode-bar";
    switcher.className = "flex items-center justify-center mb-2";
    switcher.innerHTML = `
      <div class="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 gap-1">
        <button type="button" data-donut-mode="format" class="donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer">Format Share</button>
        <button type="button" data-donut-mode="involvement" class="donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">Involvement</button>
      </div>
    `;
    const canvasWrap = donutCanvas.parentElement;
    donutCard.insertBefore(switcher, canvasWrap);

    switcher.querySelectorAll(".donut-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        donutChartMode = btn.dataset.donutMode;
        syncDonutButtons(switcher);
        renderCharts();
      });
    });
  }

  syncDonutButtons(switcher);
  return switcher;
}

function syncDonutButtons(switcher) {
  if (!switcher) return;
  switcher.querySelectorAll(".donut-mode-btn").forEach(b => {
    b.className = b.dataset.donutMode === donutChartMode
      ? "donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-900 shadow-2xs cursor-pointer"
      : "donut-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer";
  });
}

function buildHistoricalBuckets(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const currentMonday = getMondayOfDate(today);
  const currentWeekKey = toLocalIsoDate(currentMonday);
  const currentTotalMonths = today.getFullYear() * 12 + today.getMonth();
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

    const totalWindow = 9;
    const idealEnd = new Date(selectedMonday);
    idealEnd.setDate(selectedMonday.getDate() + 4 * 7);
    const endMonday = idealEnd > currentMonday ? new Date(currentMonday) : idealEnd;
    const startMonday = new Date(endMonday);
    startMonday.setDate(endMonday.getDate() - (totalWindow - 1) * 7);

    for (let i = 0; i < totalWindow; i++) {
      const start = new Date(startMonday);
      start.setDate(startMonday.getDate() + i * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startStr = toLocalIsoDate(start);
      const endStr = toLocalIsoDate(end);
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const shortLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      buckets.push({
        label: shortLabel,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: startStr === toLocalIsoDate(selectedMonday),
        isCurrent: startStr === currentWeekKey
      });
    }

    const selectedWeekLabel = selectedMonday.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return {
      title: `Weekly Discipleship Trend — Selected: Week of ${selectedWeekLabel}`,
      subtitle: "Comparing adjacent recorded weeks (up to current week)",
      buckets
    };
  }

  if (period === "all") {
    const dated = allSessions.filter(s => Boolean(s.date));
    const earliestYm = dated.map(s => s.date.slice(0, 7)).sort()[0] || currentMonthKey;
    const [eY, eM] = earliestYm.split("-").map(Number);
    const startTotalMonths = (eY || today.getFullYear()) * 12 + ((eM || (today.getMonth() + 1)) - 1);

    for (let mTotal = startTotalMonths; mTotal <= currentTotalMonths; mTotal++) {
      const year = Math.floor(mTotal / 12);
      const monthIdx = ((mTotal % 12) + 12) % 12;
      const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const matching = dated.filter(s => s.date.startsWith(ym));
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const monthName = new Date(year, monthIdx, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({
        label: monthName,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: false,
        isCurrent: ym === currentMonthKey
      });
    }

    return {
      title: "Full Monthly Discipleship History (All Recorded Months)",
      subtitle: `Spanning from ${earliestYm} through ${currentMonthKey}`,
      buckets
    };
  }

  if (period === "monthly") {
    const [selYStr, selMStr] = (selectedMonthValue || currentMonthKey).split("-");
    const selYear = Number(selYStr) || today.getFullYear();
    const selMonthIdx = (Number(selMStr) || (today.getMonth() + 1)) - 1;
    const selTotalMonths = Math.min(selYear * 12 + selMonthIdx, currentTotalMonths);
    const selMonthKey = `${Math.floor(selTotalMonths / 12)}-${String((((selTotalMonths % 12) + 12) % 12) + 1).padStart(2, "0")}`;

    const windowSize = 9;
    const endTotalMonths = Math.min(currentTotalMonths, selTotalMonths + 4);
    const startTotalMonths = endTotalMonths - (windowSize - 1);

    for (let mTotal = startTotalMonths; mTotal <= endTotalMonths; mTotal++) {
      const year = Math.floor(mTotal / 12);
      const monthIdx = ((mTotal % 12) + 12) % 12;
      const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const matching = allSessions.filter(s => (s.date || "").startsWith(ym));
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const monthName = new Date(year, monthIdx, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({
        label: monthName,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: ym === selMonthKey,
        isCurrent: ym === currentMonthKey
      });
    }

    const selectedMonthLabel = new Date(selYear, selMonthIdx, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return {
      title: `Monthly Discipleship Trend — Selected: ${selectedMonthLabel}`,
      subtitle: `Comparing adjacent months around ${selectedMonthLabel} (up to current month)`,
      buckets
    };
  }

  if (period === "quarterly") {
    const [yPart, qPart] = (selectedQuarterKey || `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`).split("-Q");
    const selYear = Number(yPart) || today.getFullYear();
    const selQ = Math.max(0, Math.min(3, (Number(qPart) || 1) - 1));
    const selTotalQ = Math.min(selYear * 4 + selQ, currentQIndex);
    const selKey = `${Math.floor(selTotalQ / 4)}-Q${(((selTotalQ % 4) + 4) % 4) + 1}`;
    const curKey = `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`;

    const windowSize = 6;
    const endTotalQ = Math.min(currentQIndex, selTotalQ + 2);
    const startTotalQ = endTotalQ - (windowSize - 1);

    for (let totalQ = startTotalQ; totalQ <= endTotalQ; totalQ++) {
      const year = Math.floor(totalQ / 4);
      const qIdx = ((totalQ % 4) + 4) % 4;
      const startMonth = qIdx * 3;
      const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
      const endStr = toLocalIsoDate(new Date(year, startMonth + 3, 0));
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const key = `${year}-Q${qIdx + 1}`;
      buckets.push({
        label: `Q${qIdx + 1} ${year}`,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: key === selKey,
        isCurrent: key === curKey
      });
    }

    return {
      title: `Quarterly Discipleship Trend — Selected: ${formatQuarterFullLabel(selQ + 1, selYear)}`,
      subtitle: "Comparing adjacent quarters (up to current quarter)",
      buckets
    };
  }

  const selYear = Math.min(Number(selectedYearValue) || currentYear, currentYear);
  const windowSize = 5;
  const endYear = Math.min(currentYear, selYear + 2);
  const startYear = endYear - (windowSize - 1);

  for (let year = startYear; year <= endYear; year++) {
    const matching = allSessions.filter(s => (s.date || "").startsWith(`${year}-`));
    const breakdown = summarizeMeetingFormats(matching);
    const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
    buckets.push({
      label: String(year),
      count: matching.length,
      filteredCount,
      breakdown,
      isSelected: year === selYear,
      isCurrent: year === currentYear
    });
  }

  return {
    title: `Yearly Discipleship Trend — Selected: Year ${selYear}`,
    subtitle: "Comparing adjacent years (up to current year)",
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

["top-disciplers-list", "honorable-disciplers-list", "top-disciples-list", "honorable-disciples-list"].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-overview-kind]");
    if (!btn) return;
    openPersonOverview({
      kind: btn.dataset.overviewKind,
      memberId: btn.dataset.overviewMemberId,
      lookupName: btn.dataset.overviewName
    });
  });
});

function renderCharts() {
  ensureChartModeSwitcher();
  ensureDonutModeSwitcher();

  const trendCanvas = document.getElementById("meetings-trend-chart");
  const donutCanvas = document.getElementById("involvement-donut-chart");
  if (!trendCanvas || !donutCanvas) return;

  if (trendChart) trendChart.destroy();
  if (donutChart) donutChart.destroy();

  const { title, subtitle, buckets } = buildHistoricalBuckets(analyticsPeriod);
  const titleEl = document.getElementById("trend-chart-title");
  const subtitleEl = document.getElementById("trend-chart-subtitle");

  const typeLabelMap = {
    "all": "All Types (Stacked)",
    "one-on-one": "One-on-One",
    "group": "Group Discipleship",
    "mentoring": "Mentoring"
  };

  if (titleEl) {
    titleEl.textContent = `${title} · ${typeLabelMap[trendTypeFilter] || "All Types"}`;
  }
  if (subtitleEl) {
    subtitleEl.textContent = trendTypeFilter === "all"
      ? `${subtitle} — Sky: 1-on-1 · Amber: Group · Indigo: Mentoring`
      : `${subtitle} — Filtered by ${typeLabelMap[trendTypeFilter]}`;
  }

  const labels = buckets.map(b => b.label);
  const isLine = trendChartShape === "line";

  let datasets = [];

  if (trendTypeFilter === "all") {
    datasets = [
      {
        label: "One-on-One",
        data: buckets.map(b => b.breakdown.oneOnOne),
        backgroundColor: isLine ? "rgba(14, 165, 233, 0.14)" : "#0ea5e9",
        borderColor: "#0284c7",
        borderWidth: isLine ? 2.5 : 0,
        borderRadius: isLine ? 0 : 4,
        tension: 0.35,
        fill: isLine,
        pointRadius: buckets.map(b => (b.isSelected || b.isCurrent ? 5 : 3)),
        pointBackgroundColor: "#0284c7",
        stack: "types"
      },
      {
        label: "Group Discipleship",
        data: buckets.map(b => b.breakdown.group),
        backgroundColor: isLine ? "rgba(245, 158, 11, 0.14)" : "#f59e0b",
        borderColor: "#d97706",
        borderWidth: isLine ? 2.5 : 0,
        borderRadius: isLine ? 0 : 4,
        tension: 0.35,
        fill: isLine,
        pointRadius: buckets.map(b => (b.isSelected || b.isCurrent ? 5 : 3)),
        pointBackgroundColor: "#d97706",
        stack: "types"
      },
      {
        label: "Mentoring",
        data: buckets.map(b => b.breakdown.mentoring),
        backgroundColor: isLine ? "rgba(79, 70, 229, 0.14)" : "#4f46e5",
        borderColor: "#4338ca",
        borderWidth: isLine ? 2.5 : 0,
        borderRadius: isLine ? 0 : 6,
        tension: 0.35,
        fill: isLine,
        pointRadius: buckets.map(b => (b.isSelected || b.isCurrent ? 5 : 3)),
        pointBackgroundColor: "#4338ca",
        stack: "types"
      }
    ];
  } else {
    const paletteMap = {
      "one-on-one": { main: "#0284c7", tint: "rgba(14, 165, 233, 0.18)", highlight: "#0369a1" },
      "group": { main: "#d97706", tint: "rgba(245, 158, 11, 0.20)", highlight: "#b45309" },
      "mentoring": { main: "#4f46e5", tint: "rgba(79, 70, 229, 0.18)", highlight: "#3730a3" }
    };
    const pal = paletteMap[trendTypeFilter] || paletteMap["one-on-one"];

    datasets = [
      {
        label: typeLabelMap[trendTypeFilter],
        data: buckets.map(b => b.filteredCount),
        backgroundColor: isLine
          ? pal.tint
          : buckets.map(b => (b.isSelected ? "#f59e0b" : (b.isCurrent ? pal.highlight : pal.main))),
        borderColor: pal.main,
        borderWidth: isLine ? 3 : 0,
        borderRadius: isLine ? 0 : 7,
        tension: 0.35,
        fill: isLine,
        pointRadius: buckets.map(b => (b.isSelected ? 6 : (b.isCurrent ? 5 : 3.5))),
        pointBackgroundColor: buckets.map(b => (b.isSelected ? "#f59e0b" : pal.main))
      }
    ];
  }

  trendChart = new Chart(trendCanvas, {
    type: isLine ? "line" : "bar",
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: trendTypeFilter === "all",
          position: "top",
          labels: { boxWidth: 10, font: { size: 11, weight: "600" } }
        },
        tooltip: {
          callbacks: {
            afterBody(items) {
              if (!items || !items.length) return [];
              const idx = items[0].dataIndex;
              const b = buckets[idx];
              if (!b) return [];
              return [
                `Total Attendances: ${b.count}`,
                `• 1-on-1: ${b.breakdown.oneOnOne}`,
                `• Group: ${b.breakdown.group}`,
                `• Mentoring: ${b.breakdown.mentoring}`
              ];
            }
          }
        }
      },
      scales: {
        y: {
          stacked: !isLine && trendTypeFilter === "all",
          beginAtZero: true,
          ticks: { precision: 0, font: { size: 11 } },
          grid: { color: "#f1f5f9" }
        },
        x: {
          stacked: !isLine && trendTypeFilter === "all",
          ticks: { font: { size: 11 } },
          grid: { display: false }
        }
      }
    }
  });

  const donutCard = donutCanvas.closest(".bg-white") || donutCanvas.parentElement?.parentElement;
  const donutHeading = donutCard?.querySelector("h3");
  const donutSub = donutCard?.querySelector("p");

  if (donutChartMode === "format") {
    const snap = getAnalyticsSnapshot();
    const fc = snap.formatCounts;
    if (donutHeading) donutHeading.textContent = "Format Breakdown";
    if (donutSub) donutSub.textContent = `${snap.label} — 1-on-1 vs Group vs Mentoring`;

    donutChart = new Chart(donutCanvas, {
      type: "doughnut",
      data: {
        labels: ["One-on-One", "Group Discipleship", "Mentoring"],
        datasets: [{
          data: [fc.oneOnOne, fc.group, fc.mentoring],
          backgroundColor: ["#0ea5e9", "#f59e0b", "#4f46e5"],
          borderWidth: 2,
          borderColor: "#ffffff"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "66%",
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 11, font: { size: 11 } } }
        }
      }
    });
  } else {
    if (donutHeading) donutHeading.textContent = "Involvement Breakdown";
    if (donutSub) donutSub.textContent = "Masterlist roles distribution";

    const roles = ["Disciple Making Disciple", "Discipler", "Disciple", "Kids Disciple"];
    const roleCounts = roles.map(r => allDisciples.filter(d => (d.involvement || "Disciple") === r).length);

    donutChart = new Chart(donutCanvas, {
      type: "doughnut",
      data: {
        labels: ["DMD", "Discipler", "Disciple", "Kids Disciple"],
        datasets: [{
          data: roleCounts,
          backgroundColor: ["#f59e0b", "#0f172a", "#0ea5e9", "#10b981"],
          borderWidth: 2,
          borderColor: "#ffffff"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "66%",
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 11, font: { size: 11 } } }
        }
      }
    });
  }
}

// ============================================================
// ANALYTICS EXPORTS (PDF, CSV, JSON) + CLOSING PDFS
// ============================================================
function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getLogoBase64DataUrl() {
  return new Promise((resolve) => {
    const imgEl = document.getElementById("church-logo-img") || document.getElementById("login-gate-logo");
    if (!imgEl || !imgEl.complete || imgEl.naturalWidth === 0) {
      resolve(null);
      return;
    }
    try {
      const size = 240;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(imgEl, 0, 0, size, size);
      resolve(canvas.toDataURL("image/png"));
    } catch {
      resolve(null);
    }
  });
}

function drawPdfHeaderBanner(pdf, logoDataUrl, titleText, subtitleText, dateLabelText) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, pageWidth, 34, "F");
  pdf.setFillColor(245, 184, 26);
  pdf.rect(0, 34, pageWidth, 1.8, "F");

  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, "PNG", 14, 5, 24, 24);
  }

  const textX = logoDataUrl ? 43 : 14;
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(14.5);
  pdf.text(titleText, textX, 14.5);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(226, 232, 240);
  pdf.text(subtitleText, textX, 20.5);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.2);
  pdf.setTextColor(251, 191, 36);
  pdf.text(dateLabelText, textX, 26.5);
}

function appendSnapshotSectionToPdf(pdf, snap, sectionHeading, isFirstSection = false) {
  if (!isFirstSection) pdf.addPage();
  const pageWidth = pdf.internal.pageSize.getWidth();
  let curY = isFirstSection ? 42 : 16;

  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text(sectionHeading, 14, curY);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Range: ${snap.startStr} to ${snap.endStr} · ${snap.paceLabel}`, 14, curY + 5);
  curY += 9;

  const totalDisciples = allDisciples.length;
  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = totalDisciples ? Math.round((activeCount / totalDisciples) * 100) : 0;
  const fc = snap.formatCounts;

  const kpis = [
    { label: "TOTAL ATTENDANCES", val: String(snap.periodSessions.length), sub: `${snap.uniqueSessionsCount} unique gatherings` },
    { label: "FORMAT BREAKDOWN", val: `${fc.oneOnOne} / ${fc.group} / ${fc.mentoring}`, sub: "1-on-1 / Group / Mentoring" },
    { label: "DISCIPLES REACHED", val: String(snap.uniqueReachedCount), sub: `${snap.newReachedCount} new · ${snap.returningReachedCount} returning` },
    { label: "MASTERLIST ACTIVE", val: `${activeRate}%`, sub: `${activeCount} of ${totalDisciples} Active` }
  ];

  const cardGap = 4;
  const cardW = (pageWidth - 28 - cardGap * 3) / 4;
  kpis.forEach((k, i) => {
    const x = 14 + i * (cardW + cardGap);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.roundedRect(x, curY, cardW, 20, 2.5, 2.5, "FD");

    pdf.setTextColor(100, 116, 139);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.5);
    pdf.text(k.label, x + 3, curY + 5.5);

    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(11);
    pdf.text(k.val, x + 3, curY + 12.2);

    pdf.setTextColor(71, 85, 105);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.text(k.sub, x + 3, curY + 17.2);
  });

  curY += 26;

  const allLeadersCombined = [...snap.topDisciplers, ...snap.honorableDisciplers];
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9.5);
  pdf.text(`Verified Disciplers / Mentors Ranking (${allLeadersCombined.length})`, 14, curY);

  pdf.autoTable({
    startY: curY + 2.5,
    head: [["Rank", "Discipler / Mentor", "Involvement", "1-on-1", "Group", "Mentoring", "Total"]],
    body: allLeadersCombined.length
      ? allLeadersCombined.map((item, idx) => [
          `#${idx + 1}`,
          item.name,
          item.involvement || "Discipler",
          String(item.oneOnOne),
          String(item.group),
          String(item.mentoring),
          String(item.count)
        ])
      : [["—", "No verified discipler meetings in this period", "—", "0", "0", "0", "0"]],
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  curY = pdf.lastAutoTable.finalY + 7;
  if (curY > 235) {
    pdf.addPage();
    curY = 16;
  }

  const allDisciplesCombined = [...snap.topDisciples, ...snap.honorableDisciples];
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9.5);
  pdf.text(`Active Disciples / Mentees Ranking (${allDisciplesCombined.length})`, 14, curY);

  pdf.autoTable({
    startY: curY + 2.5,
    head: [["Rank", "Disciple / Mentee", "Discipler", "1-on-1", "Group", "Mentoring", "Total"]],
    body: allDisciplesCombined.length
      ? allDisciplesCombined.map((item, idx) => [
          `#${idx + 1}`,
          item.name,
          item.discipler || "—",
          String(item.oneOnOne),
          String(item.group),
          String(item.mentoring),
          String(item.count)
        ])
      : [["—", "No disciple meetings in this period", "—", "0", "0", "0", "0"]],
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [245, 184, 26], textColor: [15, 23, 42] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });
}

async function generateClosingPdfReport(reportMode) {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) return showDialog("PDF library is still loading. Please try again in a second.", "Please Wait");

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await getLogoBase64DataUrl();
  const generatedStr = new Date().toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric"
  });

  if (reportMode === "month-end") {
    const ym = selectedMonthValue || toLocalIsoDate(new Date()).slice(0, 7);
    const rangeInfo = getRangeForSpec("monthly", ym);
    const snap = buildSnapshotFromRange(rangeInfo, "monthly");

    drawPdfHeaderBanner(
      pdf,
      logoDataUrl,
      "CBC Family Cavite — Month End Discipleship Report",
      `Official Monthly Closing Summary · ${snap.label}`,
      `Report Period: ${snap.label} · Generated ${generatedStr}`
    );

    appendSnapshotSectionToPdf(pdf, snap, `Monthly Closing Overview — ${snap.label}`, true);
    pdf.save(`CBC_Month_End_Report_${ym}.pdf`);
    return;
  }

  if (reportMode === "quarter-end") {
    const now = new Date();
    const qKey = selectedQuarterKey || `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
    const [yPart, qPart] = qKey.split("-Q");
    const yearNum = Number(yPart) || now.getFullYear();
    const qNum = Math.max(1, Math.min(4, Number(qPart) || 1));

    const qRange = getRangeForSpec("quarterly", qKey);
    const qSnap = buildSnapshotFromRange(qRange, "quarterly");

    drawPdfHeaderBanner(
      pdf,
      logoDataUrl,
      "CBC Family Cavite — Quarter End Discipleship Report",
      `Official Quarterly Closing Summary · ${qSnap.label}`,
      `Report Period: ${qSnap.label} · Generated ${generatedStr}`
    );

    appendSnapshotSectionToPdf(pdf, qSnap, `Quarterly Closing Overview — ${qSnap.label}`, true);

    const startMonthIdx = (qNum - 1) * 3;
    for (let offset = 0; offset < 3; offset++) {
      const mIdx = startMonthIdx + offset;
      const ym = `${yearNum}-${String(mIdx + 1).padStart(2, "0")}`;
      const mRange = getRangeForSpec("monthly", ym);
      const mSnap = buildSnapshotFromRange(mRange, "monthly");
      appendSnapshotSectionToPdf(pdf, mSnap, `Month ${offset + 1} of ${qSnap.label}: ${mSnap.label}`, false);
    }

    pdf.save(`CBC_Quarter_End_Report_${qKey}.pdf`);
    return;
  }

  const now = new Date();
  const yearNum = Number(selectedYearValue) || now.getFullYear();
  const yRange = getRangeForSpec("yearly", String(yearNum));
  const ySnap = buildSnapshotFromRange(yRange, "yearly");

  drawPdfHeaderBanner(
    pdf,
    logoDataUrl,
    `CBC Family Cavite — ${yearNum} Year-End Discipleship Report`,
    "Comprehensive Annual Closing Report (Includes Quarterly & Monthly Reports)",
    `Fiscal / Ministry Year ${yearNum} · Generated ${generatedStr}`
  );

  appendSnapshotSectionToPdf(pdf, ySnap, `Annual Executive Summary — Year ${yearNum}`, true);

  pdf.addPage();
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.text(`Year ${yearNum} — Quarter-by-Quarter Summary`, 14, 18);

  const quarterSnapshots = [1, 2, 3, 4].map(qNum => {
    const qKey = `${yearNum}-Q${qNum}`;
    return buildSnapshotFromRange(getRangeForSpec("quarterly", qKey), "quarterly");
  });

  pdf.autoTable({
    startY: 23,
    head: [["Quarter", "Total Attendances", "Gatherings", "1-on-1", "Group", "Mentoring", "Reached"]],
    body: quarterSnapshots.map(qs => [
      qs.label,
      String(qs.periodSessions.length),
      String(qs.uniqueSessionsCount),
      String(qs.formatCounts.oneOnOne),
      String(qs.formatCounts.group),
      String(qs.formatCounts.mentoring),
      String(qs.uniqueReachedCount)
    ]),
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.6 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  let curY = pdf.lastAutoTable.finalY + 10;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.text(`Year ${yearNum} — Month-by-Month Summary`, 14, curY);

  const monthSnapshots = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${yearNum}-${String(m).padStart(2, "0")}`;
    monthSnapshots.push(buildSnapshotFromRange(getRangeForSpec("monthly", ym), "monthly"));
  }

  pdf.autoTable({
    startY: curY + 5,
    head: [["Month", "Total Attendances", "Gatherings", "1-on-1", "Group", "Mentoring", "Reached"]],
    body: monthSnapshots.map(ms => [
      ms.label,
      String(ms.periodSessions.length),
      String(ms.uniqueSessionsCount),
      String(ms.formatCounts.oneOnOne),
      String(ms.formatCounts.group),
      String(ms.formatCounts.mentoring),
      String(ms.uniqueReachedCount)
    ]),
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.3 },
    headStyles: { fillColor: [245, 184, 26], textColor: [15, 23, 42] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  quarterSnapshots.forEach(qs => {
    appendSnapshotSectionToPdf(pdf, qs, `Quarterly Breakdown — ${qs.label}`, false);
  });

  monthSnapshots.forEach(ms => {
    appendSnapshotSectionToPdf(pdf, ms, `Monthly Breakdown — ${ms.label}`, false);
  });

  pdf.save(`CBC_Year_End_Complete_Report_${yearNum}.pdf`);
}

document.getElementById("export-analytics-json").addEventListener("click", () => {
  const snap = getAnalyticsSnapshot();
  const payload = {
    church: "CBC Family Cavite",
    generatedAt: new Date().toISOString(),
    timeframe: snap.label,
    periodType: snap.period,
    dateRange: { start: snap.startStr, end: snap.endStr },
    summary: {
      totalDisciples: allDisciples.length,
      periodMeetings: snap.periodSessions.length,
      uniqueGatherings: snap.uniqueSessionsCount,
      formatBreakdown: snap.formatCounts,
      uniqueReached: snap.uniqueReachedCount,
      newReached: snap.newReachedCount,
      returningReached: snap.returningReachedCount,
      topDisciplers: snap.topDisciplers,
      honorableMentionDisciplers: snap.honorableDisciplers,
      topDisciples: snap.topDisciples,
      honorableMentionDisciples: snap.honorableDisciples
    }
  };
  triggerDownload(`CBC_Discipleship_${snap.label.replace(/[^a-zA-Z0-9]+/g, "_")}.json`, JSON.stringify(payload, null, 2), "application/json");
});

document.getElementById("export-analytics-csv").addEventListener("click", () => {
  const snap = getAnalyticsSnapshot();
  const headers = ["Name", "Nickname", "Discipler", "Involvement", "Period Meetings", "All-Time Meetings", "Last Meeting", "Time Since Last Meet", "Status"];
  const rows = allDisciples.map(d => {
    const lastMeet = getEffectiveLastMeeting(d);
    const elapsed = getTimeSinceLastMeet(lastMeet).text;
    const periodCount = snap.periodSessions.filter(s => s.discipleId === d.id).length;
    const totalCount = getDiscipleMeetings(d.id).length;
    const status = getComputedActivity(d).effectiveStatus;
    return [
      d.fullName || `${d.lastName || ""}, ${d.firstName || ""}`,
      d.nickname || "",
      d.discipler || "Unassigned",
      d.involvement || "Disciple",
      periodCount,
      totalCount,
      lastMeet || "None",
      elapsed,
      status
    ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(",");
  });

  triggerDownload(`CBC_Discipleship_${snap.label.replace(/[^a-zA-Z0-9]+/g, "_")}.csv`, [headers.join(","), ...rows].join("\n"), "text/csv;charset=utf-8;");
});

document.getElementById("export-analytics-pdf").addEventListener("click", async () => {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) return showDialog("PDF library is still loading. Please try again in a second.", "Please Wait");

  const snap = getAnalyticsSnapshot();
  const { label, formatCounts, periodSessions, topDisciplers, honorableDisciplers, topDisciples, honorableDisciples } = snap;
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await getLogoBase64DataUrl();

  const generatedDate = new Date().toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric"
  });

  drawPdfHeaderBanner(
    pdf,
    logoDataUrl,
    "CBC Family Cavite",
    `Discipleship Analytics Executive Report (${label})`,
    `Generated on ${generatedDate}`
  );

  const totalDisciples = allDisciples.length;
  const activeCount = allDisciples.filter(d => getComputedActivity(d).effectiveStatus === "Active").length;
  const activeRate = totalDisciples ? Math.round((activeCount / totalDisciples) * 100) : 0;

  let curY = 42;
  const cardW = 42.5;
  const kpis = [
    { label: "TOTAL DISCIPLES", val: String(totalDisciples), sub: "Masterlist Roster" },
    { label: "PERIOD MEETINGS", val: String(periodSessions.length), sub: `1-on-1:${formatCounts.oneOnOne} Grp:${formatCounts.group} Mtr:${formatCounts.mentoring}` },
    { label: "ACTIVE RATE", val: `${activeRate}%`, sub: `${activeCount} Active` },
    { label: "TIMEFRAME", val: snap.period.toUpperCase(), sub: label }
  ];

  kpis.forEach((k, i) => {
    const x = 14 + i * (cardW + 4);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.roundedRect(x, curY, cardW, 22, 3, 3, "FD");

    pdf.setTextColor(100, 116, 139);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text(k.label, x + 3.5, curY + 6);

    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(11.5);
    pdf.text(k.val, x + 3.5, curY + 13.5);

    pdf.setTextColor(100, 116, 139);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.text(k.sub, x + 3.5, curY + 19, { maxWidth: cardW - 6 });
  });

  curY += 30;

  const allDisciplerRows = [...topDisciplers, ...honorableDisciplers];
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  pdf.text(`Most Active Disciplers / Mentors (${label})`, 14, curY);

  pdf.autoTable({
    startY: curY + 3,
    head: [["Rank", "Discipler / Mentor", "1-on-1", "Group", "Mentoring", "Total"]],
    body: allDisciplerRows.length
      ? allDisciplerRows.map((item, idx) => [`#${idx + 1}`, item.name, String(item.oneOnOne), String(item.group), String(item.mentoring), String(item.count)])
      : [["—", "No meetings recorded", "0", "0", "0", "0"]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  curY = pdf.lastAutoTable.finalY + 9;

  const allDiscipleRows = [...topDisciples, ...honorableDisciples];
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  pdf.text(`Most Active Disciples / Mentees (${label})`, 14, curY);

  pdf.autoTable({
    startY: curY + 3,
    head: [["Rank", "Disciple / Mentee", "Discipler", "1-on-1", "Group", "Mentoring", "Total"]],
    body: allDiscipleRows.length
      ? allDiscipleRows.map((item, idx) => [`#${idx + 1}`, item.name, item.discipler || "—", String(item.oneOnOne), String(item.group), String(item.mentoring), String(item.count)])
      : [["—", "No meetings recorded", "—", "0", "0", "0", "0"]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [245, 184, 26], textColor: [15, 23, 42] },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  pdf.save(`CBC_Discipleship_Analytics_${label.replace(/[^a-zA-Z0-9]+/g, "_")}.pdf`);
});

// ============================================================
// 3. MASTER LIST VIEW
// ============================================================
const mlSearchInput = document.getElementById("ml-search-input");
const mlFilterInvolvement = document.getElementById("ml-filter-involvement");
const mlFilterActivity = document.getElementById("ml-filter-activity");
const mlViewTableBtn = document.getElementById("ml-view-table");
const mlViewCardsBtn = document.getElementById("ml-view-cards");
const mlTableContainer = document.getElementById("ml-table-container");
const mlCardsContainer = document.getElementById("ml-cards-container");

mlViewTableBtn.addEventListener("click", () => {
  masterListViewMode = "table";
  mlViewTableBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  mlViewCardsBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
  mlTableContainer.classList.remove("hidden");
  mlCardsContainer.classList.add("hidden");
});

mlViewCardsBtn.addEventListener("click", () => {
  masterListViewMode = "cards";
  mlViewCardsBtn.className = "px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs inline-flex items-center gap-1.5 transition cursor-pointer";
  mlViewTableBtn.className = "px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer";
  mlCardsContainer.classList.remove("hidden");
  mlTableContainer.classList.add("hidden");
});

[mlSearchInput, mlFilterInvolvement, mlFilterActivity].forEach(el => {
  el.addEventListener("input", renderMasterList);
  el.addEventListener("change", renderMasterList);
});

// CSV Import Handler
const csvUploadInput = document.getElementById("csv-upload");
if (csvUploadInput) {
  csvUploadInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!auth.currentUser) {
      e.target.value = "";
      return showDialog("Please sign in first.", "Authentication Required");
    }

    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        e.target.value = "";
        return showDialog("The CSV file needs a header row and at least one member row.", "Empty CSV");
      }

      const parseCsvLine = (line) => {
        const result = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === "," && !inQuotes) {
            result.push(cur.trim());
            cur = "";
          } else {
            cur += ch;
          }
        }
        result.push(cur.trim());
        return result;
      };

      const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase());
      const findIdx = (...keys) => headers.findIndex(h => keys.some(k => h.includes(k)));

      const idxFirst = findIdx("first");
      const idxLast = findIdx("last");
      const idxFull = findIdx("full", "name");
      const idxNick = findIdx("nick");
      const idxDisc = findIdx("discipler", "leader", "mentor");
      const idxInv = findIdx("involvement", "role");

      const batch = writeBatch(db);
      let importedCount = 0;

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        let firstName = idxFirst >= 0 ? (cols[idxFirst] || "") : "";
        let lastName = idxLast >= 0 ? (cols[idxLast] || "") : "";
        const rawFull = idxFull >= 0 && idxFull !== idxFirst && idxFull !== idxLast ? (cols[idxFull] || "") : "";

        if ((!firstName || !lastName) && rawFull) {
          if (rawFull.includes(",")) {
            const parts = rawFull.split(",");
            lastName = lastName || parts[0].trim();
            firstName = firstName || parts.slice(1).join(" ").trim();
          } else {
            const parts = rawFull.trim().split(/\s+/);
            firstName = firstName || parts[0] || "";
            lastName = lastName || parts.slice(1).join(" ") || "";
          }
        }

        if (!firstName && !lastName) continue;

        const nickname = idxNick >= 0 ? (cols[idxNick] || "") : "";
        const rawDiscipler = idxDisc >= 0 ? (cols[idxDisc] || "") : "";
        const discipler = rawDiscipler ? canonicalizeLeaderName(rawDiscipler) : "Unassigned";
        const involvement = (idxInv >= 0 && cols[idxInv]) ? cols[idxInv] : "Disciple";
        const fullName = lastName && firstName ? `${lastName}, ${firstName}` : (firstName || lastName);

        const ref = doc(collection(db, "disciples"));
        batch.set(ref, {
          firstName,
          lastName,
          fullName,
          nickname,
          discipler,
          involvement,
          createdAt: serverTimestamp()
        });
        importedCount++;
      }

      if (importedCount === 0) {
        e.target.value = "";
        return showDialog("No valid member rows were detected in the CSV.", "Import Skipped");
      }

      await batch.commit();
      e.target.value = "";
      showDialog(`Successfully imported ${importedCount} member(s) from CSV.`, "Import Complete", "success");
    } catch (err) {
      console.error("CSV Import Error:", err);
      e.target.value = "";
      showDialog("Could not import CSV file. Please verify its format.", "Import Error", "danger");
    }
  });
}

document.getElementById("member-add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const firstName = document.getElementById("add-firstName").value.trim();
  const lastName = document.getElementById("add-lastName").value.trim();
  const nickname = document.getElementById("add-nickname").value.trim();
  const rawDiscipler = document.getElementById("add-discipler").value.trim();
  const discipler = rawDiscipler ? canonicalizeLeaderName(rawDiscipler) : "Unassigned";
  const involvement = document.getElementById("add-involvement").value;

  if (!firstName || !lastName) return;

  try {
    await addDoc(collection(db, "disciples"), {
      firstName,
      lastName,
      fullName: `${lastName}, ${firstName}`,
      nickname,
      discipler,
      involvement,
      createdAt: serverTimestamp()
    });
    if (isDisciplerInvolvement(involvement)) {
      const label = nickname ? `${nickname} (${firstName} ${lastName})` : `${firstName} ${lastName}`;
      await saveDisciplerNameToDatabase(label);
    }
    e.target.reset();
    refreshAllDisciplerDropdowns("Unassigned");
  } catch (err) {
    console.error(err);
    showDialog("Could not add member.", "Error", "danger");
  }
});

function getInvolvementPillClass(involvement) {
  switch (involvement) {
    case "Disciple Making Disciple":
      return "bg-amber-100 text-amber-900 border border-amber-300";
    case "Discipler":
      return "bg-sky-100 text-sky-900 border border-sky-300";
    case "Kids Disciple":
      return "bg-emerald-100 text-emerald-900 border border-emerald-300";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

function getFilteredMasterList() {
  const queryText = mlSearchInput.value.trim().toLowerCase();
  const invFilter = mlFilterInvolvement.value;
  const actFilter = mlFilterActivity.value;

  return allDisciples
    .filter(d => {
      const { primary, secondary } = formatDisplayName(d);
      const { effectiveStatus } = getComputedActivity(d);
      const searchBlob = `${primary} ${secondary} ${d.fullName || ""} ${d.nickname || ""} ${d.discipler || ""}`.toLowerCase();

      const matchesSearch = !queryText || searchBlob.includes(queryText);
      const matchesInv = invFilter === "ALL" || (d.involvement || "Disciple") === invFilter;
      const matchesAct = actFilter === "ALL" || effectiveStatus === actFilter;
      return matchesSearch && matchesInv && matchesAct;
    })
    .sort((a, b) => formatDisplayName(a).primary.localeCompare(formatDisplayName(b).primary));
}

function renderMasterList() {
  enhanceMasterListSectionContrast();
  const filtered = getFilteredMasterList();
  const tbody = document.getElementById("ml-table-body");

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-xs text-slate-400">No members match your current filter.</td></tr>`;
    mlCardsContainer.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">No members match your current filter.</div>`;
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    const { primary, secondary } = formatDisplayName(d);
    const activity = getComputedActivity(d);
    const effectiveLastMeet = getEffectiveLastMeeting(d);
    const timeSince = getTimeSinceLastMeet(effectiveLastMeet).text;
    const meetingCount = getDiscipleMeetings(d.id).length;
    const invLabel = d.involvement || "Disciple";
    const verifiedBadgeHtml = renderVerifiedBadge(invLabel, "sm", false);
    const safeId = escapeHtml(d.id);

    return `
      <tr data-open-member="${safeId}" class="ml-table-row cursor-pointer group">
        <td class="p-3.5">
          <div class="flex items-center gap-1.5">
            <span class="font-semibold text-slate-900 group-hover:text-amber-700 transition-colors">${escapeHtml(primary)}</span>
            ${verifiedBadgeHtml}
          </div>
          ${secondary ? `<p class="text-[11px] text-slate-400">${escapeHtml(secondary)}</p>` : ""}
        </td>
        <td class="p-3.5 text-slate-600 text-xs">${escapeHtml(d.discipler || "Unassigned")}</td>
        <td class="p-3.5">
          <span class="text-xs font-medium px-2.5 py-0.5 rounded-full ${getInvolvementPillClass(invLabel)}">${escapeHtml(invLabel)}</span>
        </td>
        <td class="p-3.5 text-xs text-slate-600">
          ${formatReadableDate(effectiveLastMeet)}
          <span class="block text-[10px] text-slate-400">${meetingCount} total meetups</span>
        </td>
        <td class="p-3.5 text-xs font-medium text-slate-700">${escapeHtml(timeSince)}</td>
        <td class="p-3.5">
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full ${activity.badgeClass}">
            ${escapeHtml(activity.effectiveStatus)}
          </span>
          <span class="block text-[10px] text-slate-400 mt-0.5">${escapeHtml(activity.reason)}</span>
        </td>
        <td class="p-3.5 text-right whitespace-nowrap">
          <button data-edit-member="${safeId}" type="button" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition cursor-pointer">View / Edit</button>
          <button data-delete-member="${safeId}" type="button" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition ml-1 cursor-pointer">Delete</button>
        </td>
      </tr>
    `;
  }).join("");

  mlCardsContainer.innerHTML = filtered.map(d => {
    const { primary, secondary } = formatDisplayName(d);
    const activity = getComputedActivity(d);
    const effectiveLastMeet = getEffectiveLastMeeting(d);
    const timeSince = getTimeSinceLastMeet(effectiveLastMeet).text;
    const meetingCount = getDiscipleMeetings(d.id).length;
    const invLabel = d.involvement || "Disciple";
    const verifiedBadgeHtml = renderVerifiedBadge(invLabel, "sm", false);
    const safeId = escapeHtml(d.id);

    return `
      <div data-open-member="${safeId}" class="notion-card bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-4 cursor-pointer">
        <div>
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-1.5">
                <h4 class="font-bold text-slate-900 text-sm">${escapeHtml(primary)}</h4>
                ${verifiedBadgeHtml}
              </div>
              ${secondary ? `<p class="text-[11px] text-slate-400">${escapeHtml(secondary)}</p>` : ""}
            </div>
            <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${activity.cardBadgeClass}">
              ${escapeHtml(activity.effectiveStatus)}
            </span>
          </div>

          <div class="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
            <p><span class="text-slate-400">Discipler:</span> <strong class="font-medium text-slate-800">${escapeHtml(d.discipler || "Unassigned")}</strong></p>
            <p><span class="text-slate-400">Role:</span> <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${getInvolvementPillClass(invLabel)}">${escapeHtml(invLabel)}</span></p>
            <p><span class="text-slate-400">Last Meet:</span> ${formatReadableDate(effectiveLastMeet)} (${meetingCount})</p>
            <p><span class="text-slate-400">Elapsed:</span> <span class="font-medium text-slate-800">${escapeHtml(timeSince)}</span></p>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button data-edit-member="${safeId}" type="button" class="text-xs font-semibold text-slate-700 hover:text-slate-900 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition cursor-pointer">View / Edit</button>
          <button data-delete-member="${safeId}" type="button" class="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition cursor-pointer">Delete</button>
        </div>
      </div>
    `;
  }).join("");
}

// ============================================================
// INSTAGRAM-STYLE MEMBER PROFILE MODAL & EDIT WORKFLOW
// ============================================================
const editModal = document.getElementById("edit-modal");
const igProfileView = document.getElementById("ig-profile-view");
const memberEditForm = document.getElementById("member-edit-form");
const igEditModeBtn = document.getElementById("ig-edit-mode-btn");
const igDeleteMemberBtn = document.getElementById("ig-delete-member-btn");
const igBackToProfileBtn = document.getElementById("ig-back-to-profile-btn");
const igQuickLogForm = document.getElementById("ig-quick-log-form");
let activeProfileMemberId = null;

function setMemberModalMode(mode) {
  const isEdit = mode === "edit";
  igProfileView.classList.toggle("hidden", isEdit);
  memberEditForm.classList.toggle("hidden", !isEdit);
  igEditModeBtn.classList.toggle("hidden", isEdit);
  document.getElementById("member-modal-title").textContent = isEdit
    ? "Edit Member Information"
    : "Member Discipleship Profile";
}

function renderInstagramProfileView(memberId) {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;

  activeProfileMemberId = memberId;
  const fullLegalName = getFullLegalName(member);
  const { first, last, nick } = getParsedNames(member);
  const activity = getComputedActivity(member);
  const memberMeetings = getDiscipleMeetings(member.id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const effectiveLastMeet = getEffectiveLastMeeting(member);
  const timeSince = getTimeSinceLastMeet(effectiveLastMeet).text;
  const invLabel = member.involvement || "Disciple";

  const initials = `${(first[0] || "").toUpperCase()}${(last[0] || "").toUpperCase()}` || "M";
  document.getElementById("ig-avatar-initials").textContent = initials;
  document.getElementById("ig-handle").textContent = getAtHandle(member);

  const verifiedBadgeHtml = renderVerifiedBadge(invLabel, "md", true);
  document.getElementById("ig-display-name").innerHTML = `
    <span class="inline-flex items-center gap-2 flex-wrap justify-center sm:justify-start">
      <span>${escapeHtml(fullLegalName)}</span>
      ${verifiedBadgeHtml}
    </span>
  `;

  const roleBadge = document.getElementById("ig-role-badge");
  roleBadge.textContent = invLabel;
  roleBadge.className = `text-xs font-semibold px-2.5 py-0.5 rounded-full ${getInvolvementPillClass(invLabel)}`;

  const statusBadge = document.getElementById("ig-status-badge");
  statusBadge.textContent = activity.effectiveStatus;
  statusBadge.className = `text-xs font-semibold px-2.5 py-0.5 rounded-full ${activity.badgeClass}`;

  document.getElementById("ig-stat-meetings").textContent = memberMeetings.length;
  document.getElementById("ig-stat-last").textContent = effectiveLastMeet ? formatReadableDate(effectiveLastMeet) : "None";
  document.getElementById("ig-stat-since").textContent = timeSince;

  document.getElementById("ig-bio-nickname").textContent = nick || "—";
  document.getElementById("ig-bio-discipler").textContent = member.discipler || "Unassigned";

  const assignedDisciples = allDisciples
    .filter(d => doesLeaderMatchMember(d.discipler, member))
    .map(d => formatDisplayName(d).primary)
    .sort((a, b) => a.localeCompare(b));

  document.getElementById("ig-bio-disciples").textContent = assignedDisciples.length > 0
    ? `${assignedDisciples.join(", ")} (${assignedDisciples.length})`
    : "None assigned";

  document.getElementById("ig-quick-date").valueAsDate = new Date();

  const historyList = document.getElementById("ig-history-list");
  if (memberMeetings.length === 0) {
    historyList.innerHTML = `<p class="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">No meetings recorded for this disciple yet. Log one above!</p>`;
  } else {
    historyList.innerHTML = memberMeetings.map(s => {
      const activityLabel = getSessionActivityLabel(s);
      const photos = getPhotosForSession(s);
      const safeSessionId = escapeHtml(s.id);
      const leaderLabel = resolveLeaderForSession(s, member);
      const rolePrefix = s.meetingType === "mentoring" ? "Mentor" : "Discipler";
      const photoHtml = photos.length > 0
        ? `<div class="mt-2.5 grid grid-cols-3 sm:grid-cols-4 gap-2">
            ${photos.map((p, idx) => `
              <button
                type="button"
                data-ig-photo-id="${escapeHtml(p.id)}"
                data-ig-photo-caption="${escapeHtml(fullLegalName)} — ${escapeHtml(activityLabel)} (${formatReadableDate(s.date)})"
                data-ig-photo-url="${escapeHtml(p.webViewLink || `https://drive.google.com/file/d/${p.id}/view`)}"
                class="group relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
              >
                <img
                  src="https://drive.google.com/thumbnail?id=${escapeHtml(p.id)}&sz=w600"
                  alt="Meetup photo ${idx + 1}"
                  class="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                  loading="lazy"
                />
              </button>
            `).join("")}
          </div>`
        : "";

      return `
        <div class="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold text-slate-900">${formatReadableDate(s.date)}</span>
                ${getMeetingTypeBadge(s.meetingType)}
                <span class="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded">${escapeHtml(activityLabel)}</span>
              </div>
              <p class="text-[11px] text-slate-500 mt-1">${rolePrefix}: <strong class="text-slate-700">${escapeHtml(leaderLabel)}</strong></p>
            </div>
            <button data-ig-delete-session="${safeSessionId}" type="button" class="text-[11px] font-semibold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg transition cursor-pointer">
              Remove
            </button>
          </div>
          ${photoHtml}
        </div>
      `;
    }).join("");
  }

  document.getElementById("edit-id").value = member.id;
  document.getElementById("edit-firstName").value = first;
  document.getElementById("edit-lastName").value = last;
  document.getElementById("edit-nickname").value = nick;
  const editDisciplerVal = member.discipler ? canonicalizeLeaderName(member.discipler) : "Unassigned";
  document.getElementById("edit-discipler").value = editDisciplerVal;
  const editSel = document.getElementById("edit-discipler")?.parentElement?.querySelector("select.discipler-choice-select");
  if (editSel && typeof editSel._syncFromInput === "function") editSel._syncFromInput(editDisciplerVal);
  document.getElementById("edit-involvement").value = invLabel;
}

function openMemberProfileModal(memberId, initialMode = "profile") {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;
  renderInstagramProfileView(memberId);
  setMemberModalMode(initialMode);
  editModal.classList.remove("hidden");
}

function closeMemberProfileModal() {
  editModal.classList.add("hidden");
  activeProfileMemberId = null;
}

async function handleDeleteMember(memberId) {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;
  const confirmed = await showConfirm(
    `Remove "${formatDisplayName(member).primary}" from the masterlist?`,
    "Delete Member",
    "Delete",
    "danger"
  );
  if (!confirmed) return;

  await deleteDoc(doc(db, "disciples", memberId));
  if (activeProfileMemberId === memberId) {
    closeMemberProfileModal();
  }
}

document.getElementById("view-masterlist").addEventListener("click", async (e) => {
  const delBtn = e.target.closest("[data-delete-member]");
  if (delBtn) {
    e.stopPropagation();
    await handleDeleteMember(delBtn.dataset.deleteMember);
    return;
  }

  const editBtn = e.target.closest("[data-edit-member]");
  if (editBtn) {
    e.stopPropagation();
    openMemberProfileModal(editBtn.dataset.editMember, "profile");
    return;
  }

  const openTrigger = e.target.closest("[data-open-member]");
  if (openTrigger) {
    openMemberProfileModal(openTrigger.dataset.openMember, "profile");
  }
});

igEditModeBtn.addEventListener("click", () => setMemberModalMode("edit"));
igBackToProfileBtn.addEventListener("click", () => setMemberModalMode("profile"));
document.getElementById("close-edit-modal").addEventListener("click", closeMemberProfileModal);
document.getElementById("cancel-edit-modal").addEventListener("click", () => setMemberModalMode("profile"));

igDeleteMemberBtn.addEventListener("click", async () => {
  if (!activeProfileMemberId) return;
  await handleDeleteMember(activeProfileMemberId);
});

igQuickLogForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");
  if (!activeProfileMemberId) return;

  const date = document.getElementById("ig-quick-date").value;
  const activity = document.getElementById("ig-quick-activity").value;
  if (!date) return;

  try {
    await addDoc(collection(db, "sessions"), {
      discipleId: activeProfileMemberId,
      attendeeIds: [activeProfileMemberId],
      attendeeCount: 1,
      meetingType: "one-on-one",
      date,
      monthKey: date.slice(0, 7),
      activity,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.error(err);
    showDialog("Failed to log meeting.", "Error", "danger");
  }
});

document.getElementById("ig-history-list").addEventListener("click", async (e) => {
  const photoBtn = e.target.closest("[data-ig-photo-id]");
  if (photoBtn) {
    const photoId = photoBtn.dataset.igPhotoId;
    openPhotoLightbox({
      src: `https://drive.google.com/thumbnail?id=${photoId}&sz=w2000`,
      caption: photoBtn.dataset.igPhotoCaption || "Meetup Photo",
      driveUrl: photoBtn.dataset.igPhotoUrl || `https://drive.google.com/file/d/${photoId}/view`
    });
    return;
  }

  const delSessionBtn = e.target.closest("[data-ig-delete-session]");
  if (!delSessionBtn) return;

  const sessionId = delSessionBtn.dataset.igDeleteSession;
  const confirmed = await showConfirm(
    "Remove this meeting record from history?",
    "Remove Meeting",
    "Remove",
    "danger"
  );
  if (!confirmed) return;

  try {
    await deleteDoc(doc(db, "sessions", sessionId));
  } catch (err) {
    console.error(err);
    showDialog("Could not delete meeting record.", "Error", "danger");
  }
});

memberEditForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("edit-id").value;
  const firstName = document.getElementById("edit-firstName").value.trim();
  const lastName = document.getElementById("edit-lastName").value.trim();
  const nickname = document.getElementById("edit-nickname").value.trim();
  const rawDiscipler = document.getElementById("edit-discipler").value.trim();
  const discipler = rawDiscipler ? canonicalizeLeaderName(rawDiscipler) : "Unassigned";
  const involvement = document.getElementById("edit-involvement").value;

  try {
    await updateDoc(doc(db, "disciples", id), {
      firstName,
      lastName,
      fullName: `${lastName}, ${firstName}`,
      nickname,
      discipler,
      involvement
    });
    if (isDisciplerInvolvement(involvement)) {
      const label = nickname ? `${nickname} (${firstName} ${lastName})` : `${firstName} ${lastName}`;
      await saveDisciplerNameToDatabase(label);
    }
    setMemberModalMode("profile");
  } catch (err) {
    console.error(err);
    showDialog("Failed to update member details.", "Update Error", "danger");
  }
});

// ============================================================
// 4. FULLCALENDAR VIEW & CENTRAL GOOGLE DRIVE PHOTO ATTACHMENTS
// ============================================================
const eventModal = document.getElementById("event-modal");
const eventModalForm = document.getElementById("event-modal-form");
const deleteEventBtn = document.getElementById("delete-event-btn");
const evPhotoDropzone = document.getElementById("ev-photo-dropzone");
const evPhotoInput = document.getElementById("ev-photo-input");
const evSavedPhotosGrid = document.getElementById("ev-saved-photos-grid");
const evPendingPhotosGrid = document.getElementById("ev-pending-photos-grid");
const evUploadStatus = document.getElementById("ev-upload-status");

const lightboxModal = document.getElementById("photo-lightbox-modal");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxDriveLink = document.getElementById("lightbox-drive-link");

let savedDrivePhotos = [];
let removedDrivePhotoIds = [];
let pendingUploadFiles = [];
let editingGroupSessionIds = [];

function openPhotoLightbox({ src, caption, driveUrl }) {
  lightboxImg.src = src;
  lightboxCaption.textContent = caption || "Meetup Photo";
  lightboxDriveLink.href = driveUrl || "#";
  lightboxModal.classList.remove("hidden");
}

function closePhotoLightbox() {
  lightboxModal.classList.add("hidden");
  lightboxImg.src = "";
}

document.getElementById("close-lightbox-btn").addEventListener("click", closePhotoLightbox);
lightboxModal.addEventListener("click", (e) => {
  if (e.target === lightboxModal) closePhotoLightbox();
});

function renderModalPhotoPreviews() {
  if (savedDrivePhotos.length === 0) {
    evSavedPhotosGrid.classList.add("hidden");
    evSavedPhotosGrid.innerHTML = "";
  } else {
    evSavedPhotosGrid.classList.remove("hidden");
    evSavedPhotosGrid.innerHTML = `
      <p class="text-[11px] font-semibold text-slate-500 mb-1.5">Saved Photos in Google Drive (${savedDrivePhotos.length})</p>
      <div class="grid grid-cols-3 gap-2">
        ${savedDrivePhotos.map((p, idx) => `
          <div class="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-square">
            <img
              src="https://drive.google.com/thumbnail?id=${escapeHtml(p.id)}&sz=w600"
              alt="${escapeHtml(p.name || `Saved photo ${idx + 1}`)}"
              data-lightbox-saved-idx="${idx}"
              class="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-200"
            />
            <button
              type="button"
              data-remove-saved-photo="${idx}"
              title="Remove photo"
              class="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 text-white text-xs font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >&times;</button>
          </div>
        `).join("")}
      </div>
    `;
  }

  if (pendingUploadFiles.length === 0) {
    evPendingPhotosGrid.classList.add("hidden");
    evPendingPhotosGrid.innerHTML = "";
  } else {
    evPendingPhotosGrid.classList.remove("hidden");
    evPendingPhotosGrid.innerHTML = `
      <p class="text-[11px] font-semibold text-amber-700 mb-1.5">Ready to Upload to Google Drive (${pendingUploadFiles.length})</p>
      <div class="grid grid-cols-3 gap-2">
        ${pendingUploadFiles.map((item, idx) => `
          <div class="relative group rounded-lg overflow-hidden border border-amber-300 bg-amber-50 aspect-square">
            <img src="${item.previewUrl}" alt="${escapeHtml(item.file.name)}" class="w-full h-full object-cover" />
            <button
              type="button"
              data-remove-pending-photo="${idx}"
              title="Remove file"
              class="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/85 text-white text-xs font-bold flex items-center justify-center cursor-pointer"
            >&times;</button>
          </div>
        `).join("")}
      </div>
    `;
  }
}

function addFilesToPendingQueue(fileList) {
  const validFiles = Array.from(fileList || []).filter(f => f.type.startsWith("image/"));
  validFiles.forEach(file => {
    pendingUploadFiles.push({
      file,
      previewUrl: URL.createObjectURL(file)
    });
  });
  renderModalPhotoPreviews();
}

function clearPendingUploadQueue() {
  pendingUploadFiles.forEach(item => URL.revokeObjectURL(item.previewUrl));
  pendingUploadFiles = [];
  evPhotoInput.value = "";
  renderModalPhotoPreviews();
}

evPhotoDropzone.addEventListener("click", () => evPhotoInput.click());
evPhotoInput.addEventListener("change", (e) => {
  addFilesToPendingQueue(e.target.files);
});

evPhotoDropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  evPhotoDropzone.classList.add("drag-over");
});
evPhotoDropzone.addEventListener("dragleave", () => {
  evPhotoDropzone.classList.remove("drag-over");
});
evPhotoDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  evPhotoDropzone.classList.remove("drag-over");
  addFilesToPendingQueue(e.dataTransfer.files);
});

evSavedPhotosGrid.addEventListener("click", (e) => {
  const removeBtn = e.target.closest("[data-remove-saved-photo]");
  if (removeBtn) {
    const idx = Number(removeBtn.dataset.removeSavedPhoto);
    const [removed] = savedDrivePhotos.splice(idx, 1);
    if (removed && removed.id) removedDrivePhotoIds.push(removed.id);
    renderModalPhotoPreviews();
    return;
  }

  const imgEl = e.target.closest("[data-lightbox-saved-idx]");
  if (imgEl) {
    const idx = Number(imgEl.dataset.lightboxSavedIdx);
    const photo = savedDrivePhotos[idx];
    if (photo) {
      openPhotoLightbox({
        src: `https://drive.google.com/thumbnail?id=${photo.id}&sz=w2000`,
        caption: photo.name || "Meetup Photo",
        driveUrl: photo.webViewLink || `https://drive.google.com/file/d/${photo.id}/view`
      });
    }
  }
});

evPendingPhotosGrid.addEventListener("click", (e) => {
  const removeBtn = e.target.closest("[data-remove-pending-photo]");
  if (!removeBtn) return;
  const idx = Number(removeBtn.dataset.removePendingPhoto);
  const [removed] = pendingUploadFiles.splice(idx, 1);
  if (removed) URL.revokeObjectURL(removed.previewUrl);
  renderModalPhotoPreviews();
});

function openEventModal({
  id = "",
  groupBatchId = "",
  meetingType = "one-on-one",
  discipleId = "",
  disciplerName = "",
  mentorName = "",
  attendeeIds = [],
  date = "",
  activity = "Lesson",
  drivePhotos = [],
  groupSessionIds = []
} = {}) {
  document.getElementById("ev-id").value = id;
  document.getElementById("ev-group-batch-id").value = groupBatchId;
  document.getElementById("ev-date").value = date || toLocalIsoDate(new Date());
  editingGroupSessionIds = [...groupSessionIds];

  const isEditing = Boolean(id || groupBatchId);
  document.getElementById("ev-type-wrapper").classList.toggle("hidden", isEditing);

  setModalMeetingType(meetingType);
  setModalActivity(meetingType === "mentoring" ? "Lesson" : activity);

  if (meetingType === "mentoring") {
    modalMentoringPicker.setLeaderAndAttendees(mentorName || disciplerName, attendeeIds);
    modalGroupPicker.reset();
    modalDisciplePicker.setById("");
  } else if (meetingType === "group") {
    modalGroupPicker.setDisciplerAndAttendees(disciplerName, attendeeIds);
    modalMentoringPicker.reset();
    modalDisciplePicker.setById("");
  } else {
    modalDisciplePicker.setById(discipleId);
    modalGroupPicker.reset();
    modalMentoringPicker.reset();
  }

  savedDrivePhotos = Array.isArray(drivePhotos) ? [...drivePhotos] : [];
  removedDrivePhotoIds = [];
  clearPendingUploadQueue();
  evUploadStatus.classList.add("hidden");
  evUploadStatus.textContent = "";

  const isMentoring = meetingType === "mentoring";
  const isGroup = meetingType === "group";
  document.getElementById("event-modal-title").textContent = isEditing
    ? (isMentoring ? "Edit Mentoring Lesson" : (isGroup ? "Edit Group Discipleship Meeting" : "Edit Discipleship Meetup"))
    : "Schedule Discipleship Meetup";
  deleteEventBtn.classList.toggle("hidden", !isEditing);
  deleteEventBtn.textContent = isMentoring
    ? "Delete Mentoring Lesson"
    : (isGroup ? "Delete Group Meeting" : "Delete Event");

  eventModal.classList.remove("hidden");
}

function closeEventModal() {
  eventModal.classList.add("hidden");
  clearPendingUploadQueue();
}

document.getElementById("cal-new-event-btn").addEventListener("click", () => {
  openEventModal({ meetingType: "one-on-one", date: toLocalIsoDate(new Date()) });
});
document.getElementById("close-event-modal").addEventListener("click", closeEventModal);
document.getElementById("cancel-event-modal").addEventListener("click", closeEventModal);

eventModalForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return showDialog("Please sign in first.", "Authentication Required");

  const id = document.getElementById("ev-id").value;
  const existingBatchId = document.getElementById("ev-group-batch-id").value;
  const meetingType = document.getElementById("ev-meeting-type").value;
  const date = document.getElementById("ev-date").value;
  const activity = meetingType === "mentoring" ? "Lesson" : document.getElementById("ev-activity").value;
  const monthKey = (date || "").slice(0, 7);
  const submitBtn = document.getElementById("ev-submit-btn");

  const isMentoring = meetingType === "mentoring";
  const isGroup = meetingType === "group";

  let discipleId = "";
  let disciplerName = "";
  let selectedGroupIds = [];

  if (isMentoring) {
    disciplerName = modalMentoringPicker.getLeaderName();
    selectedGroupIds = modalMentoringPicker.getSelectedIds();
    if (!disciplerName) return showDialog("Please enter or select a mentor name.", "Missing Mentor");
    if (selectedGroupIds.length === 0) return showDialog("Please check at least one mentee who attended.", "No Mentees Checked");
  } else if (isGroup) {
    disciplerName = modalGroupPicker.getDisciplerName();
    selectedGroupIds = modalGroupPicker.getSelectedDiscipleIds();
    if (!disciplerName) return showDialog("Please select a discipler from the choices.", "Missing Discipler");
    await saveDisciplerNameToDatabase(disciplerName);
    if (selectedGroupIds.length === 0) return showDialog("Please check at least one disciple who attended.", "No Attendees Checked");
  } else {
    discipleId = document.getElementById("ev-disciple").value;
    if (!discipleId) return showDialog("Please select a disciple from the nickname suggestions.", "Missing Disciple");
    const member = allDisciples.find(d => d.id === discipleId);
    disciplerName = member?.discipler || "Unassigned";
  }

  submitBtn.disabled = true;
  submitBtn.textContent = pendingUploadFiles.length > 0 ? "Uploading Photos..." : "Saving...";

  try {
    if (removedDrivePhotoIds.length > 0) {
      evUploadStatus.classList.remove("hidden");
      evUploadStatus.textContent = `Deleting ${removedDrivePhotoIds.length} removed photo(s) from Google Drive...`;
      await deleteDrivePhotosByIds(removedDrivePhotoIds);
      removedDrivePhotoIds = [];
    }

    const newlyUploaded = [];
    if (pendingUploadFiles.length > 0) {
      evUploadStatus.classList.remove("hidden");
      const member = !isBatchMeetingType(meetingType) ? allDisciples.find(d => d.id === discipleId) : null;
      const discipleNameForFile = member ? getNicknameOnlyName(member, "Disciple") : "";

      for (let i = 0; i < pendingUploadFiles.length; i++) {
        evUploadStatus.textContent = `Uploading photo ${i + 1} of ${pendingUploadFiles.length} to Google Drive...`;
        const uploadedMeta = await uploadSingleFileToCentralDrive(pendingUploadFiles[i].file, {
          meetingType,
          dateStr: date,
          activity,
          disciplerName,
          discipleName: discipleNameForFile,
          index: i,
          totalCount: pendingUploadFiles.length
        });
        newlyUploaded.push(uploadedMeta);
      }
    }

    const finalPhotos = [...savedDrivePhotos, ...newlyUploaded];

    if (isBatchMeetingType(meetingType)) {
      const batch = writeBatch(db);
      const batchId = existingBatchId || `${isMentoring ? "mtr" : "grp"}_${Date.now()}`;

      editingGroupSessionIds.forEach(oldId => {
        batch.delete(doc(db, "sessions", oldId));
      });

      selectedGroupIds.forEach(dId => {
        const ref = doc(collection(db, "sessions"));
        const payload = {
          discipleId: dId,
          attendeeIds: selectedGroupIds,
          attendeeCount: selectedGroupIds.length,
          disciplerName,
          meetingType,
          groupBatchId: batchId,
          date,
          monthKey,
          activity,
          drivePhotos: finalPhotos,
          updatedAt: serverTimestamp()
        };
        if (isMentoring) {
          payload.mentor = disciplerName;
          payload.mentees = selectedGroupIds;
        }
        batch.set(ref, payload);
      });

      await batch.commit();
    } else if (id) {
      await updateDoc(doc(db, "sessions", id), {
        discipleId,
        attendeeIds: [discipleId],
        attendeeCount: 1,
        meetingType: "one-on-one",
        date,
        monthKey,
        activity,
        drivePhotos: finalPhotos,
        updatedAt: serverTimestamp()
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
        drivePhotos: finalPhotos,
        createdAt: serverTimestamp()
      });
    }

    closeEventModal();
  } catch (err) {
    console.error("Event Save / Drive Upload Error:", err);
    evUploadStatus.classList.remove("hidden");
    evUploadStatus.textContent = err.message || "Failed to save event or upload photos.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = (id || existingBatchId) ? "Save Changes" : "Save Event";
  }
});

deleteEventBtn.addEventListener("click", async () => {
  const id = document.getElementById("ev-id").value;
  const batchId = document.getElementById("ev-group-batch-id").value;
  if (!id && !batchId) return;

  const isBatch = Boolean(batchId);
  const confirmed = await showConfirm(
    isBatch
      ? "Delete this entire batch meeting and remove the recorded meeting from all attendees?"
      : "Delete this discipleship event from the calendar?",
    isBatch ? "Delete Batch Meeting" : "Delete Event",
    "Delete",
    "danger"
  );
  if (!confirmed) return;

  try {
    const fileIdsToDelete = [
      ...savedDrivePhotos.map(p => p.id),
      ...removedDrivePhotoIds
    ];

    if (fileIdsToDelete.length > 0) {
      evUploadStatus.classList.remove("hidden");
      evUploadStatus.textContent = "Deleting attached photos from Google Drive...";
      await deleteDrivePhotosByIds(fileIdsToDelete);
    }

    if (isBatch && editingGroupSessionIds.length > 0) {
      const batch = writeBatch(db);
      editingGroupSessionIds.forEach(sId => batch.delete(doc(db, "sessions", sId)));
      await batch.commit();
    } else if (id) {
      await deleteDoc(doc(db, "sessions", id));
    }

    closeEventModal();
  } catch (err) {
    console.error("Delete Event Error:", err);
    showDialog(err.message || "Could not delete event.", "Delete Error", "danger");
  }
});

function buildCalendarEvents() {
  const events = [];
  const batchMap = new Map();

  allSessions.forEach(s => {
    if (!s.date) return;

    if (isBatchMeetingType(s.meetingType)) {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const leaderName = resolveLeaderForSession(s, member);
      const batchKey = getGroupBatchKey(s);

      if (!batchMap.has(batchKey)) {
        const entry = {
          batchKey,
          meetingType: s.meetingType,
          leaderName,
          date: s.date,
          activity: getSessionActivityLabel(s),
          sessions: [],
          photos: []
        };
        batchMap.set(batchKey, entry);
      }

      const groupEntry = batchMap.get(batchKey);
      groupEntry.sessions.push(s);
      if (groupEntry.photos.length === 0) {
        const foundPhotos = getPhotosForSession(s);
        if (foundPhotos.length > 0) groupEntry.photos = foundPhotos;
      }
    } else {
      const member = allDisciples.find(d => d.id === s.discipleId);
      const { primary } = formatDisplayName(member);
      const activityLabel = getSessionActivityLabel(s);
      const photos = getPhotosForSession(s);
      const photoTag = photos.length > 0 ? ` [${photos.length}p]` : "";

      events.push({
        id: s.id,
        title: `${primary} · ${activityLabel}${photoTag}`,
        start: s.date,
        allDay: true,
        backgroundColor: "#e0f2fe",
        borderColor: "#38bdf8",
        textColor: "#0c4a6e",
        extendedProps: {
          meetingType: "one-on-one",
          session: s,
          photos
        }
      });
    }
  });

  batchMap.forEach((group) => {
    const attendeeIds = group.sessions.map(s => s.discipleId);
    const sessionIds = group.sessions.map(s => s.id);
    const photoTag = group.photos.length > 0 ? ` [${group.photos.length}p]` : "";
    const isMentoring = group.meetingType === "mentoring";
    const prefixTag = isMentoring ? "MTR" : "GRP";

    events.push({
      id: group.batchKey,
      title: `[${prefixTag}] ${group.leaderName} (${attendeeIds.length}) · ${group.activity}${photoTag}`,
      start: group.date,
      allDay: true,
      backgroundColor: isMentoring ? "#e0e7ff" : "#fef3c7",
      borderColor: isMentoring ? "#6366f1" : "#f59e0b",
      textColor: isMentoring ? "#1e1b4b" : "#78350f",
      extendedProps: {
        meetingType: group.meetingType,
        batchKey: group.batchKey,
        leaderName: group.leaderName,
        disciplerName: group.leaderName,
        mentorName: group.leaderName,
        attendeeIds,
        sessionIds,
        date: group.date,
        activity: group.activity,
        photos: group.photos
      }
    });
  });

  return events;
}

function renderCalendar() {
  enhanceAppSurfacesPalette();
  const calEl = document.getElementById("fullcalendar-el");
  if (!calEl) return;

  if (!calendarInstance) {
    calendarInstance = new FullCalendar.Calendar(calEl, {
      initialView: "dayGridMonth",
      headerToolbar: {
        left: "prev,next today",
        center: "title",
        right: "dayGridMonth,listMonth"
      },
      height: "auto",
      selectable: true,
      dateClick(info) {
        openEventModal({ meetingType: "one-on-one", date: info.dateStr });
      },
      eventClick(info) {
        const props = info.event.extendedProps;
        if (isBatchMeetingType(props.meetingType)) {
          openEventModal({
            groupBatchId: props.batchKey,
            meetingType: props.meetingType,
            disciplerName: props.disciplerName,
            mentorName: props.mentorName,
            attendeeIds: props.attendeeIds,
            date: props.date,
            activity: props.activity,
            drivePhotos: props.photos,
            groupSessionIds: props.sessionIds
          });
        } else {
          const s = props.session;
          openEventModal({
            id: s.id,
            meetingType: "one-on-one",
            discipleId: s.discipleId,
            date: s.date,
            activity: getSessionActivityLabel(s),
            drivePhotos: props.photos
          });
        }
      },
      events: buildCalendarEvents()
    });
    calendarInstance.render();
  } else {
    calendarInstance.removeAllEvents();
    calendarInstance.addEventSource(buildCalendarEvents());
    calendarInstance.updateSize();
  }
}
