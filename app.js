const STORAGE_KEYS = {
  DISCIPLES: "cbc_disciples_v1",
  SESSIONS: "cbc_sessions_v1"
};

let allDisciples = [];
let allSessions = [];
let activeProfileMemberId = null;

function seedDefaultData() {
  const savedDisciples = localStorage.getItem(STORAGE_KEYS.DISCIPLES);
  const savedSessions = localStorage.getItem(STORAGE_KEYS.SESSIONS);

  if (savedDisciples && savedSessions) {
    allDisciples = JSON.parse(savedDisciples);
    allSessions = JSON.parse(savedSessions);
    return;
  }

  allDisciples = [
    {
      id: "m-betty",
      firstName: "Betty",
      lastName: "Caraga",
      nickname: "Betty",
      discipler: "April Manlangit",
      involvement: "Discipler"
    },
    {
      id: "m-april",
      firstName: "April",
      lastName: "Manlangit",
      nickname: "April",
      discipler: "Unassigned",
      involvement: "Discipler"
    },
    {
      id: "m-myla",
      firstName: "Myla",
      lastName: "Tolentino",
      nickname: "Myla",
      discipler: "Betty Caraga",
      involvement: "Disciple"
    }
  ];

  allSessions = [
    {
      id: "s-1",
      date: "2026-11-22",
      activity: "Meet-up",
      meetingType: "group",
      leaderName: "April Manlangit",
      attendeeIds: ["m-betty", "m-myla"],
      photos: []
    },
    {
      id: "s-2",
      date: "2026-08-16",
      activity: "Meet-up",
      meetingType: "one-on-one",
      leaderName: "April Manlangit",
      attendeeIds: ["m-betty"],
      photos: []
    },
    {
      id: "s-3",
      date: "2026-03-22",
      activity: "Lesson",
      meetingType: "one-on-one",
      leaderName: "April Manlangit",
      attendeeIds: ["m-betty"],
      photos: []
    }
  ];

  persistData();
}

function persistData() {
  localStorage.setItem(STORAGE_KEYS.DISCIPLES, JSON.stringify(allDisciples));
  localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(allSessions));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeName(str) {
  return String(str || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function getParsedNames(d) {
  return {
    first: (d.firstName || "").trim(),
    last: (d.lastName || "").trim(),
    nick: (d.nickname || "").trim()
  };
}

function getFullLegalName(d) {
  const { first, last } = getParsedNames(d);
  return `${first} ${last}`.trim() || d.nickname || "Unnamed Member";
}

function formatDisplayName(d) {
  return { primary: getFullLegalName(d) };
}

function getAtHandle(d) {
  if (!d) return "@member";
  const { first, last, nick } = getParsedNames(d);
  const handleBase = (nick || first || last || "member").trim().replace(/\s+/g, "");
  return `@${handleBase}`;
}

function getMeetingTypeDisplayName(meetingType) {
  if (meetingType === "mentoring") return "Mentoring";
  if (meetingType === "group") return "Group";
  return "1-on-1";
}

function getDiscipleMeetings(memberId) {
  return allSessions.filter(s => Array.isArray(s.attendeeIds) && s.attendeeIds.includes(memberId));
}

function resolveLeaderForSession(session, member) {
  return session.leaderName || member.discipler || "";
}

function doesLeaderMatchMember(leaderVal, member, fullLegalName) {
  const cleanLeader = normalizeName(leaderVal);
  if (!cleanLeader || cleanLeader === "unassigned") return false;
  const { first, last, nick } = getParsedNames(member);
  const candidates = [
    normalizeName(fullLegalName),
    normalizeName(`${last}, ${first}`),
    normalizeName(first),
    normalizeName(nick)
  ].filter(Boolean);
  return candidates.includes(cleanLeader);
}

function getComputedActivity(member) {
  const meetings = getDiscipleMeetings(member.id)
    .map(m => m.date)
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));

  if (!meetings.length) {
    return { effectiveStatus: "No Recent Meet", badgeClass: "bg-slate-100 text-slate-600" };
  }

  const lastDate = new Date(`${meetings[0]}T00:00:00`);
  const diffDays = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
  if (diffDays <= 90) {
    return { effectiveStatus: "Active (Met within 3 mos)", badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200" };
  }
  return { effectiveStatus: `${diffDays} days elapsed`, badgeClass: "bg-amber-50 text-amber-700 border border-amber-200" };
}

function getInvolvementPillClass(invLabel) {
  switch (invLabel) {
    case "Discipler":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    case "Disciple Making Disciple":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    case "Kids Disciple":
      return "bg-sky-50 text-sky-700 border border-sky-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

function renderVerifiedBadge(invLabel) {
  if (invLabel !== "Discipler" && invLabel !== "Disciple Making Disciple") return "";
  return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">Verified</span>`;
}

function formatReadableDate(isoDate) {
  if (!isoDate) return "Date unavailable";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}

function getPhotosForSession(session) {
  if (!Array.isArray(session.photos)) return [];
  return session.photos.filter(p => p && p.id);
}

function getMemberStats(member) {
  const fullLegalName = getFullLegalName(member);
  const meetingMetCount = getDiscipleMeetings(member.id).length;
  const meetingLeadCount = allSessions.filter(s =>
    doesLeaderMatchMember(resolveLeaderForSession(s, member), member, fullLegalName)
  ).length;
  const disciplerCount = allDisciples.filter(d =>
    d.id !== member.id && doesLeaderMatchMember(d.discipler, member, fullLegalName)
  ).length;

  return { meetingMetCount, meetingLeadCount, disciplerCount };
}

function renderDirectoryTable() {
  const tbody = document.getElementById("members-tbody");
  const query = normalizeName(document.getElementById("member-search")?.value || "");
  const roleFilter = document.getElementById("involvement-filter")?.value || "ALL";

  const filtered = allDisciples.filter(d => {
    const roleMatch = roleFilter === "ALL" || (d.involvement || "Disciple") === roleFilter;
    if (!roleMatch) return false;
    if (!query) return true;
    const haystack = normalizeName(`${getFullLegalName(d)} ${d.nickname || ""} ${d.discipler || ""}`);
    return haystack.includes(query);
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-sm text-slate-400">No members match your filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    const stats = getMemberStats(d);
    const invLabel = d.involvement || "Disciple";
    return `
      <tr class="hover:bg-slate-50/80 transition">
        <td class="py-3.5 px-4 font-bold text-slate-900">${escapeHtml(getFullLegalName(d))}</td>
        <td class="py-3.5 px-4 text-xs font-semibold text-amber-700">${escapeHtml(getAtHandle(d))}</td>
        <td class="py-3.5 px-4">
          <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${getInvolvementPillClass(invLabel)}">${escapeHtml(invLabel)}</span>
        </td>
        <td class="py-3.5 px-4 text-xs text-slate-600">${escapeHtml(d.discipler || "Unassigned")}</td>
        <td class="py-3.5 px-4 text-center font-bold text-slate-800">${stats.meetingMetCount}</td>
        <td class="py-3.5 px-4 text-center font-bold text-slate-800">${stats.meetingLeadCount}</td>
        <td class="py-3.5 px-4 text-center font-bold text-amber-700">${stats.disciplerCount}</td>
        <td class="py-3.5 px-4 text-right">
          <button
            type="button"
            data-open-profile="${escapeHtml(d.id)}"
            class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Profile
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

function renderInstagramProfileView(memberId) {
  const member = allDisciples.find(d => d.id === memberId);
  if (!member) return;

  activeProfileMemberId = memberId;
  const fullLegalName = getFullLegalName(member);
  const { first, last, nick } = getParsedNames(member);
  const activity = getComputedActivity(member);
  const invLabel = member.involvement || "Disciple";

  const metSessions = getDiscipleMeetings(member.id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const leadSessions = allSessions
    .filter(s => doesLeaderMatchMember(resolveLeaderForSession(s, member), member, fullLegalName))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const assignedDisciples = allDisciples
    .filter(d => d.id !== member.id && doesLeaderMatchMember(d.discipler, member, fullLegalName))
    .map(d => formatDisplayName(d).primary)
    .sort((a, b) => a.localeCompare(b));

  const initials = `${(first[0] || "").toUpperCase()}${(last[0] || "").toUpperCase()}` || "M";
  document.getElementById("ig-avatar-initials").textContent = initials;
  document.getElementById("ig-handle").textContent = getAtHandle(member);

  const verifiedBadgeHtml = renderVerifiedBadge(invLabel);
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

  document.getElementById("ig-stat-meeting-met").textContent = metSessions.length;
  document.getElementById("ig-stat-meeting-lead").textContent = leadSessions.length;
  document.getElementById("ig-stat-discipler-count").textContent = assignedDisciples.length;

  document.getElementById("ig-bio-nickname").textContent = nick || "—";
  document.getElementById("ig-bio-discipler").textContent = member.discipler || "Unassigned";
  document.getElementById("ig-bio-disciples").textContent = assignedDisciples.length > 0
    ? `${assignedDisciples.join(", ")} (${assignedDisciples.length})`
    : "None assigned";

  document.getElementById("ig-quick-date").valueAsDate = new Date();

  const combinedMap = new Map();
  [...metSessions, ...leadSessions].forEach(s => {
    if (s && s.id && !combinedMap.has(s.id)) combinedMap.set(s.id, s);
  });

  const photoTiles = [];
  const seenPhotoKeys = new Set();

  Array.from(combinedMap.values())
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .forEach(s => {
      const photos = getPhotosForSession(s);
      const typeLabel = getMeetingTypeDisplayName(s.meetingType);
      const readableDate = formatReadableDate(s.date);
      photos.forEach((p, idx) => {
        if (!p?.id) return;
        const dedupeKey = `${s.id}_${p.id}_${idx}`;
        if (seenPhotoKeys.has(dedupeKey)) return;
        seenPhotoKeys.add(dedupeKey);
        photoTiles.push({
          photoId: p.id,
          driveUrl: p.webViewLink || `https://drive.google.com/file/d/${p.id}/view`,
          meetingType: typeLabel,
          dateText: readableDate,
          caption: `${fullLegalName} · ${typeLabel} · ${readableDate}`
        });
      });
    });

  const photoCountEl = document.getElementById("ig-photo-count");
  if (photoCountEl) {
    photoCountEl.textContent = `${photoTiles.length} ${photoTiles.length === 1 ? "photo" : "photos"}`;
  }

  const historyList = document.getElementById("ig-history-list");
  if (photoTiles.length === 0) {
    historyList.className = "block";
    historyList.innerHTML = `<p class="text-xs text-slate-400 text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">No photos uploaded for this member yet.</p>`;
  } else {
    historyList.className = "grid grid-cols-3 gap-1.5 sm:gap-2";
    historyList.innerHTML = photoTiles.map((tile) => `
      <button
        type="button"
        data-ig-photo-id="${escapeHtml(tile.photoId)}"
        data-ig-photo-caption="${escapeHtml(tile.caption)}"
        data-ig-photo-url="${escapeHtml(tile.driveUrl)}"
        class="group relative aspect-square w-full overflow-hidden bg-slate-100 rounded-md cursor-pointer focus:outline-none"
      >
        <img
          src="https://drive.google.com/thumbnail?id=${escapeHtml(tile.photoId)}&sz=w800"
          alt="${escapeHtml(tile.caption)}"
          class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div class="pointer-events-none absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center p-2 text-center text-white">
          <span class="text-xs font-extrabold tracking-wide uppercase">${escapeHtml(tile.meetingType)}</span>
          <span class="text-[11px] font-medium text-white/90 mt-0.5">${escapeHtml(tile.dateText)}</span>
        </div>
      </button>
    `).join("");
  }

  document.getElementById("edit-id").value = member.id;
  document.getElementById("edit-firstName").value = first;
  document.getElementById("edit-lastName").value = last;
  document.getElementById("edit-nickname").value = nick;
  document.getElementById("edit-discipler").value = member.discipler || "Unassigned";
  document.getElementById("edit-involvement").value = invLabel;
}

function openMemberModal(memberId, startInEditMode = false) {
  const modal = document.getElementById("edit-modal");
  const profileView = document.getElementById("ig-profile-view");
  const editForm = document.getElementById("member-edit-form");

  if (!memberId) {
    activeProfileMemberId = null;
    document.getElementById("member-modal-title").textContent = "Add Member";
    document.getElementById("ig-handle").textContent = "@newmember";
    document.getElementById("ig-delete-member-btn").classList.add("hidden");
    document.getElementById("ig-edit-mode-btn").classList.add("hidden");
    document.getElementById("ig-back-to-profile-btn").classList.add("hidden");
    editForm.reset();
    document.getElementById("edit-id").value = "";
    document.getElementById("edit-discipler").value = "Unassigned";
    profileView.classList.add("hidden");
    editForm.classList.remove("hidden");
    modal.classList.remove("hidden");
    return;
  }

  document.getElementById("member-modal-title").textContent = "Member Discipleship Profile";
  document.getElementById("ig-delete-member-btn").classList.remove("hidden");
  document.getElementById("ig-edit-mode-btn").classList.remove("hidden");
  document.getElementById("ig-back-to-profile-btn").classList.remove("hidden");
  renderInstagramProfileView(memberId);

  if (startInEditMode) {
    profileView.classList.add("hidden");
    editForm.classList.remove("hidden");
  } else {
    editForm.classList.add("hidden");
    profileView.classList.remove("hidden");
  }

  modal.classList.remove("hidden");
}

function closeMemberModal() {
  document.getElementById("edit-modal").classList.add("hidden");
  activeProfileMemberId = null;
}

function openPhotoLightbox({ src, caption, driveUrl }) {
  document.getElementById("lightbox-img").src = src;
  document.getElementById("lightbox-img").alt = caption;
  document.getElementById("lightbox-caption").textContent = caption;
  document.getElementById("lightbox-drive-link").href = driveUrl;
  document.getElementById("photo-lightbox").classList.remove("hidden");
}

function closePhotoLightbox() {
  document.getElementById("photo-lightbox").classList.add("hidden");
  document.getElementById("lightbox-img").src = "";
}

document.addEventListener("DOMContentLoaded", () => {
  seedDefaultData();
  renderDirectoryTable();

  document.getElementById("member-search").addEventListener("input", renderDirectoryTable);
  document.getElementById("involvement-filter").addEventListener("change", renderDirectoryTable);

  document.getElementById("add-member-btn").addEventListener("click", () => openMemberModal(null, true));

  document.getElementById("members-tbody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-profile]");
    if (!btn) return;
    openMemberModal(btn.dataset.openProfile, false);
  });

  document.getElementById("close-edit-modal").addEventListener("click", closeMemberModal);
  document.getElementById("cancel-edit-modal").addEventListener("click", closeMemberModal);
  document.getElementById("edit-modal").addEventListener("click", (e) => {
    if (e.target.id === "edit-modal") closeMemberModal();
  });

  document.getElementById("ig-edit-mode-btn").addEventListener("click", () => {
    document.getElementById("ig-profile-view").classList.add("hidden");
    document.getElementById("member-edit-form").classList.remove("hidden");
  });

  document.getElementById("ig-back-to-profile-btn").addEventListener("click", () => {
    if (!activeProfileMemberId) return;
    document.getElementById("member-edit-form").classList.add("hidden");
    document.getElementById("ig-profile-view").classList.remove("hidden");
  });

  document.getElementById("ig-delete-member-btn").addEventListener("click", () => {
    if (!activeProfileMemberId) return;
    allDisciples = allDisciples.filter(d => d.id !== activeProfileMemberId);
    allSessions = allSessions.map(s => ({
      ...s,
      attendeeIds: (s.attendeeIds || []).filter(id => id !== activeProfileMemberId)
    }));
    persistData();
    renderDirectoryTable();
    closeMemberModal();
  });

  document.getElementById("ig-quick-log-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!activeProfileMemberId) return;
    const member = allDisciples.find(d => d.id === activeProfileMemberId);
    if (!member) return;

    const date = document.getElementById("ig-quick-date").value;
    const activity = document.getElementById("ig-quick-activity").value;
    if (!date) return;

    allSessions.push({
      id: `s-${Date.now()}`,
      date,
      activity,
      meetingType: "one-on-one",
      leaderName: member.discipler && member.discipler !== "Unassigned" ? member.discipler : "",
      attendeeIds: [member.id],
      photos: []
    });

    persistData();
    renderInstagramProfileView(member.id);
    renderDirectoryTable();
  });

  document.getElementById("member-edit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const existingId = document.getElementById("edit-id").value;
    const firstName = document.getElementById("edit-firstName").value.trim();
    const lastName = document.getElementById("edit-lastName").value.trim();
    const nickname = document.getElementById("edit-nickname").value.trim() || firstName;
    const discipler = document.getElementById("edit-discipler").value.trim() || "Unassigned";
    const involvement = document.getElementById("edit-involvement").value;

    if (existingId) {
      const idx = allDisciples.findIndex(d => d.id === existingId);
      if (idx !== -1) {
        allDisciples[idx] = { ...allDisciples[idx], firstName, lastName, nickname, discipler, involvement };
      }
      persistData();
      renderDirectoryTable();
      openMemberModal(existingId, false);
    } else {
      const newId = `m-${Date.now()}`;
      allDisciples.push({ id: newId, firstName, lastName, nickname, discipler, involvement });
      persistData();
      renderDirectoryTable();
      openMemberModal(newId, false);
    }
  });

  document.getElementById("ig-history-list").addEventListener("click", (e) => {
    const photoBtn = e.target.closest("[data-ig-photo-id]");
    if (!photoBtn) return;
    const photoId = photoBtn.dataset.igPhotoId;
    openPhotoLightbox({
      src: `https://drive.google.com/thumbnail?id=${photoId}&sz=w2000`,
      caption: photoBtn.dataset.igPhotoCaption || "Meetup Photo",
      driveUrl: photoBtn.dataset.igPhotoUrl || `https://drive.google.com/file/d/${photoId}/view`
    });
  });

  document.getElementById("close-photo-lightbox").addEventListener("click", closePhotoLightbox);
  document.getElementById("photo-lightbox").addEventListener("click", (e) => {
    if (e.target.id === "photo-lightbox") closePhotoLightbox();
  });
});
