import {
  aboutLenses,
  focusAreasData,
  missionPillarsData,
  missionStageCaptions
} from "../data/focusAreas.js";

let activeFocusIndex = 0;
let activeFocusSubView = "blueprint";
let activeMissionPillar = 0;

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

  canvas.innerHTML = `
    ${lens.svg}
    <span class="font-mono text-[11px] uppercase tracking-widest text-burnt font-bold">
      ${lens.badge}
    </span>
    <span class="text-xs text-stone mt-1.5 max-w-xs leading-relaxed">
      ${lens.caption}
    </span>
  `;
}

function renderFocusStageVisual() {
  const item = focusAreasData[activeFocusIndex];
  const graphicEl = document.getElementById("focus-stage-graphic");
  if (!item || !graphicEl) return;

  if (activeFocusSubView === "blueprint") {
    graphicEl.innerHTML = `<div class="transform transition-transform duration-500 hover:scale-105">${item.svg}</div>`;
  } else if (activeFocusSubView === "outcomes") {
    graphicEl.innerHTML = `
      <div class="w-full space-y-2.5 text-left">
        ${item.keyPoints
          .map(
            (pt, i) => `
          <div class="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-charcoal border border-cream/10">
            <span class="font-mono text-[11px] font-bold text-burnt">0${i + 1}</span>
            <span class="text-xs sm:text-sm text-cream/90 font-medium">${pt}</span>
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
        <p class="text-xs sm:text-sm text-cream/85 leading-relaxed">${item.synergyNote}</p>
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

export function stepFocusPillar(step) {
  const nextIdx = (activeFocusIndex + step + focusAreasData.length) % focusAreasData.length;
  activateFocusPillar(nextIdx);
}

export function renderFocusAreas() {
  const listEl = document.getElementById("focus-areas-list");
  if (!listEl) return;

  listEl.innerHTML = focusAreasData
    .map(
      (item, idx) => `
      <div
        onclick="activateFocusPillar(${idx})"
        onmouseenter="activateFocusPillar(${idx})"
        data-cursor="INSPECT"
        class="focus-row group cursor-pointer rounded-3xl border ${
          idx === 0 ? "border-burnt bg-charcoalSoft" : "border-cream/10 bg-charcoalSoft/40"
        } p-6 sm:p-8 transition-all duration-300"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div class="flex items-center gap-3">
            <span class="font-mono text-sm font-bold text-burnt">${item.num}</span>
            <span class="px-3 py-0.5 rounded-full bg-cream/5 border border-cream/10 font-mono text-[10px] uppercase tracking-widest text-cream/75">
              ${item.tag}
            </span>
          </div>
          <span class="font-mono text-xs text-cream/50 group-hover:text-burnt transition-colors">EXPLORE ↗</span>
        </div>

        <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-cream group-hover:text-burnt transition-colors mb-2">
          ${item.title}
        </h3>
        <p class="text-sm sm:text-base text-cream/75 leading-relaxed">
          ${item.desc}
        </p>
      </div>
    `
    )
    .join("");

  activateFocusPillar(0);
}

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
