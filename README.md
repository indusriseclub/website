# I.N.D.U.S RISE CLUB — Website

Official web experience for **I.N.D.U.S RISE CLUB** (*Innovative National Development & Unity for Self-Reliance*) at **Delhi Technical Campus** — *"Where Business Meets Technology, and Ideas Become Impact."*

## 1. Project Overview

The site presents the club's mission, vision, six focus areas, event archive with dedicated per-event detail pages and multi-photo galleries, current and collapsible historical core teams, and membership interest intake in an editorial interactive experience powered by semantic HTML, modular CSS, ES modules, GSAP + ScrollTrigger, and Three.js WebGL scenes.

## 2. Folder Structure

```text
website/
├── index.html                  # Semantic HTML shell, Tailwind/GSAP/Three.js CDNs, and module entry
├── README.md                   # Project documentation and maintenance guide
├── images/
│   ├── indus-favicon.png       # Dark-backed browser tab icon
│   ├── indus-logo.png          # Full transparent I.N.D.U.S RISE DTC logo
│   ├── indus-mark.png          # Transparent emblem mark for navbar, footer, and preloader
│   └── team/                   # Cropped Core Team portrait PNGs
└── src/
    ├── main.js                 # App bootstrap and global event wiring
    ├── styles/
    │   ├── global.css          # Theme tokens, blueprint backgrounds, section header alignment, reduced motion
    │   ├── animations.css      # Custom cursor, word masks, reveal curtains, watermarks, marquee, footer glow
    │   ├── navbar.css          # Sticky navbar states and smooth sliding active page indicator
    │   ├── events.css          # Event wave cards, editorial multi-photo gallery, and lightbox
    │   └── team.css            # Portrait geometric masks, 3D card tilt, and collapsible accordions
    ├── data/
    │   ├── focusAreas.js       # Focus areas, About lenses, and Mission pillars
    │   ├── events.js           # 8 official events with slugs, speakers, highlights, and isolated photo arrays
    │   └── team.js             # Current Core Team, 2025 Core Members, and 2024 Core Members
    ├── components/
    │   ├── focusRenderer.js    # About lens, Focus Areas stage, and Mission interactive controls
    │   ├── eventRenderer.js    # Event horizontal carousel and archive category filters
    │   ├── eventDetail.js      # Dedicated Event Detail view, multi-photo gallery, swipe, lightbox, local preview
    │   └── teamRenderer.js     # Team spotlight, Core Team grid, collapsible 2025/2024 accordions, member modal
    └── utils/
        ├── navigation.js       # Hash/History router, back/forward support, and scroll-spy active nav indicator
        ├── threeScenes.js      # Visibility-gated Hero & Vision Three.js WebGL scenes with cleanup
        └── animations.js       # GSAP ScrollTrigger choreography, preloader, cursor, magnetic buttons, card tilt
```

## 3. Adding Event Photos

Each event in `src/data/events.js` has its own isolated `photos` array so photos from different events never mix:

1. Add verified image files under `images/events/<event-slug>/`.
2. Add entries to that event's `photos` array in `src/data/events.js`:
   ```js
   photos: [
     { src: "images/events/prompt-and-profit/01.jpg", caption: "Keynote session", aspect: "16/10" }
   ]
   ```
3. The **+ Preview Event Photos** button inside each event detail page provides a **local browser-only** multi-image preview (`URL.createObjectURL`) because this repository is static frontend hosting without a backend upload API.

## 4. Local Development

Because `index.html` loads native ES modules (`<script type="module" src="src/main.js">`), serve the directory over HTTP rather than opening via `file://`:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.
