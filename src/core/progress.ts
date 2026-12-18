/**
 * Zeno / Exponential-Asymptotic variable-speed filament progression engine.
 *
 * Faithful 1:1 mathematical port of `imbusy/src/sim/progress.rs`:
 * 1. Strictly monotonic (`dp/dt > 0`) while active — never stalls or reverses.
 * 2. Visibly never reaches destination early: asymptotically approaches `WIRE_CEILING = 0.85 < 1.0`,
 *    preserving a crisp unlit dotted runway `[pos .. 1.0]` until the task genuinely completes.
 * 3. Organic fast/slow breathing (`sin` + `cos` harmonic velocity modulation) between
 *    contemplative Thinking crawls and rapid Coding surges.
 * 4. Rapid post-completion catch-up sprint (`beginFinishSnap()`): accelerates seamlessly from
 *    the current filament tip across `[pos .. 1.0]` in ~380ms straight into downstream ports!
 */

export const WIRE_CEILING = 0.85

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export class AsymptoticProgress {
  private pos = 0
  private elapsedSec = 0
  private phaseSeed: number
  private finishing = false
  private done = false

  constructor(phaseSeed: number, initialPos?: number) {
    this.phaseSeed = phaseSeed
    if (initialPos !== undefined) {
      const clamped = clamp(initialPos, 0, WIRE_CEILING - 0.02)
      this.pos = clamped
      this.elapsedSec = clamped * 5
    }
  }

  static withInitialPos(phaseSeed: number, initialPos: number): AsymptoticProgress {
    return new AsymptoticProgress(phaseSeed, initialPos)
  }

  markCompletedInstantly(): void {
    this.pos = 1
    this.finishing = false
    this.done = true
  }

  reset(newSeed: number): void {
    this.pos = 0
    this.elapsedSec = 0
    this.phaseSeed = newSeed
    this.finishing = false
    this.done = false
  }

  /** Triggers the rapid post-completion sprint closing the remaining `(pos .. 1.0]` wire gap. */
  beginFinishSnap(): void {
    if (!this.done) {
      this.finishing = true
    }
  }

  isFinishing(): boolean {
    return this.finishing
  }

  isDone(): boolean {
    return this.done
  }

  /** Continuous normalized wire reach in `0.0 ..= 1.0` (`< 0.85` while working, `1.0` on arrival). */
  value(): number {
    return this.pos
  }

  /** Integer percentage (`0..84` while working, `1..99` during finish sprint, `100` when done). */
  pct(): number {
    if (this.done) return 100
    if (this.finishing) return clamp(Math.round(this.pos * 100), 1, 99)
    return clamp(Math.floor(this.pos * 100), 0, 84)
  }

  /**
   * Advances continuous wire reach by `dtMs`.
   * Returns `true` on the exact tick that the post-completion sprint touches `1.0`!
   */
  tick(dtMs: number, phaseSpeedFactor: number, stepHint: number): boolean {
    if (this.done || dtMs <= 0) return false

    const dt = dtMs / 1000
    this.elapsedSec += dt

    if (this.finishing) {
      const decay = Math.exp(-9.5 * dt)
      this.pos = 1 - (1 - this.pos) * decay + 0.95 * dt
      if (this.pos >= 0.998) {
        this.pos = 1
        this.finishing = false
        this.done = true
        return true
      }
      return false
    }

    const t = this.elapsedSec
    const s = this.phaseSeed
    const w1 = Math.sin(t * 2.2 + s)
    const w2 = Math.cos(t * 4.9 + s * 2.13)
    const wave = clamp(1 + 0.5 * w1 + 0.32 * w2, 0.25, 1.9)

    let rate = 0.22 * clamp(phaseSpeedFactor, 0.22, 2.5) * wave
    const softTarget = clamp(stepHint * 0.78, 0.04, WIRE_CEILING - 0.03)
    if (softTarget > this.pos + 0.12) {
      rate *= 1 + (softTarget - this.pos) * 1.5
    } else if (this.pos > softTarget + 0.14) {
      rate *= 0.4
    }

    rate = Math.max(0.032, rate)
    const decay = Math.exp(-rate * dt)
    const next = WIRE_CEILING - (WIRE_CEILING - this.pos) * decay
    if (next > this.pos) {
      this.pos = Math.min(next, WIRE_CEILING - 1e-4)
    }
    return false
  }
}
