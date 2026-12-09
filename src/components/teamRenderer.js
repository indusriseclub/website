import { getTeamLists } from "../utils/store.js";

let currentTeamModalIndex = 0;

function getInitials(name) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getMemberPortraitArt(initials, idx) {
  const patterns = [
    `<svg class="w-full h-full opacity-35" viewBox="0 0 200 200" fill="none">
      <circle cx="100" cy="100" r="76" stroke="#D9541E" stroke-width="1.2" stroke-dasharray="4 4"/>
      <circle cx="100" cy="100" r="52" stroke="#F6F2EA" stroke-width="0.8" stroke-opacity="0.4"/>
      <line x1="20" y1="100" x2="180" y2="100" stroke="#D9541E" stroke-width="0.8" stroke-opacity="0.5"/>
      <line x1="100" y1="20" x2="100" y2="180" stroke="#F6F2EA" stroke-width="0.8" stroke-opacity="0.3"/>
    </svg>`,
    `<svg class="w-full h-full opacity-35" viewBox="0 0 200 200" fill="none">
      <polygon points="100,22 172,64 172,136 100,178 28,136 28,64" stroke="#D9541E" stroke-width="1.2"/>
      <polygon points="100,46 148,74 148,126 100,154 52,126 52,74" stroke="#F6F2EA" stroke-width="0.8" stroke-opacity="0.45"/>
    </svg>`,
    `<svg class="w-full h-full opacity-35" viewBox="0 0 200 200" fill="none">
      <rect x="34" y="34" width="132" height="132" rx="66" stroke="#D9541E" stroke-width="1.2"/>
      <rect x="54" y="54" width="92" height="92" rx="16" transform="rotate(15 100 100)" stroke="#F6F2EA" stroke-width="0.8" stroke-opacity="0.45"/>
    </svg>`
  ];

  const { current } = getTeamLists();
  const member = current[idx];
  if (member && member.image) {
    return `
      <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
        ${patterns[idx % patterns.length]}
      </div>
      <img
        src="${member.image}"
        alt="${member.name}"
        loading="lazy"
        class="absolute inset-0 z-10 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
      />
    `;
  }

  return `
    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
      ${patterns[idx % patterns.length]}
    </div>
    <div class="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-burnt/15 border border-burnt/60 flex items-center justify-center shadow-inner">
      <span class="font-serif text-3xl sm:text-4xl text-cream font-semibold tracking-tight">${initials}</span>
    </div>
    <span class="relative z-10 font-mono text-[9px] uppercase tracking-[0.2em] text-cream/60 mt-3 px-2.5 py-0.5 rounded-full bg-black/40 border border-cream/10">
      [ PORTRAIT PLACEHOLDER ]
    </span>
  `;
}

function getLinkedInBadgeHTML(linkedinUrl, isModal) {
  const iconSVG = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z"/></svg>`;
  if (linkedinUrl) {
    return `<a href="${linkedinUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 ${isModal ? "px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40" : ""} text-cream/90 hover:text-burnt transition-colors">${iconSVG} <span>LinkedIn Profile ↗</span></a>`;
  }
  return `<span class="inline-flex items-center gap-2 ${isModal ? "px-4 py-2 rounded-xl bg-charcoal border border-cream/10" : ""} text-stone">${iconSVG} <span>LinkedIn: Not provided</span></span>`;
}

export function selectTeamMember(idx) {
  const { current } = getTeamLists();
  const m = current[idx];
  if (!m) return;
  currentTeamModalIndex = idx;
  const cleanTel = m.phone ? m.phone.replace(/\s+/g, "") : "";
  const spotAvatar = document.getElementById("spotlight-avatar");
  const spotBadge = document.getElementById("spotlight-badge");
  const spotName = document.getElementById("spotlight-name");
  const spotContacts = document.getElementById("spotlight-contacts");

  const phoneHTML = m.phone
    ? `<a href="tel:${cleanTel}" class="block text-cream hover:text-burnt transition-colors">📞 ${m.phone}</a>`
    : `<span class="block text-stone">📞 Direct contact via Club Desk</span>`;
  const emailHTML = m.email
    ? `<a href="mailto:${m.email}" class="block text-cream/85 hover:text-burnt transition-colors break-all">✉ ${m.email}</a>`
    : `<span class="block text-stone">✉ Inquiries via Contact Desk</span>`;

  if (spotAvatar) {
    if (m.image) {
      spotAvatar.innerHTML = `<img src="${m.image}" alt="${m.name}" class="absolute inset-0 z-10 w-full h-full object-cover object-top" />`;
    } else {
      spotAvatar.innerHTML = `
        <span id="spotlight-initials" class="font-serif text-4xl text-burnt font-semibold">${getInitials(m.name)}</span>
        <span class="font-mono text-[9px] uppercase tracking-widest text-stone mt-2">[ PHOTO PLACEHOLDER ]</span>
      `;
    }
  }
  if (spotBadge) spotBadge.textContent = m.role;
  if (spotName) spotName.textContent = m.name;
  if (spotContacts) {
    spotContacts.innerHTML = `
      ${phoneHTML}
      ${emailHTML}
      <div class="pt-0.5">${getLinkedInBadgeHTML(m.linkedin, false)}</div>
    `;
  }
}

export function openTeamModal(idx) {
  const { current } = getTeamLists();
  const m = current[idx];
  if (!m) return;
  selectTeamMember(idx);

  const cleanTel = m.phone ? m.phone.replace(/\s+/g, "") : "";
  const initials = getInitials(m.name);

  document.getElementById("team-modal-index").textContent = "CORE TEAM PROFILE";
  document.getElementById("team-modal-role").textContent = m.role;
  document.getElementById("team-modal-name").textContent = m.name;
  document.getElementById("team-modal-avatar").innerHTML = getMemberPortraitArt(initials, idx);

  const phoneHTML = m.phone
    ? `<div><a href="tel:${cleanTel}" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40 text-cream hover:text-burnt transition-colors">📞 ${m.phone}</a></div>`
    : "";
  const emailHTML = m.email
    ? `<div><a href="mailto:${m.email}" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40 text-cream/90 hover:text-burnt transition-colors break-all">✉ ${m.email}</a></div>`
    : "";
  const bioHTML = m.bio
    ? `<p class="text-xs text-cream/75 leading-relaxed pt-1">${m.bio}</p>`
    : "";

  document.getElementById("team-modal-contacts").innerHTML = `
    ${bioHTML}
    ${phoneHTML}
    ${emailHTML}
    <div>${getLinkedInBadgeHTML(m.linkedin, true)}</div>
  `;

  const modal = document.getElementById("team-member-modal");
  const card = document.getElementById("team-modal-card");
  modal.classList.remove("hidden");
  modal.classList.add("flex");

  if (typeof window.gsap !== "undefined" && card && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.gsap.fromTo(card, { y: 24, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: "power3.out" });
  }
}

export function closeTeamModal() {
  const modal = document.getElementById("team-member-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

export function navigateTeamModal(step) {
  const { current } = getTeamLists();
  if (!current.length) return;
  const nextIdx = (currentTeamModalIndex + step + current.length) % current.length;
  openTeamModal(nextIdx);
}

export function toggleTeamAccordion(yearKey) {
  const btn = document.getElementById(`accordion-${yearKey}-btn`);
  const panel = document.getElementById(`accordion-${yearKey}-panel`);
  if (!btn || !panel) return;

  const isExpanded = btn.getAttribute("aria-expanded") === "true";
  const nextExpanded = !isExpanded;
  btn.setAttribute("aria-expanded", String(nextExpanded));
  panel.setAttribute("aria-hidden", String(!nextExpanded));
  if ("inert" in panel) {
    panel.inert = !nextExpanded;
  }

  if (nextExpanded) {
    panel.classList.add("is-open");
    if (typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const cards = panel.querySelectorAll(".historical-member-card");
      if (cards.length) {
        window.gsap.fromTo(
          cards,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.42, stagger: 0.045, ease: "power3.out", clearProps: "transform" }
        );
      }
    }
  } else {
    panel.classList.remove("is-open");
  }

  if (window.ScrollTrigger) {
    setTimeout(() => window.ScrollTrigger.refresh(), 420);
  }
}

export function renderTeam() {
  const { current, year2025, year2024 } = getTeamLists();
  const homeSpotEl = document.getElementById("home-team-spotlight");
  const gridCurrent = document.getElementById("full-current-team-grid");
  const grid2025 = document.getElementById("full-2025-team-grid");
  const grid2024 = document.getElementById("full-2024-team-grid");
  const masks = ["team-mask-arch", "team-mask-chamfer", "team-mask-pill"];

  // Homepage Executive Spotlight (Top 6 Leads — zero year/serial numbers)
  if (homeSpotEl) {
    homeSpotEl.innerHTML = current
      .slice(0, 6)
      .map((member, idx) => {
        const maskClass = masks[idx % masks.length];
        const cleanTel = member.phone ? member.phone.replace(/\s+/g, "") : "";
        const initials = getInitials(member.name);
        const footerLeft = member.phone
          ? `<a href="tel:${cleanTel}" class="hover:text-burnt transition-colors">📞 ${member.phone}</a>`
          : member.linkedin
            ? `<a href="${member.linkedin}" target="_blank" rel="noopener noreferrer" class="hover:text-burnt transition-colors">in LinkedIn ↗</a>`
            : `<span class="text-cream/55">${member.department || "Core Leadership"}</span>`;
        return `
          <div
            onclick="openTeamModal(${idx})"
            data-cursor="INSPECT"
            class="tilt-card group rounded-3xl border border-cream/15 hover:border-cream/35 bg-[#1A1816] p-6 sm:p-7 cursor-pointer flex flex-col justify-between transition-all duration-300 shadow-lg ${idx % 2 === 1 ? "lg:translate-y-6" : ""}"
          >
            <div>
              <div class="flex items-center justify-between gap-2 mb-5">
                <span class="font-mono text-[10px] uppercase tracking-widest text-burnt font-bold">CORE TEAM</span>
                <span class="px-3 py-1 rounded-full bg-cream/5 border border-cream/10 font-mono text-[10px] text-cream/80 uppercase tracking-wider">${member.role}</span>
              </div>

              <div class="${maskClass} relative aspect-[4/3] bg-gradient-to-br from-[#231E1A] via-[#151311] to-[#0D0A08] border border-cream/15 group-hover:border-cream/35 p-5 mb-6 flex flex-col items-center justify-center text-center overflow-hidden transition-colors">
                ${getMemberPortraitArt(initials, idx)}
              </div>

              <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-cream group-hover:text-burnt transition-colors">
                ${member.name}
              </h3>
              <p class="font-mono text-xs uppercase tracking-widest text-burnt mt-1.5">
                ${member.role}
              </p>
            </div>

            <div class="pt-4 mt-6 border-t border-cream/10 flex items-center justify-between text-xs font-mono text-cream/75" onclick="event.stopPropagation()">
              ${footerLeft}
              <button type="button" onclick="openTeamModal(${idx})" class="text-burnt hover:underline">Card ↗</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Full Core Team Directory (zero 2026 labels, zero flash-card numbers)
  if (gridCurrent) {
    gridCurrent.innerHTML = current
      .map((member, idx) => {
        const maskClass = masks[idx % masks.length];
        const cleanTel = member.phone ? member.phone.replace(/\s+/g, "") : "";
        const initials = getInitials(member.name);
        return `
          <div
            onclick="openTeamModal(${idx})"
            onmouseenter="selectTeamMember(${idx})"
            data-cursor="OPEN"
            class="tilt-card group rounded-3xl border border-cream/15 hover:border-cream/35 bg-[#1A1816] p-5 sm:p-6 cursor-pointer transition-all duration-300 flex flex-col justify-between shadow-md"
          >
            <div>
              <div class="flex items-center justify-between mb-4">
                <span class="font-mono text-[10px] uppercase tracking-widest text-burnt font-bold">CORE TEAM</span>
                <span class="font-mono text-[10px] text-cream/55">CARD ↗</span>
              </div>

              <div class="${maskClass} relative aspect-square bg-gradient-to-br from-[#231E1A] via-[#151311] to-[#0D0A08] border border-cream/15 group-hover:border-cream/35 p-4 mb-5 flex flex-col items-center justify-center text-center overflow-hidden transition-colors">
                ${getMemberPortraitArt(initials, idx)}
              </div>

              <h3 class="font-serif text-2xl font-semibold text-cream group-hover:text-burnt transition-colors">
                ${member.name}
              </h3>
              <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">
                ${member.role}
              </p>
            </div>

            <div class="pt-4 mt-4 border-t border-cream/10 space-y-1.5 text-xs">
              ${
                member.phone
                  ? `<a href="tel:${cleanTel}" onclick="event.stopPropagation()" class="block font-mono text-cream/85 hover:text-burnt transition-colors">📞 ${member.phone}</a>`
                  : ""
              }
              ${
                member.email
                  ? `<a href="mailto:${member.email}" onclick="event.stopPropagation()" class="block font-sans text-cream/70 hover:text-burnt truncate transition-colors">✉ ${member.email}</a>`
                  : ""
              }
              ${
                member.linkedin
                  ? `<a href="${member.linkedin}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1.5 font-mono text-[11px] text-cream/75 hover:text-burnt transition-colors pt-0.5">in LinkedIn ↗</a>`
                  : `<span class="inline-flex items-center gap-1.5 font-mono text-[11px] text-cream/40 pt-0.5">in LinkedIn: Not provided</span>`
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  // 2025 Core Members (no serial numbers)
  if (grid2025) {
    grid2025.innerHTML = year2025
      .map(
        (member) => `
        <div class="historical-member-card p-6 rounded-2xl bg-cardWarm shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <span class="font-mono text-[10px] uppercase tracking-widest text-stone">2025 CORE MEMBER</span>
              <span class="w-2 h-2 rounded-full bg-burnt"></span>
            </div>
            <div class="w-14 h-14 rounded-full bg-ink text-cream font-serif text-xl flex items-center justify-center mb-4">
              ${getInitials(member.name)}
            </div>
            <h3 class="font-serif text-2xl font-semibold text-ink">${member.name}</h3>
            <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">${member.role}</p>
          </div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-stone mt-5 pt-3 border-t border-ink/10">
            2025 TENURE
          </p>
        </div>
      `
      )
      .join("");
  }

  // 2024 Core Members (exact names & roles, no serial numbers)
  if (grid2024) {
    grid2024.innerHTML = year2024
      .map(
        (member) => `
        <div class="historical-member-card p-6 rounded-2xl bg-cardWarm/90 shadow-sm flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
          <div>
            <div class="flex items-center justify-between mb-4">
              <span class="font-mono text-[10px] uppercase tracking-widest text-stone">2024 CORE MEMBER</span>
              <span class="w-2 h-2 rounded-full bg-ink/40"></span>
            </div>
            <div class="w-14 h-14 rounded-full bg-creamDark text-ink border border-ink/15 font-serif text-xl font-semibold flex items-center justify-center mb-4">
              ${getInitials(member.name)}
            </div>
            <h3 class="font-serif text-2xl font-semibold text-ink">${member.name}</h3>
            <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">${member.role}</p>
          </div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-stone mt-5 pt-3 border-t border-ink/10">
            2024 CORE TEAM
          </p>
        </div>
      `
      )
      .join("");
  }

  selectTeamMember(0);
}
