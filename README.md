# Zaneth

The portfolio of Tran Thien Phuc (Zaneth), a Data Engineering student at Ho Chi Minh City University of Technology and Engineering. Five stations cover his background, toolkit, engineering projects, and contact information.

## Run locally

Use Node.js 22.13 or later within the 22.x series, or Node.js 24 or later, with pnpm 11.18.0. The project uses React, TypeScript, Vite, and Tailwind CSS.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm test:chapters
pnpm build
pnpm preview
```

Vite builds the static site to `dist/` for Vercel. The existing Vercel cache rule applies to content-hashed build assets. Fonts, the portrait, and the configured résumé are served locally. The application requires no environment variables.

## Chapters and motion

The chapter registry in `src/features/chapters/chapters.ts` drives chapter order, labels, and starfield atmosphere. The navigation controller uses the document scrollbar. On a desktop fine pointer, a wheel burst either reads to the edge of a tall chapter or advances to an adjacent one. Timing, delta, direction, and a burst latch keep inertial input from advancing a second chapter. Links and keyboard navigation share the controller, and touch scrolling remains native. Project slugs such as `#nextick` resolve to the corresponding mission.

Adjacent chapters use a 780 ms scroll interpolation. Longer trips scale with the number of chapters crossed. Atmospheres crossfade during travel, and each entrance begins when its element reaches the viewport. Animations start automatically. When the browser reports reduced motion, chapter reveals use smaller offsets and the astronaut drifts and rolls within a smaller range. The identity card still flips, and its idle float, meteors, and pipeline particles are disabled. Project and toolkit dialogs use the browser’s modal top layer, a contained reader, and focus restoration. Both detail modules load on demand.

## Art and content

- `src/features/cosmic/` holds the deterministic SVG starfield and constellation figures. The star layers and constellations move at different depths as the next chapter enters the viewport. Bright stars leave luminous trails that lengthen with travel speed. Reduced motion uses smaller offsets and shorter trails. The constellation data is credited in its source file.
- `src/features/identity/` holds the titanium crew ID. The original portrait is inset into a 15 px shell with a matching reverse face, connected edges, recess walls, and beveled corner facets. A stable button handles pointer tilt and front and back selection.
- `src/features/mascot/` animates one astronaut sprite on Home. The generator builds registered 96 × 96 poses from the original pixel primitives and palette. Timed clips handle breathing, gestures, and rest. The cat coasts and rolls between course corrections, and a jetpack burst changes its momentum when the exhaust appears. Ambient playback starts after the atlas decodes and pauses when the mascot is off-screen or the tab is hidden.
- `src/data/` holds the profile, résumé visibility flag, skills, technology descriptions, and project case studies. The Toolkit links technologies to projects by their recorded stack.

```sh
pnpm assets:cat
pnpm assets:cat:check
pnpm assets:prepare
```

See [the mascot credits](public/mascot/ATTRIBUTION.md) for the legacy art provenance.
