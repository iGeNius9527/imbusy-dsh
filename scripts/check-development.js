// Exercise the compiled desktop client from the local preview with synthetic choices.
async function verifyDevelopment(page) {
  const base = page.url().split('?')[0]
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/$/.test(base)) throw Error('Open local preview first')
  const failures = []
  const onError = (e) => failures.push(String(e.message || e))
  const network = (req) => {
    if (!req.url().startsWith(base) && !req.url().startsWith('data:')) failures.push('unexpected request')
  }
  page.on('pageerror', onError)
  page.on('request', network)
  const el = (s) => page.locator(s).first()
  const click = (s) => el(s).click({ timeout: 2500 })
  const key = async (k) => {
    await el('.id-desk').focus()
    await page.keyboard.press(k)
  }
  const need = (ok, msg) => {
    if (!ok) throw Error(msg)
  }
  let count = 0
  try {
    for (const [width, height, lang, stack, intent] of [
      [320, 510, 'en', 'dotnet', 'feature'],
      [365, 590, 'zh', 'general', 'test'],
      [460, 710, 'en', 'apple', 'release'],
      [610, 550, 'zh', 'native', 'refactor'],
      [720, 572, 'en', 'jvm', 'develop'],
      [815, 620, 'zh', 'go', 'docs'],
      [945, 750, 'en', 'python', 'fix'],
      [1090, 800, 'zh', 'web', 'feature'],
      [1024, 820, 'zh', 'rust', 'fix'],
      [1280, 820, 'zh', 'rust', 'fix'],
      [1280, 820, 'en', 'rust', 'fix'],
      [1340, 865, 'en', 'rust', 'release'],
      [1590, 990, 'zh', 'rust', 'fix'],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(
        base +
          '?pause&scene=rush&mode=explore&lang=' +
          lang +
          '&theme=' +
          (lang === 'en' ? 'dark' : 'light') +
          (width < 460 ? '&surface=dock' : ''),
      )
      async function inspect(phase) {
        const errors = await page.evaluate(async () => {
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          const issues = []
          for (const selector of [
            '.id-desk',
            '.id-top',
            '.id-setup-body',
            '.id-profiles',
            '.id-setup-editor',
            '.id-form-head',
            '.id-setup-footer',
            '.id-modal',
            '.id-build-strip',
            '.id-steps',
            '.id-patch-code',
            '.id-patch-meta',
            '.id-patch-user',
            '.id-build-results',
            '.id-dev-project',
            '.id-dev-content',
            '.id-report',
            '.id-dev-report',
            '.id-board-head',
            '.id-section-head',
            '.id-story-info',
            '.id-focus-strip',
            '.id-feed',
            '.id-transport',
          ]) {
            for (const node of document.querySelectorAll(selector)) {
              if (!node.clientWidth) continue
              if (node.scrollWidth > node.clientWidth + 2)
                issues.push(selector + ' +' + (node.scrollWidth - node.clientWidth))
            }
          }
          // A five-line replacement must leave the whole disclosure visible at the
          // default desktop size, including when Harness has a native title bar.
          const panel = document.querySelector('.id-dev-content')
          const foot = panel?.querySelector(':scope > p')
          if (panel?.clientWidth && foot && innerWidth >= 1024 && innerHeight >= 800) {
            const clipped = foot.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom
            if (clipped > 0) issues.push('disclosure clipped by ' + clipped)
          }
          if (document.querySelector('.id-board') && !document.querySelector('.id-columns')?.clientHeight)
            issues.push('board clipped')
          if (document.querySelector('.id-readings,.id-batch-strip,.id-shift'))
            issues.push('incorrect ledger')
          if ([...document.images].some((e) => e.complete && !e.naturalWidth)) issues.push('missing art')
          return issues
        })
        if (errors.length) failures.push([width, phase, errors])
        count++
      }
      await click('.id-my-work')
      await click('[data-profile=software]')
      need((await page.locator('[data-profile]').count()) === 7, 'missing template')
      await el('[data-select=stack]').selectOption(stack)
      await el('[data-select=intent]').selectOption(intent)
      need((await page.locator('.id-assignments input').count()) === 8, 'team size')
      await inspect('setup')
      await click('.id-setup-footer .is-primary')
      await key('Space')
      await click('[data-jump="1"]')
      need((await el('.id-build-strip').getAttribute('data-check')) === 'failed', 'failure')
      need((await page.locator('.id-card[data-status=blocked]').count()) === 2, 'wrong dependent tasks')
      const task = await el('.id-card[aria-pressed=true]').getAttribute('data-key')
      const position = await el('.id-track input').inputValue()
      await inspect('board')
      await key('b')
      if (!(await el('.id-dev-content').isVisible())) await click('.id-story .id-pane-switch')
      need((await el('.id-node[aria-pressed=true]').getAttribute('data-key')) === task, 'selection changed')
      need((await el('.id-track input').inputValue()) === position, 'time changed')
      await inspect('code')
      const patch = await el('.id-patch').getAttribute('data-file')
      await key('Enter')
      await el('.id-dev-report').waitFor({ timeout: 2000 })
      need((await el('.id-dev-report .id-patch').getAttribute('data-file')) === patch, 'mismatched patch')
      await inspect('report')
      await page.keyboard.press('Escape')
      await click('[data-jump="2"]')
      need((await el('.id-build-results').getAttribute('data-check')) === 'retry', 'wrong retry')
      await click('[data-jump="3"]')
      need((await el('.id-build-results').getAttribute('data-check')) === 'passed', 'wrong check')
      await inspect('handoff')
      await click('[data-jump="4"]')
      await key('b')
      need((await page.locator('.id-card[data-status=done]').count()) === 8, 'not all tasks done')
      await inspect('released')
    }
    if (failures.length) throw Error(JSON.stringify(failures))
    return { count, result: 'All stacks, checks and handoffs passed' }
  } finally {
    page.off('pageerror', onError)
    page.off('request', network)
  }
}
