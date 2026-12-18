// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as React from 'react'
import * as ReactJsxRuntime from 'react/jsx-runtime'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { BUILTIN_COLLAB_VIEWS } from '../src/core/index.ts'
import {
  ImbusyClientController,
  type HostObservableSource,
  type ImbusyTheaterSnapshot,
} from '../src/client/controller.ts'
import { ImbusyPluginConfigCard, ImbusyTheaterView } from '../src/client/components/ImbusyTheaterApp.tsx'
import { en } from '../src/client/locales.ts'
import { RPC_DISPATCH, RPC_GET_STATE, type HostBridgeSnapshot } from '../src/types.ts'

// Install a deterministic mock 2D Canvas context + ResizeObserver for jsdom so `<LoomVectorCanvas>` runs every draw routine
beforeAll(() => {
  class MockResizeObserver {
    private readonly cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) {
      this.cb = cb
    }
    observe(target: Element) {
      this.cb(
        [
          {
            target,
            contentRect: { width: 960, height: 420 } as DOMRectReadOnly,
          } as ResizeObserverEntry,
        ],
        this as unknown as ResizeObserver,
      )
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', MockResizeObserver)

  const mockGradient = { addColorStop: vi.fn() }
  const mockCtx2d = {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    measureText: (txt: string) => ({ width: txt.length * 6.5 }),
    createLinearGradient: () => mockGradient,
    createRadialGradient: () => mockGradient,
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
  }
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => mockCtx2d as unknown as CanvasRenderingContext2D,
  ) as unknown as typeof HTMLCanvasElement.prototype.getContext
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

/** Simple React hook adapter mirroring DSH `slots` `HostObservable` consumption. */
function makeUseObservable<T>(source: HostObservableSource<T>) {
  return function useObs<R>(selector: (snap: T) => R): R {
    return React.useSyncExternalStore(
      (cb) => source.subscribe(cb),
      () => selector(source.getSnapshot()),
      () => selector(source.getSnapshot()),
    )
  }
}

describe('ImbusyClientController (Polarity Memory, Live-Preview Switcher & Host RPC Sync)', () => {
  it('preserves favorite Light & Dark themes across 1-key polarity toggles', () => {
    const ctrl = new ImbusyClientController({ hostColorScheme: 'dark' })
    ctrl.dispatch({ kind: 'set-theme', theme: 'catppuccin' })
    expect(ctrl.source.getSnapshot().palette.slug).toBe('catppuccin')
    expect(ctrl.source.getSnapshot().palette.isLight).toBe(false)

    // Toggle to Light -> picks default favorite light ('light'), then switch to 'latte'
    ctrl.dispatch({ kind: 'toggle-polarity' })
    expect(ctrl.source.getSnapshot().palette.isLight).toBe(true)
    ctrl.dispatch({ kind: 'set-theme', theme: 'latte' })
    expect(ctrl.source.getSnapshot().palette.slug).toBe('latte')

    // Toggle back to Dark -> remembers 'catppuccin'!
    ctrl.dispatch({ kind: 'toggle-polarity' })
    expect(ctrl.source.getSnapshot().palette.slug).toBe('catppuccin')

    // Toggle back to Light -> remembers 'latte'!
    ctrl.dispatch({ kind: 'toggle-polarity' })
    expect(ctrl.source.getSnapshot().palette.slug).toBe('latte')
    ctrl.dispose()
  })

  it('supports non-destructive 5-tab Studio Switcher live preview, Space apply, and Esc lossless rollback', () => {
    const ctrl = new ImbusyClientController({ hostColorScheme: 'dark' })
    ctrl.dispatch({ kind: 'set-board', board: 'book' })
    ctrl.dispatch({ kind: 'set-theme', theme: 'tokyo-night' })

    // Open switcher on 'views' tab and preview cursor 2 ('kanban')
    ctrl.dispatch({ kind: 'open-switcher', tab: 'views' })
    expect(ctrl.source.getSnapshot().switcher).not.toBeNull()
    ctrl.dispatch({ kind: 'switcher-cursor', cursor: 2, preview: true })
    expect(ctrl.source.getSnapshot().board).toBe('kanban')

    // Cancel with Esc -> rolls back cleanly to 'book'!
    ctrl.dispatch({ kind: 'switcher-cancel' })
    expect(ctrl.source.getSnapshot().switcher).toBeNull()
    expect(ctrl.source.getSnapshot().board).toBe('book')

    // Open again, preview 'jira' (cursor 3), press Space ('switcher-apply-stay'), then preview 'minimal' (cursor 6) and press Esc -> rolls back to 'jira'!
    ctrl.dispatch({ kind: 'open-switcher', tab: 'views' })
    ctrl.dispatch({ kind: 'switcher-cursor', cursor: 3, preview: true })
    expect(ctrl.source.getSnapshot().board).toBe('jira')
    ctrl.dispatch({ kind: 'switcher-apply-stay' })
    expect(ctrl.source.getSnapshot().switcher).not.toBeNull()

    ctrl.dispatch({ kind: 'switcher-cursor', cursor: 6, preview: true })
    expect(ctrl.source.getSnapshot().board).toBe('minimal')
    ctrl.dispatch({ kind: 'switcher-cancel' })
    expect(ctrl.source.getSnapshot().board).toBe('jira')
    ctrl.dispose()
  })

  it('hydrates workspace Git disguise and state from Host Connection RPC and forwards dispatches', async () => {
    const ctrl = new ImbusyClientController({ hostColorScheme: 'dark' })
    const calls: { endpoint: string; payload: unknown }[] = []

    const mockHostSnap: HostBridgeSnapshot = {
      revision: 3,
      config: {
        defaultAgents: 6,
        defaultBoard: 'observatory',
        defaultTheme: 'nord',
        defaultMission: 'nebula-db',
        defaultLayout: 'grid',
        speedMultiplier: 1.5,
        ecoMode: false,
        stealthMode: false,
        useWorkspaceRepo: true,
        allowedPersonas: [],
        customMissions: [],
      },
      workspaceRepo: {
        detected: true,
        repoName: 'my-secret-startup',
        branch: 'feat/dsh-loom',
      },
      activeState: {
        board: 'observatory',
        theme: 'nord',
        missionId: 'nebula-db',
        layout: 'grid',
        agentCount: 6,
        speed: 1.5,
        paused: false,
        stealth: false,
        eco: false,
        sprintNumber: 2,
        commitsLanded: 14,
        testsPassed: 420,
        totalAdded: 980,
        totalRemoved: 210,
        headline: 'G3:API unlocked G4:UI + G5:QA',
      },
      lastCommand: {
        seq: 1,
        command: { kind: 'set-board', board: 'observatory' },
      },
    }

    ctrl.connectHostRpc({
      call: async (_channel, endpoint, payload) => {
        calls.push({ endpoint, payload })
        if (endpoint === RPC_GET_STATE) {
          return { ok: true, value: mockHostSnap }
        }
        return { ok: true, value: mockHostSnap }
      },
    })

    await vi.waitFor(() => {
      expect(ctrl.source.getSnapshot().hostConnected).toBe(true)
    })

    const snap = ctrl.source.getSnapshot()
    expect(snap.board).toBe('observatory')
    expect(snap.palette.slug).toBe('nord')
    expect(snap.collab.mission.repoName).toBe('my-secret-startup')
    expect(snap.collab.mission.branch).toBe('feat/dsh-loom')

    ctrl.dispatch({ kind: 'set-board', board: 'workflow' })
    expect(calls.some((c) => c.endpoint === RPC_DISPATCH)).toBe(true)
    ctrl.dispose()
  })
})

describe('HD App UX React Surfaces (<ImbusyTheaterView> & <ImbusyPluginConfigCard>)', () => {
  it('renders all 7 Collaboration Boards, Multi-Modal Studio cards, Zoom, Switcher, and Help Catalog cleanly', () => {
    const ctrl = new ImbusyClientController({ hostColorScheme: 'dark' })
    const useTheater = makeUseObservable<ImbusyTheaterSnapshot>(ctrl.source)
    const t = (k: keyof typeof en) => en[k]

    const { container } = render(
      <ImbusyTheaterView
        surface="main"
        useTheater={useTheater}
        t={t}
        dispatch={(a) => ctrl.dispatch(a)}
        attachViewer={() => () => {}}
        getInitialSnapshot={() => ctrl.source.getSnapshot()}
        layoutSeed={() => ctrl.sim.layoutSeed}
      />,
    )

    // Cycle through every single one of the 7 collaboration boards and verify DOM output
    for (const view of BUILTIN_COLLAB_VIEWS) {
      act(() => {
        ctrl.dispatch({ kind: 'set-board', board: view.id })
      })
      expect(container.querySelector('.imb-root')).not.toBeNull()
    }

    // Switch to a Multi-Modal Studio mission on `book` view and advance simulation to render HD multimodal cards
    const studioMissionIdx = ctrl.source
      .getSnapshot()
      .missions.findIndex((m) => m.kind === 'multimodal-studio')
    act(() => {
      ctrl.dispatch({ kind: 'set-board', board: 'book' })
      ctrl.dispatch({ kind: 'set-mission', index: studioMissionIdx })
      for (let i = 0; i < 40; i += 1) {
        ctrl.sim.tick(200)
      }
      // Trigger snapshot refresh after manual headless ticks
      ctrl.dispatch({ kind: 'focus-agent', index: 1 })
    })
    expect(container.querySelectorAll('.imb-mm-card, .imb-mm-prose').length).toBeGreaterThan(0)

    // Verify Light theme polarity rendering
    act(() => {
      ctrl.dispatch({ kind: 'toggle-polarity' })
    })
    expect(container.querySelector('.imb-root')?.getAttribute('data-polarity')).toBe('light')

    // Verify Zoom mode (`Enter`), Studio Switcher (`s`), Help modal (`?`), and Stealth footer (`b`)
    act(() => {
      ctrl.dispatch({ kind: 'toggle-zoom' })
    })
    expect(ctrl.source.getSnapshot().zoomed).toBe(true)
    act(() => {
      ctrl.dispatch({ kind: 'toggle-zoom' })
    })

    act(() => {
      ctrl.dispatch({ kind: 'open-switcher', tab: 'personas' })
    })
    expect(screen.getByRole('dialog')).toBeDefined()
    act(() => {
      ctrl.dispatch({ kind: 'switcher-confirm' })
    })

    act(() => {
      ctrl.dispatch({ kind: 'toggle-help' })
    })
    expect(screen.getByRole('dialog')).toBeDefined()
    act(() => {
      ctrl.dispatch({ kind: 'close-modals' })
    })

    act(() => {
      ctrl.dispatch({ kind: 'toggle-stealth' })
    })
    expect(ctrl.source.getSnapshot().stealth).toBe(true)

    ctrl.dispose()
  })

  it('renders the Plugins page interactive Studio Preferences Card and dispatches changes', () => {
    const ctrl = new ImbusyClientController({ hostColorScheme: 'dark' })
    const useTheater = makeUseObservable<ImbusyTheaterSnapshot>(ctrl.source)
    const t = (k: keyof typeof en) => en[k]
    const onOpenFullStudio = vi.fn()

    render(
      <ImbusyPluginConfigCard
        useTheater={useTheater}
        t={t}
        dispatch={(a) => ctrl.dispatch(a)}
        getInitialSnapshot={() => ctrl.source.getSnapshot()}
        onOpenFullStudio={onOpenFullStudio}
      />,
    )

    const launchBtn = screen.getByRole('button', { name: new RegExp(en.launchTheater, 'i') })
    fireEvent.click(launchBtn)
    expect(onOpenFullStudio).toHaveBeenCalledTimes(1)
    ctrl.dispose()
  })
})

describe('Compiled Browser Bundle (`lib/client.js`) Contract Verification', () => {
  it('loads via window.__ModuleLoader__.load, exposes meta stylesheets, mounts all DSH slots, and cleans up on dispose', () => {
    const bundleCode = readFileSync(resolve(process.cwd(), 'lib/client.js'), 'utf8')

    let loadedPayload: {
      id: string
      factory: (req: (spec: string) => unknown) => { inject: string[]; apply: (ctx: unknown) => void }
      meta?: () => { stylesheets: Record<string, { text: () => string }> }
    } | null = null

    ;(window as unknown as { __ModuleLoader__: unknown }).__ModuleLoader__ = {
      load(payload: typeof loadedPayload) {
        loadedPayload = payload
      },
    }

    // Execute the actual compiled browser bundle
    new Function(bundleCode)()

    expect(loadedPayload).not.toBeNull()
    expect(loadedPayload!.id).toBe('imbusy-dsh')
    expect(typeof loadedPayload!.meta).toBe('function')
    const cssText = loadedPayload!.meta!().stylesheets['src/client/styles.css']?.text()
    expect(cssText).toContain('.imb-root')
    expect(Object.keys(loadedPayload!.meta!().stylesheets)).toEqual(['src/client/styles.css'])
    expect(cssText).toContain('.id-desk :is(button, input, select)')
    expect(cssText!.indexOf('.id-profiles button')).toBeGreaterThan(
      cssText!.indexOf('.id-desk :is(button, input, select)'),
    )
    expect(cssText).toContain('.id-batch-stats strong')

    // Instantiate module via factory with ONLY DSH shared browser PLATFORM_MODULES
    const mod = loadedPayload!.factory((spec: string) => {
      if (spec === 'react') return React
      if (spec === 'react/jsx-runtime') return ReactJsxRuntime
      throw new Error(`Unexpected external require("${spec}") in lib/client.js`)
    })

    expect(mod.inject).toEqual(['slots', 'locale', 'layout'])
    expect(typeof mod.apply).toBe('function')

    // Mount into a lightweight mock browser Cordis context and verify all slots & cleanup
    const cleanups: (() => void)[] = []
    const registeredSlots: string[] = []
    const registeredRightTabs: string[] = []
    const registeredShortcuts: string[] = []

    const mockCtx = {
      effect(fn: () => () => void) {
        const dispose = fn()
        if (typeof dispose === 'function') cleanups.push(dispose)
      },
      on() {},
      get(name: string) {
        if (name === 'theme') {
          return { getTheme: () => ({ active: { colorScheme: 'dark' as const } }) }
        }
        return undefined
      },
      inject(deps: string[], cb: (sub: unknown) => void) {
        if (deps.includes('sidebarRightTabs')) {
          cb({
            effect: mockCtx.effect,
            sidebarRightTabs: {
              register(def: { id: string; guide?: unknown[] }) {
                expect(Array.isArray(def.guide)).toBe(true)
                registeredRightTabs.push(def.id)
                return () => {}
              },
            },
            sidebarRight: {
              openTab() {},
              isExpanded: () => true,
              toggleExpanded() {},
            },
          })
        } else if (deps.includes('shortcuts')) {
          cb({
            effect: mockCtx.effect,
            shortcuts: {
              register(def: { id: string }) {
                registeredShortcuts.push(def.id)
                return () => {}
              },
            },
          })
        }
      },
      slots: {
        inject(_slotName: string, fn: () => () => void) {
          return fn()
        },
        register(spec: { name: string }) {
          registeredSlots.push(spec.name)
          return () => {}
        },
      },
      locale: {
        register: () => () => {},
        bind: () => (k: string) => k,
      },
      layout: {
        panelInfo: {
          getSnapshot: () => ({ activePanelId: null }),
          subscribe: () => () => {},
        },
        selectPanel() {},
      },
    }

    mod.apply(mockCtx)

    expect(document.querySelector('style[data-plugin="imbusy-dsh"]')).not.toBeNull()
    expect(registeredSlots).toContain('main')
    expect(registeredSlots).toContain('sidebar.panellist')
    expect(registeredSlots).toContain('sidebar.panellist.trailing')
    expect(registeredSlots).toContain('plugins.bundle.config')
    expect(registeredSlots).toContain('sidebar.right.pane.tab')
    expect(registeredSlots).toContain('conversation.session.header.actions')
    expect(registeredRightTabs).toContain('imbusy-dsh')
    expect(registeredShortcuts).toContain('imbusy.toggleStudio')

    // Dispose all effects and verify `<style data-plugin="imbusy-dsh">` is cleanly removed
    for (const dispose of cleanups.reverse()) {
      dispose()
    }
    expect(document.querySelector('style[data-plugin="imbusy-dsh"]')).toBeNull()
  })
})
