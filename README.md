# I.N.D.U.S RISE CLUB — Website

Official web experience for **I.N.D.U.S RISE CLUB** (*Innovative National Development & Unity for Self-Reliance*) at **Delhi Technical Campus** — *"Where Business Meets Technology, and Ideas Become Impact."*

## 1. Project Overview

The site presents the club's mission, vision, six focus areas, event archive, multi-tenure leadership teams, and membership interest intake in a single-page editorial experience built with semantic HTML, precompiled Tailwind CSS, GSAP + ScrollTrigger, and Three.js WebGL scenes.

## 2. Folder Structure

```text
website/
├── index.html                  # Semantic HTML shell, deferred CDN scripts, and module entry
├── tailwind.config.js          # Custom colors/fonts and content paths (./index.html, ./js/**/*.js)
├── README.md                   # Project documentation and developer workflow
├── js/
│   ├── main.js                 # Entry point, global event delegation, and app bootstrap
│   ├── data.js                 # Static datasets (focus areas, events, teams, lenses, mission)
│   ├── renderers.js            # Safe DOM rendering, filters, and modal controllers
│   ├── router.js               # View switching, section scrolling, and mobile drawer toggle
│   ├── scenes-3d.js            # Hero & Vision Three.js WebGL scenes with visibility gating & cleanup
│   ├── animations.js           # GSAP ScrollTrigger choreography and reduced-motion fallbacks
│   └── micro-interactions.js   # Preloader sequence and rAF-throttled cursor/scroll/tilt effects
├── styles/
│   ├── input.css               # Tailwind CSS directives (@tailwind base/components/utilities)
│   ├── tailwind.output.css     # Precompiled minified Tailwind CSS bundle
│   ├── tokens.css              # :root CSS variables, blueprint backgrounds, reduced-motion rules
│   └── components.css          # Cursor, watermarks, wave cards, navbar, marquee, and footer styles
├── assets/
│   └── svg/                    # Standalone SVG diagrams (focus-01..06, about-01..03, portrait-pattern-1..3)
└── images/
    ├── indus-favicon.png
    ├── indus-logo.png
    ├── indus-mark.png
    └── team/                   # Core team portrait PNGs
```

## 3. Local Development Setup

Because `index.html` loads native ES modules (`<script type="module" src="./js/main.js">`), opening the file directly via `file://` will fail browser CORS checks. Serve the `website/` directory over a local HTTP server instead:

- **VS Code / Antigravity Live Server:** Right-click `website/index.html` and choose **Open with Live Server**.
- **Node (`serve`):**
  ```bash
  cd website
  npx serve .
  ```
- **Python 3:**
  ```bash
  cd website
  python -m http.server 8080
  ```

Then open the served `http://localhost:<port>` URL in your browser.

## 4. Building Tailwind CSS

The site uses a precompiled Tailwind CSS bundle (`styles/tailwind.output.css`) instead of the Tailwind Play CDN runtime compiler. Whenever you add or change Tailwind utility classes in `index.html` or `js/*.js`, recompile the stylesheet from inside `website/`:

```bash
cd website
npx -y tailwindcss@3 -c ./tailwind.config.js -i ./styles/input.css -o ./styles/tailwind.output.css --minify
```

## 5. Architecture & Performance Notes

- **ES Module Responsibilities:**
  - `js/data.js`: Holds static content arrays (`focusAreasData`, `eventsData`, `team2026Data`, `team2025Data`, `team2024Data`, `aboutLenses`, `viewLabels`, `missionPillarsData`, `missionStageCaptions`).
  - `js/renderers.js`: Escapes dynamic strings (`escapeHTML` / `safeHref`), renders focus pillars, event cards, and team grids, and manages modals with null guards and focus restoration.
  - `js/router.js`: Swaps `.page-view` containers, updates navbar contrast/active indicators, pauses/resumes 3D loops when leaving or returning to `#view-home`, and refreshes `ScrollTrigger` only on the home view.
  - `js/scenes-3d.js`: Runs `initHeroConstellation3D` and `initVisionTopology3D` behind `createVisibilityGatedLoop` (`IntersectionObserver`, `document.hidden`, `offsetParent`, and `prefers-reduced-motion`), caps `devicePixelRatio` at `1.5`, falls back cleanly when `ctx.roundRect` is unavailable, and disposes WebGL resources on `webglcontextlost` and `pagehide`.
  - `js/animations.js`: Splits `.reveal-headline` text, prepares the mission quote highlight, and configures GSAP `ScrollTrigger` timelines (hiding `.reveal-curtain-cover` if GSAP is unavailable).
  - `js/micro-interactions.js`: Drives the preloader, `requestAnimationFrame`-throttled scroll progress (`scaleX`) and custom cursor (`translate3d`), drag-to-scroll events track, magnetic buttons, and 3D card tilt.
  - `js/main.js`: Centralizes all user interactions via delegated `click`, `mouseover`, `keydown`, `submit`, and capture-phase `error` listeners using `data-action` / `data-hover-action` attributes instead of inline `on*` handlers.
