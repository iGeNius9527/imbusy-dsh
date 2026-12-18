/**
 * High-Definition Authentic Multi-Modal Agent Window Card (`AgentWindowCard`).
 *
 * Renders all 17 Agent Personas with signature native chrome, syntax-highlighted
 * guttered diffs, live streaming cursor, and HD Multi-Modal visual previews
 * (Latent Diffusion SVG Artwork, 3-Shot Cinema Filmstrip, Stereo Spectrum Waveform, Editorial Prose).
 */
import { useEffect, useRef, type ReactNode } from 'react'
import {
  adaptAccent,
  ALL_PERSONAS,
  keyGateFg,
  modalityBadge,
  phaseBadge,
  pillFgOn,
  rgbCss,
  syncFg,
  telemetryCompactBadge,
  tokenizeCodeLine,
  type CollabNode,
  type ThemePalette,
  type TranscriptRow,
} from '../../core/index.ts'

export interface AgentWindowCardProps {
  readonly node: CollabNode
  readonly repoName: string
  readonly branch: string
  readonly theme: ThemePalette
  readonly compact?: boolean
  readonly zoomed?: boolean
  readonly animPhase: number
  readonly onFocus: () => void
  readonly onToggleZoom: () => void
  readonly onCyclePersona: () => void
  readonly onFocusBlocker?: (blockerIdx: number) => void
}

function sliceRowForStreaming(row: TranscriptRow, revealedChars: number): TranscriptRow {
  if (row.kind === 'prompt' || row.kind === 'thinking-trace' || row.kind === 'shell-out') {
    return { ...row, text: row.text.slice(0, revealedChars) }
  }
  if (row.kind === 'code') {
    return { ...row, raw: row.raw.slice(0, revealedChars) }
  }
  if (row.kind === 'prose-section') {
    return { ...row, body: row.body.slice(0, revealedChars) }
  }
  return row
}

export function AgentWindowCard({
  node,
  repoName,
  branch,
  theme,
  compact = false,
  zoomed = false,
  animPhase,
  onFocus,
  onToggleZoom,
  onCyclePersona,
  onFocusBlocker,
}: AgentWindowCardProps): ReactNode {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const persona = ALL_PERSONAS[node.personaIdx % ALL_PERSONAS.length]!
  const accent = adaptAccent(theme, node.accent)
  const secondary = adaptAccent(theme, node.secondary)
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)

  const isKeyGate = node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate
  const isReceiving = node.lifecycle.kind === 'receiving'
  const isBlocked = node.lifecycle.kind === 'blocked'
  const isDone = node.lifecycle.kind === 'completed'

  // Keep transcript scrolled to live tail automatically
  const tailKey = `${node.rows.length}:${node.activeStreaming?.revealedChars ?? 0}`
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 90
    if (nearBottom || node.rows.length <= 6) {
      el.scrollTop = el.scrollHeight
    }
  }, [tailKey, node.rows.length])

  const visibleRows = compact && !zoomed ? node.rows.slice(-14) : node.rows.slice(-42)

  let borderCol = rgbCss(theme.borderMuted, theme.isLight ? 0.58 : 0.46)
  let boxShadow = 'none'
  if (isKeyGate) {
    borderCol = rgbCss(gold, 0.92)
    boxShadow = theme.isLight
      ? `0 6px 20px ${rgbCss(gold, 0.16)}, 0 0 0 1px ${rgbCss(gold, 0.35)}`
      : `0 8px 26px ${rgbCss(gold, 0.2)}, 0 0 16px ${rgbCss(gold, 0.16)}`
  } else if (isReceiving || node.pulseMs > 0) {
    borderCol = rgbCss(syncCol, 0.88)
    boxShadow = `0 6px 22px ${rgbCss(syncCol, 0.18)}`
  } else if (node.isFocused) {
    borderCol = rgbCss(accent, 0.88)
    boxShadow = `0 6px 20px ${rgbCss(accent, theme.isLight ? 0.12 : 0.18)}`
  }

  const filamentReach =
    node.lifecycle.kind === 'working'
      ? node.lifecycle.reach
      : node.lifecycle.kind === 'receiving'
        ? node.lifecycle.transferReach
        : node.lifecycle.kind === 'completed'
          ? 1
          : 0

  return (
    <section
      className={`imb-agent-card ${node.isFocused ? 'is-focused' : ''} ${isKeyGate ? 'is-key-gate' : ''} ${isBlocked ? 'is-blocked' : ''}`}
      style={{
        borderColor: borderCol,
        boxShadow,
        ['--agent-accent' as string]: rgbCss(accent),
        ['--agent-sec' as string]: rgbCss(secondary),
      }}
      onClick={onFocus}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onToggleZoom()
      }}
    >
      {/* Top Window Chrome */}
      <header className="imb-agent-header">
        <div className="imb-agent-header-left">
          <span
            className="imb-slot-pill"
            style={{
              background: isKeyGate ? rgbCss(gold) : rgbCss(accent, theme.isLight ? 0.16 : 0.22),
              color: isKeyGate ? rgbCss(pillFgOn(gold)) : rgbCss(accent),
            }}
          >
            {isKeyGate ? '★ ' : ''}#{String(node.slotId).padStart(2, '0')}
          </span>

          <button
            type="button"
            className="imb-persona-chip"
            title={`Click to switch CLI Persona (${persona.displayName})`}
            onClick={(e) => {
              e.stopPropagation()
              onFocus()
              onCyclePersona()
            }}
            style={{
              background: rgbCss(accent),
              color: rgbCss(pillFgOn(accent)),
            }}
          >
            <span>{node.glyph}</span>
            <span>{persona.shortBadge}</span>
          </button>

          <span className="imb-handle-label">{node.handle}</span>
          {!compact && <span className="imb-role-subtitle">{node.roleTitle}</span>}
        </div>

        <div className="imb-agent-header-right">
          {persona.footerStyle === 'crush-pills' && !compact && (
            <span className="imb-crush-stripes" aria-hidden="true">╱╱╱╱╱</span>
          )}

          {node.modality !== 'code' && (
            <span className="imb-modality-tag" style={{ color: rgbCss(secondary), borderColor: rgbCss(secondary, 0.38) }}>
              {modalityBadge(node.modality)}
            </span>
          )}

          {renderCausalLifecyclePill(node, theme, onFocusBlocker)}

          <button
            type="button"
            className="imb-card-icon-btn"
            title={zoomed ? 'Restore Split Grid (Z)' : 'Zoom Agent Window (Z)'}
            onClick={(e) => {
              e.stopPropagation()
              onFocus()
              onToggleZoom()
            }}
          >
            {zoomed ? '⤡' : '⤢'}
          </button>
        </div>
      </header>

      {/* Authentic Persona Welcome Sub-Banner (shown when spacious or zoomed) */}
      {(!compact || zoomed) && renderPersonaSubBanner(persona.footerStyle, node, repoName, branch, theme, accent, secondary)}

      {/* Streaming Semantic Transcript & Multi-Modal Viewport */}
      <div ref={scrollRef} className="imb-agent-transcript">
        {visibleRows.map((row) => (
          <TranscriptRowView
            key={row.id}
            row={row}
            node={node}
            theme={theme}
            accent={accent}
            secondary={secondary}
            animPhase={animPhase}
            streaming={false}
          />
        ))}
        {node.activeStreaming && (
          <TranscriptRowView
            key={`stream-${node.activeStreaming.row.id}`}
            row={sliceRowForStreaming(node.activeStreaming.row, node.activeStreaming.revealedChars)}
            node={node}
            theme={theme}
            accent={accent}
            secondary={secondary}
            animPhase={animPhase}
            streaming={true}
          />
        )}

        {isBlocked && node.lifecycle.kind === 'blocked' && (
          <div className="imb-standby-banner">
            <span className="imb-standby-dot" />
            <span>
              ◷ Standby on <strong>{node.lifecycle.onGate}</strong> ({node.lifecycle.blockerHandle} →{' '}
              <code>{node.lifecycle.expectedArtifact}</code> · {Math.round(node.lifecycle.upstreamReach * 100)}%)
            </span>
          </div>
        )}
      </div>

      {/* Authentic Persona Footer Composer & Telemetry */}
      <footer className="imb-agent-footer">
        <div className="imb-agent-footer-left">
          <span className="imb-prompt-glyph" style={{ color: rgbCss(accent) }}>
            {node.lifecycle.kind === 'working' ? node.spinner : persona.promptPrefix.trim() || '›'}
          </span>
          <span className="imb-active-file" title={node.activeFile}>
            {compact ? node.shortFile : node.activeFile}
          </span>
        </div>
        <div className="imb-agent-footer-right">
          {!compact && <span className="imb-model-label">{node.model}</span>}
          <span className="imb-phase-chip">{phaseBadge(node.phase)}</span>
          <span className="imb-telemetry-chip">{telemetryCompactBadge(node.telemetry)}</span>
          {renderPersonaFooterFlavor(persona.footerStyle, node, compact)}
        </div>

        {/* Continuous Zeno Asymptotic Filament Progress Rim */}
        <div className="imb-filament-rim" aria-hidden="true">
          <div
            className="imb-filament-rim-fill"
            style={{
              width: `${Math.round(filamentReach * 100)}%`,
              background: isKeyGate
                ? rgbCss(gold)
                : isDone
                  ? rgbCss(theme.ok)
                  : rgbCss(accent),
            }}
          />
        </div>
      </footer>
    </section>
  )
}

function renderCausalLifecyclePill(
  node: CollabNode,
  theme: ThemePalette,
  onFocusBlocker?: (idx: number) => void,
): ReactNode {
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)

  if (node.lifecycle.kind === 'working') {
    const pct = Math.round(node.lifecycle.reach * 100)
    if (node.lifecycle.isKeyGate) {
      return (
        <span
          className="imb-gate-pill is-key"
          style={{
            background: rgbCss(gold),
            color: rgbCss(pillFgOn(gold)),
          }}
        >
          ★ KEY {node.gateLabel} · {pct}%
        </span>
      )
    }
    return (
      <span className="imb-gate-pill is-active" style={{ color: rgbCss(theme.ok), borderColor: rgbCss(theme.ok, 0.4) }}>
        ● {node.gateLabel} · {pct}%
      </span>
    )
  }

  if (node.lifecycle.kind === 'receiving') {
    return (
      <span className="imb-gate-pill is-sprinting" style={{ background: rgbCss(syncCol), color: rgbCss(pillFgOn(syncCol)) }}>
        ↯ {node.lifecycle.fromGate} SYNC
      </span>
    )
  }

  if (node.lifecycle.kind === 'blocked') {
    const blockerIdx = node.lifecycle.blockerIdx
    return (
      <button
        type="button"
        className="imb-gate-pill is-waiting"
        title={`Click to focus upstream blocker #${String(node.lifecycle.blockerSlot).padStart(2, '0')} ${node.lifecycle.blockerHandle}`}
        onClick={(e) => {
          e.stopPropagation()
          onFocusBlocker?.(blockerIdx)
        }}
      >
        ◷ WAIT #{String(node.lifecycle.blockerSlot).padStart(2, '0')}
      </button>
    )
  }

  return (
    <span className="imb-gate-pill is-done" style={{ color: rgbCss(theme.ok), borderColor: rgbCss(theme.ok, 0.35) }}>
      ✓ {node.gateLabel}
    </span>
  )
}

function renderPersonaSubBanner(
  footerStyle: string,
  node: CollabNode,
  repoName: string,
  branch: string,
  theme: ThemePalette,
  accent: readonly [number, number, number],
  secondary: readonly [number, number, number],
): ReactNode {
  if (footerStyle === 'claude-accept') {
    return (
      <div className="imb-subbanner is-framed" style={{ borderColor: rgbCss(accent, 0.45) }}>
        <span style={{ color: rgbCss(accent), fontWeight: 700 }}>✻ Claude Code</span>
        <span className="imb-subbanner-meta">
          {node.model} · ~/{repoName} ({branch})
        </span>
      </div>
    )
  }
  if (footerStyle === 'dsh-composer') {
    return (
      <div className="imb-subbanner is-framed" style={{ borderColor: rgbCss(accent, 0.48) }}>
        <span style={{ color: rgbCss(accent), fontWeight: 700 }}>🐳 DeepSeek Harness</span>
        <span className="imb-subbanner-meta">
          {node.model} · Cordis Fiber ACTIVE · ~/{repoName}
        </span>
      </div>
    )
  }
  if (footerStyle === 'opencode-meter') {
    const isPlan = node.phase === 'thinking' || node.phase === 'exploring'
    const modeCol = isPlan ? secondary : accent
    return (
      <div className="imb-subbanner">
        <span
          className="imb-mini-mode-pill"
          style={{ background: rgbCss(modeCol), color: rgbCss(pillFgOn(modeCol)) }}
        >
          {isPlan ? 'PLAN' : 'BUILD'}
        </span>
        <span className="imb-subbanner-meta">
          {node.model} · ctx {node.contextPct}% ({node.tokensK.toFixed(1)}k)
        </span>
      </div>
    )
  }
  return (
    <div className="imb-subbanner">
      <span className="imb-subbanner-meta" style={{ color: rgbCss(theme.fgDim) }}>
        ~/{repoName} · ⎇ {branch} · {node.ticketKey}
      </span>
    </div>
  )
}

function renderPersonaFooterFlavor(footerStyle: string, node: CollabNode, compact: boolean): ReactNode {
  if (compact) return null
  switch (footerStyle) {
    case 'claude-accept':
      return <span className="imb-flavor-tag">⏵⏵ accept edits</span>
    case 'dsh-composer':
      return <span className="imb-flavor-tag">PTC · 0 tok</span>
    case 'kimi-acp':
      return <span className="imb-flavor-tag">NORMAL │ ACP</span>
    case 'crush-pills':
      return <span className="imb-flavor-tag">LSP ✓</span>
    case 'opencode-meter':
      return <span className="imb-flavor-tag">{node.contextPct}% ctx</span>
    case 'qwen-sandbox':
      return <span className="imb-flavor-tag">landlock ✓</span>
    default:
      return null
  }
}

function TranscriptRowView({
  row,
  node,
  theme,
  accent,
  secondary,
  animPhase,
  streaming,
}: {
  readonly row: TranscriptRow
  readonly node: CollabNode
  readonly theme: ThemePalette
  readonly accent: readonly [number, number, number]
  readonly secondary: readonly [number, number, number]
  readonly animPhase: number
  readonly streaming: boolean
}): ReactNode {
  const cursor = streaming ? <span className="imb-stream-cursor" /> : null

  switch (row.kind) {
    case 'blank':
      return <div className="imb-row-spacer" />

    case 'prompt':
      return (
        <div className="imb-row-prompt">
          <span className="imb-row-prompt-prefix" style={{ color: rgbCss(accent) }}>›</span>
          <span>{row.text}</span>
          {cursor}
        </div>
      )

    case 'gate-unblocked':
      return (
        <div className="imb-row-banner is-unblocked">
          <span>↯ [{row.gateLabel} TRIGGERED]</span>
          <span>
            from #{String(row.fromSlot).padStart(2, '0')} {row.fromHandle} ({row.artifact})
          </span>
        </div>
      )

    case 'gate-completed':
      return (
        <div className="imb-row-banner is-completed">
          <span>✓ {row.gateLabel} LOCKED</span>
          <span>
            {row.artifact} {row.unlockedDesc ? `· ${row.unlockedDesc}` : ''}
          </span>
        </div>
      )

    case 'thinking-header': {
      const persona = ALL_PERSONAS[node.personaIdx % ALL_PERSONAS.length]!
      const verb = persona.thinkingVerbs[row.verbIdx % persona.thinkingVerbs.length] ?? 'Thinking'
      return (
        <div className="imb-row-think-hdr">
          <span>✦ {verb}</span>
          <span className="imb-dim">({(row.secsTenths / 10).toFixed(1)}s)</span>
        </div>
      )
    }

    case 'thinking-trace':
      return (
        <div className="imb-row-think-trace">
          <span>{row.text}</span>
          {cursor}
        </div>
      )

    case 'tool':
      return (
        <div className="imb-row-tool">
          <span className="imb-tool-badge" style={{ color: rgbCss(accent), borderColor: rgbCss(accent, 0.35) }}>
            {row.toolKind.toUpperCase()}
          </span>
          <code className="imb-tool-target">{row.target}</code>
          {(row.added > 0 || row.removed > 0) && (
            <span className="imb-tool-diff">
              <span className="is-add">+{row.added}</span>
              <span className="is-del">-{row.removed}</span>
            </span>
          )}
        </div>
      )

    case 'code': {
      const tok = tokenizeCodeLine(row.raw, row.lang)
      return (
        <div className={`imb-row-code is-${tok.diffKind}`}>
          <span className="imb-code-gutter">
            {row.lineNo !== null ? String(row.lineNo).padStart(3, ' ') : '   '}
          </span>
          {tok.prefix && <span className="imb-code-diff-sign">{tok.prefix}</span>}
          <span className="imb-code-spans">
            {tok.spans.map((sp, idx) => (
              <span key={idx} className={`imb-syn-${sp.role}`}>
                {sp.text}
              </span>
            ))}
            {cursor}
          </span>
        </div>
      )
    }

    case 'shell-out':
      return (
        <div className={`imb-row-shell ${row.isErr ? 'is-err' : row.isOk ? 'is-ok' : ''}`}>
          <span>{row.text}</span>
          {cursor}
        </div>
      )

    case 'commit':
      return (
        <div className="imb-row-commit">
          <span className="imb-commit-hash">[{row.hash}]</span>
          <span>{row.summary}</span>
        </div>
      )

    case 'prose-section':
      return (
        <div className="imb-mm-prose">
          {row.heading && <div className="imb-mm-prose-heading">{row.heading}</div>}
          <div className="imb-mm-prose-body">
            {row.body}
            {cursor}
          </div>
        </div>
      )

    case 'image-canvas':
      return <HdDiffusionArtworkCard row={row} animPhase={animPhase} accent={accent} secondary={secondary} />

    case 'video-filmstrip':
      return <HdCinemaFilmstripCard row={row} animPhase={animPhase} accent={accent} theme={theme} />

    case 'audio-waveform':
      return <HdAudioSpectrumCard row={row} animPhase={animPhase} accent={accent} secondary={secondary} />

    case 'modality-export':
      return (
        <div className="imb-row-banner is-completed">
          <span>✦ {modalityBadge(row.modality)} EXPORT</span>
          <span>{row.caption}</span>
        </div>
      )
  }
}

function HdDiffusionArtworkCard({
  row,
  animPhase,
  accent,
  secondary,
}: {
  readonly row: Extract<TranscriptRow, { kind: 'image-canvas' }>
  readonly animPhase: number
  readonly accent: readonly [number, number, number]
  readonly secondary: readonly [number, number, number]
}): ReactNode {
  const palettes: readonly [string, string, string][] = [
    ['#1e1b4b', '#d97706', '#38bdf8'],
    ['#f5f0e6', '#2563eb', '#f59e0b'],
    ['#0f172a', '#10b981', '#eab308'],
  ]
  const [c0, c1, c2] = palettes[row.paletteId % palettes.length]!
  const ox = 50 + Math.sin(animPhase * 0.7) * 14
  const oy = 46 + Math.cos(animPhase * 0.5) * 10

  return (
    <div className="imb-mm-card">
      <div className="imb-mm-card-head">
        <span style={{ color: rgbCss(accent), fontWeight: 700 }}>◩ HD LATENT DIFFUSION</span>
        <span>
          {row.width}×{row.height} · {row.sampler} · {row.steps} steps
        </span>
      </div>
      <svg className="imb-mm-image-svg" viewBox="0 0 240 84" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`imb-grad-${row.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={c0} />
            <stop offset="55%" stopColor={c1} stopOpacity="0.82" />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <rect width="240" height="84" rx="6" fill={`url(#imb-grad-${row.id})`} />
        <circle cx={ox * 2.1} cy={oy} r="32" fill={rgbCss(secondary, 0.28)} />
        <path
          d={`M 12 64 C 68 ${22 + Math.sin(animPhase) * 8}, 148 ${72 - Math.cos(animPhase) * 8}, 228 24`}
          stroke="rgba(255,250,220,0.86)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M 12 32 C 84 64, 152 18, 228 56"
          stroke="rgba(56,189,248,0.75)"
          strokeWidth="1.4"
          fill="none"
        />
        {/* Rule-of-thirds composition lines */}
        <line x1="80" y1="0" x2="80" y2="84" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
        <line x1="160" y1="0" x2="160" y2="84" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
        <line x1="0" y1="28" x2="240" y2="28" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
        <line x1="0" y1="56" x2="240" y2="56" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
      </svg>
      <div className="imb-mm-caption">{row.caption}</div>
    </div>
  )
}

function HdCinemaFilmstripCard({
  row,
  animPhase,
  accent,
  theme,
}: {
  readonly row: Extract<TranscriptRow, { kind: 'video-filmstrip' }>
  readonly animPhase: number
  readonly accent: readonly [number, number, number]
  readonly theme: ThemePalette
}): ReactNode {
  const playheadPct = ((animPhase * 18) % 100 + 100) % 100
  return (
    <div className="imb-mm-card">
      <div className="imb-mm-card-head">
        <span style={{ color: rgbCss(accent), fontWeight: 700 }}>▶ ANAMORPHIC SHOT STRIP</span>
        <span>
          {row.frames} frames @ {row.fps}fps · {(row.secsTenths / 10).toFixed(1)}s
        </span>
      </div>
      <div className="imb-mm-filmstrip">
        {row.shots.map((shot, idx) => (
          <div key={idx} className="imb-mm-shot" style={{ borderColor: rgbCss(theme.borderMuted, 0.5) }}>
            <div className="imb-mm-shot-tag">SHOT 0{idx + 1}</div>
            <div className="imb-mm-shot-note">{shot.note}</div>
          </div>
        ))}
        <div className="imb-mm-playhead" style={{ left: `${playheadPct}%`, background: rgbCss(accent) }} />
      </div>
    </div>
  )
}

function HdAudioSpectrumCard({
  row,
  animPhase,
  accent,
  secondary,
}: {
  readonly row: Extract<TranscriptRow, { kind: 'audio-waveform' }>
  readonly animPhase: number
  readonly accent: readonly [number, number, number]
  readonly secondary: readonly [number, number, number]
}): ReactNode {
  const bars = Array.from({ length: 28 }, (_, i) => {
    const h =
      0.24
      + 0.42 * Math.abs(Math.sin(animPhase * 2.3 + i * 0.42))
      + 0.28 * Math.abs(Math.cos(animPhase * 3.7 - i * 0.27))
    return Math.min(1, h)
  })
  return (
    <div className="imb-mm-card">
      <div className="imb-mm-card-head">
        <span style={{ color: rgbCss(accent), fontWeight: 700 }}>♫ SPATIAL STEM MASTER</span>
        <span>
          {row.khz}kHz · {(row.lufsTenths / 10).toFixed(1)} LUFS · {(row.secsTenths / 10).toFixed(1)}s
        </span>
      </div>
      <svg className="imb-mm-audio-svg" viewBox="0 0 224 46" preserveAspectRatio="none">
        {bars.map((amp, i) => {
          const bh = Math.max(4, amp * 38)
          return (
            <rect
              key={i}
              x={i * 8 + 1}
              y={(46 - bh) / 2}
              width="5.2"
              height={bh}
              rx="2"
              fill={i % 3 === 0 ? rgbCss(secondary, 0.88) : rgbCss(accent, 0.88)}
            />
          )
        })}
      </svg>
      <div className="imb-mm-stems">
        {row.stems.map((st, idx) => (
          <span key={idx} className="imb-mm-stem-chip">{st.label}</span>
        ))}
      </div>
    </div>
  )
}
