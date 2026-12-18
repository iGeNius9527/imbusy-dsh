/**
 * Precision custom vector SVG iconography for `imbusy-dsh`.
 */
import type { ReactNode } from 'react'
import { Mark } from '../desk/parts.tsx'

export function ImbusyLoomGlyph({
  size = 16,
  active = false,
}: {
  readonly size?: number
  readonly active?: boolean
}): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <circle
        cx="10"
        cy="10"
        r="7.5"
        stroke="currentColor"
        strokeOpacity={active ? 0.5 : 0.28}
        strokeWidth="1.2"
        strokeDasharray="2.2 2.2"
      />
      <path
        d="M3.2 5.2C7.2 5.2 8.2 8.6 10 10C11.8 11.4 12.8 14.8 16.8 14.8"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <path
        d="M3.2 14.8C7.2 14.8 8.2 11.4 10 10C11.8 8.6 12.8 5.2 16.8 5.2"
        stroke="currentColor"
        strokeOpacity={active ? 0.92 : 0.72}
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <polygon points="10,7.2 12.8,10 10,12.8 7.2,10" fill="currentColor" />
    </svg>
  )
}

export function ImbusyGuideArtwork(): ReactNode {
  return <Mark size={36} />
}

export function PolarityIcon({ isLight }: { readonly isLight: boolean }): ReactNode {
  if (isLight) {
    return (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M13.2 10.2A5.5 5.5 0 0 1 5.8 2.8a5.6 5.6 0 1 0 7.4 7.4Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ExpandIcon({ collapse = false }: { readonly collapse?: boolean }): ReactNode {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {collapse ? (
        <path
          d="M6 2.5V6H2.5M10 2.5V6H13.5M6 13.5V10H2.5M10 13.5V10H13.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M2.5 6V2.5H6M13.5 6V2.5H10M2.5 10V13.5H6M13.5 10V13.5H10"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}
