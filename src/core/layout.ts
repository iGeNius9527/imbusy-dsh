/**
 * 3 Deterministic Viewport Tiling Strategies (`Bento BSP`, `Swarm Grid`, `Lead + Swarm`)
 * outputting normalized percentage rectangles `{ x, y, w, h }` in `[0..100]`
 * so CSS absolute/grid boxes animate smoothly at Retina resolution!
 */
import type { LayoutStrategyId } from '../types.ts'
import { mix32 } from './rng.ts'

export interface TileRect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

export interface LayoutStrategyMeta {
  readonly id: LayoutStrategyId
  readonly aliases: readonly string[]
  readonly titleEn: string
  readonly titleZh: string
  readonly descEn: string
  readonly descZh: string
}

export const BUILTIN_LAYOUTS: readonly LayoutStrategyMeta[] = [
  {
    id: 'bsp',
    aliases: ['bento', 'binary'],
    titleEn: 'Bento BSP',
    titleZh: 'Bento 非对称二分平铺',
    descEn: 'Organic bspwm / tmux asymmetric binary space partitioning with focal ratios',
    descZh: '致敬 bspwm 的有机非对称递归二分切割，错落有致地呈现主次窗口层级',
  },
  {
    id: 'grid',
    aliases: ['swarm', 'matrix'],
    titleEn: 'Swarm Matrix Grid',
    titleZh: 'Swarm 零空洞矩阵网格',
    descEn: 'Hole-free balanced ragged matrix filling 100% of the stage uniformly',
    descZh: '零空洞自适应对齐矩阵网格，高密度均匀排布 2~24 个并发智能体窗口',
  },
  {
    id: 'spotlight',
    aliases: ['lead', 'focus', 'master'],
    titleEn: 'Lead + Swarm Spotlight',
    titleZh: 'Lead 主架构师聚光灯 + 集群',
    descEn: 'Large focal Lead Architect viewport on the left paired with an N-1 swarm grid',
    descZh: '左侧大尺寸主控焦点窗口 + 右侧 N-1 紧凑协作集群网格',
  },
]

export function computeTiles(
  strategy: LayoutStrategyId,
  area: TileRect,
  count: number,
  seed: number,
  aspectRatio = 1.6,
): TileRect[] {
  if (count <= 0) return []
  if (count === 1) return [area]
  if (strategy === 'grid') return computeGrid(area, count, aspectRatio)
  if (strategy === 'spotlight') return computeSpotlight(area, count, aspectRatio)
  return computeBsp(area, count, seed, aspectRatio)
}

export function computeBsp(area: TileRect, count: number, seed: number, aspectRatio = 1.6): TileRect[] {
  if (count <= 0) return []
  const out: TileRect[] = []
  splitBspNode(area, count, seed, 0, aspectRatio, out)
  return out
}

function splitBspNode(
  area: TileRect,
  count: number,
  seed: number,
  depth: number,
  aspectRatio: number,
  out: TileRect[],
): void {
  if (count <= 1 || (area.w <= 4 && area.h <= 4)) {
    for (let i = 0; i < Math.max(1, count); i += 1) out.push(area)
    return
  }

  const h = mix32(seed, depth, count)
  const leftCount =
    count >= 5 && (h & 0b11) === 0
      ? Math.max(1, Math.floor((count * 2) / 5))
      : Math.max(1, Math.floor(count / 2))
  const rightCount = count - leftCount

  const visualW = area.w * aspectRatio
  const visualH = area.h
  const splitHorizontal = visualW >= visualH * 1.05

  const baseRatio = leftCount / count
  const jitterRaw = ((h >>> 16) % 101) / 100 - 0.5
  const jitter = count <= 4 ? jitterRaw * 0.11 : jitterRaw * 0.06
  const ratio = Math.max(0.26, Math.min(0.74, baseRatio + jitter))

  if (splitHorizontal) {
    const leftW = area.w * ratio
    splitBspNode(
      { x: area.x, y: area.y, w: leftW, h: area.h },
      leftCount,
      (h << 7) ^ 0x9e37,
      depth + 1,
      aspectRatio,
      out,
    )
    splitBspNode(
      { x: area.x + leftW, y: area.y, w: area.w - leftW, h: area.h },
      rightCount,
      (h >>> 5) ^ 0x517c,
      depth + 1,
      aspectRatio,
      out,
    )
  } else {
    const topH = area.h * ratio
    splitBspNode(
      { x: area.x, y: area.y, w: area.w, h: topH },
      leftCount,
      (h << 7) ^ 0x9e37,
      depth + 1,
      aspectRatio,
      out,
    )
    splitBspNode(
      { x: area.x, y: area.y + topH, w: area.w, h: area.h - topH },
      rightCount,
      (h >>> 5) ^ 0x517c,
      depth + 1,
      aspectRatio,
      out,
    )
  }
}

export function computeGrid(area: TileRect, count: number, aspectRatio = 1.6): TileRect[] {
  if (count <= 0) return []
  if (count === 1) return [area]
  const cols = Math.max(1, Math.min(count, Math.round(Math.sqrt(count * Math.max(0.8, aspectRatio * 0.78)))))
  const rows = Math.ceil(count / cols)
  const rowH = area.h / rows
  const out: TileRect[] = []
  let placed = 0
  for (let r = 0; r < rows; r += 1) {
    const remainingRows = rows - r
    const remainingItems = count - placed
    const rowCols = Math.ceil(remainingItems / remainingRows)
    const colW = area.w / rowCols
    for (let c = 0; c < rowCols; c += 1) {
      out.push({
        x: area.x + c * colW,
        y: area.y + r * rowH,
        w: colW,
        h: rowH,
      })
      placed += 1
    }
  }
  return out
}

export function computeSpotlight(area: TileRect, count: number, aspectRatio = 1.6): TileRect[] {
  if (count <= 0) return []
  if (count === 1) return [area]
  if (count === 2) {
    const w0 = area.w * 0.56
    return [
      { x: area.x, y: area.y, w: w0, h: area.h },
      { x: area.x + w0, y: area.y, w: area.w - w0, h: area.h },
    ]
  }
  const leadW = area.w * 0.45
  const leadRect: TileRect = { x: area.x, y: area.y, w: leadW, h: area.h }
  const swarmArea: TileRect = { x: area.x + leadW, y: area.y, w: area.w - leadW, h: area.h }
  return [leadRect, ...computeGrid(swarmArea, count - 1, aspectRatio * 0.65)]
}

/** Spatial directional focus navigation (`left` / `right` / `up` / `down`). */
export function findSpatialNeighbor(
  rects: readonly TileRect[],
  currentIdx: number,
  dir: 'left' | 'right' | 'up' | 'down',
): number {
  const cur = rects[currentIdx]
  if (!cur || rects.length <= 1) return currentIdx
  const cx = cur.x + cur.w * 0.5
  const cy = cur.y + cur.h * 0.5

  let bestIdx = currentIdx
  let bestScore = Number.POSITIVE_INFINITY

  rects.forEach((r, idx) => {
    if (idx === currentIdx) return
    const tx = r.x + r.w * 0.5
    const ty = r.y + r.h * 0.5
    const dx = tx - cx
    const dy = ty - cy

    if (dir === 'left' && dx >= -0.5) return
    if (dir === 'right' && dx <= 0.5) return
    if (dir === 'up' && dy >= -0.5) return
    if (dir === 'down' && dy <= 0.5) return

    const primary = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy)
    const ortho = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
    const score = primary + ortho * 2.2
    if (score < bestScore) {
      bestScore = score
      bestIdx = idx
    }
  })

  return bestIdx
}
