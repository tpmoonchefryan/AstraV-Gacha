import type { PackTier, Rarity } from "../engine/types";

export type AudioRarity = "n" | "r" | "sr" | "ssr" | "ur";

export function normalizeAudioRarity(rarity: Rarity | AudioRarity): AudioRarity {
  return rarity.toLowerCase() as AudioRarity;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function vibrateSafe(pattern: number | number[]) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore restricted/unsupported vibration APIs
  }
}

export interface GachaSoundEngine {
  isEnabled: () => boolean;
  setEnabled: (enabled: boolean) => void;
  unlock: () => void;
  playUiTap: () => void;
  playTearTick: (progress: number) => void;
  playTearSnap: (rarity?: Rarity | AudioRarity) => void;
  playCardFlip: (rarity?: Rarity | AudioRarity) => void;
  playReveal: (rarity: Rarity | AudioRarity) => void;
  playNewDiscovery: () => void;
  playBatchSummary: (topRarity: Rarity | AudioRarity) => void;
  playPackAcquire: (tier?: PackTier, count?: number) => void;
  playLevelUp: () => void;
  playAchievement: () => void;
  playExchange: () => void;
  playFavorite: (favorited: boolean) => void;
}

export interface CreateSoundEngineOptions {
  initialEnabled?: boolean;
  createContext?: () => AudioContext | null;
}

const PACK_TIER_BASE_FREQ: Record<PackTier, number> = {
  base: 523.25,     // C5
  advanced: 587.33, // D5
  rare: 659.25,     // E5
  featured: 783.99, // G5
  special: 880.0,   // A5
};

/**
 * Procedural Web Audio synthesizer for AstraV Gacha.
 * Zero network assets, works 100% offline, and aligns cut-in audio events
 * to TCRN CollectibleStage animation keyframes:
 * - SR: 0ms blade A, 110ms cross-blade B, 210ms amethyst chord
 * - SSR: 0ms golden pillar, 340ms shrapnel corona fanfare
 * - UR: 0ms gold fakeout + tension riser, 340ms prism shatter + sub-drop, 620ms prismatic ascension
 */
export function createGachaSoundEngine(
  options: CreateSoundEngineOptions = {},
): GachaSoundEngine {
  let enabled = options.initialEnabled ?? true;
  let ctx: AudioContext | null = null;
  let dryBus: GainNode | null = null;
  let shimmerBus: GainNode | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let lastTearTickStep = -1;
  let lastTearTickAt = 0;

  function ensureContext(): AudioContext | null {
    if (!enabled) return null;
    if (!ctx) {
      if (options.createContext) {
        ctx = options.createContext();
      } else {
        const Ctor = getAudioContextCtor();
        if (!Ctor) return null;
        try {
          ctx = new Ctor();
        } catch {
          return null;
        }
      }
      if (!ctx) return null;

      // Build master chain: dry + airy stereo shimmer echo -> compressor -> masterGain -> destination
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.82;

      const destination: AudioNode =
        typeof ctx.createDynamicsCompressor === "function"
          ? (() => {
              const comp = ctx.createDynamicsCompressor();
              comp.threshold.value = -12;
              comp.knee.value = 16;
              comp.ratio.value = 6;
              comp.attack.value = 0.004;
              comp.release.value = 0.16;
              comp.connect(masterGain!);
              masterGain!.connect(ctx!.destination);
              return comp;
            })()
          : (() => {
              masterGain!.connect(ctx!.destination);
              return masterGain!;
            })();

      dryBus = ctx.createGain();
      dryBus.gain.value = 1.0;
      dryBus.connect(destination);

      shimmerBus = ctx.createGain();
      shimmerBus.gain.value = 0.34;
      if (typeof ctx.createDelay === "function" && typeof ctx.createBiquadFilter === "function") {
        const delayA = ctx.createDelay(0.5);
        delayA.delayTime.value = 0.082;
        const delayB = ctx.createDelay(0.5);
        delayB.delayTime.value = 0.148;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 650;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 7200;
        const fb = ctx.createGain();
        fb.gain.value = 0.34;

        shimmerBus.connect(hp);
        hp.connect(lp);
        lp.connect(delayA);
        lp.connect(delayB);
        delayA.connect(destination);
        delayB.connect(destination);
        delayB.connect(fb);
        fb.connect(delayA);
      } else {
        shimmerBus.connect(destination);
      }

      if (typeof ctx.createBuffer === "function") {
        const length = Math.max(1, Math.floor(ctx.sampleRate * 1.2));
        noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const channel = noiseBuffer.getChannelData(0);
        // Slightly warm pink-ish noise
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          channel[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.48) * 0.26));
        }
      }
    }

    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  }

  function tone(
    c: AudioContext,
    opts: {
      freq: number;
      endFreq?: number;
      type?: OscillatorType;
      start: number;
      dur: number;
      gain: number;
      attack?: number;
      detune?: number;
      wet?: number;
    },
  ) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(18, opts.endFreq),
        opts.start + opts.dur,
      );
    }
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, opts.start);

    const atk = opts.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, opts.start);
    g.gain.linearRampToValueAtTime(opts.gain, opts.start + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

    osc.connect(g);
    g.connect(dryBus!);
    if (opts.wet && shimmerBus) {
      const wg = c.createGain();
      wg.gain.value = opts.wet;
      g.connect(wg);
      wg.connect(shimmerBus);
    }
    osc.start(opts.start);
    osc.stop(opts.start + opts.dur + 0.02);
  }

  /** Crystalline celesta/glockenspiel bell voice with sparkling overtones. */
  function bell(
    c: AudioContext,
    opts: {
      freq: number;
      start: number;
      dur: number;
      gain: number;
      brightness?: number;
      wet?: number;
    },
  ) {
    const bright = opts.brightness ?? 1.0;
    tone(c, {
      freq: opts.freq,
      type: "sine",
      start: opts.start,
      dur: opts.dur,
      gain: opts.gain,
      attack: 0.004,
      wet: opts.wet ?? 0.45,
    });
    tone(c, {
      freq: opts.freq * 2,
      type: "triangle",
      start: opts.start,
      dur: opts.dur * 0.62,
      gain: opts.gain * 0.34 * bright,
      attack: 0.003,
      wet: (opts.wet ?? 0.45) * 0.6,
    });
    tone(c, {
      freq: opts.freq * 3.01,
      type: "sine",
      start: opts.start,
      dur: opts.dur * 0.32,
      gain: opts.gain * 0.16 * bright,
      attack: 0.002,
      wet: opts.wet ?? 0.45,
    });
  }

  /** Warm brass/choir swell for SSR & UR celestial fanfares. */
  function brassPad(
    c: AudioContext,
    opts: {
      freq: number;
      start: number;
      dur: number;
      gain: number;
      attack?: number;
      filterPeak?: number;
    },
  ) {
    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(opts.freq, opts.start);
    osc2.frequency.setValueAtTime(opts.freq * 1.003, opts.start);

    const g = c.createGain();
    const atk = opts.attack ?? 0.05;
    g.gain.setValueAtTime(0.0001, opts.start);
    g.gain.linearRampToValueAtTime(opts.gain, opts.start + atk);
    g.gain.setValueAtTime(opts.gain * 0.86, opts.start + opts.dur * 0.52);
    g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

    if (typeof c.createBiquadFilter === "function") {
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 1.4;
      const peak = opts.filterPeak ?? opts.freq * 5.2;
      lp.frequency.setValueAtTime(Math.max(240, opts.freq * 1.6), opts.start);
      lp.frequency.exponentialRampToValueAtTime(Math.min(9500, peak), opts.start + atk * 1.8);
      lp.frequency.exponentialRampToValueAtTime(Math.max(320, opts.freq * 2.1), opts.start + opts.dur);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
    } else {
      osc1.connect(g);
      osc2.connect(g);
    }

    g.connect(dryBus!);
    if (shimmerBus) {
      const wg = c.createGain();
      wg.gain.value = 0.5;
      g.connect(wg);
      wg.connect(shimmerBus);
    }
    osc1.start(opts.start);
    osc2.start(opts.start);
    osc1.stop(opts.start + opts.dur + 0.03);
    osc2.stop(opts.start + opts.dur + 0.03);
  }

  function noiseBurst(
    c: AudioContext,
    opts: {
      start: number;
      dur: number;
      gain: number;
      filterType?: BiquadFilterType;
      freq: number;
      endFreq?: number;
      q?: number;
      wet?: number;
    },
  ) {
    if (!noiseBuffer || typeof c.createBufferSource !== "function") return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, opts.start);
    g.gain.linearRampToValueAtTime(opts.gain, opts.start + Math.min(0.012, opts.dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

    if (typeof c.createBiquadFilter === "function") {
      const filter = c.createBiquadFilter();
      filter.type = opts.filterType ?? "bandpass";
      filter.Q.value = opts.q ?? 2.2;
      filter.frequency.setValueAtTime(opts.freq, opts.start);
      if (opts.endFreq !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(80, opts.endFreq),
          opts.start + opts.dur,
        );
      }
      src.connect(filter);
      filter.connect(g);
    } else {
      src.connect(g);
    }
    g.connect(dryBus!);
    if (opts.wet && shimmerBus) {
      const wg = c.createGain();
      wg.gain.value = opts.wet;
      g.connect(wg);
      wg.connect(shimmerBus);
    }
    src.start(opts.start);
    src.stop(opts.start + opts.dur + 0.02);
  }

  function playRevealSr(c: AudioContext, t: number) {
    // 0ms: Amethyst Blade A diagonal slash + sub punch
    noiseBurst(c, { start: t, dur: 0.2, gain: 0.34, filterType: "bandpass", freq: 1200, endFreq: 6800, q: 3.0, wet: 0.35 });
    tone(c, { freq: 118, endFreq: 46, type: "sine", start: t, dur: 0.2, gain: 0.32, attack: 0.004 });
    tone(c, { freq: 920, endFreq: 1480, type: "triangle", start: t, dur: 0.14, gain: 0.14, attack: 0.003, wet: 0.45 });

    // 110ms: Amethyst Blade B cross-slash (exact match to .tcrn-sr-blade--b 110ms delay)
    const t2 = t + 0.11;
    noiseBurst(c, { start: t2, dur: 0.22, gain: 0.38, filterType: "bandpass", freq: 1900, endFreq: 8800, q: 3.4, wet: 0.45 });
    tone(c, { freq: 1320, endFreq: 2120, type: "sine", start: t2, dur: 0.18, gain: 0.16, attack: 0.002, wet: 0.55 });
    bell(c, { freq: 1174.66, start: t2 + 0.02, dur: 0.55, gain: 0.16, brightness: 1.25 });

    // 210ms: Radiant violet chord arpeggio synced with expanding cut-in ring
    const notes = [440, 554.37, 659.25, 880, 987.77, 1318.51]; // A major9/amethyst sparkle
    notes.forEach((freq, i) => {
      bell(c, { freq, start: t + 0.21 + i * 0.055, dur: 0.72, gain: 0.13 + i * 0.006, brightness: 1.15, wet: 0.6 });
    });
    vibrateSafe([16, 45, 24]);
  }

  function playRevealSsr(c: AudioContext, t: number) {
    // 0ms: Florentine Golden Pillar rising impact + warm brass fifth swell
    tone(c, { freq: 126, endFreq: 44, type: "sine", start: t, dur: 0.38, gain: 0.42, attack: 0.005 });
    noiseBurst(c, { start: t, dur: 0.36, gain: 0.28, filterType: "bandpass", freq: 520, endFreq: 4200, q: 1.6, wet: 0.5 });
    brassPad(c, { freq: 293.66, start: t + 0.01, dur: 0.85, gain: 0.13, attack: 0.05 }); // D4
    brassPad(c, { freq: 440.0, start: t + 0.03, dur: 0.85, gain: 0.12, attack: 0.06 });  // A4
    bell(c, { freq: 587.33, start: t + 0.06, dur: 0.7, gain: 0.15, brightness: 1.1 });   // D5
    bell(c, { freq: 880.0, start: t + 0.16, dur: 0.75, gain: 0.15, brightness: 1.15 });  // A5

    // 340ms: Exact sync to fireParticles("ssr", 0.25, "shrapnel") — Golden Corona triumphant fanfare!
    const tBloom = t + 0.34;
    tone(c, { freq: 146.83, endFreq: 55, type: "sine", start: tBloom, dur: 0.42, gain: 0.36, attack: 0.004 });
    noiseBurst(c, { start: tBloom, dur: 0.28, gain: 0.24, filterType: "highpass", freq: 2600, endFreq: 7500, q: 1.2, wet: 0.6 });
    // Rich Dmaj9 brass bloom
    [293.66, 369.99, 440.0, 554.37, 659.25].forEach((freq, i) => {
      brassPad(c, { freq, start: tBloom + i * 0.018, dur: 1.25, gain: 0.095, attack: 0.035, filterPeak: 6800 });
    });
    // Sparkling golden bell rain
    const sparkle = [587.33, 739.99, 880.0, 1108.73, 1174.66, 1479.98, 1760.0];
    sparkle.forEach((freq, i) => {
      bell(c, { freq, start: tBloom + 0.04 + i * 0.068, dur: 0.95, gain: 0.13, brightness: 1.35, wet: 0.75 });
    });
    vibrateSafe([24, 50, 42, 40, 20]);
  }

  function playRevealUr(c: AudioContext, t: number) {
    // Phase 1 (0ms–330ms): SSR Gold Glint fakeout + rapidly rising crystalline prism tension!
    tone(c, { freq: 120, endFreq: 54, type: "sine", start: t, dur: 0.3, gain: 0.34, attack: 0.005 });
    brassPad(c, { freq: 293.66, start: t, dur: 0.34, gain: 0.12, attack: 0.04 });
    // Tension shimmer pitch bend anticipating the shatter at 340ms
    tone(c, { freq: 659.25, endFreq: 1975.53, type: "triangle", start: t + 0.03, dur: 0.3, gain: 0.14, attack: 0.04, wet: 0.6 });
    tone(c, { freq: 880.0, endFreq: 2637.02, type: "sine", start: t + 0.06, dur: 0.27, gain: 0.11, attack: 0.04, wet: 0.6 });
    noiseBurst(c, { start: t + 0.04, dur: 0.29, gain: 0.24, filterType: "bandpass", freq: 900, endFreq: 7600, q: 2.0, wet: 0.45 });

    // Phase 2 (340ms EXACT match to Collectibles.js line 326): PRISMATIC OPAL GLASS SHATTER + SUB DROP!
    const tShatter = t + 0.34;
    // Deep cinematic sub-bass drop
    tone(c, { freq: 155, endFreq: 34, type: "sine", start: tShatter, dur: 0.56, gain: 0.5, attack: 0.003 });
    tone(c, { freq: 78, endFreq: 32, type: "triangle", start: tShatter, dur: 0.5, gain: 0.24, attack: 0.004 });
    // Multi-layered glass / crystal prism fracture shards
    noiseBurst(c, { start: tShatter, dur: 0.22, gain: 0.44, filterType: "highpass", freq: 2400, endFreq: 9600, q: 1.5, wet: 0.65 });
    const shards = [2349.32, 3135.96, 4186.01, 5274.04, 6271.93, 7902.13];
    shards.forEach((freq, i) => {
      tone(c, {
        freq,
        endFreq: freq * (i % 2 === 0 ? 0.94 : 1.07),
        type: "sine",
        start: tShatter + i * 0.014,
        dur: 0.24 + (i % 3) * 0.07,
        gain: 0.14 - i * 0.012,
        attack: 0.001,
        wet: 0.8,
      });
    });

    // Phase 3 (620ms EXACT match to 340+280ms shrapnel burst): 3-Ring Celestial Prismatic Ascension!
    const tAscend = t + 0.62;
    noiseBurst(c, { start: tAscend, dur: 0.34, gain: 0.22, filterType: "highpass", freq: 3200, endFreq: 9200, q: 1.0, wet: 0.75 });
    // Lush Cmaj9/add13 celestial brass chord
    [261.63, 392.0, 493.88, 587.33, 659.25, 783.99].forEach((freq, i) => {
      brassPad(c, { freq, start: tAscend + i * 0.022, dur: 1.65, gain: 0.095, attack: 0.045, filterPeak: 8200 });
    });
    // Euphoric ascending diamond arpeggio cascade
    const prismArp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 1975.53, 2093.0];
    prismArp.forEach((freq, i) => {
      bell(c, {
        freq,
        start: tAscend + 0.03 + i * 0.072,
        dur: 1.15,
        gain: 0.135,
        brightness: 1.45,
        wet: 0.85,
      });
    });
    vibrateSafe([20, 40, 65, 35, 45, 35, 30]);
  }

  return {
    isEnabled: () => enabled,
    setEnabled(next: boolean) {
      enabled = next;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(next ? 0.82 : 0.0001, ctx.currentTime, 0.015);
      }
    },
    unlock() {
      if (!enabled) return;
      ensureContext();
    },
    playUiTap() {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      tone(c, { freq: 620, endFreq: 390, type: "triangle", start: t, dur: 0.048, gain: 0.11, attack: 0.002 });
      noiseBurst(c, { start: t, dur: 0.025, gain: 0.05, filterType: "bandpass", freq: 2600, q: 3.0 });
    },
    playTearTick(progress: number) {
      const clamped = Math.max(0, Math.min(1, progress));
      const step = Math.floor(clamped * 18);
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (step === lastTearTickStep && now - lastTearTickAt < 45) return;
      if (clamped < 0.03) {
        lastTearTickStep = -1;
        return;
      }
      lastTearTickStep = step;
      lastTearTickAt = now;

      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      const pitch = 2100 + clamped * 3600;
      noiseBurst(c, {
        start: t,
        dur: 0.042,
        gain: 0.1 + clamped * 0.12,
        filterType: "bandpass",
        freq: pitch,
        endFreq: pitch * 1.25,
        q: 4.2,
        wet: 0.18,
      });
      tone(c, {
        freq: 480 + clamped * 680,
        endFreq: 560 + clamped * 820,
        type: "sine",
        start: t,
        dur: 0.035,
        gain: 0.045 + clamped * 0.05,
        attack: 0.002,
      });
    },
    playTearSnap(rarity: Rarity | AudioRarity = "n") {
      lastTearTickStep = -1;
      const c = ensureContext();
      if (!c) return;
      const r = normalizeAudioRarity(rarity);
      const t = c.currentTime;
      // Crisp holographic foil rip + upward energy whoosh
      noiseBurst(c, { start: t, dur: 0.16, gain: 0.28, filterType: "bandpass", freq: 1600, endFreq: 6200, q: 2.1, wet: 0.35 });
      tone(c, { freq: 150, endFreq: 68, type: "sine", start: t, dur: 0.11, gain: 0.22, attack: 0.003 });
      const sparkFreq = r === "ur" ? 1318.5 : r === "ssr" ? 1174.7 : r === "sr" ? 987.8 : r === "r" ? 880 : 784;
      bell(c, { freq: sparkFreq, start: t + 0.02, dur: 0.34, gain: 0.12, brightness: 1.1 });
      vibrateSafe(14);
    },
    playCardFlip(rarity: Rarity | AudioRarity = "n") {
      const c = ensureContext();
      if (!c) return;
      const r = normalizeAudioRarity(rarity);
      const t = c.currentTime;
      noiseBurst(c, { start: t, dur: 0.12, gain: 0.16, filterType: "bandpass", freq: 900, endFreq: 2800, q: 1.8 });
      const snapFreq = r === "ur" ? 880 : r === "ssr" ? 784 : r === "sr" ? 659.25 : 523.25;
      tone(c, { freq: snapFreq, endFreq: snapFreq * 1.12, type: "triangle", start: t + 0.06, dur: 0.08, gain: 0.09, attack: 0.003 });
    },
    playReveal(rarity: Rarity | AudioRarity) {
      const c = ensureContext();
      if (!c) return;
      const r = normalizeAudioRarity(rarity);
      const t = c.currentTime;
      if (r === "ur") {
        playRevealUr(c, t);
        return;
      }
      if (r === "ssr") {
        playRevealSsr(c, t);
        return;
      }
      if (r === "sr") {
        playRevealSr(c, t);
        return;
      }
      if (r === "r") {
        // R: Crisp silver shimmer + sapphire triad
        noiseBurst(c, { start: t, dur: 0.13, gain: 0.16, filterType: "bandpass", freq: 1800, endFreq: 5200, q: 2.5, wet: 0.35 });
        [587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
          bell(c, { freq, start: t + 0.03 + i * 0.048, dur: 0.52, gain: 0.125, brightness: 1.15, wet: 0.5 });
        });
        vibrateSafe(12);
        return;
      }
      // N: Clean tactile linen flip + warm cozy marimba fifth
      noiseBurst(c, { start: t, dur: 0.1, gain: 0.12, filterType: "bandpass", freq: 1100, endFreq: 2400, q: 1.8 });
      bell(c, { freq: 523.25, start: t + 0.04, dur: 0.32, gain: 0.11, brightness: 0.75, wet: 0.25 });
      bell(c, { freq: 783.99, start: t + 0.11, dur: 0.38, gain: 0.11, brightness: 0.85, wet: 0.3 });
    },
    playNewDiscovery() {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      // Sparkling "NEW!" upper-register celesta motif
      [1318.51, 1661.22, 1975.53].forEach((freq, i) => {
        bell(c, { freq, start: t + i * 0.065, dur: 0.55, gain: 0.1, brightness: 1.35, wet: 0.65 });
      });
    },
    playBatchSummary(topRarity: Rarity | AudioRarity) {
      const c = ensureContext();
      if (!c) return;
      const r = normalizeAudioRarity(topRarity);
      const t = c.currentTime;
      const chord =
        r === "ur"
          ? [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98]
          : r === "ssr"
            ? [587.33, 739.99, 880.0, 1174.66, 1479.98]
            : r === "sr"
              ? [440.0, 554.37, 659.25, 880.0]
              : [523.25, 659.25, 783.99];
      chord.forEach((freq, i) => {
        bell(c, { freq, start: t + i * 0.045, dur: 0.78, gain: 0.12, brightness: 1.2, wet: 0.6 });
      });
    },
    playPackAcquire(tier: PackTier = "base", count = 1) {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      const root = PACK_TIER_BASE_FREQ[tier] ?? 523.25;
      const drops = Math.min(5, Math.max(1, count));
      // Tactile multi-pack landing cascade + celebratory sparkle
      for (let i = 0; i < drops; i++) {
        const dt = t + i * 0.062;
        const mult = [1, 1.125, 1.25, 1.5, 2][i % 5];
        noiseBurst(c, { start: dt, dur: 0.045, gain: 0.1, filterType: "bandpass", freq: 2400 + i * 400, q: 3.0 });
        bell(c, { freq: root * mult, start: dt + 0.01, dur: 0.42, gain: 0.125, brightness: 1.15, wet: 0.45 });
      }
      // Final bright confirmation fifth
      const endT = t + drops * 0.062 + 0.03;
      bell(c, { freq: root * 1.5, start: endT, dur: 0.55, gain: 0.13, brightness: 1.25, wet: 0.55 });
      bell(c, { freq: root * 2.0, start: endT + 0.04, dur: 0.62, gain: 0.13, brightness: 1.3, wet: 0.65 });
      vibrateSafe([12, 24, 18]);
    },
    playLevelUp() {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      fanfare.forEach((freq, i) => {
        bell(c, { freq, start: t + i * 0.07, dur: 0.75, gain: 0.13, brightness: 1.25, wet: 0.6 });
      });
      brassPad(c, { freq: 523.25, start: t + 0.18, dur: 0.9, gain: 0.09, attack: 0.05 });
      vibrateSafe([18, 36, 30]);
    },
    playAchievement() {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      bell(c, { freq: 880, start: t, dur: 0.45, gain: 0.11, brightness: 1.15, wet: 0.5 });
      bell(c, { freq: 1108.73, start: t + 0.08, dur: 0.52, gain: 0.115, brightness: 1.2, wet: 0.55 });
      bell(c, { freq: 1318.51, start: t + 0.16, dur: 0.68, gain: 0.125, brightness: 1.25, wet: 0.65 });
    },
    playExchange() {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      bell(c, { freq: 659.25, start: t, dur: 0.28, gain: 0.11, brightness: 1.0 });
      bell(c, { freq: 987.77, start: t + 0.075, dur: 0.42, gain: 0.13, brightness: 1.2, wet: 0.45 });
      vibrateSafe(12);
    },
    playFavorite(favorited: boolean) {
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      if (favorited) {
        bell(c, { freq: 987.77, start: t, dur: 0.34, gain: 0.11, brightness: 1.25 });
        bell(c, { freq: 1479.98, start: t + 0.06, dur: 0.45, gain: 0.12, brightness: 1.3, wet: 0.55 });
      } else {
        tone(c, { freq: 520, endFreq: 380, type: "sine", start: t, dur: 0.11, gain: 0.08, attack: 0.004 });
      }
    },
  };
}
