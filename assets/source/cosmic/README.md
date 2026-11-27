# Deterministic cosmic environment

`scripts/build-cosmos.mjs` is the editable texture source. Integer-hashed value noise and domain-warped fractal noise generate a torn galactic arm, clustered stellar microstructure, two distinct filament/dust fields, and transparent soft boundaries. There are no downloaded textures or repeating tiles.

`pnpm assets:cosmos` generates the checked-in WebP surfaces under `src/features/cosmic/textures/`. `pnpm assets:cosmos:check` verifies reproducibility. Desktop surfaces are 1600 × 1100; touch/narrow devices load only 960 × 660 versions. Decoded RGBA texture memory is approximately 20.1 MiB desktop or 7.3 MiB compact. No textures regenerate at runtime or on chapter changes.

`cosmicProjection.ts` places the three surfaces at fixed Z 26, 10.8, and 7.4 in the existing voyage coordinates. Overscan keeps their transparent boundaries outside every supported viewport along the entire route. `perspectiveStars.ts` composites them into the existing single canvas: galactic arm and middle dust, distant projected stars, nearer absorbing veil, then the existing middle/near/trailing stars and nine sparse foreground references. Constellations, meteor CSS, and chapter atmosphere remain separate existing effects.

The original `flightPath.ts`, `flightView.ts`, chapter motion, wheel grouping, durations, and easing are unchanged. All new projection is a pure function of that view; reverse travel retraces the same world. The background redraws on navigation, resize, decoded texture arrival, and visibility restoration. There is no stationary background render loop or camera drift. Reduced motion retains all texture structure in a still view with the existing attenuated travel.
