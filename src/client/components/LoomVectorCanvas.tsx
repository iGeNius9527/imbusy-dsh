/**
 * Retina HiDPI (`devicePixelRatio` 2x/3x) Vector-CRT & Studio-Plotter Canvas Engine!
 *
 * Upgrades `imbusy`'s `2x4` Braille `VectorCrtCanvas` into a silky-smooth, subpixel-accurate
 * HTML5 Canvas rendering two distinct topological modes:
 * 1. `mode="spine"` — Vertical Chrono-Loom Book Spine (`book` & `dock` views)
 *    • Rotating concentric TVA / Tektronix radar reticle rings around `❖ LOOM`
 *    • Left/Right precision millimeter graticule ticks (Drafting Plotter in Light, Phosphor CRT in Dark)
 *    • Progressive Zeno cubic-Bézier filaments (`< 85%`) with breathing tip sparks + unlit dotted runways
 *    • Post-completion blazing comet shockwaves carrying `✦ artifact` pills into target ports
 *    • Sacred Mainline (`❖ MAIN`) crown convergence beam
 * 2. `mode="observatory"` — Widescreen Yggdrasil Topological Causal DAG (`observatory` view)
 *    • Topological depth columns (`G1 → G2 → G3 → G4+G5 → ❖ SACRED MAINLINE`)
 *    • Interactive clickable/hoverable glass node capsules, intra-wave merge buses, and live Bézier wires
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import {
  adaptAccent,
  keyGateFg,
  rgbCss,
  stageColorThemed,
  syncFg,
  type CollabSnapshot,
  type RgbColor,
  type ThemePalette,
  type TileRect,
} from '../../core/index.ts'

type Point = readonly [number, number]

interface NodeHitBox {
  readonly nodeIdx: number
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

function evalCubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  const uuu = uu * u
  const ttt = tt * t
  const x = uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0]
  const y = uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1]
  return [x, y]
}

function strokePartialBezier(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  tStart: number,
  tEnd: number,
  steps = 44,
): Point {
  const lo = Math.max(0, Math.min(1, tStart))
  const hi = Math.max(lo, Math.min(1, tEnd))
  const startPt = evalCubic(p0, p1, p2, p3, lo)
  ctx.beginPath()
  ctx.moveTo(startPt[0], startPt[1])
  let lastPt = startPt
  if (hi > lo + 1e-4) {
    for (let i = 1; i <= steps; i += 1) {
      const t = lo + ((hi - lo) * i) / steps
      lastPt = evalCubic(p0, p1, p2, p3, t)
      ctx.lineTo(lastPt[0], lastPt[1])
    }
  }
  ctx.stroke()
  return lastPt
}

function drawGlowingFilament(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  reach: number,
  color: RgbColor,
  isLight: boolean,
  isPrimary: boolean,
  isSprinting: boolean,
  phase: number,
): Point {
  const clamped = Math.max(0, Math.min(1, reach))

  // 1. Unlit future dotted runway `[clamped .. 1.0]` so user clearly sees remaining distance!
  if (clamped < 0.992) {
    ctx.save()
    ctx.setLineDash([3, 5])
    ctx.lineDashOffset = -phase * 6
    ctx.lineWidth = 1.15
    ctx.strokeStyle = isLight ? 'rgba(96, 104, 120, 0.30)' : 'rgba(130, 148, 198, 0.24)'
    strokePartialBezier(ctx, p0, p1, p2, p3, clamped, 1, 32)
    ctx.restore()
  }

  if (clamped <= 0.005) {
    return p0
  }

  // 2. Outer soft HDR phosphor aura (Dark) or subtle drafting ink halo (Light)
  ctx.save()
  ctx.lineCap = 'round'
  if (!isLight) {
    ctx.shadowColor = rgbCss(color, isSprinting ? 0.85 : 0.65)
    ctx.shadowBlur = isSprinting ? 16 : isPrimary ? 11 : 7
  }
  ctx.lineWidth = isSprinting ? 3.2 : isPrimary ? 2.4 : 1.75
  ctx.strokeStyle = rgbCss(color, isLight ? 0.24 : 0.36)
  strokePartialBezier(ctx, p0, p1, p2, p3, 0, clamped, 46)

  // 3. Crisp high-definition core filament
  ctx.shadowBlur = isLight ? 0 : 4
  ctx.lineWidth = isSprinting ? 2.1 : isPrimary ? 1.65 : 1.25
  ctx.strokeStyle = rgbCss(color, isLight ? 0.92 : 0.96)
  const tip = strokePartialBezier(ctx, p0, p1, p2, p3, 0, clamped, 46)
  ctx.restore()

  // 4. Breathing spark / blazing comet head at filament tip
  if (clamped < 0.998 || isSprinting) {
    const pulse = 0.78 + 0.22 * Math.sin(phase * 3.4)
    const rOuter = (isSprinting ? 7.5 : isPrimary ? 5.5 : 4.2) * pulse
    ctx.save()
    const grad = ctx.createRadialGradient(tip[0], tip[1], 0.5, tip[0], tip[1], rOuter)
    grad.addColorStop(0, isLight ? rgbCss(color, 1) : 'rgba(255, 253, 240, 0.98)')
    grad.addColorStop(0.45, rgbCss(color, isLight ? 0.55 : 0.78))
    grad.addColorStop(1, rgbCss(color, 0))
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(tip[0], tip[1], rOuter, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = isLight ? '#ffffff' : '#fffef5'
    ctx.beginPath()
    ctx.arc(tip[0], tip[1], isSprinting ? 2.2 : 1.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  return tip
}

function drawLockedHairline(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  color: RgbColor,
  isLight: boolean,
): void {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 1.2
  ctx.strokeStyle = rgbCss(color, isLight ? 0.42 : 0.44)
  strokePartialBezier(ctx, p0, p1, p2, p3, 0, 1, 36)
  ctx.restore()
}

function drawLoomReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusBase: number,
  flare: number,
  phase: number,
  theme: ThemePalette,
): void {
  const isLight = theme.isLight
  const gold = keyGateFg(theme)
  const cyan = syncFg(theme)

  ctx.save()
  // Soft core radial aura
  const auraR = radiusBase * (1.85 + flare * 0.55)
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, auraR)
  grad.addColorStop(0, rgbCss(gold, isLight ? 0.16 + flare * 0.12 : 0.24 + flare * 0.22))
  grad.addColorStop(0.55, rgbCss(cyan, isLight ? 0.05 : 0.09))
  grad.addColorStop(1, rgbCss(gold, 0))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, auraR, 0, Math.PI * 2)
  ctx.fill()

  // Outer rotating calibrated radar ring
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(phase * 0.22)
  ctx.strokeStyle = rgbCss(cyan, isLight ? 0.34 : 0.32)
  ctx.lineWidth = 1
  ctx.setLineDash([4, 6])
  ctx.beginPath()
  ctx.arc(0, 0, radiusBase * 1.32, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Inner counter-rotating golden ring
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-phase * 0.38)
  ctx.strokeStyle = rgbCss(gold, isLight ? 0.52 : 0.55)
  ctx.lineWidth = 1.25
  ctx.setLineDash([8, 4])
  ctx.beginPath()
  ctx.arc(0, 0, radiusBase * 0.88, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Precision crosshair ticks
  const tickCol = isLight ? 'rgba(84, 92, 108, 0.32)' : 'rgba(148, 163, 208, 0.26)'
  ctx.strokeStyle = tickCol
  ctx.lineWidth = 1
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    ctx.beginPath()
    ctx.moveTo(cx + dx * (radiusBase * 1.44), cy + dy * (radiusBase * 1.44))
    ctx.lineTo(cx + dx * (radiusBase * 1.72), cy + dy * (radiusBase * 1.72))
    ctx.stroke()
  }

  // Central diamond Loom Nexus
  const d = 7.5 + flare * 2.2
  ctx.fillStyle = rgbCss(gold, isLight ? 0.94 : 0.98)
  if (!isLight) {
    ctx.shadowColor = rgbCss(gold, 0.85)
    ctx.shadowBlur = 14
  }
  ctx.beginPath()
  ctx.moveTo(cx, cy - d)
  ctx.lineTo(cx + d, cy)
  ctx.lineTo(cx, cy + d)
  ctx.lineTo(cx - d, cy)
  ctx.closePath()
  ctx.fill()

  ctx.shadowBlur = 0
  ctx.fillStyle = rgbCss(theme.panelBg)
  ctx.beginPath()
  ctx.arc(cx, cy, 2.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawPillTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fg: string,
  bg: string,
  border: string,
  align: 'center' | 'left' | 'right' = 'center',
): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  ctx.save()
  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  const metrics = ctx.measureText(text)
  const padX = 7
  const h = 19
  const w = Math.ceil(metrics.width + padX * 2)
  const rx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  const ry = y - h / 2

  ctx.fillStyle = bg
  ctx.strokeStyle = border
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(rx, ry, w, h, 6)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, rx + padX, y + 0.5)
  ctx.restore()
  return { x: rx, y: ry, w, h }
}

export interface LoomVectorCanvasProps {
  readonly mode: 'spine' | 'observatory'
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly leftTiles?: readonly TileRect[]
  readonly rightTiles?: readonly TileRect[]
  readonly leftIndices?: readonly number[]
  readonly rightIndices?: readonly number[]
  readonly singleSideLeftOnly?: boolean
  readonly onSelectNode?: (nodeIdx: number) => void
  readonly onDoubleClickNode?: (nodeIdx: number) => void
}

export function LoomVectorCanvas({
  mode,
  snapshot,
  theme,
  leftTiles,
  rightTiles,
  leftIndices,
  rightIndices,
  singleSideLeftOnly = false,
  onSelectNode,
  onDoubleClickNode,
}: LoomVectorCanvasProps): ReactNode {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const hitBoxesRef = useRef<NodeHitBox[]>([])
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 320, h: 260 })
  const [hoveredNode, setHoveredNode] = useState<number | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = (): void => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 10 && rect.height > 10) {
        setSize((prev) =>
          Math.abs(prev.w - rect.width) > 1 || Math.abs(prev.h - rect.height) > 1
            ? { w: Math.round(rect.width), h: Math.round(rect.height) }
            : prev,
        )
      }
    }
    update()
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(update)
      ro.observe(el)
      return () => ro.disconnect()
    }
    return undefined
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = typeof window !== 'undefined' ? Math.min(3, window.devicePixelRatio || 1) : 1
    const w = Math.max(40, size.w)
    const h = Math.max(40, size.h)
    const targetPw = Math.round(w * dpr)
    const targetPh = Math.round(h * dpr)
    if (canvas.width !== targetPw || canvas.height !== targetPh) {
      canvas.width = targetPw
      canvas.height = targetPh
    }

    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, w, h)

    const isLight = theme.isLight
    const hitBoxes: NodeHitBox[] = []

    // Subtle precision graticule grid (Tektronix CRT phosphor vs Dieter Rams Drafting Vellum)
    ctx.save()
    const gridStep = 24
    ctx.strokeStyle = isLight ? 'rgba(130, 125, 112, 0.11)' : 'rgba(100, 120, 178, 0.08)'
    ctx.lineWidth = 0.65
    ctx.beginPath()
    for (let gx = gridStep; gx < w; gx += gridStep) {
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, h)
    }
    for (let gy = gridStep; gy < h; gy += gridStep) {
      ctx.moveTo(0, gy)
      ctx.lineTo(w, gy)
    }
    ctx.stroke()

    // Ruler calibration ticks along top/sides
    ctx.strokeStyle = isLight ? 'rgba(110, 105, 92, 0.28)' : 'rgba(122, 162, 247, 0.22)'
    ctx.beginPath()
    for (let ry = 16; ry < h - 12; ry += 12) {
      const len = ry % 48 === 16 ? 6 : 3
      ctx.moveTo(0, ry)
      ctx.lineTo(len, ry)
      if (!singleSideLeftOnly) {
        ctx.moveTo(w, ry)
        ctx.lineTo(w - len, ry)
      }
    }
    ctx.stroke()
    ctx.restore()

    if (mode === 'spine') {
      renderVerticalSpine(
        ctx,
        w,
        h,
        snapshot,
        theme,
        leftTiles,
        rightTiles,
        leftIndices,
        rightIndices,
        singleSideLeftOnly,
        hoveredNode,
        hitBoxes,
      )
    } else {
      renderPanoramicObservatory(ctx, w, h, snapshot, theme, hoveredNode, hitBoxes)
    }

    // Technical corner watermark (`// TVA CHRONOMONITOR` or `// TVA VECTOR CRT`)
    ctx.save()
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = rgbCss(theme.fgDim, 0.72)
    ctx.fillText(isLight ? '// TVA CHRONOMONITOR · 2x RETINA' : '// TVA VECTOR CRT · TEMPORAL LOOM', 10, h - 8)
    ctx.restore()

    ctx.restore()
    hitBoxesRef.current = hitBoxes
  }, [
    mode,
    size,
    snapshot,
    theme,
    leftTiles,
    rightTiles,
    leftIndices,
    rightIndices,
    singleSideLeftOnly,
    hoveredNode,
  ])

  const findHitNode = (e: MouseEvent<HTMLCanvasElement>): number | null => {
    const rect = e.currentTarget.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    for (const box of hitBoxesRef.current) {
      if (mx >= box.x - 4 && mx <= box.x + box.w + 4 && my >= box.y - 4 && my <= box.y + box.h + 4) {
        return box.nodeIdx
      }
    }
    return null
  }

  return (
    <div ref={containerRef} className="imb-vector-canvas-wrap">
      <canvas
        ref={canvasRef}
        className="imb-vector-canvas"
        style={{
          width: '100%',
          height: '100%',
          cursor: hoveredNode !== null ? 'pointer' : 'default',
        }}
        onMouseMove={(e) => setHoveredNode(findHitNode(e))}
        onMouseLeave={() => setHoveredNode(null)}
        onClick={(e) => {
          const hit = findHitNode(e)
          if (hit !== null) onSelectNode?.(hit)
        }}
        onDoubleClick={(e) => {
          const hit = findHitNode(e)
          if (hit !== null) onDoubleClickNode?.(hit)
        }}
      />
    </div>
  )
}

function renderVerticalSpine(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: CollabSnapshot,
  theme: ThemePalette,
  leftTiles: readonly TileRect[] | undefined,
  rightTiles: readonly TileRect[] | undefined,
  leftIndices: readonly number[] | undefined,
  rightIndices: readonly number[] | undefined,
  singleSideLeftOnly: boolean,
  hoveredNode: number | null,
  hitBoxes: NodeHitBox[],
): void {
  const isLight = theme.isLight
  const phase = snap.animPhase
  const cx = singleSideLeftOnly ? w * 0.62 : w * 0.5
  const cy = h * 0.53
  const topY = 24
  const gold = keyGateFg(theme)
  const okCol = theme.ok

  // Sacred Timeline Crown at top
  drawPillTag(
    ctx,
    cx,
    topY,
    snap.convergingToMain ? '❖ SACRED TIMELINE · WEAVING' : `❖ SACRED TIMELINE (${snap.mission.branch})`,
    rgbCss(snap.convergingToMain ? gold : theme.fgBright),
    rgbCss(theme.headerBg, 0.92),
    rgbCss(snap.convergingToMain ? gold : theme.borderMuted, 0.7),
    'center',
  )

  // Compute port coordinates for every agent aligned to its actual tile vertical midpoint!
  const ports: { readonly isLeft: boolean; readonly x: number; readonly y: number }[] = Array.from(
    { length: snap.nodes.length },
    (_, idx) => {
      if (singleSideLeftOnly) {
        const yFrac = (idx + 1) / (snap.nodes.length + 1)
        return { isLeft: true, x: 14, y: 46 + yFrac * (h - 76) }
      }
      const lPos = leftIndices?.indexOf(idx) ?? -1
      if (lPos >= 0 && leftTiles?.[lPos]) {
        const t = leftTiles[lPos]!
        const y = Math.max(46, Math.min(h - 26, ((t.y + t.h * 0.5) / 100) * h))
        return { isLeft: true, x: 14, y }
      }
      const rPos = rightIndices?.indexOf(idx) ?? -1
      if (rPos >= 0 && rightTiles?.[rPos]) {
        const t = rightTiles[rPos]!
        const y = Math.max(46, Math.min(h - 26, ((t.y + t.h * 0.5) / 100) * h))
        return { isLeft: false, x: w - 14, y }
      }
      const isLeft = idx % 2 === 0
      const halfIdx = Math.floor(idx / 2)
      const halfTotal = Math.ceil(snap.nodes.length / 2)
      const y = 46 + ((halfIdx + 0.5) / Math.max(1, halfTotal)) * (h - 76)
      return { isLeft, x: isLeft ? 14 : w - 14, y }
    },
  )

  const portToHub = (p: { isLeft: boolean; x: number; y: number }): [Point, Point, Point, Point] => {
    const p0: Point = [p.x, p.y]
    const p3: Point = [cx, cy]
    const c1x = p.isLeft ? p.x + (cx - p.x) * 0.56 : p.x - (p.x - cx) * 0.56
    return [p0, [c1x, p.y], [cx, p.y * 0.28 + cy * 0.72], p3]
  }

  const hubToPort = (p: { isLeft: boolean; x: number; y: number }): [Point, Point, Point, Point] => {
    const p0: Point = [cx, cy]
    const p3: Point = [p.x, p.y]
    const c2x = p.isLeft ? p.x + (cx - p.x) * 0.56 : p.x - (p.x - cx) * 0.56
    return [p0, [cx, cy * 0.72 + p.y * 0.28], [c2x, p.y], p3]
  }

  // Trunk wire from Loom Core up to Sacred Mainline
  const trunkP0: Point = [cx, cy - 10]
  const trunkP3: Point = [cx, topY + 12]
  if (snap.convergingToMain) {
    drawGlowingFilament(ctx, trunkP0, [cx, cy - 40], [cx, topY + 40], trunkP3, 1, gold, isLight, true, true, phase)
  } else {
    const anyFinalWorking = snap.edges.find((e) => e.toIdx === null && e.flow.kind === 'growing')
    const trunkReach = anyFinalWorking && anyFinalWorking.flow.kind === 'growing' ? anyFinalWorking.flow.reach : 0.12
    drawGlowingFilament(
      ctx,
      trunkP0,
      [cx - 8 * Math.sin(phase), (cy + topY) * 0.55],
      [cx + 8 * Math.sin(phase), (cy + topY) * 0.35],
      trunkP3,
      trunkReach,
      gold,
      isLight,
      Boolean(anyFinalWorking),
      false,
      phase,
    )
  }

  // 1. Draw dormant & completed & active filaments
  const activeGk = snap.nodes.find((n) => n.lifecycle.kind === 'working' && n.lifecycle.isKeyGate)
  const gkPastHub =
    activeGk && activeGk.lifecycle.kind === 'working' && activeGk.lifecycle.reach > 0.5

  snap.nodes.forEach((node, idx) => {
    const port = ports[idx]!
    const stCol = stageColorThemed(node.stage, theme)
    const [p0, p1, p2, p3] = portToHub(port)

    if (node.lifecycle.kind === 'completed') {
      const sprintingOut = snap.inFlight.some((pkt) => pkt.fromIdx === idx)
      if (!sprintingOut) {
        drawLockedHairline(ctx, p0, p1, p2, p3, okCol, isLight)
      }
    } else if (node.lifecycle.kind === 'blocked') {
      if (!(gkPastHub && snap.directFrontierDependents.includes(idx))) {
        const [hp0, hp1, hp2, hp3] = hubToPort(port)
        drawGlowingFilament(ctx, hp0, hp1, hp2, hp3, 0, stCol, isLight, false, false, phase)
      }
    } else if (node.lifecycle.kind === 'working' && !node.lifecycle.isKeyGate) {
      drawGlowingFilament(
        ctx,
        p0,
        p1,
        p2,
        p3,
        node.lifecycle.reach,
        stCol,
        isLight,
        false,
        node.lifecycle.isFinishingSprint,
        phase,
      )
    } else if (node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate) {
      const u = node.lifecycle.reach
      if (u <= 0.5) {
        drawGlowingFilament(
          ctx,
          p0,
          p1,
          p2,
          p3,
          u / 0.5,
          gold,
          isLight,
          true,
          node.lifecycle.isFinishingSprint,
          phase,
        )
      } else {
        drawGlowingFilament(ctx, p0, p1, p2, p3, 1, gold, isLight, true, false, phase)
        const reach2 = (u - 0.5) / 0.5
        for (const depIdx of snap.directFrontierDependents) {
          const depPort = ports[depIdx]
          if (!depPort) continue
          const [hp0, hp1, hp2, hp3] = hubToPort(depPort)
          drawGlowingFilament(
            ctx,
            hp0,
            hp1,
            hp2,
            hp3,
            reach2,
            gold,
            isLight,
            true,
            node.lifecycle.isFinishingSprint,
            phase,
          )
        }
      }
    }
  })

  // 2. Blazing In-Flight Handoff Comets (`InFlightPacket`)
  const floatingCometTags: { readonly x: number; readonly y: number; readonly label: string; readonly color: RgbColor }[] = []
  snap.inFlight.forEach((pkt, pktIdx) => {
    const fromP = ports[pkt.fromIdx]
    const toP = ports[pkt.toIdx]
    if (!fromP || !toP) return
    const stCol = stageColorThemed(pkt.stage, theme)
    const [fp0, fp1, fp2, fp3] = portToHub(fromP)
    drawGlowingFilament(ctx, fp0, fp1, fp2, fp3, 1, stCol, isLight, true, true, phase)

    const [tp0, tp1, tp2, tp3] = hubToPort(toP)
    const tip = drawGlowingFilament(
      ctx,
      tp0,
      tp1,
      tp2,
      tp3,
      Math.max(0.05, Math.min(1, pkt.progress)),
      stCol,
      isLight,
      true,
      true,
      phase,
    )
    if (pktIdx < 3) {
      floatingCometTags.push({
        x: tip[0],
        y: tip[1] - 14,
        label: `✦ ${pkt.artifact}`,
        color: stCol,
      })
    }
  })

  // 3. Draw Central Rotating Radar Reticle & `❖ TVA LOOM` badge
  drawLoomReticle(ctx, cx, cy, Math.min(34, Math.max(20, w * 0.14)), snap.pulseFlare, phase, theme)
  drawPillTag(
    ctx,
    cx,
    cy + 26,
    `❖ TVA LOOM · S#${snap.sprintNumber}`,
    rgbCss(gold),
    rgbCss(theme.modalBg, 0.9),
    rgbCss(gold, 0.45),
    'center',
  )

  // 4. Draw clickable Agent Port Sockets & Compact Badges along edges
  snap.nodes.forEach((node, idx) => {
    const port = ports[idx]!
    const isKey = node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate
    const isHov = hoveredNode === idx
    const col = isKey ? gold : adaptAccent(theme, node.accent)

    ctx.save()
    ctx.fillStyle = rgbCss(col)
    if (!isLight && (isKey || node.isFocused || isHov)) {
      ctx.shadowColor = rgbCss(col, 0.9)
      ctx.shadowBlur = 10
    }
    ctx.beginPath()
    ctx.arc(port.x, port.y, isKey || node.isFocused || isHov ? 5 : 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    const tagText = `${isKey ? '★' : ''}#${String(node.slotId).padStart(2, '0')} ${node.handle}`
    const box = drawPillTag(
      ctx,
      port.isLeft ? port.x + 9 : port.x - 9,
      port.y,
      tagText,
      rgbCss(isKey ? gold : node.isFocused || isHov ? theme.fgBright : theme.fg),
      rgbCss(theme.panelBg, isHov || node.isFocused ? 0.96 : 0.84),
      rgbCss(isKey ? gold : node.isFocused || isHov ? theme.borderFocus : theme.borderMuted, isKey || node.isFocused ? 0.9 : 0.45),
      port.isLeft ? 'left' : 'right',
    )
    hitBoxes.push({ nodeIdx: idx, ...box })
  })

  // 5. Render Floating Artifact Comet Pills on top
  for (const tag of floatingCometTags) {
    drawPillTag(
      ctx,
      Math.max(48, Math.min(w - 48, tag.x)),
      Math.max(24, Math.min(h - 24, tag.y)),
      tag.label,
      rgbCss(theme.fgBright),
      rgbCss(theme.modalBg, 0.95),
      rgbCss(tag.color, 0.85),
      'center',
    )
  }
}

function renderPanoramicObservatory(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: CollabSnapshot,
  theme: ThemePalette,
  hoveredNode: number | null,
  hitBoxes: NodeHitBox[],
): void {
  const isLight = theme.isLight
  const phase = snap.animPhase
  const gold = keyGateFg(theme)
  const nCols = Math.max(1, snap.numDepths)
  const depthCols: number[][] = Array.from({ length: nCols }, () => [])
  for (const node of snap.nodes) {
    depthCols[Math.min(nCols - 1, node.topologicalDepth)]!.push(node.index)
  }

  const leftPad = 24
  const rightMainX = w - 68
  const usableSpan = Math.max(80, rightMainX - leftPad - 96)

  const anchors: {
    x: number
    y: number
    inPt: Point
    outPt: Point
    box: { x: number; y: number; w: number; h: number }
  }[] = new Array(snap.nodes.length)

  // Compute node positions per topological wave column
  depthCols.forEach((members, dCol) => {
    const xFrac = nCols <= 1 ? 0.25 : dCol / (nCols - 1)
    const colX = leftPad + usableSpan * xFrac * 0.82
    members.forEach((agentIdx, mPos) => {
      const yFrac = (mPos + 1) / (members.length + 1)
      const ny = Math.round(24 + yFrac * (h - 48))
      const node = snap.nodes[agentIdx]!
      const compact = snap.nodes.length > 14 || w < 640
      const label = compact
        ? `${node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate ? '★' : ''}#${String(node.slotId).padStart(2, '0')} ${node.handle}`
        : `${node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate ? '★ ' : ''}${node.glyph} #${String(node.slotId).padStart(2, '0')} ${node.handle}`
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      const pillW = Math.ceil(ctx.measureText(label).width + 16)
      anchors[agentIdx] = {
        x: colX,
        y: ny,
        inPt: [colX - 2, ny],
        outPt: [colX + pillW + 2, ny],
        box: { x: colX, y: ny - 10, w: pillW, h: 20 },
      }
    })
  })

  const mainPt: Point = [rightMainX, h * 0.5]

  // Render all causal edges first (behind node pills)
  for (const edge of snap.edges) {
    const fromA = anchors[edge.fromIdx]
    if (!fromA) continue
    const targetPt = edge.toIdx !== null ? anchors[edge.toIdx]?.inPt : mainPt
    if (!targetPt) continue

    const origin = fromA.outPt
    const dx = Math.max(24, (targetPt[0] - origin[0]) * 0.48)
    const p1: Point = [origin[0] + dx, origin[1]]
    const p2: Point = [targetPt[0] - dx, targetPt[1]]
    const stCol = stageColorThemed(edge.stage, theme)

    if (edge.flow.kind === 'locked') {
      drawLockedHairline(ctx, origin, p1, p2, targetPt, theme.ok, isLight)
    } else if (edge.flow.kind === 'dormant') {
      drawGlowingFilament(ctx, origin, p1, p2, targetPt, 0, stCol, isLight, false, false, phase)
    } else if (edge.flow.kind === 'growing') {
      drawGlowingFilament(
        ctx,
        origin,
        p1,
        p2,
        targetPt,
        edge.flow.reach,
        edge.flow.isKeyGate ? gold : stCol,
        isLight,
        edge.flow.isKeyGate,
        edge.flow.isFinishing,
        phase,
      )
    } else {
      const tip = drawGlowingFilament(
        ctx,
        origin,
        p1,
        p2,
        targetPt,
        edge.flow.reach,
        stCol,
        isLight,
        true,
        true,
        phase,
      )
      drawPillTag(
        ctx,
        tip[0],
        tip[1] - 13,
        `✦ ${edge.flow.artifact}`,
        rgbCss(theme.fgBright),
        rgbCss(theme.modalBg, 0.94),
        rgbCss(stCol, 0.85),
        'center',
      )
    }
  }

  // Draw Sacred Timeline Nexus on the right
  drawLoomReticle(ctx, mainPt[0], mainPt[1], 19, snap.pulseFlare, phase, theme)
  drawPillTag(
    ctx,
    mainPt[0],
    mainPt[1] + 28,
    '❖ SACRED',
    rgbCss(gold),
    rgbCss(theme.modalBg, 0.92),
    rgbCss(gold, 0.6),
    'center',
  )

  // Draw interactive node capsules
  snap.nodes.forEach((node, idx) => {
    const a = anchors[idx]
    if (!a) return
    const isKey = node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate
    const isHov = hoveredNode === idx
    const compact = snap.nodes.length > 14 || w < 640
    const pctSuffix =
      node.lifecycle.kind === 'working'
        ? ` ${Math.round(node.lifecycle.reach * 100)}%`
        : node.lifecycle.kind === 'completed'
          ? ' ✓'
          : ''
    const label = compact
      ? `${isKey ? '★' : ''}#${String(node.slotId).padStart(2, '0')} ${node.handle}${pctSuffix}`
      : `${isKey ? '★ ' : ''}${node.glyph} #${String(node.slotId).padStart(2, '0')} ${node.handle}${pctSuffix}`

    const stCol = isKey ? gold : adaptAccent(theme, node.accent)
    const box = drawPillTag(
      ctx,
      a.x,
      a.y,
      label,
      rgbCss(isKey ? gold : node.lifecycle.kind === 'blocked' ? theme.fgMuted : theme.fgBright),
      rgbCss(theme.panelBg, isHov || node.isFocused ? 0.97 : 0.88),
      rgbCss(
        isKey
          ? gold
          : node.isFocused || isHov
            ? theme.borderFocus
            : node.lifecycle.kind === 'completed'
              ? theme.ok
              : stCol,
        isKey || node.isFocused || isHov ? 0.95 : 0.48,
      ),
      'left',
    )
    hitBoxes.push({ nodeIdx: idx, ...box })
  })
}
