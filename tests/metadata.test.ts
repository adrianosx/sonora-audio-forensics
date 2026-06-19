import { describe, expect, it } from "vitest";
import { extensionOf, isLosslessExtension } from "../src/audio/metadata";

describe("container helpers", () => {
  it("normalizes extensions", () => {
    expect(extensionOf("Track.Final.FLAC")).toBe("flac");
    expect(extensionOf("audio")).toBe("audio");
  });

  it("classifies common lossless containers", () => {
    expect(isLosslessExtension("flac")).toBe(true);
    expect(isLosslessExtension("WAV")).toBe(true);
    expect(isLosslessExtension("mp3")).toBe(false);
  });
});
