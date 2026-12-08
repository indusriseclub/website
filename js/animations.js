import { activateFocusPillar } from "./renderers.js";
import { setHeroScrollBeatProgress, updateHeroBeatUI } from "./scenes-3d.js";

export function splitHeadlinesIntoWords() {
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

export function prepareMissionHighlightQuote() {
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
      const safeWord = w
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
      return `<span ${isAccent ? `data-action="mission-word" data-stage-idx="${accentIdx}"` : ""} class="mission-highlight-word opacity-30 ${isAccent ? "italic font-semibold cursor-pointer underline decoration-burnt/40 underline-offset-4" : ""}" data-accent="${isAccent ? "true" : "false"}" data-accent-key="${clean}">${safeWord}</span>`;
    })
    .join(" ");
}

export function applyNavbarTheme(theme, navbar) {
  if (!navbar) return;
  const homeView = document.getElementById("view-home");
  if (homeView && homeView.classList.contains("hidden")) return;

  if (theme === "light") {
    navbar.classList.remove("bg-[#121211]/90", "text-cream", "border-cream/10");
    navbar.classList.add("bg-[#F4F0E8]/[0.92]", "text-ink", "border-ink/10");
  } else {
    navbar.classList.add("bg-[#121211]/90", "text-cream", "border-cream/10");
    navbar.classList.remove("bg-[#F4F0E8]/[0.92]", "text-ink", "border-ink/10");
  }
}

export function initScrollAnimations() {
  splitHeadlinesIntoWords();
  prepareMissionHighlightQuote();

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
    document.querySelectorAll(".reveal-curtain-cover").forEach((cover) => {
      cover.style.display = "none";
    });
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const navbar = document.getElementById("main-navbar");

  // 1. Theme-Adaptive Sticky Navbar across Dark & Warm Cream Sections
  document.querySelectorAll("section[data-theme]").forEach((sec) => {
    const theme = sec.getAttribute("data-theme");
    ScrollTrigger.create({
      trigger: sec,
      start: "top 45%",
      end: "bottom 45%",
      onEnter: () => applyNavbarTheme(theme, navbar),
      onEnterBack: () => applyNavbarTheme(theme, navbar)
    });
  });

  if (prefersReducedMotion) return;

  // 2. Desktop Pinned 3-Beat 3D Hero Stage (IDEA -> INNOVATION -> IMPACT)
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

  // 3. Multi-Layer Hero Parallax Grid & Ambient Glow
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

  // 4. Giant Scrubbed Architectural Watermarks
  document.querySelectorAll(".scroll-watermark").forEach((wm) => {
    const speed = parseFloat(wm.dataset.speed || "-100");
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

  // 5. Masked Word-by-Word Headline Reveals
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

  // 6. Section Divider Lines Draw-In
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

  // 7. About Curtain Reveal & Split Echo Ghost Typography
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

  // 8. Parallax Floating Tag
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

  // 9. Scroll-Driven Narrative Fade-Ups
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

  // 10. Focus Areas Scroll-Linked Active Pillar Sync
  document.querySelectorAll(".focus-row").forEach((row, idx) => {
    ScrollTrigger.create({
      trigger: row,
      start: "top 55%",
      end: "bottom 45%",
      onEnter: () => activateFocusPillar(idx),
      onEnterBack: () => activateFocusPillar(idx)
    });
  });

  // 11. Mission Stacked Cards Entrance & Progressive Quote Word Highlight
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

  // 12. Journey 6-Stage Connecting Progress Line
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
