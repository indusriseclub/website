import {
  aboutLenses,
  eventsData,
  focusAreasData,
  missionPillarsData,
  missionStageCaptions,
  team2024Data,
  team2025Data,
  team2026Data
} from "./data.js";

function escapeHTML(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(url, allowedProtocols = ["https:", "http:"]) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) {
    return escapeHTML(trimmed);
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (allowedProtocols.includes(parsed.protocol)) {
      return escapeHTML(parsed.href);
    }
  } catch {
    return "";
  }
  return "";
}

export function setAboutLens(index) {
  const lens = aboutLenses[index];
  const canvas = document.getElementById("about-lens-canvas");
  if (!lens || !canvas) return;

  document.querySelectorAll(".about-lens-tab").forEach((btn, i) => {
    if (i === index) {
      btn.classList.add("bg-charcoal", "text-cream");
      btn.classList.remove("bg-cardWarm", "text-ink/75");
    } else {
      btn.classList.remove("bg-charcoal", "text-cream");
      btn.classList.add("bg-cardWarm", "text-ink/75");
    }
  });

  canvas.replaceChildren();

  const img = document.createElement("img");
  img.src = lens.svgSrc;
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  img.className = "w-40 h-28 mb-3";

  const badge = document.createElement("span");
  badge.className = "font-mono text-[11px] uppercase tracking-widest text-burnt font-bold";
  badge.textContent = lens.badge;

  const caption = document.createElement("span");
  caption.className = "text-xs text-stone mt-1.5 max-w-xs leading-relaxed";
  caption.textContent = lens.caption;

  canvas.append(img, badge, caption);
}

let activeFocusIndex = 0;
let activeFocusSubView = "blueprint";

export function renderFocusAreas() {
  const listEl = document.getElementById("focus-areas-list");
  if (!listEl) return;

  listEl.innerHTML = focusAreasData
    .map(
      (item, idx) => `
      <div
        data-action="focus-pillar"
        data-hover-action="focus-pillar"
        data-pillar-idx="${idx}"
        data-cursor="INSPECT"
        class="focus-row group cursor-pointer rounded-3xl border ${
          idx === 0 ? "border-burnt bg-charcoalSoft" : "border-cream/10 bg-charcoalSoft/40"
        } p-6 sm:p-8 transition-all duration-300"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div class="flex items-center gap-3">
            <span class="font-mono text-sm font-bold text-burnt">${escapeHTML(item.num)}</span>
            <span class="px-3 py-0.5 rounded-full bg-cream/5 border border-cream/10 font-mono text-[10px] uppercase tracking-widest text-cream/75">
              ${escapeHTML(item.tag)}
            </span>
          </div>
          <span class="font-mono text-xs text-cream/50 group-hover:text-burnt transition-colors">EXPLORE ↗</span>
        </div>

        <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-cream group-hover:text-burnt transition-colors mb-2">
          ${escapeHTML(item.title)}
        </h3>
        <p class="text-sm sm:text-base text-cream/75 leading-relaxed">
          ${escapeHTML(item.desc)}
        </p>
      </div>
    `
    )
    .join("");

  activateFocusPillar(0);
}

export function renderFocusStageVisual() {
  const item = focusAreasData[activeFocusIndex];
  const graphicEl = document.getElementById("focus-stage-graphic");
  if (!item || !graphicEl) return;

  if (activeFocusSubView === "blueprint") {
    graphicEl.innerHTML = `<div class="transform transition-transform duration-500 hover:scale-105"><img src="${escapeHTML(item.svgSrc)}" alt="" aria-hidden="true" class="w-36 h-36" /></div>`;
  } else if (activeFocusSubView === "outcomes") {
    graphicEl.innerHTML = `
      <div class="w-full space-y-2.5 text-left">
        ${item.keyPoints
          .map(
            (pt, i) => `
          <div class="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-charcoal border border-cream/10">
            <span class="font-mono text-[11px] font-bold text-burnt">0${i + 1}</span>
            <span class="text-xs sm:text-sm text-cream/90 font-medium">${escapeHTML(pt)}</span>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  } else {
    graphicEl.innerHTML = `
      <div class="w-full p-5 rounded-2xl bg-charcoal border border-cream/10 text-left space-y-2">
        <span class="font-mono text-[10px] uppercase tracking-widest text-burnt font-bold">CROSS-PILLAR SYNERGY</span>
        <p class="text-xs sm:text-sm text-cream/85 leading-relaxed">${escapeHTML(item.synergyNote)}</p>
      </div>
    `;
  }
}

export function setFocusSubView(mode) {
  activeFocusSubView = mode;
  document.querySelectorAll(".focus-sub-btn").forEach((btn) => {
    if (btn.dataset.focusSub === mode) {
      btn.classList.add("bg-burnt", "text-cream");
      btn.classList.remove("text-cream/70");
    } else {
      btn.classList.remove("bg-burnt", "text-cream");
      btn.classList.add("text-cream/70");
    }
  });
  renderFocusStageVisual();
}

export function stepFocusPillar(step) {
  const nextIdx = (activeFocusIndex + step + focusAreasData.length) % focusAreasData.length;
  activateFocusPillar(nextIdx);
}

export function activateFocusPillar(idx) {
  const item = focusAreasData[idx];
  if (!item) return;
  activeFocusIndex = idx;

  document.querySelectorAll(".focus-row").forEach((row, i) => {
    if (i === idx) {
      row.classList.add("border-burnt", "bg-charcoalSoft");
      row.classList.remove("border-cream/10", "bg-charcoalSoft/40");
    } else {
      row.classList.remove("border-burnt", "bg-charcoalSoft");
      row.classList.add("border-cream/10", "bg-charcoalSoft/40");
    }
  });

  document.querySelectorAll(".focus-dot").forEach((dot, i) => {
    if (i === idx) {
      dot.classList.add("bg-burnt", "w-5");
      dot.classList.remove("bg-cream/25", "w-2");
    } else {
      dot.classList.remove("bg-burnt", "w-5");
      dot.classList.add("bg-cream/25", "w-2");
    }
  });

  const idxEl = document.getElementById("focus-stage-index");
  const tagEl = document.getElementById("focus-stage-tag");
  const titleEl = document.getElementById("focus-stage-title");
  const descEl = document.getElementById("focus-stage-desc");

  if (idxEl) idxEl.textContent = `PILLAR ${item.num} / 06`;
  if (tagEl) tagEl.textContent = item.tag;
  if (titleEl) titleEl.textContent = item.title;
  if (descEl) descEl.textContent = item.desc;
  renderFocusStageVisual();
}

function createEventCardHTML(ev, idx, isHorizontal) {
  return `
    <article
      role="button"
      tabindex="0"
      data-action="open-event"
      data-event-idx="${idx}"
      data-cursor="OPEN"
      class="event-wave-card group cursor-pointer rounded-3xl bg-cardWarm p-5 sm:p-6 flex flex-col justify-between shadow-sm select-none focus:outline-none ${
        isHorizontal ? "w-[310px] sm:w-[400px] shrink-0 snap-center" : "w-full"
      }"
    >
      <div>
        <!-- Dedicated Event Photo Space -->
        <div class="relative w-full aspect-[16/10] rounded-2xl bg-creamDark/90 mb-5 overflow-hidden flex flex-col items-center justify-center p-4 text-center">
          <div class="w-10 h-10 rounded-xl bg-cardWarm/90 shadow-sm flex items-center justify-center text-ink/65 group-hover:scale-110 transition-transform duration-500 mb-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 15l-4.5-4.5a1.5 1.5 0 00-2.12 0L6 19" />
            </svg>
          </div>
          <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-ink/75 font-bold">
            [ EVENT PHOTO SPACE ]
          </span>
          <span class="font-mono text-[9px] text-stone mt-0.5">${escapeHTML(ev.num)} · ${escapeHTML(ev.date)}</span>
        </div>

        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="font-mono text-xs font-bold text-burnt">${escapeHTML(ev.num)} // ${escapeHTML(ev.date)}</span>
          <span class="px-3 py-1 rounded-full bg-creamDark font-mono text-[10px] uppercase tracking-wider text-ink/80">
            ${escapeHTML(ev.category)}
          </span>
        </div>

        <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-ink group-hover:text-burnt transition-colors mb-2.5">
          ${escapeHTML(ev.title)}
        </h3>
        <p class="text-sm text-ink/80 leading-relaxed line-clamp-3">
          ${escapeHTML(ev.desc)}
        </p>
      </div>

      <div class="pt-4 mt-5 border-t border-ink/10 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-ink">
        <span>Open Event Card</span>
        <span class="transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5">↗</span>
      </div>
    </article>
  `;
}

export function filterEventsArchive(filterKey) {
  document.querySelectorAll(".ev-filter-btn").forEach((btn) => {
    if (btn.dataset.evFilter === filterKey) {
      btn.classList.add("bg-charcoal", "text-cream");
      btn.classList.remove("bg-cardWarm", "text-ink/80");
    } else {
      btn.classList.remove("bg-charcoal", "text-cream");
      btn.classList.add("bg-cardWarm", "text-ink/80");
    }
  });

  const fullGrid = document.getElementById("full-events-grid");
  if (!fullGrid) return;

  const filtered = eventsData
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => filterKey === "all" || ev.filterKey === filterKey);

  fullGrid.innerHTML = filtered.map(({ ev, idx }) => createEventCardHTML(ev, idx, false)).join("");

  if (typeof window.gsap !== "undefined") {
    window.gsap.fromTo(
      fullGrid.querySelectorAll(".event-wave-card"),
      { y: 20, scale: 0.94, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.42, stagger: 0.05, ease: "back.out(1.35)" }
    );
  }
}

export function renderEvents() {
  const horizontalTrack = document.getElementById("events-horizontal-track");
  const fullGrid = document.getElementById("full-events-grid");

  if (horizontalTrack) {
    horizontalTrack.innerHTML = eventsData.map((ev, i) => createEventCardHTML(ev, i, true)).join("");
  }
  if (fullGrid) {
    fullGrid.innerHTML = eventsData.map((ev, i) => createEventCardHTML(ev, i, false)).join("");
  }

  const wrapper = document.getElementById("events-horizontal-wrapper");
  const bar = document.getElementById("events-track-bar");
  if (wrapper && bar) {
    let popFocusRaf = null;
    const updateGalleryPopFocus = () => {
      popFocusRaf = null;
      const maxScroll = wrapper.scrollWidth - wrapper.clientWidth;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(12, (wrapper.scrollLeft / maxScroll) * 100)) : 12;
      const wrapperRect = wrapper.getBoundingClientRect();
      const centerX = wrapperRect.left + wrapperRect.width * 0.42;
      const cards = Array.from(wrapper.querySelectorAll(".event-wave-card"));
      const states = cards.map((card) => {
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.left + rect.width / 2;
        return Math.abs(centerX - cardCenter) < rect.width * 0.62;
      });

      bar.style.width = `${pct}%`;
      cards.forEach((card, i) => {
        card.classList.toggle("is-popped", states[i]);
      });
    };

    const scheduleGalleryPopFocus = () => {
      if (popFocusRaf !== null) return;
      popFocusRaf = requestAnimationFrame(updateGalleryPopFocus);
    };

    wrapper.addEventListener("scroll", scheduleGalleryPopFocus, { passive: true });
    setTimeout(scheduleGalleryPopFocus, 120);
  }
}

export function scrollEventsTrack(direction) {
  const wrapper = document.getElementById("events-horizontal-wrapper");
  if (!wrapper) return;
  wrapper.scrollBy({ left: direction * 410, behavior: "smooth" });
}

let lastFocusedBeforeModal = null;
let savedScrollPosition = 0;
let currentEventModalIndex = 0;

export function openEventModal(index) {
  const ev = eventsData[index];
  const modal = document.getElementById("event-modal");
  if (!ev || !modal) return;

  currentEventModalIndex = index;

  const wasAlreadyOpen = !modal.classList.contains("hidden");
  if (!wasAlreadyOpen) {
    lastFocusedBeforeModal = document.activeElement;
    savedScrollPosition = window.scrollY;
  }

  const metaEl = document.getElementById("modal-event-meta");
  const photoLabelEl = document.getElementById("modal-event-photo-label");
  const titleEl = document.getElementById("modal-event-title");
  const detailsEl = document.getElementById("modal-event-details");
  const descEl = document.getElementById("modal-event-desc");
  const counterEl = document.getElementById("modal-event-counter");

  if (metaEl) metaEl.textContent = `${ev.num} // ${ev.date}`;
  if (photoLabelEl) photoLabelEl.textContent = `[ EVENT PHOTO SPACE — ${ev.title} ]`;
  if (titleEl) titleEl.textContent = ev.title;
  if (detailsEl) {
    detailsEl.innerHTML = `
      <span class="px-3 py-1 rounded-full bg-creamDark font-mono text-[11px] uppercase tracking-wider text-ink/85">${escapeHTML(ev.category)}</span>
      <span class="px-3 py-1 rounded-full bg-creamDark font-mono text-[11px] uppercase tracking-wider text-stone">I.N.D.U.S RISE · DTC</span>
    `;
  }
  if (descEl) descEl.textContent = ev.desc;
  if (counterEl) counterEl.textContent = `${ev.num} / 08`;

  const card = document.getElementById("event-modal-card");
  modal.classList.remove("hidden");
  modal.classList.add("flex");

  if (typeof window.gsap !== "undefined" && card) {
    window.gsap.fromTo(
      card,
      { y: 30, scale: 0.9, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.4)" }
    );
  }
  const closeBtn = document.getElementById("event-modal-close");
  if (closeBtn) closeBtn.focus();
}

export function navigateEventModal(step) {
  const nextIdx = (currentEventModalIndex + step + eventsData.length) % eventsData.length;
  openEventModal(nextIdx);
}

export function closeEventModal() {
  const modal = document.getElementById("event-modal");
  if (!modal || modal.classList.contains("hidden")) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  window.scrollTo({ top: savedScrollPosition, behavior: "instant" });
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
    lastFocusedBeforeModal.focus();
  }
  lastFocusedBeforeModal = null;
}

export function getInitials(name) {
  return String(name || "")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getPortraitFallbackHTML(initials, idx) {
  const patternIdx = (idx % 3) + 1;
  return `
    <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <img src="assets/svg/portrait-pattern-${patternIdx}.svg" alt="" aria-hidden="true" class="w-full h-full opacity-35" />
    </div>
    <div class="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-burnt/15 border border-burnt/60 flex items-center justify-center shadow-inner">
      <span class="font-serif text-3xl sm:text-4xl text-cream font-semibold tracking-tight">${escapeHTML(initials)}</span>
    </div>
    <span class="relative z-10 font-mono text-[9px] uppercase tracking-[0.2em] text-cream/60 mt-3 px-2.5 py-0.5 rounded-full bg-black/40 border border-cream/10">
      [ PORTRAIT PLACEHOLDER ]
    </span>
  `;
}

export function handlePortraitError(imgEl, initials, idx) {
  const container = imgEl && imgEl.parentElement;
  if (!container) return;
  container.innerHTML = getPortraitFallbackHTML(initials, Number(idx) || 0);
}

function getMemberPortraitArt(initials, idx) {
  const member = team2026Data[idx];
  if (member && member.image) {
    return `
      <img
        src="${escapeHTML(member.image)}"
        alt="${escapeHTML(member.name)}"
        loading="lazy"
        data-portrait-fallback="${escapeHTML(initials)}"
        data-portrait-idx="${idx}"
        class="absolute inset-0 z-10 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
      />
    `;
  }
  return getPortraitFallbackHTML(initials, idx);
}

export function renderTeam() {
  const homeSpotEl = document.getElementById("home-team-spotlight");
  const grid2026 = document.getElementById("full-2026-team-grid");
  const grid2025 = document.getElementById("full-2025-team-grid");
  const grid2024 = document.getElementById("full-2024-team-grid");
  const masks = ["team-mask-arch", "team-mask-chamfer", "team-mask-pill"];

  // Homepage Section 07 Executive Spotlight (Top 6 Leads)
  if (homeSpotEl) {
    homeSpotEl.innerHTML = team2026Data
      .slice(0, 6)
      .map((member, idx) => {
        const maskClass = masks[idx % masks.length];
        const cleanTel = member.phone ? member.phone.replace(/\s+/g, "") : "";
        const initials = getInitials(member.name);
        return `
          <div
            data-action="open-team-modal"
            data-team-idx="${idx}"
            data-cursor="INSPECT"
            class="tilt-card group rounded-3xl border border-cream/15 hover:border-cream/35 bg-[#1A1816] p-6 sm:p-7 cursor-pointer flex flex-col justify-between transition-all duration-300 shadow-lg ${idx % 2 === 1 ? "lg:translate-y-6" : ""}"
          >
            <div>
              <div class="flex items-center justify-between gap-2 mb-5">
                <span class="font-mono text-[11px] tracking-widest text-burnt font-bold">2026 // 0${idx + 1}</span>
                <span class="px-3 py-1 rounded-full bg-cream/5 border border-cream/10 font-mono text-[10px] text-cream/80 uppercase tracking-wider">${escapeHTML(member.role)}</span>
              </div>

              <div class="${maskClass} relative aspect-[4/3] bg-gradient-to-br from-[#231E1A] via-[#151311] to-[#0D0A08] border border-cream/15 group-hover:border-cream/35 p-5 mb-6 flex flex-col items-center justify-center text-center overflow-hidden transition-colors">
                ${getMemberPortraitArt(initials, idx)}
              </div>

              <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-cream group-hover:text-burnt transition-colors">
                ${escapeHTML(member.name)}
              </h3>
              <p class="font-mono text-xs uppercase tracking-widest text-burnt mt-1.5">
                ${escapeHTML(member.role)}
              </p>
            </div>

            <div class="pt-4 mt-6 border-t border-cream/10 flex items-center ${cleanTel ? "justify-between" : "justify-end"} text-xs font-mono text-cream/75" data-stop-card="true">
              ${cleanTel ? `<a href="tel:${escapeHTML(cleanTel)}" class="hover:text-burnt transition-colors">📞 ${escapeHTML(member.phone)}</a>` : ""}
              <button type="button" data-action="open-team-modal" data-team-idx="${idx}" class="text-burnt hover:underline">Card ↗</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (grid2026) {
    grid2026.innerHTML = team2026Data
      .map((member, idx) => {
        const maskClass = masks[idx % masks.length];
        const cleanTel = member.phone ? member.phone.replace(/\s+/g, "") : "";
        const initials = getInitials(member.name);
        const safeLinkedin = safeHref(member.linkedin);
        return `
          <div
            data-action="open-team-modal"
            data-hover-action="select-team"
            data-team-idx="${idx}"
            data-cursor="OPEN"
            class="tilt-card group rounded-3xl border border-cream/15 hover:border-cream/35 bg-[#1A1816] p-5 sm:p-6 cursor-pointer transition-all duration-300 flex flex-col justify-between shadow-md"
          >
            <div>
              <div class="flex items-center justify-between mb-4">
                <span class="font-mono text-[10px] tracking-widest text-burnt font-bold">2026 // ${String(idx + 1).padStart(2, "0")}</span>
                <span class="font-mono text-[10px] text-cream/55">CARD ↗</span>
              </div>

              <!-- Creative Asymmetric Portrait Placeholder -->
              <div class="${maskClass} relative aspect-square bg-gradient-to-br from-[#231E1A] via-[#151311] to-[#0D0A08] border border-cream/15 group-hover:border-cream/35 p-4 mb-5 flex flex-col items-center justify-center text-center overflow-hidden transition-colors">
                ${getMemberPortraitArt(initials, idx)}
              </div>

              <h3 class="font-serif text-2xl font-semibold text-cream group-hover:text-burnt transition-colors">
                ${escapeHTML(member.name)}
              </h3>
              <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">
                ${escapeHTML(member.role)}
              </p>
            </div>

            <div class="pt-4 mt-4 border-t border-cream/10 space-y-1.5 text-xs">
              ${
                cleanTel
                  ? `<a href="tel:${escapeHTML(cleanTel)}" class="block font-mono text-cream/85 hover:text-burnt transition-colors">📞 ${escapeHTML(member.phone)}</a>`
                  : ""
              }
              ${
                member.email
                  ? `<a href="mailto:${escapeHTML(member.email)}" class="block font-sans text-cream/70 hover:text-burnt truncate transition-colors">✉ ${escapeHTML(member.email)}</a>`
                  : ""
              }
              ${
                safeLinkedin
                  ? `<a href="${safeLinkedin}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-mono text-[11px] text-cream/75 hover:text-burnt transition-colors pt-0.5">in LinkedIn ↗</a>`
                  : `<span class="inline-flex items-center gap-1.5 font-mono text-[11px] text-cream/40 pt-0.5">in LinkedIn: Not provided</span>`
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (grid2025) {
    grid2025.innerHTML = team2025Data
      .map(
        (member, idx) => `
        <div class="p-6 rounded-2xl bg-cardWarm shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <span class="font-mono text-[10px] uppercase tracking-widest text-stone">2025–2026 // 0${idx + 1}</span>
              <span class="w-2 h-2 rounded-full bg-burnt"></span>
            </div>
            <div class="w-14 h-14 rounded-full bg-ink text-cream font-serif text-xl flex items-center justify-center mb-4">
              ${escapeHTML(getInitials(member.name))}
            </div>
            <h3 class="font-serif text-2xl font-semibold text-ink">${escapeHTML(member.name)}</h3>
            <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">${escapeHTML(member.role)}</p>
          </div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-stone mt-5 pt-3 border-t border-ink/10">
            2025–2026 TENURE
          </p>
        </div>
      `
      )
      .join("");
  }

  if (grid2024) {
    grid2024.innerHTML = team2024Data
      .map(
        (member, idx) => `
        <div class="p-6 rounded-2xl bg-cardWarm/90 shadow-sm flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
          <div>
            <div class="flex items-center justify-between mb-4">
              <span class="font-mono text-[10px] uppercase tracking-widest text-stone">2024 // ${String(idx + 1).padStart(2, "0")}</span>
              <span class="w-2 h-2 rounded-full bg-ink/40"></span>
            </div>
            <div class="w-14 h-14 rounded-full bg-creamDark text-ink border border-ink/15 font-serif text-xl font-semibold flex items-center justify-center mb-4">
              ${escapeHTML(getInitials(member.name))}
            </div>
            <h3 class="font-serif text-2xl font-semibold text-ink">${escapeHTML(member.name)}</h3>
            <p class="font-mono text-xs uppercase tracking-wider text-burnt mt-1">${escapeHTML(member.role)}</p>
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

let currentTeamModalIndex = 0;
let lastFocusedBeforeTeamModal = null;

function getLinkedInBadgeHTML(linkedinUrl, isModal) {
  const iconSVG = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z"/></svg>`;
  const safeUrl = safeHref(linkedinUrl);
  if (safeUrl) {
    return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 ${isModal ? "px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40" : ""} text-cream/90 hover:text-burnt transition-colors">${iconSVG} <span>LinkedIn Profile ↗</span></a>`;
  }
  return `<span class="inline-flex items-center gap-2 ${isModal ? "px-4 py-2 rounded-xl bg-charcoal border border-cream/10" : ""} text-stone">${iconSVG} <span>LinkedIn: Not provided</span></span>`;
}

export function selectTeamMember(idx) {
  const m = team2026Data[idx];
  if (!m) return;
  currentTeamModalIndex = idx;
  const cleanTel = m.phone ? m.phone.replace(/\s+/g, "") : "";
  const initials = getInitials(m.name);
  const spotAvatar = document.getElementById("spotlight-avatar");
  const spotBadge = document.getElementById("spotlight-badge");
  const spotName = document.getElementById("spotlight-name");
  const spotContacts = document.getElementById("spotlight-contacts");

  const emailHTML = m.email
    ? `<a href="mailto:${escapeHTML(m.email)}" class="block text-cream/85 hover:text-burnt transition-colors break-all">✉ ${escapeHTML(m.email)}</a>`
    : "";
  const phoneHTML = cleanTel
    ? `<a href="tel:${escapeHTML(cleanTel)}" class="block text-cream hover:text-burnt transition-colors">📞 ${escapeHTML(m.phone)}</a>`
    : "";

  if (spotAvatar) {
    if (m.image) {
      spotAvatar.innerHTML = `<img src="${escapeHTML(m.image)}" alt="${escapeHTML(m.name)}" data-portrait-fallback="${escapeHTML(initials)}" data-portrait-idx="${idx}" class="absolute inset-0 z-10 w-full h-full object-cover object-top" />`;
    } else {
      spotAvatar.innerHTML = `
        <span class="font-serif text-4xl text-burnt font-semibold">${escapeHTML(initials)}</span>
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
  const m = team2026Data[idx];
  const modal = document.getElementById("team-member-modal");
  if (!m || !modal) return;

  const wasAlreadyOpen = !modal.classList.contains("hidden");
  if (!wasAlreadyOpen) {
    lastFocusedBeforeTeamModal = document.activeElement;
  }

  selectTeamMember(idx);

  const cleanTel = m.phone ? m.phone.replace(/\s+/g, "") : "";
  const initials = getInitials(m.name);

  const indexEl = document.getElementById("team-modal-index");
  const roleEl = document.getElementById("team-modal-role");
  const nameEl = document.getElementById("team-modal-name");
  const avatarEl = document.getElementById("team-modal-avatar");
  const contactsEl = document.getElementById("team-modal-contacts");

  if (indexEl) indexEl.textContent = `2026 CORE TEAM // ${String(idx + 1).padStart(2, "0")} OF ${team2026Data.length}`;
  if (roleEl) roleEl.textContent = m.role;
  if (nameEl) nameEl.textContent = m.name;
  if (avatarEl) avatarEl.innerHTML = getMemberPortraitArt(initials, idx);

  const phoneHTML = cleanTel
    ? `<div><a href="tel:${escapeHTML(cleanTel)}" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40 text-cream hover:text-burnt transition-colors">📞 ${escapeHTML(m.phone)}</a></div>`
    : "";
  const emailHTML = m.email
    ? `<div><a href="mailto:${escapeHTML(m.email)}" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal border border-cream/15 hover:border-cream/40 text-cream/90 hover:text-burnt transition-colors break-all">✉ ${escapeHTML(m.email)}</a></div>`
    : "";

  if (contactsEl) {
    contactsEl.innerHTML = `
      ${phoneHTML}
      ${emailHTML}
      <div>${getLinkedInBadgeHTML(m.linkedin, true)}</div>
    `;
  }

  const card = document.getElementById("team-modal-card");
  modal.classList.remove("hidden");
  modal.classList.add("flex");

  if (typeof window.gsap !== "undefined" && card) {
    window.gsap.fromTo(card, { y: 24, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: "power3.out" });
  }
  const closeBtn = document.getElementById("team-modal-close");
  if (closeBtn) closeBtn.focus();
}

export function closeTeamModal() {
  const modal = document.getElementById("team-member-modal");
  if (!modal || modal.classList.contains("hidden")) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  if (lastFocusedBeforeTeamModal && typeof lastFocusedBeforeTeamModal.focus === "function") {
    lastFocusedBeforeTeamModal.focus();
  }
  lastFocusedBeforeTeamModal = null;
}

export function navigateTeamModal(step) {
  const nextIdx = (currentTeamModalIndex + step + team2026Data.length) % team2026Data.length;
  openTeamModal(nextIdx);
}

let activeMissionPillar = 0;

export function selectMissionPillar(idx) {
  const item = missionPillarsData[idx];
  if (!item) return;
  activeMissionPillar = idx;

  const stepEl = document.getElementById("mission-lens-step");
  const titleEl = document.getElementById("mission-lens-title");
  const detailEl = document.getElementById("mission-lens-detail");
  if (stepEl) stepEl.textContent = `PILLAR ${item.num} / 05 · ACTIVE`;
  if (titleEl) titleEl.textContent = item.title;
  if (detailEl) detailEl.textContent = item.detail;

  document.querySelectorAll(".mission-lens-dot").forEach((dot, i) => {
    if (i === idx) {
      dot.classList.add("bg-burnt", "w-8");
      dot.classList.remove("bg-ink/20", "w-3");
    } else {
      dot.classList.remove("bg-burnt", "w-8");
      dot.classList.add("bg-ink/20", "w-3");
    }
  });

  document.querySelectorAll("[data-mission-card]").forEach((card, i) => {
    const badge = card.querySelector(".mission-card-badge");
    if (i === idx) {
      card.classList.add("shadow-xl", "scale-[1.02]");
      if (badge) {
        badge.textContent = "ACTIVE";
        badge.classList.add("text-burnt", "font-bold");
      }
    } else {
      card.classList.remove("shadow-xl", "scale-[1.02]");
      if (badge) {
        badge.textContent = "INSPECT";
        badge.classList.remove("text-burnt", "font-bold");
      }
    }
  });
}

export function stepMissionPillar(step) {
  const next = (activeMissionPillar + step + missionPillarsData.length) % missionPillarsData.length;
  selectMissionPillar(next);
}

export function selectMissionStageWord(stageIdx) {
  const captionEl = document.getElementById("mission-stage-caption");
  if (captionEl && missionStageCaptions[stageIdx]) {
    captionEl.textContent = missionStageCaptions[stageIdx];
  }
  document.querySelectorAll(".mword-pill").forEach((pill, i) => {
    if (i === stageIdx) {
      pill.classList.add("bg-charcoal", "text-cream");
      pill.classList.remove("bg-cardWarm", "text-ink/75");
    } else {
      pill.classList.remove("bg-charcoal", "text-cream");
      pill.classList.add("bg-cardWarm", "text-ink/75");
    }
  });
  const keys = ["curiosity", "creativity", "innovation", "impact"];
  const targetKey = keys[stageIdx];
  document.querySelectorAll(".mission-highlight-word").forEach((wEl) => {
    wEl.style.opacity = "1";
    if (wEl.dataset.accentKey === targetKey) {
      wEl.style.color = "#D9541E";
    } else if (wEl.dataset.accent === "true") {
      wEl.style.color = "#24211E";
    }
  });
}

export function handleInterestSubmit(event) {
  event.preventDefault();
  const feedback = document.getElementById("home-join-feedback");
  if (feedback) {
    feedback.textContent = "✓ Interest recorded for Delhi Technical Campus cohort intake.";
    feedback.classList.remove("hidden");
  }
  if (event.target && typeof event.target.reset === "function") {
    event.target.reset();
  }
}
