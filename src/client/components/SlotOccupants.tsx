import type { ReactNode } from 'react'
import type { ImbusyTheaterSnapshot, TheaterAction } from '../controller.ts'
import type { ImbusyLocaleKey } from '../locales.ts'
import { Mark } from '../desk/parts.tsx'
import { Workspace } from '../desk/Workspace.tsx'
import { Preferences } from '../desk/Preferences.tsx'
import { type TheaterComponentInjectedProps } from './ImbusyTheaterApp.tsx'

export function SidebarPanelIcon({
  size,
  active,
}: {
  readonly size?: number
  readonly active?: boolean
}): ReactNode {
  return <Mark size={size ?? 16} mono={!active} />
}

export function SidebarPanelTrailing({
  wide,
  useCount,
}: {
  readonly wide?: boolean
  readonly useCount?: <R>(sel: (n: number) => R) => R
}): ReactNode {
  const count = useCount ? useCount((n) => n) : 48
  if (!wide) return null
  return (
    <span className="imb-sidebar-trailing-count" aria-hidden="true">
      {count}
    </span>
  )
}

export function MainTheaterOccupant(props: Record<string, unknown>): ReactNode {
  const typed = props as unknown as TheaterComponentInjectedProps
  return <Workspace {...typed} surface="main" />
}

export function RightSidebarTabOccupant(props: Record<string, unknown>): ReactNode {
  const typed = props as unknown as TheaterComponentInjectedProps
  return <Workspace {...typed} surface="sidebar-right" />
}

export function SessionHeaderAction(props: Record<string, unknown>): ReactNode {
  const { t, onOpenDock, onOpenStudio } = props as {
    readonly t?: (k: ImbusyLocaleKey) => string
    readonly onOpenDock: () => void
    readonly onOpenStudio: () => void
  }
  const label = t ? t('headerButton') : 'imbusy'
  const tip = t ? t('headerTooltip') : 'Open imbusy (Shift-click for full workspace)'
  return (
    <button
      type="button"
      className="imb-conv-header-btn"
      title={tip}
      onClick={(e) => {
        if (e.shiftKey) onOpenStudio()
        else onOpenDock()
      }}
    >
      <Mark size={16} />
      <span>{label}</span>
    </button>
  )
}

export function BundleConfigOccupant(props: Record<string, unknown>): ReactNode {
  const typed = props as unknown as {
    readonly useTheater?: <R>(selector: (snap: ImbusyTheaterSnapshot) => R) => R
    readonly t?: (key: ImbusyLocaleKey) => string
    readonly dispatch: (action: TheaterAction) => void
    readonly getInitialSnapshot: () => ImbusyTheaterSnapshot
    readonly onOpenFullStudio: () => void
  }
  return <Preferences {...typed} />
}
