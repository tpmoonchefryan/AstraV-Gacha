export type RngSource = () => number;

/** Deterministic Mulberry32 PRNG */
export function createSeededRng(seed: number): RngSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng: RngSource, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

export function pickWeighted<T>(
  rng: RngSource,
  entries: readonly { item: T; weight: number }[],
): T {
  const positive = entries.filter((e) => e.weight > 0);
  if (positive.length === 0) {
    return entries[0].item;
  }
  const total = positive.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of positive) {
    r -= e.weight;
    if (r <= 0) return e.item;
  }
  return positive[positive.length - 1].item;
}

export function pickRandom<T>(rng: RngSource, arr: readonly T[]): T {
  return arr[randInt(rng, 0, arr.length - 1)];
}
