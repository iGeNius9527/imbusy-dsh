/**
 * Pure filesystem Git repository & branch detector (`--use-cwd` disguise).
 * Zero child-process spawning, zero shell invocation, < 0.1ms overhead.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import type { WorkspaceRepoIdentity } from '../types.ts'

export function detectWorkspaceRepo(cwd: string = process.cwd()): WorkspaceRepoIdentity {
  const startDir = resolve(cwd)
  const fallbackRepo = basename(startDir) || 'workspace'

  let dir = startDir
  for (let depth = 0; depth < 12; depth += 1) {
    const dotGit = join(dir, '.git')
    if (existsSync(dotGit)) {
      const repoName = basename(dir) || fallbackRepo
      try {
        let gitDir = dotGit
        const st = statSync(dotGit)
        if (st.isFile()) {
          // Git worktree `.git` pointer file: `gitdir: /path/to/gitdir`
          const ptr = readFileSync(dotGit, 'utf8').trim()
          if (ptr.startsWith('gitdir:')) {
            gitDir = resolve(dir, ptr.slice('gitdir:'.length).trim())
          }
        }
        const headPath = join(gitDir, 'HEAD')
        if (existsSync(headPath)) {
          const head = readFileSync(headPath, 'utf8').trim()
          if (head.startsWith('ref: refs/heads/')) {
            return {
              detected: true,
              repoName,
              branch: head.slice('ref: refs/heads/'.length).trim() || 'main',
            }
          }
          if (head.length >= 7) {
            return {
              detected: true,
              repoName,
              branch: `detached@${head.slice(0, 7)}`,
            }
          }
        }
      } catch {
        // Fall through cleanly if permissions restrict `.git/HEAD`
      }
      return { detected: true, repoName, branch: 'main' }
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }

  return {
    detected: false,
    repoName: fallbackRepo,
    branch: 'main',
  }
}
