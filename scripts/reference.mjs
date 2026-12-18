// Optional offline import. Only reads Rust sources, never runs an upstream tool.
// Use --rev=<full SHA> to avoid mixing features with uncommitted upstream work.
import { readFileSync, writeFileSync, realpathSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const revision = args.find((arg) => arg.startsWith('--rev='))?.slice(6)
const paths = args.filter((arg) => arg !== '--check' && !arg.startsWith('--rev='))
assert.ok(paths.length <= 1 && !paths[0]?.startsWith('--'), 'Expected [../imbusy] [--rev=<SHA>] [--check]')
if (revision !== undefined) assert.match(revision, /^[0-9a-f]{40}$/)
const reference = resolve(paths[0] ?? resolve(root, '../imbusy'))
export function readSource(path) {
  assert.match(path, /^src\/(?:[a-z_]+\/)*[a-z_]+\.rs$/)
  if (!revision) return readFileSync(resolve(reference, path), 'utf8')
  return execFileSync('git', ['--no-optional-locks', '-C', reference, 'show', revision + ':' + path], {
    encoding: 'utf8',
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1' },
  })
}
export function output(name, result) {
  assert.ok(['briefs.ts', 'workflows.ts', 'samples.ts'].includes(name))
  const dest = resolve(root, 'src/core/desk')
  assert.equal(realpathSync(dest), dest, 'No symlinks in plugin destination')
  assert.notEqual(realpathSync(reference), realpathSync(root))
  const path = resolve(dest, name)
  if (args.includes('--check')) {
    assert.ok(
      readFileSync(path, 'utf8') === result,
      name + ' differs. Review reference changes before importing.',
    )
  } else {
    const temp = resolve(dest, '.' + name + '.' + process.pid + '.tmp')
    writeFileSync(temp, result, { flag: 'wx' })
    renameSync(temp, path)
  }
}
