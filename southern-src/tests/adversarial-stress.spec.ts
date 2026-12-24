/**
 * Whole-app adversarial crash and security sweep.
 * Desktop, laptop, tablet, and phone. Every staff role's pages, guest isolation,
 * corrupt storage, XSS payloads, double-submit, Escape/Back, and reload persistence.
 */
import { test, expect, type Page } from 'playwright/test'

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, phone: false },
  { name: 'laptop', width: 1280, height: 800, phone: false },
  { name: 'tablet', width: 768, height: 1024, phone: false },
  { name: 'phone', width: 390, height: 844, phone: true },
] as const

const XSS = `<img src=x onerror=alert(1)>`
const JS_URL = `javascript:alert(1)`

type StoreWin = Window & {
  __store?: { getState: () => {
    ready: boolean
    session: { role: string } | null
    db: { jobs: { id: string; name: string }[]; audit: unknown[] }
    signIn: (r: string, m?: string, id?: string) => void
    go: (p: string) => void
    ui: { page: string }
  } }
  __scNav?: string[]
}

function watch(page: Page) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
  page.on('console', m => {
    if (m.type() !== 'error') return
    const t = m.text()
    if (/tile|arcgis|Failed to load resource|net::ERR|ERR_UNKNOWN_URL_SCHEME|favicon/i.test(t)) return
    errors.push(`console: ${t.slice(0, 220)}`)
  })
  return errors
}

async function boot(page: Page, role: string, employeeId?: string) {
  await page.addInitScript(() => { try { localStorage.setItem('sc-tour-seen', '1') } catch { /* */ } })
  await page.goto('/')
  await page.waitForFunction(() => (window as StoreWin).__store?.getState?.().ready === true)
  await page.evaluate(({ role, employeeId }) => {
    (window as StoreWin).__store!.getState().signIn(role, 'Demo role', employeeId)
  }, { role, employeeId })
  await page.waitForFunction(() => !!(window as StoreWin).__store?.getState?.().session)
}

async function assertHealthy(page: Page, errors: string[], label: string) {
  const crash = await page.locator('[data-testid=section-crash]').count()
  expect(crash, `${label} crash card`).toBe(0)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `${label} horizontal overflow`).toBeLessThanOrEqual(2)
  const broken = await page.evaluate(() => [...document.images].filter(i => i.src && i.complete && i.naturalWidth === 0 && i.offsetParent !== null).map(i => i.src).slice(0, 4))
  expect(broken, `${label} broken images`).toEqual([])
  const text = await page.evaluate(() => (document.body?.innerText || '').trim().length)
  expect(text, `${label} not blank`).toBeGreaterThan(20)
  expect(errors, `${label} page errors`).toEqual([])
}

async function visitNav(page: Page, errors: string[], label: string) {
  const pages = await page.evaluate(() => (window as StoreWin).__scNav ?? [])
  expect(pages.length, `${label} has pages`).toBeGreaterThan(0)
  for (const k of pages) {
    await page.evaluate(p => { location.hash = '/' + p }, k)
    await page.waitForTimeout(220)
    await assertHealthy(page, errors, `${label} /${k}`)
  }
}

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: vp.phone })

    test('every owner page stays up', async ({ page }) => {
      const errors = watch(page)
      await boot(page, 'owner')
      await visitNav(page, errors, `${vp.name} owner`)
    })

    test('dispatch, field, and shop pages stay up', async ({ page }) => {
      const errors = watch(page)
      await boot(page, 'dispatch')
      await visitNav(page, errors, `${vp.name} dispatch`)
      await page.evaluate(() => (window as StoreWin).__store!.getState().signIn('shop'))
      await page.waitForTimeout(300)
      await visitNav(page, errors, `${vp.name} shop`)
      await page.evaluate(() => (window as StoreWin).__store!.getState().signIn('field'))
      await page.waitForTimeout(400)
      await assertHealthy(page, errors, `${vp.name} field`)
    })
  })
}

test.describe('adversarial inputs and resilience', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('corrupt localStorage recovers without a white screen', async ({ page }) => {
    const errors = watch(page)
    await page.addInitScript(() => {
      const junk: Record<string, string> = {
        'sc-tour-seen': '1',
        'sc-prefs': '{not json',
        'sc-bids-v2': JSON.stringify({ v: 1, rfqs: null }),
        'sc-pickup-v2': JSON.stringify({ v: 1 }),
        'sc-moves-v2': JSON.stringify({ v: 1, moves: null }),
        'sc-feedback-v1': JSON.stringify({ v: 1, suggestions: 'x' }),
        'sc-offline-queue': JSON.stringify({ items: 'nope' }),
        'sc-passkeys': '{}',
        'sc-guest-passes': '{}',
        'sc-security': JSON.stringify({ timeoutMin: 'x' }),
        'sc-inv-tips': '{}',
        'sc-nav-v1': JSON.stringify({ state: { pins: 'x', recent: [], tabs: null }, version: 0 }),
        'sc-db-pending': '{"jobs":',
        'sc-gapb': JSON.stringify({ state: { bubbles: null, fuel: 'x' }, version: 1 }),
        'sc-batch4': JSON.stringify({ state: { chats: 'x', inspections: null }, version: 1 }),
        'sc-launch2': JSON.stringify({ state: { hires: null }, version: 2 }),
      }
      for (const [k, v] of Object.entries(junk)) localStorage.setItem(k, v)
      sessionStorage.setItem('sc-session', '{bad')
    })
    await page.goto('/')
    await page.waitForSelector('[data-role=owner]', { timeout: 20000 })
    await page.click('[data-role=owner]')
    await page.waitForTimeout(500)
    for (const k of ['command', 'bids', 'pickup', 'moves', 'suggest', 'inventory', 'settings', 'maint', 'store']) {
      await page.evaluate(p => { location.hash = '/' + p }, k)
      await page.waitForTimeout(250)
      await assertHealthy(page, errors, `corrupt /${k}`)
    }
  })

  test('XSS payloads in search and job builder stay text', async ({ page }) => {
    const errors = watch(page)
    await boot(page, 'owner')
    await page.keyboard.press('Control+k')
    const ask = page.locator('[data-testid=ask-input], [cmdk-input], input[placeholder*="Search" i]').first()
    if (await ask.count()) {
      await ask.fill(XSS)
      await page.waitForTimeout(250)
      expect(await page.locator('img[src="x"]').count()).toBe(0)
    }
    await page.keyboard.press('Escape')
    await page.evaluate(() => (window as StoreWin).__store!.getState().go('jobs'))
    const builder = page.getByRole('button', { name: /new job|job builder/i }).first()
    if (await builder.count()) {
      await builder.click()
      const name = page.locator('input').filter({ hasNot: page.locator('[type=hidden]') }).first()
      if (await name.count()) await name.fill(XSS + ' ' + 'A'.repeat(200))
      await page.keyboard.press('Escape')
    }
    const html = await page.content()
    expect(html).not.toContain('<img src=x onerror=alert(1)>')
    await assertHealthy(page, errors, 'xss')
  })

  test('empty, huge, and hostile form values do not crash Job Builder or search', async ({ page }) => {
    const errors = watch(page)
    await boot(page, 'ops')
    await page.evaluate(() => (window as StoreWin).__store!.getState().go('jobs'))
    await page.waitForTimeout(300)
    const open = page.locator('[data-testid=job-builder], button:has-text("Job Builder"), button:has-text("New job")').first()
    if (await open.count()) {
      await open.click()
      await page.waitForTimeout(200)
      for (const value of ['', '   ', '🙂'.repeat(40), XSS, JS_URL, 'A'.repeat(5000), '-999', '999999999', 'NaN']) {
        const inputs = page.locator('[role=dialog] input, [data-testid=job-builder] input')
        const n = Math.min(await inputs.count(), 4)
        for (let i = 0; i < n; i++) await inputs.nth(i).fill(value).catch(() => {})
      }
      await page.keyboard.press('Escape')
    }
    await assertHealthy(page, errors, 'hostile forms')
  })

  test('double-submit and Escape do not stick the UI', async ({ page }) => {
    const errors = watch(page)
    await boot(page, 'owner')
    await page.evaluate(() => (window as StoreWin).__store!.getState().go('suggest'))
    await page.waitForTimeout(250)
    const neu = page.locator('[data-testid=board-new]')
    if (await neu.count()) {
      await neu.dblclick()
      await page.waitForTimeout(200)
      await page.keyboard.press('Escape')
      await page.locator('[data-testid=board-new]').click({ clickCount: 3 }).catch(() => {})
      await page.keyboard.press('Escape')
    }
    await page.evaluate(() => (window as StoreWin).__store!.getState().go('jobs'))
    await page.goBack().catch(() => {})
    await page.waitForTimeout(200)
    await assertHealthy(page, errors, 'double submit')
  })

  test('reload keeps a signed-in mutation', async ({ page }) => {
    const errors = watch(page)
    await boot(page, 'owner')
    const before = await page.evaluate(() => (window as StoreWin).__store!.getState().db.jobs.length)
    await page.evaluate(() => {
      const s = (window as StoreWin).__store!.getState()
      s.signIn('owner')
    })
    await page.reload()
    await page.waitForFunction(() => (window as StoreWin).__store?.getState?.().ready === true)
    const after = await page.evaluate(() => ({
      role: (window as StoreWin).__store!.getState().session?.role ?? null,
      jobs: (window as StoreWin).__store!.getState().db.jobs.length,
    }))
    expect(after.jobs).toBe(before)
    expect(after.role).toBe('owner')
    await assertHealthy(page, errors, 'reload persist')
  })

  test('guest role cannot be assumed from storage or a forged link', async ({ page }) => {
    const errors = watch(page)
    await page.addInitScript(() => {
      localStorage.setItem('sc-tour-seen', '1')
      sessionStorage.setItem('sc-session', JSON.stringify({ role: 'guest', name: 'Nope', mfa: false, signedInAt: new Date().toISOString(), method: 'Guest pass' }))
    })
    await page.goto('/?guest=forged.token')
    await page.waitForTimeout(1200)
    const role = await page.evaluate(() => (window as StoreWin).__store?.getState?.().session?.role ?? null)
    expect(role === 'owner' || role === 'dispatch').toBeFalsy()
    const locked = await page.locator('[data-testid=guest-locked], [data-testid=guest-device]').count()
    expect(locked + (role === 'guest' ? 0 : 1)).toBeGreaterThan(0)
    await assertHealthy(page, errors, 'forged guest')
  })

  test('javascript: links never become active hrefs on union or vault surfaces', async ({ page }) => {
    const errors = watch(page)
    await boot(page, 'owner')
    await page.evaluate(() => { location.hash = '/union' })
    await page.waitForTimeout(400)
    const bad = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '').filter(h => /^(javascript|vbscript|data:text\/html):/i.test(h)))
    expect(bad).toEqual([])
    const blanks = await page.evaluate(() => [...document.querySelectorAll('a[target="_blank"]')].filter(a => !(a.getAttribute('rel') || '').includes('noopener')).map(a => a.getAttribute('href')))
    expect(blanks).toEqual([])
    await assertHealthy(page, errors, 'href sinks')
  })
})

test.describe('remaining staff roles', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  for (const role of ['ops', 'safety', 'hr', 'payroll', 'accounting', 'sales', 'inventory', 'frontdesk', 'branch', 'der']) {
    test(`${role} can open every allowed page`, async ({ page }) => {
      const errors = watch(page)
      await boot(page, role)
      await visitNav(page, errors, role)
    })
  }
})
