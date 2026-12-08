# I.N.D.U.S RISE CLUB --- Immersive Website

> **Where Business Meets Technology, and Ideas Become Impact.**

An immersive, motion-led website for **I.N.D.U.S RISE CLUB** at Delhi
Technical Campus. The experience is designed around cinematic 3D
visuals, scroll-driven storytelling, interactive galleries and
purposeful transitions---not a conventional text-first club website.

**Club full form:** Innovative National Development & Unity for
Self-Reliance\
**Institution:** Delhi Technical Campus

------------------------------------------------------------------------

## 1. Project vision

The website tells one connected story:

**IDEA → INNOVATION → TECHNOLOGY → ENTREPRENEURSHIP → IMPACT**

Visitors should feel as though they are moving through an evolving
digital environment. Each major section introduces a distinct
interaction or visual transition while keeping navigation, readability
and accessibility clear.

### Creative direction

-   Warm cream and off-white, charcoal and near-black, white typography,
    and restrained burnt-orange accents.
-   Editorial serif headlines paired with a modern sans-serif for body
    copy and interface elements.
-   Purposeful 3D architecture, connected networks, geometric structures
    and data-inspired visuals.
-   Alternating light and dark scenes.
-   Distinct motion concepts across sections rather than repeating the
    same fade-in effect.
-   Professional, responsive layouts with performance-conscious
    fallbacks.

### What this project is not

-   A generic college-club template.
-   A page made of repetitive cards and paragraphs.
-   A collection of unrelated animations or decorative 3D objects.
-   A design that sacrifices usability for visual effects.

------------------------------------------------------------------------

## 2. Website experience

  -----------------------------------------------------------------------
  Section                             Experience direction
  ----------------------------------- -----------------------------------
  Home / Hero                         Full-screen cinematic scene with
                                      scroll-controlled video or 3D,
                                      staged captions and progress
                                      feedback

  About                               Split-screen storytelling, pinned
                                      visuals, layered parallax and
                                      progressive text reveals

  Focus Areas                         Six interactive areas explored
                                      through changing visual
                                      compositions and scroll-linked
                                      states

  Events                              Cinematic event archive, horizontal
                                      gallery, image masks and event
                                      detail views

  Mission & Vision                    Editorial typography, progressive
                                      highlighting, connected-line
                                      visuals and a light/dark transition

  Our Team                            Asymmetric portrait portfolio,
                                      interactive profiles, image masks
                                      and layered depth

  Join Us                             Strong closing scene, animated CTA
                                      and a memorable transition into the
                                      footer
  -----------------------------------------------------------------------

The navigation should provide access to Home, About, Focus Areas,
Events, Our Team, Mission & Vision and Join Us.

------------------------------------------------------------------------

## 3. Signature 3D scroll sequence

The hero is designed as a three-beat visual narrative:

1.  **IDEA** --- A dark environment in which a single structure begins
    to illuminate.
2.  **INNOVATION** --- The camera moves through the environment as
    structures and connected elements develop.
3.  **IMPACT** --- The camera reveals a wider, connected architectural
    composition.

The preferred implementation maps scroll progress to video time or a
frame sequence. Captions, counters and progress indicators should stay
synchronised with the visual.

A normal autoplay video is not equivalent to scroll-controlled playback.

### Responsive behaviour

-   Desktop: pinned cinematic hero with scroll-linked playback.
-   Tablet: simplified pinned or shorter scroll sequence, depending on
    performance.
-   Mobile: lightweight media with stacked or swipeable captions and
    normal scrolling where pinning would be uncomfortable.
-   Reduced motion: static poster or still image with readable content.

------------------------------------------------------------------------

## 4. Motion and interaction inventory

The creative brief calls for an individual audit of **50 scroll-effect
techniques** and **20 premium UI design concepts**.

The 50 scroll techniques cover:

-   Parallax backgrounds and layered depth.
-   Sticky slides, pinned sections, stacking panels and sticky
    navigation.
-   Slice sliders, spatial zoom and 3D CSS scroll.
-   Character, word and line reveals.
-   Scroll-driven opacity, colour, style and typography changes.
-   Marquees, progress indicators and highlighted text.
-   Image zoom, blur, masks, filters and image-to-image transitions.
-   Horizontal parallax galleries.
-   Curved SVGs, motion paths and timeline animation.
-   Scroll snapping, intersection-based reveals and dynamic shadows.
-   Responsive progress rails and contextual navigation.

The 20 UI concepts cover cinematic heroes, video-led layouts,
liquid-glass treatments, 3D motion-studio ideas, architectural portfolio
composition, presentation-style storytelling, micro-interactions and
premium website workflows.

**Important:** These are design and implementation targets, not a claim
that every effect is already implemented. Maintain an audit that records
each item as implemented and browser-tested, adapted with an
explanation, or unsuitable for this project. Do not mark an item
complete merely because code or a comment exists.

------------------------------------------------------------------------

## 5. Suggested technology choices

Inspect the existing project before changing its stack. Keep the
framework and dependencies already in use when practical.

Potential tools, where appropriate:

-   **GSAP + ScrollTrigger** --- pinned sections, scroll choreography,
    timelines and scroll-linked animation.
-   **Three.js / React Three Fiber** --- interactive 3D scenes and
    spatial environments.
-   **Framer Motion** --- component transitions and interface motion.
-   **CSS transforms, keyframes and scroll-linked styles** ---
    lightweight effects.
-   **SVG** --- animated paths, masks and graphic transitions.
-   **Video or frame sequences** --- cinematic scroll-controlled hero
    playback.

Avoid installing overlapping libraries without a clear reason. Keep
animation logic reusable and clean up scroll triggers, observers and
event listeners when components unmount.

------------------------------------------------------------------------

## 6. Content integrity

Use authentic club information supplied for the project. Do not invent
people, roles, biographies, event details, dates, speakers,
partnerships, awards, testimonials, photographs or statistics.

When an asset or fact is unavailable:

-   Use a clearly labelled placeholder.
-   Do not present placeholder content as real.
-   Preserve the supplied wording and meaning of official club
    information.
-   Use authentic team photographs only when provided and approved.

The club's public contact information should be checked and approved by
the relevant members before deployment.

------------------------------------------------------------------------

## 7. Accessibility, responsiveness and performance

The visual experience must remain usable across desktop, tablet and
mobile.

Required considerations:

-   Respect `prefers-reduced-motion`.
-   Provide keyboard-accessible navigation and controls.
-   Maintain readable contrast and text sizes.
-   Keep focus states visible.
-   Provide meaningful alternative text for informative images.
-   Avoid autoplay audio.
-   Lazy-load large media and 3D scenes where appropriate.
-   Optimise images, videos, textures and models.
-   Provide a WebGL fallback.
-   Ensure text remains visible if an animation or media asset fails.
-   Avoid layout shifts, blank sections, scroll trapping and excessive
    GPU usage.
-   Keep mobile interactions touch-friendly.
-   Preserve normal scrolling where complex pinning harms usability.

------------------------------------------------------------------------

## 8. Getting started

This repository's exact framework, scripts and dependency versions must
be determined from its project files. Do not assume commands or package
managers that are not present.

1.  Open the project folder in your code editor.
2.  Inspect `package.json` or the relevant project manifest.
3.  Check the framework, scripts and installed dependencies.
4.  Install dependencies using the package manager indicated by the
    lockfile.
5.  Run the development script defined in the project manifest.
6.  Open the local development URL printed by the development server.

For example, a Vite project commonly uses:

``` bash
npm install
npm run dev
```

A production build commonly uses:

``` bash
npm run build
```

Use these commands only if they match the actual project scripts. Check
the project manifest for the correct commands.

------------------------------------------------------------------------

## 9. Asset organisation

Keep large media assets organised and use descriptive filenames. A
possible structure is:

``` text
public/
  images/
    hero-poster.webp
    events/
    team/
    focus-areas/
  videos/
    indus-hero-scroll.mp4
  models/
    innovation-environment.glb
  textures/
```

This is a suggested structure, not a statement about files already
present. Update paths in the application to match the actual assets. Do
not leave broken image or video references.

For the hero video, provide a poster image and a fallback experience for
browsers or devices where video seeking or WebGL is unavailable.

------------------------------------------------------------------------

## 10. Quality assurance checklist

### Experience and design

-   [ ] Brand colours and typography are consistent.
-   [ ] Light and dark scenes feel intentional.
-   [ ] Each major section has its own visual identity.
-   [ ] Transitions connect sections into one coherent journey.
-   [ ] No repetitive template-like card layouts.
-   [ ] All text remains readable over media.

### 3D and motion

-   [ ] Hero playback responds to scroll position.
-   [ ] Reverse scrolling works.
-   [ ] Captions and progress remain synchronised.
-   [ ] Fast and slow scrolling do not break the sequence.
-   [ ] Scroll triggers are cleaned up correctly.
-   [ ] Reduced-motion mode is usable.
-   [ ] Mobile has an appropriate fallback.
-   [ ] No animation traps or unexpected forced scrolling.

### Content and functionality

-   [ ] Club name, full form and tagline are correct.
-   [ ] Focus areas and official descriptions are accurate.
-   [ ] Event information is authentic.
-   [ ] Team names and roles are accurate.
-   [ ] All navigation links work.
-   [ ] Buttons and calls to action work.
-   [ ] Contact links use the correct supplied details.
-   [ ] Placeholders are clearly identified.

### Technical checks

-   [ ] No broken images, videos or models.
-   [ ] No blank sections.
-   [ ] No console errors.
-   [ ] No horizontal overflow on mobile.
-   [ ] No major layout shifts.
-   [ ] Production build completes successfully.
-   [ ] Desktop, tablet and mobile layouts have been tested.

### Reference audit

-   [ ] All 50 scroll-effect techniques have individual audit entries.
-   [ ] All 20 UI concepts have individual audit entries.
-   [ ] Each entry records implementation, adaptation or reason for
    exclusion.
-   [ ] Implemented effects have been tested in the running website.
-   [ ] The 3D hero workflow has been tested independently.

------------------------------------------------------------------------

## 11. Definition of done

The website is ready when it is more than visually impressive in a
screenshot. It must work as a complete, responsive and accessible
experience.

A finished implementation should:

1.  Tell the I.N.D.U.S RISE story through a coherent visual journey.
2.  Make the hero's 3D or video sequence genuinely scroll-controlled.
3.  Give every major section a distinct interaction or transition.
4.  Preserve accurate club information.
5.  Work across desktop, tablet and mobile.
6.  Provide fallbacks for reduced motion, missing media and unsupported
    3D.
7.  Pass the functionality and reference audits.
8.  Build and run without critical errors.

**The guiding principle:** Every scroll should reward curiosity. Make
visitors want to discover what comes next---without making the
experience confusing, slow or difficult to use.

------------------------------------------------------------------------

## Project status

This README describes the intended creative direction and implementation
requirements. Update this section as development progresses.

-   **Current implementation status:** To be verified in the running
    project.
-   **Framework and version:** To be confirmed from project files.
-   **Deployment URL:** To be added after deployment.
-   **Asset credits:** To be added for externally sourced assets.
-   **Maintainer:** I.N.D.U.S RISE CLUB, Delhi Technical Campus.
