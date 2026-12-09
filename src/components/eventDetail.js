import { getEventsList } from "../utils/store.js";
import { openEventDetail } from "../utils/navigation.js";

/**
 * Isolated per-event local browser preview photos (frontend-only until
 * verified files are committed to images/events/<slug>/ and src/data/events.js).
 */
const localPreviewPhotosBySlug = Object.create(null);

let activeEventIndex = 0;
let activeSlideIndex = 0;
let lightboxSlideIndex = 0;
let lastFocusedBeforeLightbox = null;

export function getEventPhotoCount(ev) {
  const staticCount = ev.photos ? ev.photos.length : 0;
  const previewCount = localPreviewPhotosBySlug[ev.slug] ? localPreviewPhotosBySlug[ev.slug].length : 0;
  return staticCount + previewCount;
}

function getGalleryItemsForEvent(ev) {
  const verified = (ev.photos || []).map((p, idx) => ({
    kind: "image",
    src: p.src,
    alt: p.alt || `${ev.title} photo ${idx + 1}`,
    caption: p.caption || ev.title,
    aspect: p.aspect || (idx % 3 === 0 ? "16/10" : idx % 3 === 1 ? "4/5" : "4/3"),
    isLocalPreview: false
  }));

  const previews = (localPreviewPhotosBySlug[ev.slug] || []).map((p, idx) => ({
    kind: "image",
    src: p.src,
    alt: p.alt || `${ev.title} preview ${idx + 1}`,
    caption: `${p.caption || "Local preview"} (browser only — not saved to server)`,
    aspect: p.aspect || (idx % 3 === 0 ? "16/10" : idx % 3 === 1 ? "4/5" : "4/3"),
    isLocalPreview: true
  }));

  const combined = [...verified, ...previews];
  if (combined.length > 0) return combined;

  return (ev.galleryPlaceholders || []).map((slot, idx) => ({
    kind: "placeholder",
    label: slot.label,
    note: slot.note,
    aspect: slot.aspect || (idx % 3 === 0 ? "16/10" : idx % 3 === 1 ? "4/5" : "4/3")
  }));
}

function getAspectClass(aspect) {
  if (aspect === "4/5") return "aspect-[4/5]";
  if (aspect === "4/3") return "aspect-[4/3]";
  return "aspect-[16/10]";
}

function renderGalleryStage(ev) {
  const items = getGalleryItemsForEvent(ev);
  if (activeSlideIndex >= items.length) activeSlideIndex = 0;
  if (activeSlideIndex < 0) activeSlideIndex = items.length - 1;

  const current = items[activeSlideIndex];
  const stageEl = document.getElementById("event-gallery-stage");
  const counterEl = document.getElementById("event-gallery-counter");
  const thumbsEl = document.getElementById("event-gallery-thumbs");
  const captionEl = document.getElementById("event-gallery-caption");

  if (counterEl) {
    counterEl.textContent = `${String(activeSlideIndex + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
  }

  if (stageEl && current) {
    if (current.kind === "image") {
      stageEl.innerHTML = `
        <img
          src="${current.src}"
          alt="${current.alt}"
          class="gallery-slide-image w-full h-full object-cover cursor-zoom-in"
          onclick="openEventLightbox(${activeSlideIndex})"
        />
        <button
          type="button"
          onclick="openEventLightbox(${activeSlideIndex})"
          aria-label="Open full-screen photo view"
          class="absolute bottom-4 right-4 px-3.5 py-2 rounded-full bg-charcoal/85 hover:bg-burnt text-cream font-mono text-[10px] uppercase tracking-wider transition-colors shadow-lg"
        >
          Expand Lightbox ↗
        </button>
      `;
      if (captionEl) captionEl.textContent = current.caption;
    } else {
      stageEl.innerHTML = `
        <div class="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-creamDark via-cardWarm to-creamDark">
          <div class="w-16 h-16 rounded-2xl bg-cardWarm shadow-sm flex items-center justify-center text-ink/70 mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 15l-4.5-4.5a1.5 1.5 0 00-2.12 0L6 19" />
            </svg>
          </div>
          <span class="font-mono text-xs uppercase tracking-[0.22em] text-burnt font-bold">[ EVENT PHOTO PLACEHOLDER ]</span>
          <h4 class="font-serif text-2xl sm:text-3xl font-semibold text-ink mt-2">${current.label}</h4>
          <p class="text-xs sm:text-sm text-stone mt-2 max-w-md">${current.note}</p>
        </div>
      `;
      if (captionEl) captionEl.textContent = `${ev.title} — ${current.label} (Awaiting verified event photography)`;
    }

    if (typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.gsap.fromTo(
        stageEl,
        { opacity: 0.55, scale: 0.985 },
        { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out" }
      );
    }
  }

  if (thumbsEl) {
    thumbsEl.innerHTML = items
      .map((item, idx) => {
        const isCurrent = idx === activeSlideIndex;
        const aspectClass = getAspectClass(item.aspect);
        if (item.kind === "image") {
          return `
            <button
              type="button"
              onclick="selectEventGallerySlide(${idx})"
              ondblclick="openEventLightbox(${idx})"
              aria-label="View photo ${idx + 1}: ${item.caption}"
              class="gallery-thumb-card ${isCurrent ? "is-current" : ""} ${aspectClass} relative rounded-2xl overflow-hidden bg-creamDark text-left focus:outline-none"
            >
              <img src="${item.src}" alt="${item.alt}" loading="lazy" class="w-full h-full object-cover" />
              <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-charcoal/80 text-cream font-mono text-[9px] uppercase tracking-wider">
                ${item.isLocalPreview ? "Preview" : `Photo ${idx + 1}`}
              </span>
            </button>
          `;
        }
        return `
          <button
            type="button"
            onclick="selectEventGallerySlide(${idx})"
            aria-label="Inspect placeholder ${idx + 1}: ${item.label}"
            class="gallery-thumb-card ${isCurrent ? "is-current" : ""} ${aspectClass} relative rounded-2xl overflow-hidden bg-creamDark/90 border border-ink/10 p-4 flex flex-col items-center justify-center text-center focus:outline-none"
          >
            <span class="font-mono text-[9px] uppercase tracking-widest text-burnt font-bold">Frame ${idx + 1}</span>
            <span class="font-serif text-base font-semibold text-ink mt-1">${item.label}</span>
            <span class="font-mono text-[9px] text-stone mt-1">${item.aspect}</span>
          </button>
        `;
      })
      .join("");
  }
}

export function renderEventDetail(index) {
  const eventsList = getEventsList();
  const ev = eventsList[index];
  if (!ev) return;
  activeEventIndex = index;
  activeSlideIndex = 0;

  const metaEl = document.getElementById("detail-event-meta");
  const titleEl = document.getElementById("detail-event-title");
  const descEl = document.getElementById("detail-event-desc");
  const badgesEl = document.getElementById("detail-event-badges");
  const speakersWrap = document.getElementById("detail-event-speakers-wrap");
  const speakersList = document.getElementById("detail-event-speakers");
  const highlightsEl = document.getElementById("detail-event-highlights");
  const counterEl = document.getElementById("detail-event-nav-counter");
  const uploadInput = document.getElementById("event-local-upload-input");
  const uploadStatus = document.getElementById("event-local-upload-status");

  if (metaEl) metaEl.textContent = `${ev.category} · ${ev.date}`;
  if (titleEl) titleEl.textContent = ev.title;
  if (descEl) descEl.textContent = ev.desc;
  if (counterEl) counterEl.textContent = `${ev.num} / ${String(eventsList.length).padStart(2, "0")}`;
  if (uploadInput) uploadInput.value = "";
  if (uploadStatus) {
    const previewCount = (localPreviewPhotosBySlug[ev.slug] || []).length;
    uploadStatus.textContent = previewCount
      ? `${previewCount} local preview image(s) staged for ${ev.title} (browser session only).`
      : "No local preview images staged yet.";
  }

  if (badgesEl) {
    badgesEl.innerHTML = `
      <span class="px-3.5 py-1.5 rounded-full bg-charcoal text-cream font-mono text-[11px] uppercase tracking-wider font-bold">${ev.category}</span>
      <span class="px-3.5 py-1.5 rounded-full bg-creamDark font-mono text-[11px] uppercase tracking-wider text-ink/85">${ev.date}</span>
      ${ev.location ? `<span class="px-3.5 py-1.5 rounded-full bg-creamDark font-mono text-[11px] uppercase tracking-wider text-ink/85">📍 ${ev.location}</span>` : ""}
      <span class="px-3.5 py-1.5 rounded-full bg-creamDark font-mono text-[11px] uppercase tracking-wider text-stone">I.N.D.U.S RISE · DTC</span>
    `;
  }

  if (speakersWrap && speakersList) {
    if (ev.speakers && ev.speakers.length > 0) {
      speakersWrap.classList.remove("hidden");
      speakersList.innerHTML = ev.speakers
        .map(
          (sp) => `
          <li class="flex items-start gap-2.5 text-sm sm:text-base text-ink/90">
            <span class="text-burnt font-bold mt-0.5">✦</span>
            <span>${sp}</span>
          </li>
        `
        )
        .join("");
    } else {
      speakersWrap.classList.add("hidden");
      speakersList.innerHTML = "";
    }
  }

  if (highlightsEl) {
    highlightsEl.innerHTML = (ev.highlights || [])
      .map(
        (hl) => `
        <span class="px-3.5 py-1.5 rounded-xl bg-cardWarm border border-ink/10 font-mono text-[11px] uppercase tracking-wider text-ink/85">
          ${hl}
        </span>
      `
      )
      .join("");
  }

  renderGalleryStage(ev);
}

export function selectEventGallerySlide(slideIdx) {
  const ev = getEventsList()[activeEventIndex];
  if (!ev) return;
  activeSlideIndex = slideIdx;
  renderGalleryStage(ev);
}

export function stepEventGallerySlide(step) {
  const ev = getEventsList()[activeEventIndex];
  if (!ev) return;
  const items = getGalleryItemsForEvent(ev);
  activeSlideIndex = (activeSlideIndex + step + items.length) % items.length;
  renderGalleryStage(ev);
}

export function navigateEventDetail(step) {
  const list = getEventsList();
  if (!list.length) return;
  const nextIdx = (activeEventIndex + step + list.length) % list.length;
  openEventDetail(nextIdx);
}

export function handleLocalEventPhotoUpload(event) {
  const files = Array.from(event.target.files || []);
  const ev = getEventsList()[activeEventIndex];
  if (!ev || !files.length) return;

  if (!localPreviewPhotosBySlug[ev.slug]) {
    localPreviewPhotosBySlug[ev.slug] = [];
  }

  const aspectCycle = ["16/10", "4/5", "4/3"];
  files.forEach((file) => {
    if (!file.type.startsWith("image/")) return;
    const objectUrl = URL.createObjectURL(file);
    const idx = localPreviewPhotosBySlug[ev.slug].length;
    localPreviewPhotosBySlug[ev.slug].push({
      src: objectUrl,
      alt: `${ev.title} — ${file.name}`,
      caption: file.name,
      aspect: aspectCycle[idx % aspectCycle.length]
    });
  });

  activeSlideIndex = 0;
  renderGalleryStage(ev);

  const statusEl = document.getElementById("event-local-upload-status");
  if (statusEl) {
    statusEl.textContent = `${localPreviewPhotosBySlug[ev.slug].length} local preview image(s) staged for ${ev.title} (browser session only — not saved to backend).`;
  }
}

export function clearLocalEventPhotoPreviews() {
  const ev = getEventsList()[activeEventIndex];
  if (!ev) return;
  (localPreviewPhotosBySlug[ev.slug] || []).forEach((item) => {
    try {
      URL.revokeObjectURL(item.src);
    } catch (e) {}
  });
  localPreviewPhotosBySlug[ev.slug] = [];
  activeSlideIndex = 0;
  renderGalleryStage(ev);

  const statusEl = document.getElementById("event-local-upload-status");
  if (statusEl) {
    statusEl.textContent = "Cleared local preview images for this event.";
  }
}

export function openEventLightbox(slideIdx = activeSlideIndex) {
  const ev = getEventsList()[activeEventIndex];
  if (!ev) return;
  const items = getGalleryItemsForEvent(ev).filter((it) => it.kind === "image");
  if (!items.length) return;

  lightboxSlideIndex = Math.min(Math.max(0, slideIdx), items.length - 1);
  lastFocusedBeforeLightbox = document.activeElement;

  const lightbox = document.getElementById("event-lightbox");
  if (!lightbox) return;
  updateLightboxContent(ev, items);
  lightbox.classList.remove("hidden");
  lightbox.classList.add("flex");

  const closeBtn = document.getElementById("event-lightbox-close");
  if (closeBtn) closeBtn.focus();
}

function updateLightboxContent(ev, items) {
  const current = items[lightboxSlideIndex];
  if (!current) return;
  const imgEl = document.getElementById("event-lightbox-img");
  const capEl = document.getElementById("event-lightbox-caption");
  const cntEl = document.getElementById("event-lightbox-counter");
  if (imgEl) {
    imgEl.src = current.src;
    imgEl.alt = current.alt;
  }
  if (capEl) capEl.textContent = `${ev.title} — ${current.caption}`;
  if (cntEl) cntEl.textContent = `${String(lightboxSlideIndex + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
}

export function stepEventLightbox(step) {
  const ev = getEventsList()[activeEventIndex];
  if (!ev) return;
  const items = getGalleryItemsForEvent(ev).filter((it) => it.kind === "image");
  if (!items.length) return;
  lightboxSlideIndex = (lightboxSlideIndex + step + items.length) % items.length;
  updateLightboxContent(ev, items);
}

export function closeEventLightbox() {
  const lightbox = document.getElementById("event-lightbox");
  if (!lightbox || lightbox.classList.contains("hidden")) return;
  lightbox.classList.add("hidden");
  lightbox.classList.remove("flex");
  if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === "function") {
    lastFocusedBeforeLightbox.focus();
  }
}

export function initEventGalleryInteractions() {
  const stage = document.getElementById("event-gallery-stage");
  const lightbox = document.getElementById("event-lightbox");

  const attachSwipe = (el, onPrev, onNext) => {
    if (!el || el.dataset.swipeBound) return;
    el.dataset.swipeBound = "true";
    let startX = 0;
    let startY = 0;

    el.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches || !e.touches.length) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      },
      { passive: true }
    );

    el.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) onNext();
          else onPrev();
        }
      },
      { passive: true }
    );
  };

  attachSwipe(
    stage,
    () => stepEventGallerySlide(-1),
    () => stepEventGallerySlide(1)
  );
  attachSwipe(
    lightbox,
    () => stepEventLightbox(-1),
    () => stepEventLightbox(1)
  );

  document.addEventListener("keydown", (e) => {
    const lbOpen = lightbox && !lightbox.classList.contains("hidden");
    if (lbOpen) {
      if (e.key === "Escape") closeEventLightbox();
      else if (e.key === "ArrowLeft") stepEventLightbox(-1);
      else if (e.key === "ArrowRight") stepEventLightbox(1);
    }
  });
}
