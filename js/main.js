import { initScrollAnimations } from "./animations.js";
import {
  dismissPreloaderNow,
  initInteractiveMicroDetails,
  runPreloaderSequence
} from "./micro-interactions.js";
import {
  activateFocusPillar,
  closeEventModal,
  closeTeamModal,
  filterEventsArchive,
  handleInterestSubmit,
  handlePortraitError,
  navigateEventModal,
  navigateTeamModal,
  openEventModal,
  openTeamModal,
  renderEvents,
  renderFocusAreas,
  renderTeam,
  scrollEventsTrack,
  selectMissionPillar,
  selectMissionStageWord,
  selectTeamMember,
  setAboutLens,
  setFocusSubView,
  stepFocusPillar,
  stepMissionPillar
} from "./renderers.js";
import { scrollToSection, switchView, toggleMobileMenu } from "./router.js";
import { initThreeScenes } from "./scenes-3d.js";

function wireEventDelegation() {
  document.addEventListener("click", (e) => {
    // Allow direct tel/mailto/LinkedIn links inside cards without opening modals
    if (e.target.closest("a[href]")) return;

    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;

    const action = actionEl.dataset.action;

    switch (action) {
      case "dismiss-preloader":
        dismissPreloaderNow();
        break;
      case "switch-view":
        switchView(actionEl.dataset.view);
        if (actionEl.dataset.closeMobile === "true") toggleMobileMenu();
        break;
      case "scroll-section":
        scrollToSection(actionEl.dataset.section);
        if (actionEl.dataset.closeMobile === "true") toggleMobileMenu();
        break;
      case "toggle-mobile-menu":
        toggleMobileMenu();
        break;
      case "about-lens":
        setAboutLens(Number(actionEl.dataset.aboutTab));
        break;
      case "focus-sub":
        setFocusSubView(actionEl.dataset.focusSub);
        break;
      case "focus-step":
        stepFocusPillar(Number(actionEl.dataset.step));
        break;
      case "focus-pillar":
        activateFocusPillar(Number(actionEl.dataset.pillarIdx));
        break;
      case "mission-step":
        stepMissionPillar(Number(actionEl.dataset.step));
        break;
      case "mission-pillar":
        selectMissionPillar(Number(actionEl.dataset.pillarIdx));
        break;
      case "mission-word":
        selectMissionStageWord(Number(actionEl.dataset.stageIdx));
        break;
      case "scroll-events":
        scrollEventsTrack(Number(actionEl.dataset.dir));
        break;
      case "filter-events":
        filterEventsArchive(actionEl.dataset.evFilter);
        break;
      case "open-event":
        openEventModal(Number(actionEl.dataset.eventIdx));
        break;
      case "close-event-modal":
        if (actionEl.id === "event-modal" && e.target !== actionEl) return;
        closeEventModal();
        break;
      case "nav-event-modal":
        navigateEventModal(Number(actionEl.dataset.step));
        break;
      case "open-team-modal":
        if (e.target.closest("[data-stop-card='true']") && actionEl.dataset.stopCard !== "true" && !e.target.closest("button[data-action='open-team-modal']")) {
          return;
        }
        openTeamModal(Number(actionEl.dataset.teamIdx));
        break;
      case "close-team-modal":
        if (actionEl.id === "team-member-modal" && e.target !== actionEl) return;
        closeTeamModal();
        break;
      case "nav-team-modal":
        navigateTeamModal(Number(actionEl.dataset.step));
        break;
      default:
        break;
    }
  });

  document.addEventListener("mouseover", (e) => {
    const hoverEl = e.target.closest("[data-hover-action]");
    if (!hoverEl) return;
    if (e.relatedTarget && hoverEl.contains(e.relatedTarget)) return;

    const hoverAction = hoverEl.dataset.hoverAction;
    if (hoverAction === "focus-pillar") {
      activateFocusPillar(Number(hoverEl.dataset.pillarIdx));
    } else if (hoverAction === "mission-pillar") {
      selectMissionPillar(Number(hoverEl.dataset.pillarIdx));
    } else if (hoverAction === "select-team") {
      selectTeamMember(Number(hoverEl.dataset.teamIdx));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeEventModal();
      closeTeamModal();
      return;
    }

    if (e.key === "Enter" || e.key === " ") {
      const eventCard = e.target.closest("[data-action='open-event']");
      if (eventCard) {
        e.preventDefault();
        openEventModal(Number(eventCard.dataset.eventIdx));
      }
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target && e.target.matches("[data-action='interest-submit']")) {
      handleInterestSubmit(e);
    }
  });

  // Portrait <img> errors do not bubble; listen in capture phase
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img && img.tagName === "IMG" && img.dataset.portraitFallback) {
        handlePortraitError(img, img.dataset.portraitFallback, img.dataset.portraitIdx);
      }
    },
    true
  );
}

let appBootstrapped = false;

function bootstrapApp() {
  if (appBootstrapped) return;
  appBootstrapped = true;

  wireEventDelegation();
  renderFocusAreas();
  renderEvents();
  renderTeam();
  initThreeScenes();
  initScrollAnimations();
  initInteractiveMicroDetails();
  runPreloaderSequence();
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", bootstrapApp, { once: true });
} else {
  bootstrapApp();
}
