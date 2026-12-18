// Run with playwright-cli run-code --filename=scripts/check-preview.js
// after opening the local preview on 127.0.0.1. Uses no DSH profile or API.
async function verifyPreview(page) {
  const base = page.url().split('?')[0]
  if (!base.startsWith('http://127.0.0.1:') && !base.startsWith('http://localhost:'))
    throw Error('Open the local preview first')
  const failures = []
  const assert = (value, message) => {
    if (!value) throw Error(message)
  }
  const browserError = (e) => failures.push(String(e.message || e))
  page.on('pageerror', browserError)
  let count = 0
  try {
    const variants = [
      [320, 540, 'zh', 8],
      [358, 615, 'en', 8],
      [712, 600, 'zh', 5],
      [756, 489, 'en', 8],
      [860, 612, 'en', 8],
      [916, 680, 'zh', 8],
      [1012, 769, 'en', 8],
      [1200, 760, 'zh', 24],
      [1440, 900, 'zh', 8],
      [1640, 990, 'en', 1],
    ]
    const scenes = ['simple', 'software', 'parallel', 'handoff', 'rush']
    for (const [width, height, lang, size] of variants) {
      await page.setViewportSize({ width, height })
      for (const scene of scenes) {
        const q =
          '?pause&theme=' +
          (count % 4 ? 'light' : 'dark') +
          '&scene=' +
          scene +
          '&size=' +
          size +
          '&mode=explore&lang=' +
          lang +
          (width < 400 ? '&surface=dock' : '') +
          (scene === 'rush' ? '&cue=replay&ms=1400' : '&ms=5820')
        await page.goto(base + q)
        await page.locator('.id-node').first().waitFor()
        const selected = await page.locator('.id-node[aria-pressed=true]').getAttribute('data-key')
        for (const mode of ['explore', 'kanban']) {
          if (mode === 'kanban') await page.locator('.id-top .id-modes button').last().click()
          const errors = await page.evaluate(
            async ({ mode, selected, size }) => {
              const within = (a, b) => a.querySelector(b)
              const all = (a, b) => Array.from(a.querySelectorAll(b))
              const root = within(document, '.id-desk')
              const rect = (e) => e.getBoundingClientRect()
              const errors = []
              const rendered = (e) => rect(e).width > 0 && rect(e).height > 0
              await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
              if (all(root, 'img').some((i) => i.complete && !i.naturalWidth)) errors.push('broken asset')
              if (root.scrollWidth > root.clientWidth + 1 || root.scrollHeight > root.clientHeight + 1)
                errors.push('root overflow')
              for (const selector of [
                '.id-top',
                '.id-transport',
                '.id-feed',
                '.id-section-head',
                '.id-focus-strip',
                '.id-board-head',
              ]) {
                for (const row of all(root, selector).filter(rendered)) {
                  if (row.scrollWidth > row.clientWidth + 2)
                    errors.push('overflow ' + selector + ' ' + (row.scrollWidth - row.clientWidth))
                  if (selector !== '.id-top') continue
                  const boxes = Array.from(row.children).filter(rendered).map(rect)
                  for (const [i, a] of boxes.entries())
                    for (const b of boxes.slice(i + 1)) {
                      if (
                        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
                      )
                        errors.push('overlap ' + selector)
                    }
                }
              }
              const items = all(root, mode === 'explore' ? '.id-node' : '.id-card')
              if (items.length !== size) errors.push('wrong ticket count ' + items.length)
              const current = items.find((i) => i.getAttribute('aria-pressed') === 'true')
              if (!current || current.dataset.key !== selected) errors.push('selection drift')
              if (!rendered(within(root, '.id-focus-strip .is-primary'))) errors.push('missing details')
              const map = within(root, '.id-world-content')
              if (map && rendered(map)) {
                const captions = all(map, '.id-caption').map(rect)
                const bounds = rect(map)
                if (
                  captions.some(
                    (a) =>
                      a.top < bounds.top - 1 ||
                      a.right > bounds.right + 1 ||
                      a.left < bounds.left - 1 ||
                      a.bottom > bounds.bottom + 1,
                  )
                )
                  errors.push('map clipped')
                for (const [i, a] of captions.entries())
                  for (const b of captions.slice(i + 1)) {
                    if (
                      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
                    )
                      errors.push('map captions overlap')
                  }
              }
              if (
                root.querySelectorAll('button:not([aria-label]):not([title])').length &&
                all(root, 'button').some(
                  (b) => rendered(b) && !b.textContent.trim() && !b.title && !b.getAttribute('aria-label'),
                )
              )
                errors.push('unnamed button')
              if (
                root
                  .getAnimations({ subtree: true })
                  .some(
                    (a) => a.effect.getComputedTiming().iterations === Infinity && a.playState === 'running',
                  )
              )
                errors.push('animation during pause')
              return errors
            },
            { mode, selected, size },
          )
          count++
          if (errors.length) failures.push([width, scene, mode, errors])
        }
      }
    }
    await page.setViewportSize({ width: 1210, height: 798 })
    await page.goto(base + '?theme=light&scene=rush&mode=explore&ms=18000&size=8&lang=zh')
    const playhead = page.locator('input[type=range]')
    const time = await playhead.inputValue()
    await page.waitForTimeout(400)
    assert((await playhead.inputValue()) !== time, 'stuck clock')
    await page.keyboard.press('Space')
    const pause = await playhead.inputValue()
    await page.waitForTimeout(300)
    assert((await playhead.inputValue()) === pause, 'pause drift')
    await page.locator('.id-feed .id-tool').click()
    await page.locator('[data-cue=replay]').click()
    await page.locator('.id-round').click()
    await page.locator('[data-order="1"] button').click()
    assert((await page.locator('.id-order-detail').textContent()).includes('王涛'), 'missing fixer')
    await page.keyboard.press('Escape')
    await page.keyboard.press('b')
    await page.locator('.id-all').click()
    assert((await page.locator('.id-card').count()) === 48, 'wrong all-project size')
    await page.keyboard.press('/')
    await page.locator('input[type=search]').fill('auth.ndj')
    await page.keyboard.press('Enter')
    assert(
      (await page.locator('.id-report').textContent()).includes('1,154 / 1,153'),
      'receipt details missing',
    )
    await page.keyboard.press('Escape')
    await page.keyboard.press('e')
    await page.locator('[data-scene=software]').click()
    await page.locator('.id-picker .is-primary').click()
    assert((await page.locator('.id-card').count()) === 8, 'software board failed to mount')
    await page.locator('.id-top .id-tools button').last().click()
    await page.locator('.id-desk.is-full').waitFor({ timeout: 2500 })
    const widths = [480, 720, 768, 916, 1040, 1080, 1081, 1280, 1600]
    for (const width of widths) {
      await page.setViewportSize({ width, height: 820 })
      const errors = await page.locator('.id-desk').evaluate((el) => {
        const boxes = Array.from(el.querySelector('.id-top').children)
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width && r.height)
        const errors = []
        if (el.dataset.mac === 'true' && boxes.some((r) => r.left < 86 && r.top < 35))
          errors.push('titlebar controls overlap')
        for (const [i, a] of boxes.entries()) {
          if (a.left < 0 || a.right > el.clientWidth + 1) errors.push('titlebar item clipped')
          for (const b of boxes.slice(i + 1)) {
            if (
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
            )
              errors.push('titlebar items overlap')
          }
        }
        return errors
      })
      if (errors.length) failures.push([width, 'fullscreen', errors])
    }
    await page.keyboard.press('Escape')
    assert((await page.locator('.id-desk.is-full').count()) === 0, 'cannot dismiss full screen')
    if (failures.length) throw Error(JSON.stringify(failures))
    return {
      layouts: count,
      fullscreen: widths.length,
      actions: 'play, pause, timeline, order, board, search, evidence and scene picker passed',
    }
  } finally {
    page.off('pageerror', browserError)
  }
}
