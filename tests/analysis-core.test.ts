import { describe, expect, it } from "vitest";
import {
  analyzeSignal,
  calculateTimeDomainStats,
  estimateCutoff,
  findDiscontinuities,
} from "../src/audio/analysis-core";

describe("audio analysis core", () => {
  it("calculates peak, RMS and crest factor for a sine wave", () => {
    const sampleRate = 44100;
    const signal = sineWave(1000, sampleRate, 1, 0.5);
    const stats = calculateTimeDomainStats(signal, sampleRate);

    expect(stats.peak).toBeCloseTo(0.5, 2);
    expect(stats.rms).toBeCloseTo(0.5 / Math.sqrt(2), 2);
    expect(stats.crestDb).toBeCloseTo(3.01, 1);
    expect(stats.clipped).toBe(0);
  });

  it("detects clipped samples", () => {
    const signal = new Float32Array([0, 1, -1, 0.2, 0.999]);
    const stats = calculateTimeDomainStats(signal, 44100);

    expect(stats.clipped).toBe(3);
    expect(stats.clippingPercent).toBeCloseTo(60, 3);
  });

  it("finds a sharp synthetic spectral cutoff", () => {
    const spectrum = Array.from({ length: 2048 }, (_, index) => {
      const frequency = (index / 2048) * 22050;
      return frequency < 16000 ? -30 : -95;
    });
    const cutoff = estimateCutoff(spectrum, 44100, -20);

    expect(cutoff.sharp).toBe(true);
    expect(cutoff.hz).toBeGreaterThan(15500);
    expect(cutoff.hz).toBeLessThan(16500);
    expect(cutoff.dropDb).toBeGreaterThan(20);
  });

  it("detects an isolated discontinuity", () => {
    const sampleRate = 1000;
    const signal = new Float32Array(sampleRate * 2);
    signal.fill(0.1);
    signal[1000] = 0.95;
    const cuts = findDiscontinuities(signal, sampleRate, 2);

    expect(cuts.some(({ time }) => Math.abs(time - 1) < 0.01)).toBe(true);
  });

  it("runs the complete FFT pipeline", () => {
    const sampleRate = 44100;
    const signal = sineWave(1000, sampleRate, 1, 0.5);
    const result = analyzeSignal(signal, {
      sampleRate,
      duration: 1,
      maxFrames: 50,
      fftSize: 1024,
    });

    expect(result.frameCount).toBeGreaterThan(1);
    expect(result.binCount).toBe(512);
    expect(result.spectrogram).toHaveLength(result.frameCount * result.binCount);
  });
});

function sineWave(
  frequency: number,
  sampleRate: number,
  duration: number,
  amplitude: number,
): Float32Array {
  return Float32Array.from(
    { length: sampleRate * duration },
    (_, index) => amplitude * Math.sin((2 * Math.PI * frequency * index) / sampleRate),
  );
}
