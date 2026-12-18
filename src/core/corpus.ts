/**
 * Static polyglot corpus: 13 languages & formats, unified diffs, engineering RFCs/benchmarks,
 * self-healing diagnostics, and multi-modal (`Text`, `Image`, `Video`, `Audio`) studio tasks.
 */
import type { CodeLang } from '../types.ts'

export interface CodeSnippet {
  readonly lang: CodeLang
  readonly defaultPath: string
  readonly startLine: number
  readonly added: number
  readonly removed: number
  readonly lines: readonly string[]
}

export interface EngineeringDoc {
  readonly defaultPath: string
  readonly title: string
  readonly lines: readonly string[]
}

export interface TextScriptTask {
  readonly defaultPath: string
  readonly prompt: string
  readonly words: number
  readonly sections: number
  readonly blocks: readonly { readonly heading?: string; readonly body: string }[]
}

export interface ImageSynthTask {
  readonly defaultPath: string
  readonly prompt: string
  readonly negativePrompt: string
  readonly sampler: string
  readonly width: number
  readonly height: number
  readonly steps: number
  readonly paletteId: number
  readonly caption: string
}

export interface VideoRenderTask {
  readonly defaultPath: string
  readonly prompt: string
  readonly fps: number
  readonly frames: number
  readonly secsTenths: number
  readonly shots: readonly { readonly note: string; readonly seed: number }[]
}

export interface AudioSynthTask {
  readonly defaultPath: string
  readonly prompt: string
  readonly khz: number
  readonly lufsTenths: number
  readonly secsTenths: number
  readonly stems: readonly { readonly label: string; readonly seed: number }[]
}

export const CODE_SNIPPETS: readonly CodeSnippet[] = [
  {
    lang: 'rust',
    defaultPath: 'crates/wal/src/segment.rs',
    startLine: 118,
    added: 16,
    removed: 4,
    lines: [
      '@@ -118,11 +118,23 @@ impl WalSegment',
      ' pub fn append_batch(&mut self, entries: &[LogEntry]) -> Result<Lsn, WalError> {',
      '     if entries.is_empty() {',
      '         return Ok(self.write_tip);',
      '     }',
      '-    let mut scratch = Vec::new();',
      '-    for entry in entries {',
      '-        entry.encode(&mut scratch)?;',
      '-    }',
      '+    let total_bytes = entries.iter().map(LogEntry::wire_len).sum::<usize>();',
      '+    self.ensure_capacity(total_bytes + FRAME_HEADER_LEN)?;',
      '+    let base_lsn = self.next_lsn.fetch_add(entries.len() as u64, Ordering::AcqRel);',
      '+    let mut cursor = self.mmap.slice_mut(self.write_offset, total_bytes);',
      '+    let mut crc = Crc32cHasher::new_simd();',
      '+    for (idx, entry) in entries.iter().enumerate() {',
      '+        let frame = FrameHeader::new(base_lsn + idx as u64, entry.term, entry.payload.len());',
      '+        frame.write_into(&mut cursor, &mut crc);',
      '+        cursor.put_slice(entry.payload.as_ref());',
      '+        crc.update(entry.payload.as_ref());',
      '+    }',
      '+    self.commit_checksum(base_lsn, crc.finalize())?;',
      '     Ok(base_lsn + entries.len() as u64 - 1)',
      ' }',
    ],
  },
  {
    lang: 'rust',
    defaultPath: 'crates/router/src/radix_scheduler.rs',
    startLine: 64,
    added: 14,
    removed: 3,
    lines: [
      '@@ -64,9 +64,20 @@ impl RadixRouter',
      ' pub async fn select_worker(&self, tokens: &[TokenId]) -> Result<WorkerLease, RouteErr> {',
      '     let snap = self.tree.load();',
      '-    let matched = snap.longest_prefix(tokens);',
      '-    self.pool.acquire(matched.worker_id).await',
      '+    let (node, prefix_len) = snap.match_prefix_simd(tokens);',
      '+    let hit_ratio = (prefix_len as f32) / (tokens.len().max(1) as f32);',
      '+    if hit_ratio >= self.cfg.min_kv_affinity && self.pool.has_headroom(node.worker_id) {',
      '+        metrics::counter!("router.kv_cache_affinity_hit").increment(1);',
      '+        return self.pool.try_lease_fast(node.worker_id, prefix_len);',
      '+    }',
      '+    let candidate = self.pool.least_loaded_replica(tokens.len())?;',
      '+    self.tree.insert_speculative_route(tokens, candidate.id);',
      '+    Ok(candidate)',
      ' }',
    ],
  },
  {
    lang: 'typescript',
    defaultPath: 'console/src/hooks/useClusterTopology.ts',
    startLine: 42,
    added: 15,
    removed: 3,
    lines: [
      '@@ -42,9 +42,21 @@ export function useClusterTopology(endpoint: string)',
      '   const applyDelta = useCallback((frame: ReplicationDeltaFrame) => {',
      '     startTransition(() => {',
      '-      setNodes((prev) => mergeNodesNaive(prev, frame.peers));',
      '+      setNodes((prev) => {',
      '+        const next = new Map(prev);',
      '+        for (const peer of frame.peers) {',
      '+          const existing = next.get(peer.nodeId);',
      '+          if (!existing || peer.commitIndex >= existing.commitIndex) {',
      '+            next.set(peer.nodeId, {',
      '+              ...peer,',
      '+              lagMs: Math.max(0, frame.leaderTs - peer.lastHeartbeatTs),',
      '+              healthy: peer.quorumAck && peer.raftState !== "Candidate",',
      '+            });',
      '+          }',
      '+        }',
      '+        return next;',
      '+      });',
      '     });',
      '   }, []);',
    ],
  },
  {
    lang: 'typescript',
    defaultPath: 'packages/canvas/src/gpu/RenderGraph.ts',
    startLine: 88,
    added: 13,
    removed: 2,
    lines: [
      '@@ -88,8 +88,19 @@ export class SdfRenderGraph',
      '   encodeTilePass(encoder: GPUCommandEncoder, dirtyRects: Float32Array): void {',
      '     this.device.queue.writeBuffer(this.tileUniformBuf, 0, dirtyRects.buffer);',
      '-    const pass = encoder.beginComputePass();',
      '+    const pass = encoder.beginComputePass({',
      '+      label: "sdf-tile-cull-and-raster",',
      '+      timestampWrites: this.profiler?.computeTimestamps,',
      '+    });',
      '     pass.setPipeline(this.rasterPipeline);',
      '     pass.setBindGroup(0, this.sceneBindGroup);',
      '+    const groupsX = Math.ceil(this.viewport.width / 16);',
      '+    const groupsY = Math.ceil(this.viewport.height / 16);',
      '+    if (dirtyRects.length > 0) {',
      '+      pass.dispatchWorkgroupsIndirect(this.indirectDispatchBuf, 0);',
      '+    } else {',
      '+      pass.dispatchWorkgroups(groupsX, groupsY, 1);',
      '+    }',
      '     pass.end();',
      '   }',
    ],
  },
  {
    lang: 'go',
    defaultPath: 'pkg/gateway/replication_stream.go',
    startLine: 103,
    added: 16,
    removed: 4,
    lines: [
      '@@ -103,10 +103,22 @@ func (s *ReplicationServer) StreamWal(stream pb.Raft_StreamWalServer) error',
      '     ctx := stream.Context()',
      '     ticker := time.NewTicker(15 * time.Millisecond)',
      '     defer ticker.Stop()',
      '-    for batch := range sub.Events() {',
      '-        if err := stream.Send(batch); err != nil { return err }',
      '+    for {',
      '+        select {',
      '+        case <-ctx.Done():',
      '+            return status.FromContextError(ctx.Err()).Err()',
      '+        case batch, ok := <-sub.Events():',
      '+            if !ok { return nil }',
      '+            if err := s.limiter.AcquireWindow(ctx, batch.ByteSize()); err != nil {',
      '+                return err',
      '+            }',
      '+            if err := stream.Send(batch); err != nil { return err }',
      '+        }',
      '     }',
    ],
  },
  {
    lang: 'python',
    defaultPath: 'vortex/engine/speculative_verifier.py',
    startLine: 51,
    added: 14,
    removed: 3,
    lines: [
      '@@ -51,8 +51,19 @@ class EagleDraftVerifier:',
      '     def verify_tree_tokens(self, target_probs: Tensor, draft_probs: Tensor) -> VerifyOut:',
      '-        ratios = target_probs / (draft_probs + 1e-8)',
      '-        accepted = (torch.rand_like(ratios) < ratios).all(dim=-1)',
      '+        clamped_draft = torch.clamp(draft_probs, min=1e-6)',
      '+        acceptance = torch.minimum(torch.ones_like(target_probs), target_probs / clamped_draft)',
      '+        uniform_u = torch.empty_like(acceptance).uniform_(generator=self.rng)',
      '+        keep_mask = (uniform_u <= acceptance).cumprod(dim=-1).bool()',
      '+        residual = torch.relu(target_probs - clamped_draft)',
      '+        bonus_token = self._sample_residual(residual, keep_mask)',
      '+        return VerifyOut(accepted_mask=keep_mask, bonus_id=bonus_token)',
    ],
  },
  {
    lang: 'cpp',
    defaultPath: 'csrc/kernels/paged_kv_fp8.cu',
    startLine: 144,
    added: 13,
    removed: 2,
    lines: [
      '@@ -144,7 +144,18 @@ __global__ void paged_fp8_attention_kernel(',
      '     const int lane_id = threadIdx.x & 31;',
      '-    float qk_dot = compute_scalar_dot(q_vec, k_ptr, head_dim);',
      '+    float4 q_pack = *reinterpret_cast<const float4*>(q_smem + lane_id * 4);',
      '+    uint32_t k_fp8x4 = __ldg(reinterpret_cast<const uint32_t*>(k_block + lane_id * 4));',
      '+    float4 k_dequant = cvt_fp8_e4m3_to_fp32x4(k_fp8x4, kv_scale);',
      '+    float qk_dot = fmaf(q_pack.x, k_dequant.x, q_pack.y * k_dequant.y)',
      '+                 + fmaf(q_pack.z, k_dequant.z, q_pack.w * k_dequant.w);',
      '+    #pragma unroll',
      '+    for (int offset = 16; offset > 0; offset >>= 1) {',
      '+        qk_dot += __shfl_xor_sync(0xffffffff, qk_dot, offset);',
      '+    }',
    ],
  },
  {
    lang: 'zig',
    defaultPath: 'dataplane/src/uring_splice.zig',
    startLine: 72,
    added: 12,
    removed: 2,
    lines: [
      '@@ -72,7 +72,17 @@ pub fn submitZeroCopySplice(ring: *IoUring, src_fd: fd_t, dst_fd: fd_t, len: u32',
      '-    _ = try ring.splice(0, src_fd, -1, dst_fd, -1, len);',
      '+    var sqe = try ring.get_sqe();',
      '+    linux.io_uring_prep_splice(sqe, src_fd, -1, dst_fd, -1, len,',
      '+        linux.SPLICE_F_MOVE | linux.SPLICE_F_NONBLOCK);',
      '+    sqe.flags |= linux.IOSQE_IO_LINK;',
      '+    sqe.user_data = encodeCompletionTag(.splice_pipe, src_fd);',
      '+    _ = try ring.submit_and_wait(0);',
    ],
  },
  {
    lang: 'swift',
    defaultPath: 'macos/AetherHost/MetalSurfaceActor.swift',
    startLine: 39,
    added: 11,
    removed: 2,
    lines: [
      '@@ -39,7 +39,16 @@ actor MetalSurfaceActor {',
      '-    func presentFrame(drawable: CAMetalDrawable, cmdBuf: MTLCommandBuffer) {',
      '-        cmdBuf.present(drawable)',
      '+    func presentFramePaced(drawable: CAMetalDrawable, cmdBuf: MTLCommandBuffer, targetTs: CFTimeInterval) {',
      '+        cmdBuf.addScheduledHandler { [weak self] _ in',
      '+            Task { await self?.telemetry.recordGpuScheduleLatency() }',
      '+        }',
      '+        cmdBuf.present(drawable, atTime: targetTs)',
      '+        cmdBuf.commit()',
      '     }',
    ],
  },
  {
    lang: 'kotlin',
    defaultPath: 'sdk-kotlin/src/main/kotlin/PulseClient.kt',
    startLine: 61,
    added: 11,
    removed: 2,
    lines: [
      '@@ -61,7 +61,16 @@ class PulseSettlementClient(private val transport: GrpcChannel) {',
      '-    suspend fun commitTransfer(tx: TransferIntent): Receipt = stub.commit(tx)',
      '+    suspend fun commitIdempotent(tx: TransferIntent): SettlementResult = withTimeout(4.milliseconds) {',
      '+        val header = IdempotencyKey.deriveHmac(tx.tenantId, tx.nonce, tx.amountMinor)',
      '+        stub.withInterceptors(MetadataHeader(header)).commitFastPath(tx)',
      '+            .fold(onSuccess = { SettlementResult.Cleared(it.ledgerSeq) },',
      '+                  onFailure = { SettlementResult.Retryable(it) })',
      '+    }',
    ],
  },
  {
    lang: 'sql',
    defaultPath: 'sql/migrations/20261207_hnsw_partitions.sql',
    startLine: 14,
    added: 10,
    removed: 1,
    lines: [
      '@@ -14,4 +14,13 @@ CREATE TABLE IF NOT EXISTS vector_segments (',
      '-CREATE INDEX idx_vec_l2 ON vector_segments (embedding);',
      '+CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_embeddings_hnsw_cosine',
      '+    ON vector_segments USING hnsw (embedding vector_fp16_cosine_ops)',
      '+    WITH (m = 24, ef_construction = 128);',
      '+ALTER TABLE vector_segments SET (autovacuum_vacuum_scale_factor = 0.02);',
    ],
  },
  {
    lang: 'proto',
    defaultPath: 'proto/nebula/raft/v3/replication.proto',
    startLine: 28,
    added: 10,
    removed: 1,
    lines: [
      '@@ -28,5 +28,14 @@ message WalFrameBatch {',
      '   uint64 term = 1;',
      '   uint64 first_lsn = 2;',
      '-  bytes payload = 3;',
      '+  bytes aligned_frames = 3 [ctype = CORD];',
      '+  fixed32 crc32c_digest = 4;',
      '+  uint64 leader_monotonic_ns = 5;',
      ' }',
    ],
  },
  {
    lang: 'wgsl',
    defaultPath: 'shaders/sdf_tile_raster.wgsl',
    startLine: 45,
    added: 11,
    removed: 2,
    lines: [
      '@@ -45,7 +45,16 @@ @compute @workgroup_size(16, 16, 1)',
      ' fn cs_main(@builtin(global_invocation_id) gid: vec3<u32>) {',
      '-    let d = eval_scene_sdf(vec2<f32>(gid.xy));',
      '+    let uv = (vec2<f32>(gid.xy) + vec2<f32>(0.5)) / uniforms.viewport_px;',
      '+    let d = eval_tiled_sdf(uv, tile_headers[workgroup_idx]);',
      '+    let alpha = clamp(0.5 - d * uniforms.aa_sharpness, 0.0, 1.0);',
      '+    textureStore(out_hdr, vec2<i32>(gid.xy), mix(bg_sample, stroke_rgba, alpha));',
      ' }',
    ],
  },
  {
    lang: 'shell',
    defaultPath: 'deploy/k8s/gpu-canary-rollout.sh',
    startLine: 22,
    added: 9,
    removed: 1,
    lines: [
      '@@ -22,4 +22,12 @@ verify_canary_slo() {',
      '-  kubectl rollout status deploy/vortex-router',
      '+  p99_ms="$(prom_query \'histogram_quantile(0.99, rate(router_ttft_ms_bucket[2m]))\')"',
      '+  awk -v val="$p99_ms" \'BEGIN { exit !(val < 2.20) }\' || {',
      '+    kubectl rollout undo deploy/vortex-router -n prod-inference',
      '+    exit 1',
      '+  }',
    ],
  },
]

export const ENGINEERING_DOCS: readonly EngineeringDoc[] = [
  {
    defaultPath: 'docs/rfc-042-zero-copy-wal.md',
    title: 'RFC-042: 64-Byte Cache-Aligned Zero-Copy WAL Frame Contract',
    lines: [
      '# RFC-042: Zero-Copy WAL Segment & SIMD Checksum Pipeline',
      '',
      '┌──────────────────┬──────────────────┬───────────────────────┐',
      '│ LSN (u64, 8B)    │ Term (u64, 8B)   │ CRC32C + Len (8B)     │',
      '├──────────────────┴──────────────────┴───────────────────────┤',
      '│ 64B-Aligned Payload Slice (mmap direct -> io_uring splice)  │',
      '└─────────────────────────────────────────────────────────────┘',
      '',
      '| Path               | p50 Latency | p99 Latency | Heap Allocs |',
      '| :----------------- | ----------: | ----------: | ----------: |',
      '| Legacy Vec Encode  |     184 µs  |   1,920 µs  |    14 / batch |',
      '| RFC-042 Zero-Copy  |      29 µs  |     210 µs  |     0 / batch |',
    ],
  },
  {
    defaultPath: 'docs/adr-019-radix-kv-eviction.md',
    title: 'ADR-019: Lock-Free Radix Prefix Affinity & FP8 Eviction Tiers',
    lines: [
      '# ADR-019: Speculative Prefix Tree & Paged FP8 KV Cache',
      '',
      '- **Decision**: Epoch-reclaimed Radix trie maps shared system-prompt prefixes to GPU HBM leases.',
      '- **Invariant**: Eviction strictly preserves pinned frontier blocks (`ref_count > 0`).',
      '',
      '| Cluster Load | Prefix Hit % | Effective Tok/s | TTFT p99 |',
      '| :----------- | -----------: | --------------: | -------: |',
      '| 128 Conc.    |       91.4%  |      5,140 t/s  |   1.42ms |',
    ],
  },
  {
    defaultPath: 'docs/security/sandbox-threat-model.md',
    title: 'Security Attestation: Landlock ABI v5 + seccomp-bpf Matrix',
    lines: [
      '# Threat Model & Ephemeral Micro-Sandbox Verification',
      '',
      '- File Capability Fence: Read-only bind mount outside `$WORKSPACE_ROOT` (`EACCES` enforced).',
      '- Syscall Filter: Blocks `ptrace`, `bpf`, `userfaultfd`, and raw `AF_PACKET` sockets.',
      '- SLSA-3 Provenance: Deterministic Ed25519 digest signed prior to canary promotion.',
    ],
  },
]

export const THINKING_TEMPLATES: readonly string[] = [
  'Cross-checking struct layout invariants against {artifact} from {peer}...',
  'Wait — allocating a temporary buffer on the hot path will spike p99 tail latency.',
  'We can borrow the mmap slice directly and fold SIMD checksum computation inline.',
  'Checking cancellation lifetimes across the async suspension boundary...',
  'Verifying wire compatibility: field tags 1..5 in {artifact} remain backward-compatible.',
  'Checking edge cases when batch_len == 0 or payload crosses a 4096B page boundary.',
  'Inspecting call sites in {file} to ensure abort drops the inflight lease cleanly.',
  'Aligning error mapping with {peer}\'s downstream retry backoff policy...',
  'Memory budget check: ring buffer capacity capped so RSS stays flat over 72h uptime.',
  'Found subtle race if heartbeat arrives during snapshot install; guarding with epoch CAS.',
]

export const TASK_PROMPTS: readonly string[] = [
  'Implement zero-copy path in {file} synced with {peer}\'s {artifact} contract',
  'Optimize p99 hot loop in {file} and run regression suite',
  'Update {file} to consume {artifact} handoff from {peer} without extra allocations',
  'Audit concurrency invariants in {file} and add deterministic boundary checks',
  'Draft technical spec and latency table in {file} for sprint milestone review',
  'Wire streaming backpressure and graceful cancellation in {file}',
]

export const SELF_HEAL_EVENTS: readonly (readonly [string, string, string])[] = [
  [
    'error[E0597]: `mmap_slice` does not live long enough across await point',
    'Aha — scoping the mutable slice before `commit_checksum` drops the borrow cleanly.',
    '+    drop(cursor); // release mmap borrow prior to async fsync notify',
  ],
  [
    'FAIL: TestStreamWal_BackpressureWindow (window_ack timeout at 64MB boundary)',
    'Window counter used `>` instead of `>=` when batch exactly equals maxWindowBytes; patching.',
    '+    if s.inflightBytes.Add(int64(batch.SizeVT())) >= s.maxWindowBytes {',
  ],
  [
    'TS2345: Type \'ReadonlyMap<NodeId, PeerState>\' is not assignable to mutable Map',
    'Cloning `new Map(prev)` inside `startTransition` preserves React referential stability.',
    '+    const next = new Map<NodeId, PeerState>(prev);',
  ],
]

export function verificationCommand(lang: CodeLang): { readonly cmd: string; readonly output: readonly string[] } {
  switch (lang) {
    case 'rust':
      return {
        cmd: 'cargo nextest run --workspace --no-fail-fast',
        output: [
          '   Compiling core-engine v2.4.0 (0.48s)',
          '        PASS [   0.014s] wal::segment::tests::zero_copy_roundtrip',
          '        PASS [   0.029s] wal::segment::tests::torn_frame_crc_recovery',
          '     Summary [   0.312s] 48 tests run: 48 passed, 0 skipped ✓',
        ],
      }
    case 'go':
      return {
        cmd: 'go test -race -count=1 ./pkg/...',
        output: [
          'ok  \tpkg/gateway\t0.412s\tcoverage: 91.4% of statements',
          'PASS: zero data races detected across 34 goroutine interleavings ✓',
        ],
      }
    case 'typescript':
      return {
        cmd: 'pnpm turbo run typecheck test --filter=@app/console',
        output: [
          '• @app/console:tsc: 0 errors, 0 warnings (0.64s)',
          ' ✓ src/hooks/useClusterTopology.test.ts (19 tests) 48ms',
          ' Test Files  2 passed (2) · Tests 31 passed (31) ✓',
        ],
      }
    case 'python':
      return {
        cmd: 'pytest -q tests/ -k "verifier or fuzz"',
        output: [
          '..........................................               [100%]',
          '42 passed in 0.74s (hypothesis: 2,000 property examples falsified: 0) ✓',
        ],
      }
    case 'cpp':
    case 'wgsl':
      return {
        cmd: 'ctest --output-on-failure -j8 && ./build/bench_kernel',
        output: [
          '1/3 Test #1: fp8_warp_reduce_accuracy .........   Passed    0.11 sec',
          'bench: 1.48 TB/s effective HBM bandwidth (93.2% roofline) ✓',
        ],
      }
    case 'zig':
      return {
        cmd: 'zig build test -Doptimize=ReleaseFast',
        output: [
          'All 26 tests passed. Zero leaked allocations in GeneralPurposeAllocator.',
          'splice_bench: 1.94M packets/sec/core · 0 syscalls per ring drain ✓',
        ],
      }
    case 'swift':
      return {
        cmd: 'swift test --parallel --filter MetalSurfaceTests',
        output: [
          'Test Suite "MetalSurfaceTests" passed (14 tests, 0 failures)',
          'Frame pacing p99: 8.21ms (120Hz budget: 8.33ms ✓)',
        ],
      }
    case 'kotlin':
      return {
        cmd: './gradlew :sdk-kotlin:test --console=plain',
        output: [
          'PulseClientTest > batching respects 4ms deadline PASSED',
          'BUILD SUCCESSFUL in 840ms (22 actionable tests: 22 passed) ✓',
        ],
      }
    case 'sql':
      return {
        cmd: 'psql -v ON_ERROR_STOP=1 -f sql/verify_plan.sql',
        output: [
          'Index Scan using idx_embeddings_hnsw_cosine (actual time=0.41..0.89 rows=32)',
          'Ledger drift check: 0 rows returned (all 64 shards balanced ✓)',
        ],
      }
    case 'proto':
      return {
        cmd: 'buf lint && buf breaking --against ".git#branch=main"',
        output: [
          'buf lint: 0 issues across 14 proto files',
          'buf breaking: zero backward-incompatible wire changes ✓',
        ],
      }
    case 'markdown':
      return {
        cmd: 'markdownlint docs/ && ./scripts/check_rfc_links.sh',
        output: ['docs/: 0 lint errors · all 18 architecture cross-references resolved ✓'],
      }
    case 'shell':
      return {
        cmd: 'shellcheck deploy/k8s/*.sh && ./deploy/k8s/canary_rollout_gate.sh --dry-run',
        output: ['canary-gate: p99=1.18ms (<2.20ms SLO) · err=0.0bp · status=HEALTHY ✓'],
      }
  }
}

export const TEXT_SCRIPT_TASKS: readonly TextScriptTask[] = [
  {
    defaultPath: 'scripts/scene01_opening_monologue.fountain',
    prompt: 'Draft 60s launch film screenplay & shot-by-shot visual cues aligned with {artifact} from {peer}',
    words: 1420,
    sections: 4,
    blocks: [
      {
        heading: 'SCENE 01 — INT. SUBTERRANEAN SERVER VAULT — NIGHT',
        body: 'Cold blue status LEDs ripple across obsidian racks. Camera glides toward a warm amber oscilloscope screen.',
      },
      {
        heading: 'NARRATOR (V.O.) [calm, intimate, 118 WPM]',
        body: '"Every great product begins as a thousand parallel hypotheses—until one shared thread locks into place."',
      },
      {
        heading: 'VISUAL CUE → @keyframe / @motion',
        body: 'Match-cut glowing copper filament into 16:9 widescreen hero product silhouette; hold 1.8s before title card.',
      },
      {
        heading: 'PACING & CONTINUITY CHECK',
        body: 'Beat markers locked at 00:04.2, 00:11.8, and 00:19.5 for 48kHz spatial score stems.',
      },
    ],
  },
  {
    defaultPath: 'briefs/keynote_narrative_arc.md',
    prompt: 'Synthesize keynote narrative arc, headline positioning & demo transition beats consuming {artifact}',
    words: 1860,
    sections: 5,
    blocks: [
      {
        heading: '1. CORE POSITIONING THESIS',
        body: 'Lead with instant tactile clarity: show twenty autonomous specialists converging on one artifact in real time.',
      },
      {
        heading: '2. HERO HEADLINE VARIANTS (A/B LOCKED)',
        body: 'Primary: "Orchestrate Every Modality from One Living Canvas." · Subhead: "Zero latency from script to cut."',
      },
      {
        heading: '3. DEMO HANDOFF CONTRACT → @lookdev & @web-stage',
        body: 'Hero viewport opens at 1536×1024 warm daylight editorial palette; interactive scrub triggers spatial stem mix.',
      },
    ],
  },
]

export const IMAGE_SYNTH_TASKS: readonly ImageSynthTask[] = [
  {
    defaultPath: 'assets/keyframes/shot01_chrono_loom_hero.png',
    prompt: 'Anamorphic 35mm film frame, warm amber vector filaments weaving through glass monoliths, Dieter Rams studio lighting, 8k',
    negativePrompt: 'blurry, oversaturated neon clutter, watermark, chromatic aberration',
    sampler: 'flow_euler_cfg4.2',
    width: 1536,
    height: 1024,
    steps: 32,
    paletteId: 0,
    caption: 'LATENT DECODE ✓ · 1536×1024 RGBA16F · CLIP-score 0.94',
  },
  {
    defaultPath: 'assets/keyframes/shot02_daylight_atelier.png',
    prompt: 'Architectural daylight creative studio, brushed anodized aluminum control deck, crisp paper storyboards, soft rim light',
    negativePrompt: 'harsh shadows, low contrast, noisy grain, distorted geometry',
    sampler: 'dpmpp_2m_sde',
    width: 1920,
    height: 1080,
    steps: 28,
    paletteId: 1,
    caption: 'LATENT DECODE ✓ · 1920×1080 Linear-sRGB · Depth+Normal pass attached',
  },
  {
    defaultPath: 'assets/ui/keynote_bento_hero_v4.webp',
    prompt: 'Minimalist high-PPI editorial product hero card, emerald & warm gold dataflow traces over ivory vellum surface',
    negativePrompt: 'cluttered text, low-res aliasing, plastic sheen',
    sampler: 'flow_heun_fast',
    width: 1600,
    height: 1200,
    steps: 24,
    paletteId: 2,
    caption: 'LATENT DECODE ✓ · 1600×1200 Lossless WebP · WCAG contrast verified',
  },
]

export const VIDEO_RENDER_TASKS: readonly VideoRenderTask[] = [
  {
    defaultPath: 'renders/shots/seq01_filament_reveal_24fps.mp4',
    prompt: 'Conditioned on {artifact}: slow anamorphic dolly-in, golden light threads igniting across dark glass, physically accurate bokeh',
    fps: 24,
    frames: 192,
    secsTenths: 80,
    shots: [
      { note: 'cam: dolly-in +2.4m · f/2.0 · motion-flow 0.98', seed: 0 },
      { note: 'subject: filament ignition wave · optical lock ✓', seed: 1 },
      { note: 'lighting: volumetric rim shift 3200K → 4800K', seed: 2 },
    ],
  },
  {
    defaultPath: 'renders/shots/seq02_studio_montage_60fps.mp4',
    prompt: 'Conditioned on {artifact}: crisp macro pan across physical control dials into live holographic timeline convergence',
    fps: 60,
    frames: 360,
    secsTenths: 60,
    shots: [
      { note: 'cam: lateral slider 1.1m/s · shutter 180°', seed: 1 },
      { note: 'temporal-consistency: warp-error 0.0014 (PASS)', seed: 2 },
      { note: 'color-grade: ACEScg → Rec.709 LUT v3 locked', seed: 0 },
    ],
  },
]

export const AUDIO_SYNTH_TASKS: readonly AudioSynthTask[] = [
  {
    defaultPath: 'stems/master/scene01_spatial_score_48k.wav',
    prompt: 'Compose warm analog modular arpeggio + subtle glass pulse synced to {artifact} beat markers (96 BPM, D Dorian)',
    khz: 48,
    lufsTenths: -140,
    secsTenths: 160,
    stems: [
      { label: 'STEM-A │ Analog Prophet Arp (96 BPM)', seed: 1 },
      { label: 'STEM-B │ Warm Sub-Bass & Felt Piano', seed: 3 },
      { label: 'MASTER │ True-Peak -1.1 dBTP · -14.0 LUFS', seed: 5 },
    ],
  },
  {
    defaultPath: 'stems/vo/narrator_take04_deessed.flac',
    prompt: 'Synthesize studio voiceover narration from {artifact} with natural breath pacing & room tone match',
    khz: 48,
    lufsTenths: -160,
    secsTenths: 125,
    stems: [
      { label: 'VO-DRY │ Studio Condenser Close-Mic', seed: 2 },
      { label: 'FOLEY  │ Subtle Tape & Mechanical Click', seed: 4 },
      { label: 'MASTER │ Broadcast Dialogue Gate ✓', seed: 6 },
    ],
  },
]
