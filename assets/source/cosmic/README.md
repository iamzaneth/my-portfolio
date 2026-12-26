# Deterministic cosmic environment

`scripts/build-cosmos.mjs` is the editable texture source. Integer-hashed value noise and domain-warped fractal noise generate a torn galactic arm, clustered stellar microstructure, two distinct filament/dust fields, and transparent soft boundaries. There are no downloaded textures or repeating tiles.

`pnpm assets:cosmos` generates the WebP star field and two translucent AVIF dust layers in `src/features/cosmic/textures/`. `pnpm assets:cosmos:check` verifies reproducibility. Viewports below 768 CSS pixels initially load 960 × 660 textures (7.3 MiB decoded). Wider viewports use 1600 × 1100 textures (20.1 MiB decoded). These are responsive image sizes. The High preset keeps the same star count and shading throughout the trip.

`pnpm assets:prepare` also generates the 1600px and 2880px horizons, branding, portrait and fonts. The horizon preload in `index.html` must match the breakpoint in `cosmic.css`. Only the matching image should transfer on first load.

`cosmicProjection.ts` places the three surfaces at fixed Z 38, 10.8 and 7.4. Overscan keeps their transparent boundaries outside the viewport. The canvas draws the visible portions of the arm and middle dust behind the distant stars. The nearer veil passes in front of them and behind the remaining stars. Constellations, meteors and chapter lighting remain separate.

The original `flightPath.ts`, `flightView.ts`, chapter motion, wheel grouping, durations, and easing are unchanged. All new projection is a pure function of that view; reverse travel retraces the same world. The background redraws on navigation, resize, decoded texture arrival, and visibility restoration. There is no stationary background render loop or camera drift. Reduced motion retains all texture structure in a still view with the existing attenuated travel.
