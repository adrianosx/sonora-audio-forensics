# Architecture

## Design goals

Sonora prioritizes privacy, responsiveness and explainability:

- audio never leaves the user's device;
- FFT work cannot block the interface thread;
- detection rules remain inspectable and testable;
- the static build can be hosted on GitHub Pages.

## Processing pipeline

1. The browser decodes the selected container into PCM with Web Audio.
2. Channels are mixed to mono for spectral classification.
3. A transferable `ArrayBuffer` moves PCM into a module Web Worker.
4. The worker computes Hann-windowed radix-2 FFT frames.
5. Frequency and time-domain metrics are returned to the interface.
6. The report layer combines evidence into findings and a confidence score.
7. Canvas renders the spectrogram directly from quantized dB values.

## Module boundaries

- `src/audio/analysis-core.ts`: framework-free DSP and metrics
- `src/audio/analyzer.worker.ts`: thread boundary and transferables
- `src/audio/metadata.ts`: best-effort WAV/FLAC container inspection
- `src/report.ts`: explainable heuristic policy
- `src/visualization/renderer.ts`: Canvas and DOM rendering
- `src/main.ts`: application orchestration

## Performance choices

- Worker transfer uses ownership transfer instead of structured cloning.
- FFT size scales from 4096 to 8192 for high sample rates.
- Frame count is capped to bound memory and analysis time.
- Spectrogram values are stored as `Uint8Array`, reducing memory by 4× compared
  with float storage.
- Canvas resolution is capped at 2× device pixel ratio.

## Trust model

The report is intentionally phrased as evidence rather than certification.
Cutoffs may result from codecs, microphones, ADC filters, mastering choices or
the original recording chain.
