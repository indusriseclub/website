import { getEventsList } from "../utils/store.js";
import { getEventPhotoCount } from "./eventDetail.js";

function createEventCardHTML(ev, idx, isHorizontal) {
  const firstPhoto = ev.photos && ev.photos.length ? ev.photos[0] : null;
  const photoCount = getEventPhotoCount(ev);

  const mediaMarkup = firstPhoto
    ? `
      <img
        src="${firstPhoto.src}"
        alt="${firstPhoto.alt || ev.title}"
        loading="lazy"
        class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <span class="relative z-10 mt-auto ml-auto px-2.5 py-1 rounded-full bg-charcoal/80 text-cream font-mono text-[9px] uppercase tracking-wider">
        ${photoCount} Photos
      </span>
    `
    : `
      <div class="w-10 h-10 rounded-xl bg-cardWarm/90 shadow-sm flex items-center justify-center text-ink/65 group-hover:scale-110 transition-transform duration-500 mb-2">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 15l-4.5-4.5a1.5 1.5 0 00-2.12 0L6 19" />
        </svg>
      </div>
      <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-ink/75 font-bold">
        [ EVENT GALLERY ]
      </span>
      <span class="font-mono text-[9px] text-stone mt-0.5">${ev.num} · ${ev.date}</span>
    `;

  return `
    <article
      role="button"
      tabindex="0"
      onclick="openEventDetail(${idx})"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openEventDetail(${idx});}"
      data-cursor="OPEN"
      class="event-wave-card group cursor-pointer rounded-3xl bg-cardWarm p-5 sm:p-6 flex flex-col justify-between shadow-sm select-none focus:outline-none ${
        isHorizontal ? "w-[310px] sm:w-[400px] shrink-0 snap-center" : "w-full"
      }"
    >
      <div>
        <div class="relative w-full aspect-[16/10] rounded-2xl bg-creamDark/90 mb-5 overflow-hidden flex flex-col items-center justify-center p-4 text-center">
          ${mediaMarkup}
        </div>

        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="font-mono text-xs font-bold text-burnt">${ev.num} // ${ev.date}</span>
          <span class="px-3 py-1 rounded-full bg-creamDark font-mono text-[10px] uppercase tracking-wider text-ink/80">
            ${ev.category}
          </span>
        </div>

        <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-ink group-hover:text-burnt transition-colors mb-2.5">
          ${ev.title}
        </h3>
        <p class="text-sm text-ink/80 leading-relaxed line-clamp-3">
          ${ev.desc}
        </p>
      </div>

      <div class="pt-4 mt-5 border-t border-ink/10 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-ink">
        <span>Open Event Experience</span>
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

  const filtered = getEventsList()
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => filterKey === "all" || ev.filterKey === filterKey);

  fullGrid.innerHTML = filtered.map(({ ev, idx }) => createEventCardHTML(ev, idx, false)).join("");

  if (typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.gsap.fromTo(
      fullGrid.querySelectorAll(".event-wave-card"),
      { y: 20, scale: 0.94, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.42, stagger: 0.05, ease: "back.out(1.35)", clearProps: "transform" }
    );
  }
}

export function renderEvents() {
  const horizontalTrack = document.getElementById("events-horizontal-track");
  const fullGrid = document.getElementById("full-events-grid");
  const list = getEventsList();

  if (horizontalTrack) {
    horizontalTrack.innerHTML = list.map((ev, i) => createEventCardHTML(ev, i, true)).join("");
  }
  if (fullGrid) {
    fullGrid.innerHTML = list.map((ev, i) => createEventCardHTML(ev, i, false)).join("");
  }

  const wrapper = document.getElementById("events-horizontal-wrapper");
  const bar = document.getElementById("events-track-bar");
  if (wrapper && bar && !wrapper.dataset.popBound) {
    wrapper.dataset.popBound = "true";
    const updateGalleryPopFocus = () => {
      const maxScroll = wrapper.scrollWidth - wrapper.clientWidth;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(12, (wrapper.scrollLeft / maxScroll) * 100)) : 12;
      bar.style.width = `${pct}%`;

      const wrapperRect = wrapper.getBoundingClientRect();
      const centerX = wrapperRect.left + wrapperRect.width * 0.42;
      const cards = wrapper.querySelectorAll(".event-wave-card");
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.left + rect.width / 2;
        const dist = Math.abs(centerX - cardCenter);
        if (dist < rect.width * 0.62) {
          card.classList.add("is-popped");
        } else {
          card.classList.remove("is-popped");
        }
      });
    };

    wrapper.addEventListener("scroll", updateGalleryPopFocus, { passive: true });
    setTimeout(updateGalleryPopFocus, 120);
  }
}

export function scrollEventsTrack(direction) {
  const wrapper = document.getElementById("events-horizontal-wrapper");
  if (!wrapper) return;
  wrapper.scrollBy({ left: direction * 410, behavior: "smooth" });
}
