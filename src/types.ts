export interface CutoffEstimate {
  hz: number;
  sharp: boolean;
  dropDb: number;
  confidence: number;
  threshold: number;
}

export interface AudioStats {
  peak: number;
  rms: number;
  peakDb: number;
  rmsDb: number;
  crestDb: number;
  loudnessRange: number;
  clipped: number;
  clippingPercent: number;
}

export interface Discontinuity {
  sample: number;
  time: number;
  jump: number;
}

export interface AnalysisResult {
  spectrogram: Uint8Array;
  frameCount: number;
  binCount: number;
  fftSize: number;
  hop: number;
  spectrumDb: number[];
  activeRatio: number[];
  cutoff: CutoffEstimate;
  stats: AudioStats;
  discontinuities: Discontinuity[];
}

export interface SerializableAnalysisResult extends Omit<AnalysisResult, "spectrogram"> {
  spectrogram: ArrayBuffer;
}

export interface ContainerMetadata {
  container: string;
  declaredLossless: boolean;
  channels?: number;
  sampleRate?: number;
  bitDepth?: number;
}

export type FindingSeverity = "info" | "good" | "warning" | "danger";

export interface Finding {
  severity: FindingSeverity;
  title: string;
  text: string;
}

export interface Verdict {
  level: "good" | "warning" | "danger";
  icon: string;
  title: string;
  subtitle: string;
  confidence: number;
  note: string;
}

export interface AnalysisReport {
  verdict: Verdict;
  findings: Finding[];
  bitrate: number;
  cutoff: CutoffEstimate;
  stats: AudioStats;
}

export interface WorkerRequest {
  type: "analyze";
  samples: ArrayBuffer;
  sampleRate: number;
  duration: number;
  maxFrames?: number;
  fftSize?: number;
}

export type WorkerResponse =
  | { type: "progress"; value: number }
  | { type: "complete"; result: SerializableAnalysisResult };
