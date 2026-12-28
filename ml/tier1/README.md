# Tier 1: measuring the phrase recogniser

`evaluate.ts` runs the app's own recogniser on recorded people and prints how often it is right. Method and results: `docs/speech.md`.

1. Download Speech Commands v0.02 (2.3 GB, CC BY 4.0, by Pete Warden, Google): `https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_v0.02.tar.gz`
2. Unpack it outside this repository.
3. `pnpm --filter @awaz/shared evaluate <that folder>`, with `--takes 2`, `--known 15`, `--noise 10` or `--uneven`. Each takes two to five minutes.

For TORGO or UA-Speech, lay the files out the same way: one folder per word, `<speaker>_<anything>.wav`, 16 kHz, 16-bit, mono, and a `_background_noise_` folder.
