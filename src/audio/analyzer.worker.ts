/// <reference lib="webworker" />

import { analyzeSignal } from "./analysis-core";
import type { WorkerRequest, WorkerResponse } from "../types";

const worker = self as DedicatedWorkerGlobalScope;

worker.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type !== "analyze") return;
  const signal = new Float32Array(data.samples);
  const result = analyzeSignal(signal, {
    sampleRate: data.sampleRate,
    duration: data.duration,
    maxFrames: data.maxFrames,
    fftSize: data.fftSize,
    onProgress: (value) => {
      worker.postMessage({ type: "progress", value } satisfies WorkerResponse);
    },
  });

  const spectrogram = new Uint8Array(result.spectrogram).buffer;
  worker.postMessage(
    {
      type: "complete",
      result: { ...result, spectrogram },
    } satisfies WorkerResponse,
    [spectrogram],
  );
};

export {};
