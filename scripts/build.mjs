#!/usr/bin/env node
// Self-contained dual-face builder for `imbusy-dsh`:
// 1. Emits TypeScript declarations (`lib/types`) via `tsc`.
// 2. Bundles Host ESM entrypoint (`src/index.ts` -> `lib/index.js` + `.map`).
// 3. Bundles Browser Client lazy-CJS module (`src/client/index.ts` -> `lib/client.js` + `.map`)
//    conforming strictly to DeepSeek Harness's `window.__ModuleLoader__.load({ id, factory, meta })`
//    contract across DSH 0.2.x and 0.3.x.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const hostEntry = resolve(rootDir, 'src/index.ts')
const clientEntry = resolve(rootDir, 'src/client/index.ts')

if (!existsSync(hostEntry) || !existsSync(clientEntry)) {
  // During initial `pnpm install`, `prepare` runs before sources exist if bootstrapping.
  console.log('[imbusy-dsh/build] Source entries not yet present; skipping build.')
  process.exit(0)
}

const esbuildMod = await import('esbuild')
const esbuild = esbuildMod.default ?? esbuildMod

const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'))
const outDir = resolve(rootDir, 'lib')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

// 1. Emit TypeScript declarations (`lib/types`)
const tscBin = resolve(rootDir, 'node_modules/.bin/tsc')
if (existsSync(tscBin)) {
  execFileSync(tscBin, ['-p', resolve(rootDir, 'tsconfig.json')], {
    cwd: rootDir,
    stdio: 'inherit',
  })
}

// 2. Build Host ESM (`lib/index.js`)
const hostExternals = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
  'node:*',
]

await esbuild.build({
  entryPoints: [hostEntry],
  outfile: resolve(outDir, 'index.js'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  external: hostExternals,
  logLevel: 'info',
})

// 3. Build Browser Client Lazy-CJS (`lib/client.js`)
// Matches DeepSeek Harness `PLATFORM_MODULES` shared browser module table.
const PLATFORM_MODULES = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
  '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
]

/** @type {Map<string, string>} */
const collectedStyles = new Map()

const dshInlineCssPlugin = {
  name: 'dsh-inline-css',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, (args) => {
      const cssRaw = readFileSync(args.path, 'utf8')
      const relPath = relative(rootDir, args.path).split('\\').join('/')
      collectedStyles.set(relPath, cssRaw)
      const tagId = `${pkg.name}:${relPath}`
      const js = [
        `const css = ${JSON.stringify(cssRaw)};`,
        `const tagId = ${JSON.stringify(tagId)};`,
        `export function ensureImbusyStyles() {`,
        `  if (typeof document === 'undefined') return () => {};`,
        `  let tag = document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']');`,
        `  let created = false;`,
        `  if (!tag) {`,
        `    tag = document.createElement('style');`,
        `    tag.dataset.plugin = ${JSON.stringify(pkg.name)};`,
        `    tag.dataset.pluginCss = tagId;`,
        `    tag.textContent = css;`,
        `    document.head.appendChild(tag);`,
        `    created = true;`,
        `  }`,
        `  return () => {`,
        `    if (created && tag && tag.parentNode) {`,
        `      tag.parentNode.removeChild(tag);`,
        `    }`,
        `  };`,
        `}`,
        `export default css;`,
      ].join('\n')
      return { contents: js, loader: 'js' }
    })
  },
}

const clientRes = await esbuild.build({
  entryPoints: [clientEntry],
  outfile: resolve(outDir, 'client.raw.cjs'),
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  loader: { '.webp': 'dataurl' },
  target: 'es2022',
  jsx: 'automatic',
  sourcemap: 'external',
  external: PLATFORM_MODULES,
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  plugins: [dshInlineCssPlugin],
  logLevel: 'info',
})

const jsFile = clientRes.outputFiles.find((f) => f.path.endsWith('.cjs'))
const mapFile = clientRes.outputFiles.find((f) => f.path.endsWith('.map'))
if (!jsFile) {
  throw new Error('Failed to emit client CJS output')
}

// The host attaches meta styles separately from the Cordis fallback. Compile
// one ordered sheet, so parallel esbuild reads and asynchronous host insertion
// cannot let the base reset override controls in a more specific surface.
const order = [
  'src/client/styles.css',
  'src/client/desk/desk.css',
  'src/client/desk/work.css',
  'src/client/desk/development.css',
]
if (collectedStyles.size !== order.length || order.some((path) => !collectedStyles.has(path)))
  throw new Error('Declare each client stylesheet in cascade order')
const combined = order.map((path) => collectedStyles.get(path)).join('\n')
const metaTail = `, meta: () => ({ stylesheets: { "src/client/styles.css": { text: () => ${JSON.stringify(combined)} } } })`

const banner = `window.__ModuleLoader__.load({ id: ${JSON.stringify(pkg.name)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;\n`
const footer = `\nreturn module.exports; }${metaTail} });\n//# sourceMappingURL=client.js.map\n`

const cleanBody = jsFile.text.replace(/\/\/# sourceMappingURL=.*$/mu, '').trimEnd()
writeFileSync(resolve(outDir, 'client.js'), banner + cleanBody + footer, 'utf8')

if (mapFile) {
  const mapJson = JSON.parse(mapFile.text)
  mapJson.file = 'client.js'
  // Shift mappings down by 1 line for the single-line `window.__ModuleLoader__.load` banner
  mapJson.mappings = `;${mapJson.mappings}`
  writeFileSync(resolve(outDir, 'client.js.map'), JSON.stringify(mapJson), 'utf8')
}

console.log(
  `[imbusy-dsh/build] Built lib/index.js and lib/client.js (${collectedStyles.size} stylesheet(s)).`,
)
