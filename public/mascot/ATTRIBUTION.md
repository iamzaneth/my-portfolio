# Pixel companion credits

Original motion and silhouette reference for the legacy tuxedo cat: **Pet Cats Pack**, Cat 1, by **LuizMelo**. The original asset pack was released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). See [the pack](https://luizmelo.itch.io/pet-cat-pack) and the original author’s [license file](LICENSE.txt).

The tuxedo artwork was previously redrawn with Imagegen and normalized to binary alpha. The legacy frames are available in the repository history. The astronaut generator uses the shared fur palette from `assets/source/mascot/palette.json`.

The current Home astronaut is an original procedural volumetric model, articulated and rendered on a native pixel grid. Its canonical geometry and proportions are in `assets/source/mascot/character.ts`, its 14 production gesture clips in `poses.mjs`, and its shared fur palette in `palette.json`. The previous production atlas remains as `reference-atlas.png` for identity continuity. `scripts/build-cat-atlas.mjs` reproducibly generates 66 fallback poses at 96 × 96, typed pose/clip metadata, and the multi-view source turnaround. The live model uses the same geometry and rig at 128 × 128 with discrete palette shading. No external model or 3D engine is bundled.
