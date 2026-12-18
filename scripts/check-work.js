// Run via playwright-cli run-code --filename=scripts/check-work.js from the preview.
// All labels are synthetic. No local file, clipboard, chat or model is needed.
async function verifyWork(page) {
  const base = page.url().split('?')[0]
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/$/.test(base)) throw Error('Open the loopback preview first')
  const failures = []
  const error = (e) => failures.push(String(e.message || e))
  const network = (req) => {
    if (!req.url().startsWith(base) && !req.url().startsWith('data:')) failures.push('unexpected request')
  }
  page.on('pageerror', error)
  page.on('request', network)
  const el = (s) => page.locator(s).first()
  const click = (s) => el(s).click({ timeout: 2000 })
  const press = (k) => page.keyboard.press(k)
  const check = (x, msg) => {
    if (!x) throw Error(msg)
  }
  let count = 0
  try {
    for (const [width, height, lang, kind] of [
      [320, 550, 'en', 'support'],
      [360, 684, 'zh', 'packing'],
      [420, 720, 'en', 'sales'],
      [650, 548, 'zh', 'receiving'],
      [720, 604, 'en', 'office'],
      [800, 580, 'en', 'warehouse'],
      [915, 786, 'zh', 'support'],
      [1080, 695, 'zh', 'office'],
      [1280, 820, 'zh', 'warehouse'],
      [1580, 960, 'en', 'receiving'],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(
        base +
          '?pause&theme=' +
          (lang === 'zh' ? 'light' : 'dark') +
          '&scene=rush&mode=explore&lang=' +
          lang +
          (width < 450 ? '&surface=dock' : ''),
      )
      async function inspect(phase) {
        const errors = await page.evaluate(async () => {
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
          const issues = []
          const selectors = [
            '.id-top',
            '.id-setup-body',
            '.id-modal',
            '.id-profiles',
            '.id-setup-footer',
            '.id-modal>.id-readings',
            '.id-trace',
            '.id-shift',
            '.id-work-title',
            '.id-owners',
            '.id-batch-stats',
            '.id-batch-strip',
            '.id-balance',
            '.id-equation',
            '.id-assignments',
            '.id-readings-head',
            '.id-board-head',
            '.id-story-info',
            '.id-focus-strip',
            '.id-transport',
            '.id-section-head',
            '.id-right',
            '.id-feed',
          ]
          for (const selector of selectors)
            for (const element of document.querySelectorAll(selector)) {
              if (element.clientWidth <= 0) continue
              if (element.scrollWidth > element.clientWidth + 2)
                issues.push(selector + ' overflow by ' + (element.scrollWidth - element.clientWidth))
              if (selector === '.id-top') {
                const boxes = Array.from(element.children)
                  .map((e) => e.getBoundingClientRect())
                  .filter((b) => b.width > 0)
                for (const [i, a] of boxes.entries())
                  for (const b of boxes.slice(i + 1))
                    if (
                      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
                    )
                      issues.push('header overlap')
              }
            }
          return issues
        })
        if (errors.length) failures.push([width, phase, errors])
        count++
      }
      await click('.id-my-work')
      await click('[data-profile=' + kind + ']')
      await inspect('setup')
      check(
        (await el('.id-profiles button').evaluate((e) => parseFloat(getComputedStyle(e).borderRadius))) > 0,
        'workflow styles lost to host reset',
      )
      await el('[data-field="0"]').fill((lang === 'zh' ? '全天仓储调度' : 'Long operations ').repeat(4))
      await el('[data-field="v"]').fill('99999 packages')
      await click('.id-check-head button')
      await el('textarea').fill(
        Array.from(
          { length: 24 },
          (_, i) =>
            i +
            1 +
            '. ' +
            (lang === 'zh'
              ? '和本班主管一起核对库存转移和发货清单'
              : 'Review every parcel with the floor manager before closing'),
        ).join('\n'),
      )
      await click('.id-setup-footer .is-primary')
      await click('.id-setup-footer .is-primary')
      check((await page.locator('.id-node').count()) === 24, 'missing checklist')
      await el('.id-desk').focus()
      await press('Space')
      await el('.id-track input').fill('38500')
      await el('.id-desk').focus()
      await inspect('explore')
      if (width < 720) await press('Shift+u')
      await inspect('chart')
      check(
        (await el('.id-batch-stats strong').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))) >= 15,
        'batch figures lost to host reset',
      )
      await press('Enter')
      await inspect('readings')
      const time = await el('.id-track input').inputValue()
      await press('Home')
      check((await el('.id-step-time').textContent()).includes('00:00.99'), 'earliest sample')
      await press('End')
      check((await el('.id-step-time').textContent()).includes('00:38.50'), 'latest sample')
      await press('ArrowUp')
      await press('Escape')
      await el('.id-desk').focus()
      await press('b')
      await inspect('board')
      check((await page.locator('.id-card').count()) === 24, 'board count')
      check((await el('.id-track input').inputValue()) === time, 'view drift')
      await click('.id-batch-strip')
      await press('Escape')
      await click('.id-focus-strip .is-primary')
      await inspect('detail')
      await press('Escape')
    }
    await page.setViewportSize({ width: 1180, height: 800 })
    await page.goto(base + '?theme=light&scene=rush&mode=explore&lang=zh')
    await el('.id-desk').focus()
    await press('Shift+l')
    await press('h')
    await el('.id-private-head').evaluate((el) => {
      const data = new DataTransfer()
      data.setData(
        'text/plain',
        '到货日期,采购单,供应商,实收数量,examplePrivateHeading\n工单,回访,examplePrivateValue',
      )
      el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
    })
    check((await el('[data-profile=receiving]').getAttribute('aria-pressed')) === 'true', 'header suggestion')
    check(!/examplePrivate/.test(await el('.id-setup').textContent()), 'raw data echoed')
    await click('[data-profile=warehouse]')
    await click('.id-setup-footer .is-primary')
    await el('.id-desk').focus()
    await page.waitForTimeout(230)
    await press('Enter')
    const at = await el('.id-track input').inputValue()
    await page.waitForTimeout(330)
    check(at === (await el('.id-track input').inputValue()), 'inspection advanced')
    await press('Enter')
    await page.waitForTimeout(330)
    check(at !== (await el('.id-track input').inputValue()), 'failed to resume')
    check(
      !(await page.evaluate(() => JSON.stringify(localStorage).includes('examplePrivate'))),
      'source persisted',
    )
    if (failures.length) throw Error(JSON.stringify(failures))
    return {
      layouts: count,
      actions: '6 profiles, 24 steps, chart, privacy, pause, focus, report and playback passed',
    }
  } finally {
    page.off('pageerror', error)
    page.off('request', network)
  }
}
