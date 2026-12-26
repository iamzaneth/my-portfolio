# Deterministic cosmic environment

`scripts/build-cosmos.mjs` is the editable texture source. Integer-hashed value noise and domain-warped fractal noise generate a torn galactic arm, clustered stellar microstructure, two distinct filament/dust fields, and transparent soft boundaries. There are no downloaded textures or repeating tiles.

`pnpm assets:cosmos` generates the WebP star field and two translucent AVIF dust layers in `src/features/cosmic/textures/`. `pnpm assets:cosmos:check` verifies reproducibility. Viewports below 768 CSS pixels initially load 960 × 660 textures (7.3 MiB decoded). Wider viewports use 1600 × 1100 textures (20.1 MiB decoded). High quality is fixed. The additional dust brightens with travel speed.

`pnpm assets:prepare` also generates the 1600px and 2880px horizons, branding, portrait and fonts. The horizon preload in `index.html` must match the breakpoint in `cosmic.css`. Only the matching image should transfer on first load.

`cosmicProjection.ts` places the three surfaces at fixed Z 58, 25.92 and 18.5. Overscan keeps their transparent boundaries outside the viewport. The canvas draws the visible portions of the arm and middle dust behind the distant stars. The nearer veil passes in front of them and behind the remaining stars. Constellations, meteors and chapter lighting remain separate.

The camera travels 3.6 world units per chapter (86% of that on compact displays). Each planet and constellation sits a fixed distance ahead of its station. Stars follow a seeded path in both directions. Exposure uses the signed chapter velocity, including measured motion during native touch scrolling. The canvas stops drawing once the trails fade. Reduced motion keeps the camera stationary and disables trails.
