// Same order cohort as imbusy/src/sim/{rng,atlas/fulfillment}.rs.
// All arithmetic here is unsigned 64-bit. Run once per batch, never while painting.
import type { ManifestFile } from './catalog.ts'
const u64 = (n: bigint) => BigInt.asUintN(64, n)
const rotate = (n: bigint, nbits: bigint) => u64((n << nbits) | (n >> (64n - nbits)))
function random(seed: bigint) {
  const step = 0x9e37_79b9_7f4a_7c15n
  let value = seed ^ step
  const split = () => {
    let z = (value = u64(value + step))
    z = u64((z ^ (z >> 30n)) * 0xbf58_476d_1ce4_e5b9n)
    z = u64((z ^ (z >> 27n)) * 0x94d0_49bb_1331_11ebn)
    return z ^ (z >> 31n)
  }
  let a = split(),
    b = split(),
    c = split(),
    d = split()
  return (limit: number) => {
    const n = u64(rotate(u64(a + d), 23n) + a)
    const t = u64(b << 17n)
    c ^= a
    d ^= b
    b ^= c
    a ^= d
    c ^= t
    d = rotate(d, 45n)
    return Number(n % BigInt(limit))
  }
}

export type DemoOrder = { id: number; held: boolean; paid: boolean }
export interface Manifest {
  // IDs, not just totals. A repeated callback must not create an extra shipment.
  expected: readonly number[]
  received: readonly number[]
  affectedOrder: number | null
}

export function makeBatch(seed: number, round: number) {
  const rng = random(BigInt(seed) ^ (BigInt(round) << 32n))
  const sequence = round - 1
  const draw = random(rotate(BigInt(seed), 17n) ^ BigInt(Math.floor(sequence / 4)) ^ 0x53af_e103n)
  const cases = [3, 1, 2, 0]
  const offset = sequence < 4 ? 1 : 0
  for (let i = 3; i > offset; i--) {
    const j = offset + draw(i - offset + 1)
    ;[cases[i], cases[j]] = [cases[j]!, cases[i]!]
  }
  const flags = cases[sequence % 4]!
  const total = 1200
  const orders: DemoOrder[] = []
  for (let id = 1; id <= total; id++) {
    const hold = id === 1 || rng(100) < 95
    const auth = id === 1 || rng(100) < 97
    orders.push({ id, held: hold, paid: auth })
  }
  const all = orders.map((o) => o.id)
  const stock = orders.filter((o) => o.held).map((o) => o.id)
  const payments = orders.filter((o) => o.paid).map((o) => o.id)
  const parcels = orders.filter((o) => o.held && o.paid).map((o) => o.id)
  const control = parcels[0]!
  const duplicate = Boolean(flags & 1),
    missing = Boolean(flags & 2)
  const clean = (ids: number[]): Manifest => ({ expected: ids, received: ids, affectedOrder: null })
  const manifests: Record<ManifestFile, Manifest> = {
    'lines.csv': clean(all),
    'orders.json': clean(all),
    'holds.csv': clean(stock),
    'auth.ndj': duplicate
      ? { expected: payments, received: [...payments, control], affectedOrder: control }
      : clean(payments),
    'boxes.csv': clean(parcels),
    'packed.csv': clean(parcels),
    'track.csv': missing
      ? { expected: parcels, received: parcels.filter((id) => id !== control), affectedOrder: control }
      : clean(parcels),
  }
  return {
    total,
    orders,
    manifests,
    reserved: stock.length,
    paid: payments.length,
    packed: parcels.length,
    duplicate,
    missing,
  }
}
export type Batch = ReturnType<typeof makeBatch>
