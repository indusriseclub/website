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

import {
  submitMembershipApplication,
  submitContactSubmission
} from "./utils/api.js";
import {
  hydrateEventsFromApi,
  hydrateTeamFromApi
} from "./utils/store.js";

function setFeedbackBanner(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden", "text-burnt", "text-emerald-400", "text-red-400");
  el.classList.add(isError ? "text-red-400" : "text-emerald-400");
}

function setPortalFormMode(mode) {
  const memPanel = document.getElementById("portal-panel-membership");
  const conPanel = document.getElementById("portal-panel-contact");
  const memBtn = document.getElementById("tab-btn-membership");
  const conBtn = document.getElementById("tab-btn-contact");
  if (!memPanel || !conPanel) return;

  const isContact = mode === "contact";
  memPanel.classList.toggle("hidden", isContact);
  conPanel.classList.toggle("hidden", !isContact);

  if (memBtn) {
    memBtn.setAttribute("aria-selected", String(!isContact));
    memBtn.classList.toggle("bg-burnt", !isContact);
    memBtn.classList.toggle("text-cream", !isContact);
    memBtn.classList.toggle("text-cream/75", isContact);
  }
  if (conBtn) {
    conBtn.setAttribute("aria-selected", String(isContact));
    conBtn.classList.toggle("bg-burnt", isContact);
    conBtn.classList.toggle("text-cream", isContact);
    conBtn.classList.toggle("text-cream/75", !isContact);
  }
}

async function handleInterestSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.submitting === "true") return;

  const feedback = document.getElementById("home-join-feedback");
  const submitBtn = document.getElementById("membership-submit-btn");
  const originalText = submitBtn ? submitBtn.textContent : "";

  const fullName = (document.getElementById("join-full-name")?.value || "").trim();
  const email = (document.getElementById("join-email")?.value || "").trim().toLowerCase();
  const branchYear = (document.getElementById("join-branch-year")?.value || "").trim() || null;
  const interestArea = (document.getElementById("join-interest")?.value || "").trim() || null;
  const message = (document.getElementById("join-message")?.value || "").trim() || null;

  if (fullName.length < 2) {
    setFeedbackBanner(feedback, "⚠ Please enter your full name (at least 2 characters).", true);
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFeedbackBanner(feedback, "⚠ Please enter a valid email address.", true);
    return;
  }

  form.dataset.submitting = "true";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting Application...";
  }
  if (feedback) feedback.classList.add("hidden");

  try {
    const res = await submitMembershipApplication({
      full_name: fullName,
      email,
      branch_year: branchYear,
      interest_area: interestArea,
      message
    });
    setFeedbackBanner(
      feedback,
      `✓ Application #${res.id} saved for ${res.full_name} (Status: ${res.status}).`,
      false
    );
    form.reset();
  } catch (err) {
    setFeedbackBanner(feedback, `⚠ ${err.message}`, true);
  } finally {
    delete form.dataset.submitting;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }
}

async function handleContactSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.submitting === "true") return;

  const feedback = document.getElementById("contact-form-feedback");
  const submitBtn = document.getElementById("contact-submit-btn");
  const originalText = submitBtn ? submitBtn.textContent : "";

  const submissionType = document.getElementById("contact-type")?.value || "General Enquiry";
  const fullName = (document.getElementById("contact-full-name")?.value || "").trim();
  const email = (document.getElementById("contact-email")?.value || "").trim();
  const phone = (document.getElementById("contact-phone")?.value || "").trim() || null;
  const subject = (document.getElementById("contact-subject")?.value || "").trim() || null;
  const message = (document.getElementById("contact-message")?.value || "").trim();

  if (fullName.length < 2 || message.length < 5) {
    setFeedbackBanner(
      feedback,
      "⚠ Please enter your name and a message of at least 5 characters.",
      true
    );
    return;
  }

  form.dataset.submitting = "true";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending Message...";
  }
  if (feedback) feedback.classList.add("hidden");

  try {
    const res = await submitContactSubmission({
      submission_type: submissionType,
      full_name: fullName,
      email,
      phone,
      subject,
      message
    });
    setFeedbackBanner(
      feedback,
      `✓ ${res.submission_type} #${res.id} received (${res.status}). Thank you, ${res.full_name}.`,
      false
    );
    form.reset();
  } catch (err) {
    setFeedbackBanner(feedback, `⚠ ${err.message}`, true);
  } finally {
    delete form.dataset.submitting;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }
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
  setPortalFormMode,
  handleInterestSubmit,
  handleContactSubmit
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

  Promise.all([hydrateEventsFromApi(), hydrateTeamFromApi()]).then(() => {
    renderEvents();
    renderTeam();
    initTiltCards();
    if (window.location.hash && window.location.hash.startsWith("#events/")) {
      const slug = window.location.hash.slice("#events/".length);
      openEventDetail(slug, { updateHistory: false, instant: true });
    }
  });
}

if (document.readyState === "complete" || document.readyState === "interactive") {
  setTimeout(bootstrapApp, 20);
} else {
  window.addEventListener("DOMContentLoaded", bootstrapApp);
  window.addEventListener("load", bootstrapApp);
}
