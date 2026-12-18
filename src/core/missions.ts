/**
 * 8 Built-in Software Startup & Multi-Modal Studio Epics + 40 Specialist Roles.
 */
import type { AgentModality, CodeLang, CustomMissionInput, MissionKind, PipelineStage } from '../types.ts'

export interface RoleSpec {
  readonly handle: string
  readonly title: string
  readonly stage: PipelineStage
  readonly modality: AgentModality
  readonly primaryLang: CodeLang
  readonly prefersDocs: boolean
}

export const STARTUP_ROLES: readonly RoleSpec[] = [
  { handle: '@arch', title: 'Staff Architect', stage: 0, modality: 'code', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@core-rs', title: 'Core Systems', stage: 1, modality: 'code', primaryLang: 'rust', prefersDocs: false },
  { handle: '@api-go', title: 'RPC Gateway', stage: 2, modality: 'code', primaryLang: 'go', prefersDocs: false },
  { handle: '@web-ts', title: 'Frontend Console', stage: 3, modality: 'code', primaryLang: 'typescript', prefersDocs: false },
  { handle: '@qa-fuzz', title: 'Verification & Fuzz', stage: 4, modality: 'code', primaryLang: 'python', prefersDocs: false },
  { handle: '@storage', title: 'Storage Engine', stage: 1, modality: 'code', primaryLang: 'rust', prefersDocs: false },
  { handle: '@sdk-py', title: 'Python SDK', stage: 2, modality: 'code', primaryLang: 'python', prefersDocs: false },
  { handle: '@kernel-cc', title: 'SIMD / CUDA Kernel', stage: 1, modality: 'code', primaryLang: 'cpp', prefersDocs: false },
  { handle: '@sre-infra', title: 'Cloud & Mesh SRE', stage: 4, modality: 'code', primaryLang: 'shell', prefersDocs: false },
  { handle: '@proto-idl', title: 'Wire Contracts', stage: 0, modality: 'code', primaryLang: 'proto', prefersDocs: false },
  { handle: '@zig-io', title: 'Async I/O Runtime', stage: 1, modality: 'code', primaryLang: 'zig', prefersDocs: false },
  { handle: '@data-sql', title: 'Query & Indexing', stage: 2, modality: 'code', primaryLang: 'sql', prefersDocs: false },
  { handle: '@docs-rfc', title: 'Tech Specs & Docs', stage: 3, modality: 'code', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@sec-audit', title: 'Security Eng', stage: 4, modality: 'code', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@mac-swift', title: 'Native Desktop', stage: 3, modality: 'code', primaryLang: 'swift', prefersDocs: false },
  { handle: '@edge-kt', title: 'Mobile & Edge SDK', stage: 2, modality: 'code', primaryLang: 'kotlin', prefersDocs: false },
  { handle: '@gpu-wgsl', title: 'Compute Shaders', stage: 1, modality: 'code', primaryLang: 'wgsl', prefersDocs: false },
  { handle: '@perf-bench', title: 'Latency Benchmarks', stage: 4, modality: 'code', primaryLang: 'rust', prefersDocs: false },
  { handle: '@dx-cli', title: 'Developer CLI', stage: 3, modality: 'code', primaryLang: 'typescript', prefersDocs: false },
  { handle: '@release', title: 'Release & Canary', stage: 4, modality: 'code', primaryLang: 'shell', prefersDocs: false },
]

export const MULTIMODAL_STUDIO_ROLES: readonly RoleSpec[] = [
  { handle: '@script', title: 'Lead Screenwriter', stage: 0, modality: 'text', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@keyframe', title: 'Concept Keyframe', stage: 1, modality: 'image', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@motion', title: 'Cinema Video Gen', stage: 2, modality: 'video', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@score', title: 'Spatial Score & Foley', stage: 2, modality: 'audio', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@web-stage', title: 'Interactive WebGL Cut', stage: 3, modality: 'code', primaryLang: 'typescript', prefersDocs: false },
  { handle: '@master-qa', title: 'Color & Loudness Gate', stage: 4, modality: 'video', primaryLang: 'shell', prefersDocs: false },
  { handle: '@storyboard', title: 'Storyboard Artist', stage: 1, modality: 'image', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@voice-vo', title: 'Voiceover Synthesis', stage: 2, modality: 'audio', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@copy-deck', title: 'Launch Copywriter', stage: 3, modality: 'text', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@brief', title: 'Creative Director', stage: 0, modality: 'text', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@lookdev', title: 'Lighting & LookDev', stage: 1, modality: 'image', primaryLang: 'wgsl', prefersDocs: false },
  { handle: '@vfx-comp', title: 'Shot Compositor', stage: 2, modality: 'video', primaryLang: 'python', prefersDocs: false },
  { handle: '@shader-fx', title: 'WGSL Post-FX', stage: 3, modality: 'code', primaryLang: 'wgsl', prefersDocs: false },
  { handle: '@lufs-gate', title: 'Broadcast Audio QA', stage: 4, modality: 'audio', primaryLang: 'shell', prefersDocs: false },
  { handle: '@hero-art', title: 'Keynote Hero Visuals', stage: 1, modality: 'image', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@trailer', title: 'Teaser Sequence', stage: 2, modality: 'video', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@sfx-stem', title: 'UI Micro-SFX', stage: 3, modality: 'audio', primaryLang: 'markdown', prefersDocs: false },
  { handle: '@subtitles', title: 'Multilingual Subs', stage: 3, modality: 'text', primaryLang: 'markdown', prefersDocs: true },
  { handle: '@cdn-edge', title: 'HLS Stream Packager', stage: 4, modality: 'code', primaryLang: 'rust', prefersDocs: false },
  { handle: '@research', title: 'Audience Insights', stage: 0, modality: 'text', primaryLang: 'markdown', prefersDocs: true },
]

export interface MissionSpec {
  readonly id: string
  readonly kind: MissionKind
  readonly ticketPrefix: string
  readonly company: string
  readonly repoName: string
  readonly branch: string
  readonly sprintGoal: string
  readonly milestones: readonly string[]
  readonly artifacts: readonly string[]
}

export function rolePoolForMission(mission: MissionSpec): readonly RoleSpec[] {
  return mission.kind === 'engineering' ? STARTUP_ROLES : MULTIMODAL_STUDIO_ROLES
}

export function builtinMissions(): MissionSpec[] {
  return [
    {
      id: 'nebula-db',
      kind: 'engineering',
      ticketPrefix: 'NEB',
      company: 'NebulaLabs',
      repoName: 'nebula-db',
      branch: 'feat/zero-copy-raft-v2.4',
      sprintGoal: 'v2.4 Zero-Copy Raft WAL & SIMD Vector Index',
      milestones: [
        'Lock 64B cache-aligned WAL frame header in RFC-042',
        'Zero-copy mmap segment reader + CRC32C SIMD batching',
        'Streaming gRPC SnapshotSync & TypeScript admin console',
        'Jepsen partition fuzzing & p99 < 1.8ms benchmark gate',
      ],
      artifacts: [
        'docs/rfc-042-zero-copy-wal.md',
        'crates/wal/src/segment.rs',
        'crates/vector/src/hnsw_simd.rs',
        'proto/nebula/raft/v3/replication.proto',
        'pkg/gateway/replication_stream.go',
        'console/src/hooks/useClusterTopology.ts',
        'python/tests/test_linearizability_fuzz.py',
        'sql/migrations/20261207_hnsw_partitions.sql',
      ],
    },
    {
      id: 'vortex-llm',
      kind: 'engineering',
      ticketPrefix: 'VTX',
      company: 'VortexAI',
      repoName: 'vortex-runtime',
      branch: 'feat/eagle3-paged-kv',
      sprintGoal: 'Speculative Decoding Router & Paged FP8 KV-Cache',
      milestones: [
        'Finalize draft-tree verification token acceptance spec',
        'FP8 paged KV-cache warp reduction CUDA/C++ kernel',
        'Rust Radix-prefix token router & OpenAI-compat SSE stream',
        'Multi-node throughput soak test (4,800 tok/s cluster)',
      ],
      artifacts: [
        'docs/adr-019-radix-kv-eviction.md',
        'csrc/kernels/paged_kv_fp8.cu',
        'crates/router/src/radix_scheduler.rs',
        'vortex/engine/speculative_verifier.py',
        'pkg/controlplane/autoscale_pool.go',
        'dashboard/src/components/TokenLatencyFlame.tsx',
        'deploy/k8s/gpu-canary-rollout.sh',
      ],
    },
    {
      id: 'pulse-pay',
      kind: 'engineering',
      ticketPrefix: 'PLS',
      company: 'PulseFin',
      repoName: 'pulse-ledger',
      branch: 'feat/double-entry-fastpath',
      sprintGoal: 'Sub-Millisecond Double-Entry Clearing & Fraud Scoring',
      milestones: [
        'Idempotency state-machine & ISO-20022 wire contract',
        'Lock-free tiger-style batch ledger commit loop',
        'Kotlin mobile settlement SDK & React live risk triage UI',
        'Deterministic crash-recovery & SOX audit attestation',
      ],
      artifacts: [
        'proto/clearing/v2/settlement.proto',
        'crates/ledger/src/batch_commit.rs',
        'services/risk/stream_scorer.go',
        'sdk-kotlin/src/main/kotlin/PulseClient.kt',
        'sql/reconcile_hourly_balances.sql',
        'web/src/features/risk/LiveDecisionFeed.tsx',
        'docs/security/zero-trust-mtls-audit.md',
      ],
    },
    {
      id: 'aether-canvas',
      kind: 'engineering',
      ticketPrefix: 'AET',
      company: 'AetherWorks',
      repoName: 'aether-studio',
      branch: 'feat/webgpu-crdt-scene',
      sprintGoal: 'Local-First WebGPU Vector Studio & Delta-CRDT Sync',
      milestones: [
        'Fractional-index CRDT tree move conflict proof',
        'WGSL compute tile SDF rasterizer at 120Hz',
        'Rust->WASM scene graph bridge & Swift Metal shell',
        '10,000-cursor multiplayer stress soak & memory budget',
      ],
      artifacts: [
        'shaders/sdf_tile_raster.wgsl',
        'crates/crdt/src/oplog_merge.rs',
        'packages/canvas/src/gpu/RenderGraph.ts',
        'macos/AetherHost/MetalSurfaceActor.swift',
        'services/sync-relay/room_hub.go',
        'docs/rfc-031-causal-tree-compaction.md',
      ],
    },
    {
      id: 'hyperion-mesh',
      kind: 'engineering',
      ticketPrefix: 'HYP',
      company: 'HyperionCloud',
      repoName: 'hyperion-dataplane',
      branch: 'feat/io-uring-mtls-splice',
      sprintGoal: 'Zero-Trust eBPF/io_uring Service Mesh & Control Plane',
      milestones: [
        'SPIFFE workload identity x509 rotation specification',
        'Zig io_uring zero-copy socket splice proxy core',
        'Go xDS delta-config control plane & CLI topology inspector',
        'Chaos packet-loss soak & p999 tail latency audit',
      ],
      artifacts: [
        'dataplane/src/uring_splice.zig',
        'crates/tls/src/spiffe_verifier.rs',
        'controlplane/xds/delta_distributor.go',
        'ui/src/views/ServiceTopologyMap.tsx',
        'docs/benchmarks/proxy-tail-latency-v3.md',
        'scripts/canary_chaos_netem.sh',
      ],
    },
    {
      id: 'sentinel-sec',
      kind: 'engineering',
      ticketPrefix: 'SNT',
      company: 'SentinelLabs',
      repoName: 'sentinel-sandbox',
      branch: 'feat/landlock-abi5-attest',
      sprintGoal: 'Micro-Sandbox Agent Execution & SLSA-3 Attestation',
      milestones: [
        'Landlock ABI v5 + seccomp-bpf capability matrix',
        'Rust ephemeral rootfs overlay & syscall ring monitor',
        'Python policy SDK & real-time violation telemetry UI',
        'Escape corpus regression suite (340/340 blocked)',
      ],
      artifacts: [
        'crates/sandbox/src/landlock_guard.rs',
        'pkg/attest/sigstore_bundle.go',
        'sdk/sentinel/policy_builder.py',
        'console/src/pages/AuditTimeline.tsx',
        'docs/security/sandbox-threat-model.md',
        'ci/verify_sbom_provenance.sh',
      ],
    },
    {
      id: 'lumina-film',
      kind: 'multimodal-studio',
      ticketPrefix: 'LUM',
      company: 'LuminaStudio',
      repoName: 'launch-film-v3',
      branch: 'prod/anamorphic-cut-v3',
      sprintGoal: 'Multi-Modal Launch Film: Script → Keyframes → 24fps Video & Spatial Audio → Web Cut',
      milestones: [
        'Lock 60s screenplay & beat sheet (Text Synthesis)',
        'Generate 1536×1024 hero keyframes & lookdev plates (Image)',
        'Render 24fps motion shots & 48kHz spatial score stems (Video + Audio)',
        'Interactive WebGL microsite player & -14 LUFS master gate',
      ],
      artifacts: [
        'scripts/scene01_opening_monologue.fountain',
        'assets/keyframes/shot01_chrono_loom_hero.png',
        'renders/shots/seq01_filament_reveal_24fps.mp4',
        'stems/master/scene01_spatial_score_48k.wav',
        'web/src/player/InteractiveFilmStage.tsx',
        'stems/vo/narrator_take04_deessed.flac',
      ],
    },
    {
      id: 'nova-keynote',
      kind: 'multimodal-studio',
      ticketPrefix: 'NVA',
      company: 'NovaLabs',
      repoName: 'keynote-2027',
      branch: 'main/keynote-rehearsal',
      sprintGoal: 'Keynote Media Pipeline: Narrative → Hero Art → 60fps Demo Reel & VO → Live App',
      milestones: [
        'Lock keynote narrative arc & positioning copy (Text)',
        'Synthesize editorial hero visuals & bento cards (Image)',
        'Composite 60fps product reel & studio voiceover (Video + Audio)',
        'Deploy interactive keynote stage & HLS edge stream (Code)',
      ],
      artifacts: [
        'briefs/keynote_narrative_arc.md',
        'assets/ui/keynote_bento_hero_v4.webp',
        'renders/shots/seq02_studio_montage_60fps.mp4',
        'stems/vo/narrator_take04_deessed.flac',
        'packages/stage/src/KeynoteDeck.tsx',
      ],
    },
  ]
}

export function normalizeCustomMission(input: CustomMissionInput): MissionSpec {
  return {
    id: input.id.trim() || 'custom-epic',
    kind: input.kind ?? 'engineering',
    ticketPrefix: (input.ticketPrefix.trim().toUpperCase().slice(0, 5)) || 'CST',
    company: input.company.trim() || 'CustomStudio',
    repoName: input.repoName.trim() || 'workspace',
    branch: input.branch.trim() || 'main',
    sprintGoal: input.sprintGoal.trim() || 'Autonomous Multi-Agent Delivery Sprint',
    milestones: input.milestones.length > 0 ? [...input.milestones] : ['Deliver verified mainline convergence'],
    artifacts: input.artifacts.length > 0 ? [...input.artifacts] : ['src/index.ts'],
  }
}

export function applyWorkspaceDisguise(
  missions: readonly MissionSpec[],
  repoName: string,
  branch: string,
): MissionSpec[] {
  return missions.map((m) =>
    m.kind === 'engineering'
      ? { ...m, repoName, branch }
      : m,
  )
}
