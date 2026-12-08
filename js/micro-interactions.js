let preloaderDismissed = false;
let cachedDocHeight = 0;

export function refreshDocHeight() {
  cachedDocHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

export function dismissPreloaderNow() {
  if (preloaderDismissed) return;
  preloaderDismissed = true;
  const preloader = document.getElementById("preloader");
  if (!preloader) return;

  if (typeof window.gsap !== "undefined") {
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
  }
}

export function runPreloaderSequence() {
  const preloader = document.getElementById("preloader");
  if (!preloader) return;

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

  // Failsafe auto-reveal after 3.2s so visitors are never blocked
  setTimeout(dismissPreloaderNow, 3200);
}

export function initInteractiveMicroDetails() {
  const progressBar = document.getElementById("scroll-progress-bar");
  const navbar = document.getElementById("main-navbar");
  const compassNeedle = document.getElementById("compass-dial-needle");
  const marqueeTrack = document.getElementById("scroll-marquee-track");
  let lastScrollY = window.scrollY;
  let scrollRaf = null;

  refreshDocHeight();
  window.addEventListener("resize", refreshDocHeight, { passive: true });

  const applyScrollMicroDetails = () => {
    scrollRaf = null;
    const scrollTop = window.scrollY;
    const pct = cachedDocHeight > 0 ? Math.min(1, Math.max(0, scrollTop / cachedDocHeight)) : 0;

    if (progressBar) progressBar.style.transform = `scaleX(${pct})`;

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
  };

  window.addEventListener(
    "scroll",
    () => {
      if (scrollRaf === null) {
        scrollRaf = requestAnimationFrame(applyScrollMicroDetails);
      }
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
      let cursorRaf = null;
      let latestX = 0;
      let latestY = 0;
      let latestTarget = null;

      const updateCursor = () => {
        cursorRaf = null;
        const posTransform = `translate3d(${latestX}px, ${latestY}px, 0) translate(-50%, -50%)`;
        dot.style.transform = posTransform;
        ring.style.transform = posTransform;

        const interactiveTarget =
          latestTarget && typeof latestTarget.closest === "function"
            ? latestTarget.closest("[data-cursor]")
            : null;
        if (interactiveTarget) {
          ring.classList.add("active");
          ring.textContent = interactiveTarget.dataset.cursor || "";
        } else {
          ring.classList.remove("active");
          ring.textContent = "";
        }
      };

      window.addEventListener(
        "mousemove",
        (e) => {
          latestX = e.clientX;
          latestY = e.clientY;
          latestTarget = e.target;
          if (cursorRaf === null) {
            cursorRaf = requestAnimationFrame(updateCursor);
          }
        },
        { passive: true }
      );
    }

    document.querySelectorAll(".magnetic-btn").forEach((btn) => {
      let btnRaf = null;
      let btnClientX = 0;
      let btnClientY = 0;

      btn.addEventListener("mousemove", (e) => {
        btnClientX = e.clientX;
        btnClientY = e.clientY;
        if (btnRaf !== null) return;
        btnRaf = requestAnimationFrame(() => {
          btnRaf = null;
          const rect = btn.getBoundingClientRect();
          const relX = btnClientX - rect.left - rect.width / 2;
          const relY = btnClientY - rect.top - rect.height / 2;
          btn.style.transform = `translate(${relX * 0.16}px, ${relY * 0.16}px)`;
        });
      });
      btn.addEventListener("mouseleave", () => {
        if (btnRaf !== null) {
          cancelAnimationFrame(btnRaf);
          btnRaf = null;
        }
        btn.style.transform = "";
      });
    });
  }

  // 3D Card Tilt on Team Cards
  document.querySelectorAll(".tilt-card").forEach((card) => {
    let tiltRaf = null;
    let cardClientX = 0;
    let cardClientY = 0;

    card.addEventListener("mousemove", (e) => {
      cardClientX = e.clientX;
      cardClientY = e.clientY;
      if (tiltRaf !== null) return;
      tiltRaf = requestAnimationFrame(() => {
        tiltRaf = null;
        const rect = card.getBoundingClientRect();
        const x = (cardClientX - rect.left) / rect.width - 0.5;
        const y = (cardClientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-4px)`;
      });
    });
    card.addEventListener("mouseleave", () => {
      if (tiltRaf !== null) {
        cancelAnimationFrame(tiltRaf);
        tiltRaf = null;
      }
      card.style.transform = "";
    });
  });
}
