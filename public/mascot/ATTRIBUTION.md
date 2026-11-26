# Pixel companion credits

Original motion and silhouette reference for the legacy tuxedo cat: **Pet Cats Pack**, Cat 1, by **LuizMelo**. The original asset pack was released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). See [the pack](https://luizmelo.itch.io/pet-cat-pack) and the original author’s [license file](LICENSE.txt).

The tuxedo artwork was previously redrawn with Imagegen and normalized to binary alpha. The legacy frames are available in the repository history. The astronaut generator uses the shared 19-color palette from `assets/source/mascot/palette.json`.

The Home astronaut uses the tuxedo palette, amber eyes, pink ears, and white muzzle. `scripts/build-cat-atlas.mjs` draws its 27 native 96 × 96 poses into one lossless atlas and encodes the 12 timed sequences that reuse them. The script checks palette, alpha, frame bounds, registration, eye-only edits, and reproducible output.
