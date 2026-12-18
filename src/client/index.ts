/**
 * `imbusy-dsh` Browser Client Plugin Entrypoint (`./client`).
 *
 * Strictly follows DeepSeek Harness Web Client Slot & Export Discipline:
 * - Exports ONLY `inject` and `apply` (plus TypeScript types).
 * - Components receive zero `ctx` references; all reactive data arrives via `inject.hooks`
 *   (`HostObservableSource`) and plain callbacks.
 * - Integrates natively into 6 DeepSeek Harness UI extension points:
 *   1. `main` (`key: 'imbusy'`) — Full-bleed HD Multi-Agent Collaboration Studio
 *   2. `sidebar.panellist` & `sidebar.panellist.trailing` — Left sidebar entry & live swarm badge
 *   3. `ctx.sidebarRightTabs` & `sidebar.right.pane.tab` — Right-sidebar docked/floatable Companion Tab + Guide Card
 *   4. `conversation.session.header.actions` — Session header `❖ imbusy` quick-launch pill
 *   5. `plugins.bundle.config` (`key: 'imbusy-dsh'`) — Interactive Studio Preferences Card on Plugins page
 *   6. `ctx.shortcuts` — Global `Cmd+Shift+I` / `Ctrl+Shift+I` toggle shortcut
 */
import type { ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import {
  ImbusyClientController,
  type ClientRpcCaller,
  type HostObservableSource,
  type ImbusyTheaterSnapshot,
  type TheaterAction,
} from './controller.ts'
import { de, en, es, fr, ja, pt, ru, zh, type ImbusyLocaleKey } from './locales.ts'
import { ImbusyGuideArtwork } from './components/Icons.tsx'
import {
  BundleConfigOccupant,
  MainTheaterOccupant,
  RightSidebarTabOccupant,
  SessionHeaderAction,
  SidebarPanelIcon,
  SidebarPanelTrailing,
} from './components/SlotOccupants.tsx'
import * as stylesMod from './styles.css'
import * as deskStyles from './desk/desk.css'
import * as workStyles from './desk/work.css'
import * as developmentStyles from './desk/development.css'

export type { ImbusyTheaterSnapshot, TheaterAction } from './controller.ts'
export type { ImbusyLocaleKey } from './locales.ts'

/** Dictionary namespace owned by `imbusy-dsh`. */
const NS = 'imbusyTheater'

/** Global main panel & left-sidebar navigation id. */
const PANEL_ID = 'imbusy'

/** Right-sidebar tab definition id & kind. */
const RIGHT_TAB_ID = 'imbusy-dsh'
const RIGHT_TAB_KIND = 'imbusy'

// Minimal structural interfaces for DeepSeek Harness browser services (decoupled from internal repo paths)
interface DshSlotsService {
  inject(slotName: string, callback: () => unknown): () => void
  register(
    spec: Record<string, unknown>,
    component: (props: Record<string, unknown>) => ReactNode,
  ): () => void
}

interface DshLocaleService {
  register(ns: string, dicts: Record<string, unknown>): () => void
  bind(ns: string): (key: ImbusyLocaleKey) => string
}

interface DshLayoutService {
  readonly panelInfo: HostObservableSource<{ readonly activePanelId: string | null }>
  selectPanel(panelId: string | null): void
}

interface DshSidebarRightTabsService {
  register(definition: {
    readonly id: string
    readonly kind: string
    readonly priority?: 'extension' | 'builtin' | 'fallback'
    readonly keepMounted?: boolean
    readonly title: () => string
    readonly guide?: readonly {
      readonly id: string
      readonly order: number
      readonly title: () => string
      readonly description?: () => string
      readonly icon?: () => ReactNode
    }[]
  }): () => void
}

interface DshSidebarRightService {
  openTab(kind: string, options?: { readonly revealIfOpened?: boolean }): void
  isExpanded(): boolean
  toggleExpanded(): void
}

interface DshThemeService {
  getTheme(): { readonly active: { readonly colorScheme: 'light' | 'dark' } }
}

interface DshShortcutsService {
  register(def: Record<string, unknown>): () => void
}

export const inject = ['slots', 'locale', 'layout']

export function apply(ctx: Context): void {
  // 1. Mount scoped CSS stylesheet cleanly across both DSH 0.2.x and 0.3.x
  const ensureFn = (stylesMod as unknown as { ensureImbusyStyles?: () => () => void }).ensureImbusyStyles
  if (typeof ensureFn === 'function') {
    ctx.effect(() => ensureFn())
  } else if (typeof document !== 'undefined') {
    const rawCss = (stylesMod as unknown as { default?: string }).default
    if (typeof rawCss === 'string' && rawCss.length > 0) {
      ctx.effect(() => {
        const tagId = 'imbusy-dsh:src/client/styles.css'
        if (document.querySelector(`style[data-plugin-css=${JSON.stringify(tagId)}]`) !== null) {
          return () => {}
        }
        const tag = document.createElement('style')
        tag.dataset.plugin = 'imbusy-dsh'
        tag.dataset.pluginCss = tagId
        tag.textContent = rawCss
        document.head.appendChild(tag)
        return () => {
          tag.parentNode?.removeChild(tag)
        }
      })
    }
  }

  if (typeof deskStyles.ensureImbusyStyles === 'function') {
    ctx.effect(() => deskStyles.ensureImbusyStyles())
    ctx.effect(() => workStyles.ensureImbusyStyles())
    ctx.effect(() => developmentStyles.ensureImbusyStyles())
  }

  const c = ctx as unknown as {
    readonly slots: DshSlotsService
    readonly locale: DshLocaleService
    readonly layout: DshLayoutService
    get(name: string): unknown
  }

  // 2. Register 8-language dictionaries
  ctx.effect(() => c.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }))
  const t = c.locale.bind(NS)

  // 3. Detect initial DSH light/dark appearance & subscribe to `theme/change`
  const themeSvc = c.get('theme') as DshThemeService | undefined
  const initialScheme = themeSvc?.getTheme?.()?.active?.colorScheme ?? 'dark'
  const controller = new ImbusyClientController({ hostColorScheme: initialScheme })
  ctx.effect(() => () => controller.dispose())
  ;(ctx as unknown as { on(ev: string, fn: () => void): void }).on('theme/change', () => {
    const current = (c.get('theme') as DshThemeService | undefined)?.getTheme?.()?.active?.colorScheme
    if (current === 'light' || current === 'dark') {
      controller.setHostColorScheme(current)
    }
  })

  // 4. Optional Host Connection RPC bridge (syncs `cordis.yml` defaults, local Git repo disguise & `/imbusy` commands)
  ctx.inject(['connection'], (connCtx) => {
    const conn = (connCtx as unknown as { connection?: { rpc?: ClientRpcCaller } }).connection
    if (conn?.rpc?.call) {
      controller.connectHostRpc(conn.rpc)
    }
  })

  const openFullStudio = (): void => {
    c.layout.selectPanel(PANEL_ID)
  }

  const makeTheaterInject = () => ({
    hooks: { theater: controller.source },
    dispatch: (action: TheaterAction) => controller.dispatch(action),
    attachViewer: () => controller.attachViewer(),
    getInitialSnapshot: () => controller.source.getSnapshot(),
    layoutSeed: () => controller.sim.layoutSeed,
    onOpenFullStudio: openFullStudio,
  })

  // 5. Register Primary Full-Screen Studio Panel (`main[key='imbusy']`) + Left Sidebar Entry (`sidebar.panellist`)
  ctx.effect(() =>
    c.slots.inject('main', () =>
      c.slots.register(
        {
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: makeTheaterInject,
        },
        MainTheaterOccupant,
      ),
    ),
  )

  ctx.effect(() =>
    c.slots.inject('sidebar.panellist', () =>
      c.slots.register(
        {
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 35,
          label: () => t('panelLabel'),
          locale: NS,
        },
        SidebarPanelIcon,
      ),
    ),
  )

  ctx.effect(() =>
    c.slots.inject('sidebar.panellist.trailing', () =>
      c.slots.register(
        {
          name: 'sidebar.panellist.trailing',
          id: PANEL_ID,
          order: 35,
          inject: () => ({
            hooks: { count: controller.agentCountSource },
          }),
        },
        SidebarPanelTrailing,
      ),
    ),
  )

  // 6. Register Plugins Manager Interactive Config Card (`plugins.bundle.config[key='imbusy-dsh']`)
  ctx.effect(() =>
    c.slots.inject('plugins.bundle.config', () =>
      c.slots.register(
        {
          name: 'plugins.bundle.config',
          key: 'imbusy-dsh',
          locale: NS,
          inject: () => ({
            hooks: { theater: controller.source },
            dispatch: (action: TheaterAction) => controller.dispatch(action),
            getInitialSnapshot: () => controller.source.getSnapshot(),
            onOpenFullStudio: openFullStudio,
          }),
        },
        BundleConfigOccupant,
      ),
    ),
  )

  // 7. Register Per-Session Right-Sidebar Companion Tab + Guide Card + Session Header Action Pill
  ctx.inject(['sidebarRightTabs', 'sidebarRight'], (srCtx) => {
    const sr = srCtx as unknown as {
      readonly sidebarRightTabs: DshSidebarRightTabsService
      readonly sidebarRight: DshSidebarRightService
    }

    srCtx.effect(() =>
      sr.sidebarRightTabs.register({
        id: RIGHT_TAB_ID,
        kind: RIGHT_TAB_KIND,
        priority: 'extension',
        keepMounted: true,
        title: () => t('panelLabel'),
        guide: [
          {
            id: 'imbusy-theater',
            order: 55,
            title: () => t('guideTitle'),
            description: () => t('guideDescription'),
            icon: ImbusyGuideArtwork,
          },
        ],
      }),
    )

    srCtx.effect(() =>
      c.slots.inject('sidebar.right.pane.tab', () =>
        c.slots.register(
          {
            name: 'sidebar.right.pane.tab',
            key: RIGHT_TAB_ID,
            locale: NS,
            inject: makeTheaterInject,
          },
          RightSidebarTabOccupant,
        ),
      ),
    )

    srCtx.effect(() =>
      c.slots.inject('conversation.session.header.actions', () =>
        c.slots.register(
          {
            name: 'conversation.session.header.actions',
            id: 'imbusy-theater',
            order: 90,
            locale: NS,
            inject: () => ({
              onOpenDock: () => {
                try {
                  sr.sidebarRight.openTab(RIGHT_TAB_KIND, { revealIfOpened: true })
                } catch {
                  openFullStudio()
                }
              },
              onOpenStudio: openFullStudio,
            }),
          },
          SessionHeaderAction,
        ),
      ),
    )
  })

  // 8. Optional Global Window Keyboard Shortcut (`Mod+Shift+I`)
  ctx.inject(['shortcuts'], (scCtx) => {
    const shortcuts = (scCtx as unknown as { shortcuts?: DshShortcutsService }).shortcuts
    if (!shortcuts?.register) return
    scCtx.effect(() =>
      shortcuts.register({
        id: 'imbusy.toggleStudio',
        label: () => t('panelLabel'),
        aliases: ['tva', 'collaboration', 'kanban', '多智能体协作', '协作工作台', 'imbusy'],
        defaults: {
          'desktop:macos': { code: 'KeyI', modifiers: ['primary', 'shift'] },
          'desktop:windows': { code: 'KeyI', modifiers: ['primary', 'shift'] },
          'desktop:linux': { code: 'KeyI', modifiers: ['primary', 'shift'] },
          'web:macos': { code: 'KeyI', modifiers: ['primary', 'shift'] },
          'web:windows': { code: 'KeyI', modifiers: ['primary', 'shift'] },
        },
        regions: ['page', 'editable'],
        modals: [],
        resolve: () => ({
          status: 'handled',
          run: () => {
            const cur = c.layout.panelInfo.getSnapshot().activePanelId
            c.layout.selectPanel(cur === PANEL_ID ? null : PANEL_ID)
          },
        }),
      }),
    )
  })
}
