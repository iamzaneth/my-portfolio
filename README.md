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

Adjacent desktop chapters use a 1,100 ms scroll interpolation. The same motion sample places the viewer along one continuous world-space route. Stars, constellation flybys, and nebula layers move with depth while the viewing orientation stays fixed. Each entrance begins when its element reaches the viewport. Animations start automatically. Reduced motion shortens travel, softens parallax and astronaut drift, and disables star streaks, meteors, the identity card’s idle float, and pipeline particles. Project and toolkit dialogs use the browser’s modal top layer, a contained reader, and focus restoration. Both detail modules load on demand.

## Art and content

- `src/features/cosmic/` draws a deterministic perspective starfield on Canvas 2D during travel and native scroll. SVG constellations, CSS atmospheres, and occasional meteors share the fixed background. The constellation data is credited in its source file.
- `src/features/identity/` holds the titanium crew ID. The original portrait is inset into a 15 px shell with a matching reverse face, connected edges, recess walls, and beveled corner facets. A stable button handles pointer tilt and front and back selection.
- `src/features/mascot/` animates one astronaut sprite on Home. The generator builds registered 96 × 96 poses from the original pixel palette and a fixed-length articulated arm rig with projected reaches, paw-facing poses, and exposed boot soles. Timed clips handle breathing, gestures, and rest, while CSS floats the cat independently. Ambient playback starts after the atlas decodes and pauses when the mascot is off-screen or the tab is hidden.
- `src/data/` holds the profile, résumé visibility flag, skills, technology descriptions, and project case studies. The Toolkit links technologies to projects by their recorded stack.

```sh
pnpm assets:cat
pnpm assets:cat:check
pnpm assets:prepare
```

See [the mascot credits](public/mascot/ATTRIBUTION.md) for the legacy art provenance.
