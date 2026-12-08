import {
  setAboutLens,
  renderFocusAreas,
  setFocusSubView,
  stepFocusPillar,
  activateFocusPillar,
  selectMissionPillar,
  stepMissionPillar,
  selectMissionStageWord
} from "./components/focusRenderer.js";
import {
  renderEvents,
  filterEventsArchive,
  scrollEventsTrack
} from "./components/eventRenderer.js";
import {
  renderEventDetail,
  selectEventGallerySlide,
  stepEventGallerySlide,
  navigateEventDetail,
  handleLocalEventPhotoUpload,
  clearLocalEventPhotoPreviews,
  openEventLightbox,
  stepEventLightbox,
  closeEventLightbox,
  initEventGalleryInteractions
} from "./components/eventDetail.js";
import {
  renderTeam,
  selectTeamMember,
  openTeamModal,
  closeTeamModal,
  navigateTeamModal,
  toggleTeamAccordion
} from "./components/teamRenderer.js";
import {
  switchView,
  scrollToSection,
  toggleMobileMenu,
  openEventDetail,
  registerEventDetailHandler,
  initRouterAndScrollSpy
} from "./utils/navigation.js";
import { initThreeScenes } from "./utils/threeScenes.js";
import {
  initScrollAnimations,
  initInteractiveMicroDetails,
  initTiltCards,
  runPreloaderSequence,
  dismissPreloaderNow
} from "./utils/animations.js";

function handleInterestSubmit(event) {
  event.preventDefault();
  const feedback = document.getElementById("home-join-feedback");
  if (feedback) {
    feedback.textContent = "✓ Interest recorded for Delhi Technical Campus cohort intake.";
    feedback.classList.remove("hidden");
  }
  event.target.reset();
}

// Expose handlers cleanly for semantic HTML controls
Object.assign(window, {
  switchView,
  scrollToSection,
  toggleMobileMenu,
  openEventDetail,
  setAboutLens,
  setFocusSubView,
  stepFocusPillar,
  activateFocusPillar,
  selectMissionPillar,
  stepMissionPillar,
  selectMissionStageWord,
  filterEventsArchive,
  scrollEventsTrack,
  selectEventGallerySlide,
  stepEventGallerySlide,
  navigateEventDetail,
  handleLocalEventPhotoUpload,
  clearLocalEventPhotoPreviews,
  openEventLightbox,
  stepEventLightbox,
  closeEventLightbox,
  selectTeamMember,
  openTeamModal,
  closeTeamModal,
  navigateTeamModal,
  toggleTeamAccordion,
  dismissPreloaderNow,
  handleInterestSubmit
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeTeamModal();
    closeEventLightbox();
  }
});

let appBootstrapped = false;

function bootstrapApp() {
  if (appBootstrapped) return;
  appBootstrapped = true;

  registerEventDetailHandler(renderEventDetail);
  renderFocusAreas();
  renderEvents();
  renderTeam();
  initEventGalleryInteractions();
  initThreeScenes();
  initScrollAnimations();
  initInteractiveMicroDetails();
  initTiltCards();

  const hasDeepRoute = initRouterAndScrollSpy();
  runPreloaderSequence(hasDeepRoute);
}

if (document.readyState === "complete" || document.readyState === "interactive") {
  setTimeout(bootstrapApp, 20);
} else {
  window.addEventListener("DOMContentLoaded", bootstrapApp);
  window.addEventListener("load", bootstrapApp);
}
