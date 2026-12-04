import { describe, expect, it, vi } from "vitest";
import { createGachaSoundEngine } from "./sfx";

interface ScheduledEvent {
  kind: "osc" | "noise";
  start: number;
  stop: number;
  freq?: number;
}

function createMockAudioContext() {
  const events: ScheduledEvent[] = [];
  const makeParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const ctx = {
    currentTime: 1.0,
    sampleRate: 44100,
    state: "running" as AudioContextState,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: vi.fn(() => ({ gain: makeParam(), connect: vi.fn() })),
    createDynamicsCompressor: vi.fn(() => ({
      threshold: makeParam(),
      knee: makeParam(),
      ratio: makeParam(),
      attack: makeParam(),
      release: makeParam(),
      connect: vi.fn(),
    })),
    createDelay: vi.fn(() => ({ delayTime: makeParam(), connect: vi.fn() })),
    createBiquadFilter: vi.fn(() => ({
      type: "bandpass",
      frequency: makeParam(),
      Q: makeParam(),
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    })),
    createOscillator: vi.fn(() => {
      const freq = makeParam();
      let recordedStart = 0;
      return {
        type: "sine",
        frequency: freq,
        detune: makeParam(),
        connect: vi.fn(),
        start: vi.fn((t = 0) => {
          recordedStart = t;
        }),
        stop: vi.fn((t = 0) => {
          events.push({ kind: "osc", start: recordedStart, stop: t });
        }),
      };
    }),
    createBufferSource: vi.fn(() => {
      let recordedStart = 0;
      return {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn((t = 0) => {
          recordedStart = t;
        }),
        stop: vi.fn((t = 0) => {
          events.push({ kind: "noise", start: recordedStart, stop: t });
        }),
      };
    }),
  };
  return { ctx: ctx as unknown as AudioContext, events };
}

describe("procedural gacha sound engine", () => {
  it("silently no-ops when disabled or when Web Audio is unavailable", () => {
    const { ctx, events } = createMockAudioContext();
    const muted = createGachaSoundEngine({
      initialEnabled: false,
      createContext: () => ctx,
    });
    muted.playReveal("UR");
    muted.playPackAcquire("special", 5);
    expect(events).toHaveLength(0);

    const noAudio = createGachaSoundEngine({
      initialEnabled: true,
      createContext: () => null,
    });
    expect(() => noAudio.playReveal("SSR")).not.toThrow();
    expect(() => noAudio.playTearTick(0.5)).not.toThrow();
  });

  it("syncs SR cross-blade (110ms), SSR shrapnel fanfare (340ms), and UR shatter (340ms) + ascension (620ms)", () => {
    // SR: verify blade A at 0ms, cross-blade B at +110ms, chord tail
    const srMock = createMockAudioContext();
    const sr = createGachaSoundEngine({ createContext: () => srMock.ctx });
    sr.playReveal("SR");
    const srStarts = srMock.events.map((e) => Number((e.start - 1.0).toFixed(3)));
    expect(srStarts).toContain(0);
    expect(srStarts).toContain(0.11);
    expect(srStarts.some((s) => s >= 0.21)).toBe(true);

    // SSR: verify pillar at 0ms and shrapnel corona bloom at +340ms
    const ssrMock = createMockAudioContext();
    const ssr = createGachaSoundEngine({ createContext: () => ssrMock.ctx });
    ssr.playReveal("SSR");
    const ssrStarts = ssrMock.events.map((e) => Number((e.start - 1.0).toFixed(3)));
    expect(ssrStarts).toContain(0);
    expect(ssrStarts).toContain(0.34);
    expect(ssrMock.events.length).toBeGreaterThan(srMock.events.length);

    // UR: verify gold fakeout at 0ms, prism shatter at +340ms, and 3-ring ascension at +620ms
    const urMock = createMockAudioContext();
    const ur = createGachaSoundEngine({ createContext: () => urMock.ctx });
    ur.playReveal("UR");
    const urStarts = urMock.events.map((e) => Number((e.start - 1.0).toFixed(3)));
    expect(urStarts).toContain(0);
    expect(urStarts).toContain(0.34);
    expect(urStarts).toContain(0.62);
    expect(urMock.events.length).toBeGreaterThan(ssrMock.events.length);
  });

  it("produces tactile pack acquire cascades, tear ticks, and toggleable mute", () => {
    const mock = createMockAudioContext();
    const sfx = createGachaSoundEngine({ createContext: () => mock.ctx });
    sfx.playTearTick(0.25);
    sfx.playTearTick(0.26); // throttled same bucket
    const afterTick = mock.events.length;
    expect(afterTick).toBeGreaterThan(0);

    sfx.playPackAcquire("featured", 5);
    expect(mock.events.length).toBeGreaterThan(afterTick + 10);

    const beforeMute = mock.events.length;
    sfx.setEnabled(false);
    sfx.playLevelUp();
    sfx.playAchievement();
    expect(mock.events.length).toBe(beforeMute);
  });
});
