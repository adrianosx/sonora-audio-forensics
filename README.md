<div align="center">
  <img src="public/icon.svg" width="88" alt="Sonora logo" />
  <h1>Sonora — Audio Forensics</h1>
  <p>
    A local-first spectral analyzer that investigates cutoffs, lossy-to-lossless
    transcodes, clipping, dynamic compression and possible edits.
  </p>

  [![CI](https://github.com/adrianosx/sonora-audio-forensics/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianosx/sonora-audio-forensics/actions/workflows/ci.yml)
  [![Deploy](https://github.com/adrianosx/sonora-audio-forensics/actions/workflows/pages.yml/badge.svg)](https://github.com/adrianosx/sonora-audio-forensics/actions/workflows/pages.yml)
  [![License: MIT](https://img.shields.io/badge/License-MIT-c8ff3d.svg)](LICENSE)
  [![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)
</div>

![Sonora interface preview](docs/preview.svg)

> [!IMPORTANT]
> Sonora provides heuristic evidence, not definitive proof of an audio file's
> provenance. Recording filters, old masters and artistic choices can resemble
> codec signatures.

## Highlights

- High-resolution spectrogram rendered with Canvas and `ImageData`
- Spectral cutoff estimation and common codec-band hints
- Lossless-container versus lossy-signature consistency checks
- Clipping, peak, RMS, crest factor and approximate loudness-range analysis
- Detection of isolated sample discontinuities
- Explainable findings with confidence and limitations
- JSON report export for reproducible analysis
- Local processing: audio files are never uploaded
- Installable PWA with offline cache

## Demo

After GitHub Pages is enabled, the production app will be available at:

**https://adrianosx.github.io/sonora-audio-forensics/**

Click **Sinal de teste** to generate a synthetic 24-bit FLAC-like demo with a
sharp 15.8 kHz low-pass signature. No copyrighted audio is included.

## Architecture

```mermaid
flowchart LR
  A["Audio file"] --> B["Web Audio API decoder"]
  B --> C["Mono PCM mix"]
  C --> D["Web Worker"]
  D --> E["Radix-2 FFT"]
  D --> F["Time-domain metrics"]
  E --> G["Cutoff estimator"]
  F --> H["Heuristic report"]
  G --> H
  E --> I["Canvas spectrogram"]
  H --> J["Explainable findings + JSON export"]
```

The DSP core is independent of the interface and covered by deterministic unit
tests. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design decisions.

## Tech stack

- TypeScript in strict mode
- Vite
- Web Audio API
- Web Workers
- Canvas 2D / ImageData
- Custom radix-2 FFT
- Vitest
- GitHub Actions and GitHub Pages

No UI framework or runtime dependency is shipped to the browser.

## Local development

Requirements: Node.js 22+ and pnpm 10+.

```bash
git clone https://github.com/adrianosx/sonora-audio-forensics.git
cd sonora-audio-forensics
pnpm install
pnpm dev
```

Quality checks and production build:

```bash
pnpm check
pnpm build
pnpm preview
```

## Supported formats

Decoding uses the browser's native media stack. Current Chrome/Edge versions
normally support WAV, MP3, M4A/AAC, OGG and Opus; FLAC support depends on the
browser/platform combination.

For guaranteed cross-platform codec support, the desktop roadmap uses Tauri 2
with an FFmpeg sidecar.

## What the analysis can and cannot say

Sonora combines several signals instead of treating one horizontal line as a
verdict. A suspicious result means the file deserves closer inspection.

It cannot:

- recover information removed by a lossy encoder;
- identify the exact encoder with certainty;
- prove chain of custody;
- distinguish every high-bitrate transcode from a genuine source;
- replace comparison against a verified master.

## Roadmap

- [ ] Region selection and spectrogram zoom
- [ ] Side-by-side comparison between two files
- [ ] PNG/PDF forensic report
- [ ] WASM-accelerated FFT benchmark
- [ ] Tauri 2 desktop build with bundled FFmpeg
- [ ] Optional EBU R128 loudness measurement

## Contributing

Bug reports and focused pull requests are welcome. Read
[CONTRIBUTING.md](CONTRIBUTING.md) before contributing.

## License

Released under the [MIT License](LICENSE).
