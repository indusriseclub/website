import { setHeroScrollBeatProgress, updateHeroBeatUI } from "./threeScenes.js";
import { activateFocusPillar } from "../components/focusRenderer.js";

function splitHeadlinesIntoWords() {
  document.querySelectorAll(".reveal-headline").forEach((heading) => {
    if (heading.dataset.wordsSplit) return;
    heading.dataset.wordsSplit = "true";

    const wrapNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = node.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            const mask = document.createElement("span");
            mask.className = "word-mask";
            const inner = document.createElement("span");
            inner.className = "word-inner";
            inner.textContent = part;
            mask.appendChild(inner);
            frag.appendChild(mask);
          }
        });
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.classList.contains("split-echo-ghost")) return;
        Array.from(node.childNodes).forEach(wrapNode);
      }
    };

    Array.from(heading.childNodes).forEach(wrapNode);
  });
}

function prepareMissionHighlightQuote() {
  const quoteEl = document.getElementById("mission-highlight-quote");
  if (!quoteEl || quoteEl.dataset.prepared) return;
  quoteEl.dataset.prepared = "true";
  const accentKeys = ["curiosity", "creativity", "innovation", "impact"];
  const words = quoteEl.textContent.trim().split(/\s+/);
  quoteEl.innerHTML = words
    .map((w) => {
      const clean = w.toLowerCase().replace(/[^a-z]/g, "");
      const accentIdx = accentKeys.indexOf(clean);
      const isAccent = accentIdx !== -1;
      return `<span ${isAccent ? `onclick="selectMissionStageWord(${accentIdx})"` : ""} class="mission-highlight-word opacity-30 ${isAccent ? "italic font-semibold cursor-pointer underline decoration-burnt/40 underline-offset-4" : ""}" data-accent="${isAccent ? "true" : "false"}" data-accent-key="${clean}">${w}</span>`;
    })
    .join(" ");
}

export function initScrollAnimations() {
  splitHeadlinesIntoWords();
  prepareMissionHighlightQuote();

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
  gsap.registerPlugin(ScrollTrigger);

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  // Desktop Pinned 3-Beat 3D Hero Stage (IDEA -> INNOVATION -> IMPACT)
  const heroEl = document.getElementById("hero");
  if (heroEl && window.innerWidth >= 1024) {
    ScrollTrigger.create({
      trigger: heroEl,
      start: "top top",
      end: "+=180%",
      pin: true,
      scrub: 0.65,
      onUpdate: (self) => {
        setHeroScrollBeatProgress(self.progress);
        updateHeroBeatUI(self.progress);
      }
    });
  }

  // Multi-Layer Hero Parallax Grid & Ambient Glow
  gsap.to("#hero-parallax-grid", {
    y: 80,
    scale: 1.07,
    ease: "none",
    scrollTrigger: {
      trigger: "#hero",
      start: "top top",
      end: "bottom top",
      scrub: true
    }
  });

  gsap.to("#hero-ambient-glow", {
    scale: 1.18,
    ease: "none",
    scrollTrigger: {
      trigger: "#hero",
      start: "top top",
      end: "bottom top",
      scrub: true
    }
  });

  // Giant Scrubbed Architectural Watermarks
  document.querySelectorAll(".scroll-watermark").forEach((wm) => {
    const speed = parseFloat(wm.dataset.speed || "-90");
    gsap.fromTo(
      wm,
      { x: 0 },
      {
        x: speed,
        ease: "none",
        scrollTrigger: {
          trigger: wm.parentElement,
          start: "top bottom",
          end: "bottom top",
          scrub: 0.8
        }
      }
    );
  });

  // Masked Word-by-Word Headline Reveals
  document.querySelectorAll(".reveal-headline").forEach((heading) => {
    const words = heading.querySelectorAll(".word-inner");
    if (!words.length) return;
    gsap.fromTo(
      words,
      { yPercent: 110, opacity: 0 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 0.72,
        stagger: 0.04,
        ease: "power3.out",
        scrollTrigger: {
          trigger: heading,
          start: "top 86%",
          once: true
        }
      }
    );
  });

  // Section Divider Lines Draw-In
  document.querySelectorAll(".scroll-draw-line").forEach((line) => {
    gsap.fromTo(
      line,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: {
          trigger: line,
          start: "top 90%",
          once: true
        }
      }
    );
  });

  // About Curtain Reveal & Split Echo Ghost Typography
  document.querySelectorAll(".reveal-curtain-cover").forEach((cover) => {
    gsap.to(cover, {
      scaleY: 0,
      duration: 0.85,
      ease: "power4.inOut",
      scrollTrigger: {
        trigger: cover.parentElement,
        start: "top 80%",
        once: true
      }
    });
  });

  const splitEcho = document.querySelector(".split-echo-ghost");
  if (splitEcho) {
    gsap.fromTo(
      splitEcho,
      { x: 0, y: 0, opacity: 0 },
      {
        x: 10,
        y: -8,
        opacity: 0.55,
        ease: "none",
        scrollTrigger: {
          trigger: "#about-section",
          start: "top 60%",
          end: "bottom 40%",
          scrub: 0.6
        }
      }
    );
  }

  // Parallax Floating Tag
  document.querySelectorAll(".parallax-float").forEach((el) => {
    const dist = parseFloat(el.dataset.float || "-28");
    gsap.to(el, {
      y: dist,
      ease: "none",
      scrollTrigger: {
        trigger: el.parentElement,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.7
      }
    });
  });

  // Scroll-Driven Narrative Fade-Ups
  document.querySelectorAll(".scroll-fade-up").forEach((el) => {
    gsap.fromTo(
      el,
      { y: 24, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true
        }
      }
    );
  });

  // Focus Areas Scroll-Linked Active Pillar Sync
  document.querySelectorAll(".focus-row").forEach((row, idx) => {
    ScrollTrigger.create({
      trigger: row,
      start: "top 55%",
      end: "bottom 45%",
      onEnter: () => activateFocusPillar(idx),
      onEnterBack: () => activateFocusPillar(idx)
    });
  });

  // Mission Stacked Cards Entrance & Progressive Quote Word Highlight
  gsap.fromTo(
    ".mission-stack-card",
    { y: 28, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.65,
      stagger: 0.08,
      ease: "power3.out",
      scrollTrigger: {
        trigger: "#mission-section",
        start: "top 72%",
        once: true
      }
    }
  );

  const highlightWords = document.querySelectorAll(".mission-highlight-word");
  if (highlightWords.length) {
    ScrollTrigger.create({
      trigger: "#mission-reading-banner",
      start: "top 82%",
      end: "bottom 52%",
      scrub: 0.4,
      onUpdate: (self) => {
        const activeCount = Math.floor(self.progress * (highlightWords.length + 1));
        highlightWords.forEach((wordEl, idx) => {
          if (idx < activeCount) {
            wordEl.style.opacity = "1";
            if (wordEl.dataset.accent === "true") {
              wordEl.style.color = "#D9541E";
            }
          } else {
            wordEl.style.opacity = "0.3";
            wordEl.style.color = "";
          }
        });
      }
    });
  }

  // Journey 6-Stage Connecting Progress Line
  const journeyLine = document.getElementById("journey-progress-line");
  if (journeyLine) {
    gsap.to(journeyLine, {
      width: "100%",
      ease: "none",
      scrollTrigger: {
        trigger: "#journey-section",
        start: "top 72%",
        end: "bottom 65%",
        scrub: 0.5
      }
    });
  }
}

let preloaderDismissed = false;

export function dismissPreloaderNow(immediate = false) {
  if (preloaderDismissed) return;
  preloaderDismissed = true;
  const preloader = document.getElementById("preloader");
  if (!preloader) return;

  if (!immediate && typeof window.gsap !== "undefined") {
    window.gsap.to(preloader, {
      yPercent: -100,
      duration: 0.85,
      ease: "power4.inOut",
      onComplete: () => {
        preloader.style.display = "none";
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }
    });
  } else {
    preloader.style.display = "none";
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }
}

export function runPreloaderSequence(skipForDeepLink = false) {
  const preloader = document.getElementById("preloader");
  if (!preloader) return;
  if (skipForDeepLink || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dismissPreloaderNow(true);
    return;
  }

  if (typeof window.gsap !== "undefined") {
    const tl = window.gsap.timeline();
    tl.to("#preloader-sub", { y: 0, opacity: 1, duration: 0.55, ease: "power3.out" })
      .to("#preloader-title", { y: 0, opacity: 1, duration: 0.65, ease: "power3.out" }, "-=0.3")
      .to("#preloader-desc", { opacity: 1, duration: 0.5, ease: "power2.out" }, "-=0.35")
      .to("#preloader-bar", { width: "100%", duration: 1.15, ease: "power2.inOut" }, "-=0.25")
      .to("#preloader-enter-btn", { opacity: 1, duration: 0.4, ease: "power2.out" }, "-=0.55");
  } else {
    const bar = document.getElementById("preloader-bar");
    if (bar) bar.style.width = "100%";
  }

  setTimeout(() => dismissPreloaderNow(false), 3200);
}

export function initTiltCards(root = document) {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  root.querySelectorAll(".tilt-card").forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = "true";
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-4px)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  });
}

export function initInteractiveMicroDetails() {
  const progressBar = document.getElementById("scroll-progress-bar");
  const navbar = document.getElementById("main-navbar");
  const compassNeedle = document.getElementById("compass-dial-needle");
  const marqueeTrack = document.getElementById("scroll-marquee-track");
  let lastScrollY = window.scrollY;

  window.addEventListener(
    "scroll",
    () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;

      if (progressBar) progressBar.style.width = `${pct}%`;

      if (navbar) {
        if (scrollTop > 70) {
          navbar.classList.add("nav-condensed", "has-scroll-shadow");
        } else {
          navbar.classList.remove("nav-condensed", "has-scroll-shadow");
        }
      }

      if (compassNeedle) {
        compassNeedle.style.transform = `rotate(${scrollTop * 0.25}deg)`;
      }

      if (marqueeTrack) {
        if (scrollTop < lastScrollY) {
          marqueeTrack.classList.add("reverse-dir");
        } else if (scrollTop > lastScrollY) {
          marqueeTrack.classList.remove("reverse-dir");
        }
      }
      lastScrollY = scrollTop;
    },
    { passive: true }
  );

  // Horizontal Events Track Drag-to-Scroll
  const eventsWrapper = document.getElementById("events-horizontal-wrapper");
  if (eventsWrapper) {
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    eventsWrapper.addEventListener("mousedown", (e) => {
      isDown = true;
      startX = e.pageX - eventsWrapper.offsetLeft;
      scrollLeft = eventsWrapper.scrollLeft;
    });
    eventsWrapper.addEventListener("mouseleave", () => {
      isDown = false;
    });
    eventsWrapper.addEventListener("mouseup", () => {
      isDown = false;
    });
    eventsWrapper.addEventListener("mousemove", (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - eventsWrapper.offsetLeft;
      const walk = (x - startX) * 1.4;
      eventsWrapper.scrollLeft = scrollLeft - walk;
    });
  }

  // Custom Desktop Cursor & Magnetic Buttons
  if (window.matchMedia("(pointer: fine)").matches) {
    const ring = document.getElementById("cursor-ring");
    const dot = document.getElementById("cursor-dot");
    if (ring && dot) {
      window.addEventListener(
        "mousemove",
        (e) => {
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
          ring.style.left = `${e.clientX}px`;
          ring.style.top = `${e.clientY}px`;

          const interactiveTarget = e.target.closest("[data-cursor]");
          if (interactiveTarget) {
            ring.classList.add("active");
            ring.textContent = interactiveTarget.dataset.cursor || "";
          } else {
            ring.classList.remove("active");
            ring.textContent = "";
          }
        },
        { passive: true }
      );
    }

    document.querySelectorAll(".magnetic-btn").forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        const rect = btn.getBoundingClientRect();
        const relX = e.clientX - rect.left - rect.width / 2;
        const relY = e.clientY - rect.top - rect.height / 2;
        btn.style.transform = `translate(${relX * 0.16}px, ${relY * 0.16}px)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
      });
    });
  }

  initTiltCards();
}
