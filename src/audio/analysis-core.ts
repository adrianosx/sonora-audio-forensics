import type {
  AnalysisResult,
  AudioStats,
  CutoffEstimate,
  Discontinuity,
} from "../types";

const EPSILON = 1e-12;

export interface AnalyzeOptions {
  sampleRate: number;
  duration: number;
  maxFrames?: number;
  fftSize?: number;
  onProgress?: (value: number) => void;
}

export function analyzeSignal(signal: Float32Array, options: AnalyzeOptions): AnalysisResult {
  const {
    sampleRate,
    duration,
    maxFrames = 1400,
    fftSize = 4096,
    onProgress,
  } = options;
  const usableFft = Math.min(fftSize, 2 ** Math.floor(Math.log2(signal.length || 2)));
  const hop = Math.max(256, Math.floor(Math.max(1, signal.length - usableFft) / maxFrames));
  const frameCount = Math.max(1, Math.floor((signal.length - usableFft) / hop) + 1);
  const binCount = usableFft / 2;
  const spectrogram = new Uint8Array(frameCount * binCount);
  const avgPower = new Float64Array(binCount);
  const activePower = new Float64Array(binCount);
  const window = hannWindow(usableFft);
  const real = new Float64Array(usableFft);
  const imag = new Float64Array(usableFft);
  let globalPeakDb = -Infinity;

  for (let frame = 0; frame < frameCount; frame++) {
    const offset = frame * hop;
    for (let index = 0; index < usableFft; index++) {
      real[index] = (signal[offset + index] ?? 0) * window[index];
      imag[index] = 0;
    }

    fft(real, imag);
    for (let bin = 0; bin < binCount; bin++) {
      const power = (real[bin] ** 2 + imag[bin] ** 2) / usableFft ** 2;
      const db = 10 * Math.log10(power + EPSILON);
      globalPeakDb = Math.max(globalPeakDb, db);
      avgPower[bin] += power;
      if (db > -80) activePower[bin]++;
      spectrogram[frame * binCount + bin] = clampByte(((db + 120) / 120) * 255);
    }

    if (frame % 30 === 0) {
      onProgress?.(15 + Math.round((frame / frameCount) * 72));
    }
  }

  for (let bin = 0; bin < binCount; bin++) avgPower[bin] /= frameCount;
  const spectrumDb = Array.from(avgPower, (value) => 10 * Math.log10(value + EPSILON));

  return {
    spectrogram,
    frameCount,
    binCount,
    fftSize: usableFft,
    hop,
    spectrumDb,
    activeRatio: Array.from(activePower, (value) => value / frameCount),
    cutoff: estimateCutoff(spectrumDb, sampleRate, globalPeakDb),
    stats: calculateTimeDomainStats(signal, sampleRate),
    discontinuities: findDiscontinuities(signal, sampleRate, duration),
  };
}

export function estimateCutoff(
  spectrumDb: number[],
  sampleRate: number,
  peakDb: number,
): CutoffEstimate {
  const nyquist = sampleRate / 2;
  const binHz = nyquist / spectrumDb.length;
  const smoothed = spectrumDb.map((_, index) =>
    mean(spectrumDb, Math.max(0, index - 3), Math.min(spectrumDb.length, index + 4)),
  );
  const threshold = Math.max(-92, peakDb - 58);
  let lastUseful = 0;

  for (let index = 4; index < smoothed.length; index++) {
    if (smoothed[index] > threshold) lastUseful = index;
  }

  const rawHz = lastUseful * binHz;
  const searchStart = Math.floor(11000 / binHz);
  const searchEnd = Math.min(smoothed.length - 8, Math.floor((0.96 * nyquist) / binHz));
  let bestDrop = 0;
  let bestBin = lastUseful;

  for (let index = searchStart; index < searchEnd; index++) {
    const before = mean(smoothed, Math.max(0, index - 12), index);
    const after = mean(smoothed, index + 2, Math.min(smoothed.length, index + 18));
    const drop = before - after;
    if (drop > bestDrop && after < threshold + 8) {
      bestDrop = drop;
      bestBin = index;
    }
  }

  const sharp = bestDrop >= 8;
  return {
    hz: sharp ? bestBin * binHz : rawHz,
    sharp,
    dropDb: bestDrop,
    confidence: clamp((bestDrop - 4) / 18, 0, 1),
    threshold,
  };
}

export function calculateTimeDomainStats(
  signal: Float32Array,
  sampleRate: number,
): AudioStats {
  let peak = 0;
  let sumSq = 0;
  let clipped = 0;
  const blockSize = Math.max(256, Math.floor(sampleRate * 0.4));
  const blockRms: number[] = [];

  for (const sample of signal) {
    const absolute = Math.abs(sample);
    peak = Math.max(peak, absolute);
    sumSq += sample ** 2;
    if (absolute >= 0.9985) clipped++;
  }

  for (let offset = 0; offset < signal.length; offset += blockSize) {
    let localSq = 0;
    const end = Math.min(signal.length, offset + blockSize);
    for (let index = offset; index < end; index++) localSq += signal[index] ** 2;
    const rms = Math.sqrt(localSq / Math.max(1, end - offset));
    if (rms > 0.0003) blockRms.push(20 * Math.log10(rms + EPSILON));
  }

  blockRms.sort((a, b) => a - b);
  const rms = Math.sqrt(sumSq / Math.max(1, signal.length));
  return {
    peak,
    rms,
    peakDb: 20 * Math.log10(peak + EPSILON),
    rmsDb: 20 * Math.log10(rms + EPSILON),
    crestDb: 20 * Math.log10((peak + EPSILON) / (rms + EPSILON)),
    loudnessRange: Math.max(0, percentile(blockRms, 0.95) - percentile(blockRms, 0.1)),
    clipped,
    clippingPercent: (clipped / Math.max(1, signal.length)) * 100,
  };
}

export function findDiscontinuities(
  signal: Float32Array,
  sampleRate: number,
  duration: number,
): Discontinuity[] {
  if (signal.length < 4) return [];
  const step = Math.max(1, Math.floor(signal.length / 350000));
  let derivativeSum = 0;
  let derivativeSq = 0;
  let count = 0;

  for (let index = step; index < signal.length; index += step) {
    const derivative = Math.abs(signal[index] - signal[index - step]);
    derivativeSum += derivative;
    derivativeSq += derivative ** 2;
    count++;
  }

  const meanDerivative = derivativeSum / count;
  const standardDeviation = Math.sqrt(
    Math.max(0, derivativeSq / count - meanDerivative ** 2),
  );
  const threshold = Math.max(0.18, meanDerivative + 8 * standardDeviation);
  const candidates: Discontinuity[] = [];
  const minimumGap = sampleRate * 0.35;

  for (let index = 1; index < signal.length; index += step) {
    const jump = Math.abs(signal[index] - signal[index - 1]);
    const previous = candidates.at(-1);
    if (jump > threshold && (!previous || index - previous.sample > minimumGap)) {
      candidates.push({ sample: index, time: index / sampleRate, jump });
      if (candidates.length >= 12) break;
    }
  }

  return candidates.filter(({ time }) => time > 0.05 && time < duration - 0.05);
}

function hannWindow(size: number): Float64Array {
  return Float64Array.from(
    { length: size },
    (_, index) => 0.5 * (1 - Math.cos((2 * Math.PI * index) / (size - 1))),
  );
}

function fft(real: Float64Array, imag: Float64Array): void {
  const length = real.length;
  for (let index = 1, reversed = 0; index < length; index++) {
    let bit = length >> 1;
    for (; reversed & bit; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    if (index < reversed) {
      [real[index], real[reversed]] = [real[reversed], real[index]];
      [imag[index], imag[reversed]] = [imag[reversed], imag[index]];
    }
  }

  for (let width = 2; width <= length; width <<= 1) {
    const angle = (-2 * Math.PI) / width;
    const widthCos = Math.cos(angle);
    const widthSin = Math.sin(angle);
    for (let offset = 0; offset < length; offset += width) {
      let currentCos = 1;
      let currentSin = 0;
      for (let index = 0; index < width / 2; index++) {
        const leftReal = real[offset + index];
        const leftImag = imag[offset + index];
        const rightIndex = offset + index + width / 2;
        const rightReal = real[rightIndex] * currentCos - imag[rightIndex] * currentSin;
        const rightImag = real[rightIndex] * currentSin + imag[rightIndex] * currentCos;
        real[offset + index] = leftReal + rightReal;
        imag[offset + index] = leftImag + rightImag;
        real[rightIndex] = leftReal - rightReal;
        imag[rightIndex] = leftImag - rightImag;
        const nextCos = currentCos * widthCos - currentSin * widthSin;
        currentSin = currentCos * widthSin + currentSin * widthCos;
        currentCos = nextCos;
      }
    }
  }
}

function mean(values: number[], start: number, end: number): number {
  let total = 0;
  for (let index = start; index < end; index++) total += values[index];
  return end > start ? total / (end - start) : -120;
}

function percentile(sorted: number[], ratio: number): number {
  if (!sorted.length) return -120;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function clampByte(value: number): number {
  return Math.round(clamp(value, 0, 255));
}
