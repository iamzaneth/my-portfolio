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

Adjacent desktop chapters use a 940 ms scroll interpolation, with an earlier thrust peak and longer deceleration. Each interval travels 0.957 depth units, 45% farther than the previous route. The same motion sample places the viewer along one continuous world-space route. Stars, constellation flybys, and nebula layers move with depth while the viewing orientation stays fixed. Each entrance begins when its element reaches the viewport. Animations start automatically. Reduced motion shortens travel, softens parallax and holds a static astronaut pose, and disables star streaks, meteors, the identity card’s idle float, and pipeline particles. Project and toolkit dialogs use the browser’s modal top layer, a contained reader, and focus restoration. Both detail modules load on demand.

## Art and content

- `src/features/cosmic/` composites deterministic galactic microstructure, filaments, absorbing dust, and perspective stars on one event-driven Canvas 2D surface. Cached world planes follow the existing camera route at different depths. SVG constellations, chapter atmospheres, and meteors remain intact. See [the cosmic source guide](assets/source/cosmic/README.md).
- `src/features/identity/` holds the titanium crew ID. The original portrait is inset into a 15 px shell with a matching reverse face, connected edges, recess walls, and beveled corner facets. A stable button handles pointer tilt and front and back selection.
- `src/features/mascot/` renders one genuinely volumetric pixel-art cat in an isolated 128 × 128 WebGL surface, with a shared articulated model, quaternion orientation, perspective depth, inertial drift, and local-space jetpack thrust. Coordinated reaches, arm sweeps, tucks, kicks, and glides articulate the fixed-length rig between varied calm intervals; pink glove pads follow actual palm orientation. One coordinated clock retains all 14 timed gesture clips and pauses offscreen or in hidden tabs. The reproducible 96 × 96 atlas is loaded only as a WebGL compatibility fallback. See [the character proportion and asset guide](assets/source/mascot/README.md).
- `src/data/` holds the profile, résumé visibility flag, skills, technology descriptions, and project case studies. The Toolkit links technologies to projects by their recorded stack.

```sh
pnpm assets:cat
pnpm assets:cat:check
pnpm assets:cosmos
pnpm assets:cosmos:check
pnpm test:visuals
pnpm assets:prepare
```

See [the mascot credits](public/mascot/ATTRIBUTION.md) for the legacy art provenance.
