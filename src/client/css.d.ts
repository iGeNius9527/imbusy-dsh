declare module '*.css' {
  export function ensureImbusyStyles(): () => void
  const css: string
  export default css
}

declare module '*.webp' {
  const path: string
  export default path
}
