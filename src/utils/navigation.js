import { getEventsList } from "./store.js";
import { getThreeLoopControllers } from "./threeScenes.js";

const VIEW_LABELS = {
  home: "I.N.D.U.S RISE Story",
  about: "About Delhi Technical Campus",
  events: "Events & Experiences",
  "event-detail": "Event Showcase",
  team: "The People Behind The Ideas",
  join: "Join The Community"
};

let currentView = "home";
let currentNavKey = "home";
let programmaticScrollTimer = null;
let isProgrammaticScroll = false;
let onOpenEventDetailCallback = null;

export function registerEventDetailHandler(cb) {
  onOpenEventDetailCallback = cb;
}

export function getCurrentView() {
  return currentView;
}

/**
 * Updates the active navigation state across desktop links, sliding underline indicator,
 * Join CTA button, and mobile drawer items. Ensures only one item is active at a time.
 */
export function setActiveNav(navKey) {
  currentNavKey = navKey || "home";
  const desktopNav = document.getElementById("desktop-nav");
  const slidingIndicator = document.getElementById("nav-sliding-indicator");
  const joinBtn = document.getElementById("nav-join-btn");

  let activeDesktopBtn = null;
  document.querySelectorAll("#desktop-nav .nav-link").forEach((btn) => {
    const isMatch = btn.dataset.nav === currentNavKey;
    btn.classList.toggle("is-active", isMatch);
    if (isMatch) {
      btn.setAttribute("aria-current", "page");
      activeDesktopBtn = btn;
    } else {
      btn.removeAttribute("aria-current");
    }
  });

  if (joinBtn) {
    const joinActive = currentNavKey === "join";
    joinBtn.classList.toggle("is-active", joinActive);
    if (joinActive) joinBtn.setAttribute("aria-current", "page");
    else joinBtn.removeAttribute("aria-current");
  }

  if (slidingIndicator && desktopNav) {
    if (activeDesktopBtn) {
      const navRect = desktopNav.getBoundingClientRect();
      const btnRect = activeDesktopBtn.getBoundingClientRect();
      const left = btnRect.left - navRect.left;
      slidingIndicator.style.width = `${btnRect.width}px`;
      slidingIndicator.style.transform = `translateX(${left}px)`;
      slidingIndicator.style.opacity = "1";
    } else {
      slidingIndicator.style.opacity = "0";
    }
  }

  document.querySelectorAll(".mobile-nav-link").forEach((btn) => {
    const isMatch = btn.dataset.nav === currentNavKey;
    btn.classList.toggle("is-active", isMatch);
    if (isMatch) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}

export function updateNavbarAppearance(theme) {
  const navbar = document.getElementById("main-navbar");
  if (!navbar) return;

  if (theme === "light") {
    navbar.classList.remove("bg-[#121211]/90", "text-cream", "border-cream/10");
    navbar.classList.add("bg-[#F4F0E8]/92", "text-ink", "border-ink/10");
  } else {
    navbar.classList.add("bg-[#121211]/90", "text-cream", "border-cream/10");
    navbar.classList.remove("bg-[#F4F0E8]/92", "text-ink", "border-ink/10");
  }
}

export function toggleMobileMenu(forceClose = false) {
  const drawer = document.getElementById("mobile-menu-drawer");
  const openIcon = document.getElementById("menu-icon-open");
  const closeIcon = document.getElementById("menu-icon-close");
  if (!drawer) return;

  const shouldClose = forceClose || !drawer.classList.contains("hidden");
  if (shouldClose) {
    drawer.classList.add("hidden");
    if (openIcon) openIcon.classList.remove("hidden");
    if (closeIcon) closeIcon.classList.add("hidden");
  } else {
    drawer.classList.remove("hidden");
    if (openIcon) openIcon.classList.add("hidden");
    if (closeIcon) closeIcon.classList.remove("hidden");
  }
}

function getSectionThemeAtViewport() {
  const homeView = document.getElementById("view-home");
  if (!homeView || homeView.classList.contains("hidden")) {
    return currentView === "about" || currentView === "events" || currentView === "event-detail"
      ? "light"
      : "dark";
  }

  const probeY = window.innerHeight * 0.36;
  const sections = homeView.querySelectorAll("section[data-theme]");
  let matchedTheme = "dark";
  sections.forEach((sec) => {
    const rect = sec.getBoundingClientRect();
    if (rect.top <= probeY && rect.bottom >= probeY) {
      matchedTheme = sec.getAttribute("data-theme") || "dark";
    }
  });
  return matchedTheme;
}

export function performViewSwap(viewName, { navKey = null, scrollTop = true } = {}) {
  toggleMobileMenu(true);
  currentView = viewName;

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
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  const resolvedNav =
    navKey ||
    (viewName === "event-detail" ? "events" : viewName);
  setActiveNav(resolvedNav);

  if (viewName === "about" || viewName === "events" || viewName === "event-detail") {
    updateNavbarAppearance("light");
  } else if (viewName === "team") {
    updateNavbarAppearance("dark");
  } else {
    updateNavbarAppearance(getSectionThemeAtViewport());
  }

  getThreeLoopControllers().forEach((ctrl) => {
    if (viewName === "home") ctrl.start();
    else ctrl.stop();
  });

  if (window.ScrollTrigger) {
    setTimeout(() => window.ScrollTrigger.refresh(), 100);
  }

  if (viewName === "events" && typeof window.gsap !== "undefined") {
    const archiveCards = document.querySelectorAll("#full-events-grid .event-wave-card");
    if (archiveCards.length) {
      window.gsap.fromTo(
        archiveCards,
        { y: 26, scale: 0.93, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.52, stagger: 0.06, ease: "back.out(1.4)", clearProps: "transform" }
      );
    }
  }
}

function pushHash(hash, replace = false) {
  const normalized = hash.startsWith("#") ? hash : `#${hash}`;
  if (window.location.hash === normalized) return;
  if (replace) {
    history.replaceState(null, "", normalized);
  } else {
    history.pushState(null, "", normalized);
  }
}

function lockScrollSpyBriefly() {
  isProgrammaticScroll = true;
  clearTimeout(programmaticScrollTimer);
  programmaticScrollTimer = setTimeout(() => {
    isProgrammaticScroll = false;
  }, 850);
}

export function switchView(viewName, options = {}) {
  const { updateHistory = true, instant = false, eventSlug = null, customLabel = null } = options;

  if (viewName === "join") {
    if (updateHistory) pushHash("#join");
    scrollToSection("join-section", { navKey: "join", updateHistory: false });
    return;
  }

  if (viewName === "event-detail" && eventSlug) {
    const evIdx = getEventsList().findIndex((e) => e.slug === eventSlug);
    if (evIdx === -1) {
      switchView("events", { updateHistory, instant });
      return;
    }
    if (updateHistory) pushHash(`#events/${eventSlug}`);
    if (onOpenEventDetailCallback) onOpenEventDetailCallback(evIdx);
  } else if (updateHistory) {
    pushHash(`#${viewName}`);
  }

  const curtain = document.getElementById("page-transition-curtain");
  const label = document.getElementById("page-transition-label");
  if (label) {
    label.textContent = customLabel || VIEW_LABELS[viewName] || "I.N.D.U.S RISE";
  }

  if (!instant && curtain && typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.gsap.killTweensOf(curtain);
    window.gsap.to(curtain, {
      opacity: 1,
      duration: 0.2,
      ease: "power2.out",
      onComplete: () => {
        performViewSwap(viewName);
        window.gsap.to(curtain, {
          opacity: 0,
          duration: 0.3,
          delay: 0.05,
          ease: "power2.inOut"
        });
      }
    });
  } else {
    performViewSwap(viewName);
  }
}

export function scrollToSection(sectionId, options = {}) {
  const { navKey = null, updateHistory = true, instant = false } = options;
  const resolvedNav =
    navKey ||
    (sectionId === "focus-section"
      ? "focus"
      : sectionId === "mission-section" || sectionId === "vision-section"
        ? "mission"
        : sectionId === "join-section"
          ? "join"
          : "home");

  if (updateHistory) {
    const hashMap = { focus: "#focus", mission: "#mission", join: "#join", home: "#home" };
    pushHash(hashMap[resolvedNav] || `#${sectionId}`);
  }

  lockScrollSpyBriefly();
  setActiveNav(resolvedNav);

  const scrollTarget = () => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: instant ? "instant" : "smooth", block: "start" });
      setTimeout(() => updateNavbarAppearance(getSectionThemeAtViewport()), instant ? 30 : 350);
    }
  };

  const homeView = document.getElementById("view-home");
  if (homeView && homeView.classList.contains("hidden")) {
    performViewSwap("home", { navKey: resolvedNav, scrollTop: false });
    setTimeout(scrollTarget, 80);
  } else {
    scrollTarget();
  }
}

export function openEventDetail(indexOrSlug, options = {}) {
  const { updateHistory = true, instant = false } = options;
  const list = getEventsList();
  const ev =
    typeof indexOrSlug === "number"
      ? list[indexOrSlug]
      : list.find((e) => e.slug === indexOrSlug);
  if (!ev) return;

  switchView("event-detail", {
    eventSlug: ev.slug,
    customLabel: ev.title,
    updateHistory,
    instant
  });
}

function applyRouteFromHash(rawHash, isInitial = false) {
  const clean = (rawHash || "").replace(/^#/, "").trim();
  if (!clean || clean === "home") {
    if (currentView !== "home" || !isInitial) {
      performViewSwap("home", { navKey: "home", scrollTop: !isInitial });
    } else {
      setActiveNav("home");
    }
    return false;
  }

  if (clean === "about" || clean === "events" || clean === "team") {
    performViewSwap(clean, { navKey: clean });
    return true;
  }

  if (clean.startsWith("events/")) {
    const slug = clean.slice("events/".length);
    const idx = getEventsList().findIndex((e) => e.slug === slug);
    if (idx !== -1) {
      if (onOpenEventDetailCallback) onOpenEventDetailCallback(idx);
      performViewSwap("event-detail", { navKey: "events" });
      return true;
    }
    performViewSwap("events", { navKey: "events" });
    return true;
  }

  const sectionHashMap = {
    focus: { id: "focus-section", nav: "focus" },
    "focus-section": { id: "focus-section", nav: "focus" },
    mission: { id: "mission-section", nav: "mission" },
    "mission-section": { id: "mission-section", nav: "mission" },
    vision: { id: "vision-section", nav: "mission" },
    "vision-section": { id: "vision-section", nav: "mission" },
    join: { id: "join-section", nav: "join" },
    "join-section": { id: "join-section", nav: "join" },
    "about-section": { id: "about-section", nav: "home" },
    "events-section": { id: "events-section", nav: "home" },
    "team-preview-section": { id: "team-preview-section", nav: "home" },
    "journey-section": { id: "journey-section", nav: "home" }
  };

  if (sectionHashMap[clean]) {
    const { id, nav } = sectionHashMap[clean];
    scrollToSection(id, { navKey: nav, updateHistory: false, instant: isInitial });
    return true;
  }

  performViewSwap("home", { navKey: "home" });
  return false;
}

export function initRouterAndScrollSpy() {
  const hasDeepRoute = applyRouteFromHash(window.location.hash, true);

  window.addEventListener("popstate", () => {
    applyRouteFromHash(window.location.hash, false);
  });

  window.addEventListener("hashchange", () => {
    applyRouteFromHash(window.location.hash, false);
  });

  // Keep sliding indicator synced on viewport resize
  window.addEventListener("resize", () => setActiveNav(currentNavKey));

  // Scroll-spy for Home sections
  const sectionNavMap = [
    { id: "hero", nav: "home" },
    { id: "about-section", nav: "home" },
    { id: "focus-section", nav: "focus" },
    { id: "mission-section", nav: "mission" },
    { id: "vision-section", nav: "mission" },
    { id: "events-section", nav: "home" },
    { id: "team-preview-section", nav: "home" },
    { id: "journey-section", nav: "home" },
    { id: "join-section", nav: "join" }
  ];

  const updateActiveOnScroll = () => {
    if (isProgrammaticScroll || currentView !== "home") return;
    const probeY = window.innerHeight * 0.35;
    let detectedNav = "home";
    for (const item of sectionNavMap) {
      const el = document.getElementById(item.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom >= probeY) {
        detectedNav = item.nav;
      }
    }
    if (detectedNav !== currentNavKey) {
      setActiveNav(detectedNav);
    }
    updateNavbarAppearance(getSectionThemeAtViewport());
  };

  window.addEventListener("scroll", updateActiveOnScroll, { passive: true });
  setTimeout(() => setActiveNav(currentNavKey), 60);

  return hasDeepRoute;
}
