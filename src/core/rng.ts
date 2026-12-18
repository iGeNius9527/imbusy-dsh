/**
 * Deterministic 32/53-bit SplitMix / Mulberry32 PRNG (`FastRng`)
 * for reproducible layouts, organic jitter, and zero-flake tests.
 */
export class FastRng {
  private state: number

  constructor(seed: number) {
    const normalized = (Math.trunc(seed) >>> 0) || 0x9e3779b9
    this.state = normalized
  }

  static fromSeed(seed?: number): FastRng {
    if (seed !== undefined && Number.isFinite(seed)) {
      return new FastRng(seed)
    }
    const entropy = ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0
    return new FastRng(entropy || 0x517cc1b7)
  }

  /** Returns an unsigned 32-bit integer in `[0, 2^32 - 1]`. */
  nextU32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (t ^ (t >>> 14)) >>> 0
  }

  /** Returns a float in `[0, 1)`. */
  nextFloat(): number {
    return this.nextU32() / 4294967296
  }

  /** Returns an integer in `[0, maxExclusive - 1]`. */
  below(maxExclusive: number): number {
    if (maxExclusive <= 1) return 0
    return this.nextU32() % Math.floor(maxExclusive)
  }

  /** Returns an integer in `[minInclusive, maxInclusive]`. */
  rangeInclusive(minInclusive: number, maxInclusive: number): number {
    const lo = Math.ceil(Math.min(minInclusive, maxInclusive))
    const hi = Math.floor(Math.max(minInclusive, maxInclusive))
    if (hi <= lo) return lo
    return lo + this.below(hi - lo + 1)
  }

  /** Forks an independent child RNG stream. */
  fork(): FastRng {
    return new FastRng(this.nextU32() ^ 0x85ebca6b)
  }

  /** Fisher-Yates in-place shuffle. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = this.below(i + 1)
      const tmp = items[i]!
      items[i] = items[j]!
      items[j] = tmp
    }
    return items
  }
}

/** Deterministic integer hash mixer used by BSP layout partitioning. */
export function mix32(seed: number, depth: number, count: number): number {
  let h = (seed ^ Math.imul(depth + 1, 0x9e3779b9) ^ Math.imul(count, 0x85ebca6b)) >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 0x7feb352d) >>> 0
  h ^= h >>> 15
  h = Math.imul(h, 0x846ca68b) >>> 0
  h ^= h >>> 16
  return h >>> 0
}
