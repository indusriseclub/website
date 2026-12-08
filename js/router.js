import { viewLabels } from "./data.js";
import { refreshDocHeight } from "./micro-interactions.js";
import { getThreeLoopControllers } from "./scenes-3d.js";

export function performViewSwap(viewName) {
  // Ensure mobile menu drawer & transition curtain never remain stuck open
  const drawer = document.getElementById("mobile-menu-drawer");
  const openIcon = document.getElementById("menu-icon-open");
  const closeIcon = document.getElementById("menu-icon-close");
  if (drawer && !drawer.classList.contains("hidden")) {
    drawer.classList.add("hidden");
    if (openIcon) openIcon.classList.remove("hidden");
    if (closeIcon) closeIcon.classList.add("hidden");
  }

  document.querySelectorAll(".page-view").forEach((el) => {
    el.classList.add("hidden");
    el.style.opacity = "1";
    el.style.visibility = "visible";
  });

  const target = document.getElementById(`view-${viewName}`);
  if (target) {
    target.classList.remove("hidden");
    target.style.opacity = "1";
    target.style.visibility = "visible";
    target.style.transform = "none";
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  document.querySelectorAll(".nav-link").forEach((btn) => {
    const indicator = btn.querySelector(".nav-indicator");
    if (btn.dataset.nav === viewName) {
      btn.classList.add("text-burnt");
      if (indicator) indicator.classList.remove("scale-x-0");
    } else {
      btn.classList.remove("text-burnt");
      if (indicator) indicator.classList.add("scale-x-0");
    }
  });

  const navbar = document.getElementById("main-navbar");
  if (navbar) {
    if (viewName === "about" || viewName === "events") {
      navbar.classList.remove("bg-[#121211]/90", "text-cream", "border-cream/10");
      navbar.classList.add("bg-[#F4F0E8]/[0.92]", "text-ink", "border-ink/10");
    } else {
      navbar.classList.add("bg-[#121211]/90", "text-cream", "border-cream/10");
      navbar.classList.remove("bg-[#F4F0E8]/[0.92]", "text-ink", "border-ink/10");
    }
  }

  getThreeLoopControllers().forEach((ctrl) => {
    if (viewName === "home") ctrl.start();
    else ctrl.stop();
  });

  refreshDocHeight();
  if (viewName === "home" && window.ScrollTrigger) {
    setTimeout(() => window.ScrollTrigger.refresh(), 100);
  }

  if (viewName === "events") {
    const archiveCards = document.querySelectorAll("#full-events-grid .event-wave-card");
    if (archiveCards.length && typeof window.gsap !== "undefined") {
      window.gsap.fromTo(
        archiveCards,
        { y: 26, scale: 0.93, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.52, stagger: 0.06, ease: "back.out(1.4)", clearProps: "transform" }
      );
    }
  }
}

export function switchView(viewName) {
  if (viewName === "join") {
    const homeView = document.getElementById("view-home");
    if (homeView && homeView.classList.contains("hidden")) {
      performViewSwap("home");
      setTimeout(() => scrollToSection("join-section"), 120);
    } else {
      scrollToSection("join-section");
    }
    return;
  }

  const curtain = document.getElementById("page-transition-curtain");
  const label = document.getElementById("page-transition-label");
  if (label) label.textContent = viewLabels[viewName] || "I.N.D.U.S RISE";

  if (curtain && typeof window.gsap !== "undefined") {
    window.gsap.killTweensOf(curtain);
    window.gsap.to(curtain, {
      opacity: 1,
      duration: 0.22,
      ease: "power2.out",
      onComplete: () => {
        performViewSwap(viewName);
        window.gsap.to(curtain, {
          opacity: 0,
          duration: 0.32,
          delay: 0.06,
          ease: "power2.inOut"
        });
      }
    });
  } else {
    performViewSwap(viewName);
  }
}

export function scrollToSection(sectionId) {
  const homeView = document.getElementById("view-home");
  if (homeView && homeView.classList.contains("hidden")) {
    performViewSwap("home");
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return;
  }
  const target = document.getElementById(sectionId);
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export function toggleMobileMenu() {
  const drawer = document.getElementById("mobile-menu-drawer");
  const openIcon = document.getElementById("menu-icon-open");
  const closeIcon = document.getElementById("menu-icon-close");
  if (!drawer) return;
  const isHidden = drawer.classList.contains("hidden");
  if (isHidden) {
    drawer.classList.remove("hidden");
    if (openIcon) openIcon.classList.add("hidden");
    if (closeIcon) closeIcon.classList.remove("hidden");
  } else {
    drawer.classList.add("hidden");
    if (openIcon) openIcon.classList.remove("hidden");
    if (closeIcon) closeIcon.classList.add("hidden");
  }
}
