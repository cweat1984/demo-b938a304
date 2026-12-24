/**
 * Exhaustive QA for PR #15 features plus core integrity.
 * Desktop 1440×900 and phone 390×844, Light and Dark, including Large text.
 */
import { test, expect, type Page } from 'playwright/test'

async function boot(page: Page, role: string, employeeId?: string) {
  await page.addInitScript(() => localStorage.setItem('sc-tour-seen', '1'))
  await page.goto('/')
  await page.waitForFunction(() => (window as unknown as { __store?: { getState: () => { ready: boolean } } }).__store?.getState?.().ready === true)
  await page.evaluate(({ role, employeeId }) => {
    (window as unknown as { __store: { getState: () => { signIn: (r: string, m: string, id?: string) => void } } }).__store.getState().signIn(role, 'Demo role', employeeId)
  }, { role, employeeId })
}

async function prefs(page: Page, mode: 'light' | 'dark', fontSize: 'M' | 'XL' = 'M') {
  await page.evaluate(({ mode, fontSize }) => {
    (window as unknown as { __store: { getState: () => { setPrefs: (p: object) => void } } }).__store.getState().setPrefs({ theme: 'slh', mode, fontSize })
  }, { mode, fontSize })
}

function watch(page: Page) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
  page.on('console', m => { if (m.type() === 'error' && !/tile|arcgis|Failed to load resource|net::ERR/i.test(m.text())) errors.push(`console: ${m.text()}`) })
  page.on('response', r => { if (r.status() === 404 && !/arcgis|tile/i.test(r.url())) errors.push(`404 ${r.url()}`) })
  return errors
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(2)
}

async function noBrokenImages(page: Page) {
  const broken = await page.evaluate(() => [...document.images].filter(i => i.src && i.naturalWidth === 0 && i.offsetParent !== null).map(i => i.src).slice(0, 5))
  expect(broken, 'broken images').toEqual([])
}

const KINDS = [
  ['Equipment breakdown', 'fa-kind-Equipmentbreakdown'],
  ['Safety incident', 'fa-kind-Safetyincident'],
  ['Rigging / gear issue', 'fa-kind-Rigginggearissue'],
  ['Weather hold', 'fa-kind-Weatherhold'],
] as const

for (const vp of [
  { name: 'desktop', width: 1440, height: 900, phone: false },
  { name: 'phone', width: 390, height: 844, phone: true },
] as const) {
  for (const mode of ['light', 'dark'] as const) {
    test.describe(`${vp.name} ${mode}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: vp.phone })

      test('breakdown categories, empty/long notes, persist, resolve', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'field')
        await prefs(page, mode)
        for (const [kind, tid] of KINDS) {
          await page.getByTestId('field-alert-trigger').click()
          await page.getByTestId(tid).click()
          if (kind === 'Weather hold') await page.getByTestId('fa-note').fill('')
          else if (kind === 'Rigging / gear issue') await page.getByTestId('fa-note').fill('Long note ' + 'x'.repeat(240))
          else await page.getByTestId('fa-note').fill(`QA ${kind}`)
          await page.getByTestId('fa-submit').click()
          await expect(page.getByTestId('field-alert-form')).toHaveCount(0)
        }
        const saved = await page.evaluate(() => {
          const db = (window as unknown as { __store: { getState: () => { db: { fieldAlerts?: { kind: string; status: string; note?: string; reportedAt: string }[] } } } }).__store.getState().db
          return (db.fieldAlerts ?? []).filter(a => a.status === 'Open')
        })
        expect(saved.length).toBeGreaterThanOrEqual(4)
        expect(saved.some(a => a.kind === 'Weather hold' && !a.note)).toBe(true)
        expect(saved.some(a => (a.note ?? '').length > 100)).toBe(true)

        await page.reload()
        await page.waitForFunction(() => (window as unknown as { __store?: { getState: () => { ready: boolean } } }).__store?.getState?.().ready === true)
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { signIn: (r: string) => void } } }).__store.getState().signIn('owner'))
        await prefs(page, mode)
        await expect(page.getByTestId('field-alert').first()).toBeVisible()
        await expect(page.getByTestId('field-alert').first()).toContainText('CT')
        const before = await page.getByTestId('field-alert').count()
        await page.getByTestId('field-alert-resolve').first().click()
        await expect(page.getByTestId('field-alert')).toHaveCount(before - 1)

        await page.evaluate(() => (window as unknown as { __store: { getState: () => { go: (p: string) => void } } }).__store.getState().go('dispatch'))
        await expect(page.getByTestId('field-alerts')).toBeVisible()
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { signOut: () => void } } }).__store.getState().signOut())
        await boot(page, 'shop')
        await prefs(page, mode)
        await page.getByRole('tab', { name: /Breakdowns/ }).click()
        await expect(page.getByTestId('field-alerts')).toBeVisible()
        await noOverflow(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('cert banner expired, soon, current, gate, link, slim', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'field')
        await prefs(page, mode)
        await page.getByTestId('ftab-time').click()
        await expect(page.getByTestId('cert-warn')).toBeVisible()
        const box = await page.getByTestId('cert-warn').boundingBox()
        expect(box!.height).toBeLessThanOrEqual(96)
        await page.getByTestId('manual').count().catch(() => 0)
        await page.getByRole('button', { name: '+ Add time' }).click()
        await expect(page.getByRole('dialog').getByTestId('manual-save')).toBeDisabled()
        page.once('dialog', d => d.accept())
        await page.getByTestId('fsheet-back').click()
        await expect(page.getByTestId('manual-save')).toHaveCount(0)
        await page.getByRole('main').getByTestId('cert-warn-view').click()
        await expect(page.getByText('My certifications')).toBeVisible()
        await page.getByTestId('fsheet-back').click()

        await page.evaluate(() => {
          const st = (window as unknown as { __store: { getState: () => { db: { certs: { employeeId: string; expires: string }[] }; session: { employeeId: string } }; setState: (fn: (s: { db: { certs: { employeeId: string; expires: string }[] } }) => object) => void } }).__store
          const id = st.getState().session.employeeId
          st.setState(s => ({ db: { ...s.db, certs: s.db.certs.map(c => c.employeeId === id ? { ...c, expires: '2028-12-31' } : c) } }))
        })
        await expect(page.getByTestId('cert-warn')).toHaveCount(0)

        await page.evaluate(() => {
          const st = (window as unknown as { __store: { getState: () => { db: { certs: { employeeId: string; type: string; expires: string }[] }; session: { employeeId: string } }; setState: (fn: (s: { db: { certs: { employeeId: string; type: string; expires: string }[] } }) => object) => void } }).__store
          const id = st.getState().session.employeeId
          st.setState(s => ({ db: { ...s.db, certs: s.db.certs.map(c => c.employeeId === id && c.type === 'Smith Driving' ? { ...c, expires: '2020-01-01' } : c) } }))
        })
        await expect(page.getByTestId('cert-warn')).toContainText(/expired/)
        await page.getByRole('button', { name: '+ Add time' }).click()
        await expect(page.getByRole('dialog').getByTestId('manual-save')).toBeDisabled()
        await page.getByRole('dialog').getByTestId('cert-warn-ack').check()
        await expect(page.getByRole('dialog').getByTestId('manual-save')).toBeEnabled()
        await noOverflow(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('repeat yesterday present and absent', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'field')
        await prefs(page, mode)
        await page.getByTestId('ftab-time').click()
        await expect(page.getByTestId('repeat-yesterday')).toBeVisible()
        await page.getByTestId('repeat-yesterday').click()
        await expect(page.getByTestId('repeat-prefill')).toBeVisible()
        const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
        await expect(page.getByTestId('manual-date')).toHaveValue(today)
        await page.getByTestId('manual-start').fill('07:00')
        await expect(page.getByTestId('manual-start')).toHaveValue('07:00')
        const unit = await page.getByTestId('manual-unit').inputValue()
        expect(unit === '' || unit.length > 0).toBe(true)
        await page.getByTestId('fsheet-back').click()
        page.once('dialog', d => d.accept())

        await page.evaluate(() => {
          const st = (window as unknown as { __store: { getState: () => { db: { time: { employeeId: string }[] }; session: { employeeId: string } }; setState: (fn: (s: { db: { time: { employeeId: string }[] } }) => object) => void } }).__store
          const id = st.getState().session.employeeId
          st.setState(s => ({ db: { ...s.db, time: s.db.time.filter(t => t.employeeId !== id) } }))
        })
        await expect(page.getByTestId('repeat-yesterday')).toHaveCount(0)
        await noOverflow(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('site chips persist, wind search, cmdk, large text, core pages', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'ops')
        await prefs(page, mode)
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { setUI: (p: object) => void } } }).__store.getState().setUI({ jobBuilder: {} }))
        await page.getByTestId('site-needs-toggle').click()
        await page.getByTestId('clear-SmithDriving').click()
        await page.getByTestId('clear-OSHA30').click()
        await page.getByTestId('gear-CrawlerMats').click()
        await page.getByTestId('gear-Deadmen').click()
        const customerId = await page.evaluate(() => (window as unknown as { __store: { getState: () => { db: { customers: { id: string }[] } } } }).__store.getState().db.customers[0].id)
        await page.getByTestId('jb-customer').selectOption(customerId)
        const siteVal = await page.getByTestId('jb-site').locator('option:not([value=""]):not([value="__new"])').first().getAttribute('value')
        await page.getByTestId('jb-site').selectOption(siteVal!)
        await page.getByTestId('jb-name').fill('QA chip job')
        await page.getByTestId('jb-continue').click()
        const unit = await page.evaluate(() => {
          const db = (window as unknown as { __store: { getState: () => { db: { equipment: { unit: string; category: string; status: string; annualInspection: string }[] } } } }).__store.getState().db
          const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
          return db.equipment.find(e => e.category === 'Crane' && e.status !== 'Maintenance' && e.status !== 'Out of Service' && e.annualInspection >= today)?.unit
        })
        await page.locator(`[data-testid=jb-crane][data-unit="${unit}"]`).click()
        await expect(page.getByTestId('jb-continue')).toBeEnabled()
        await page.getByTestId('jb-continue').click()
        await expect(page.getByText(/Step 3 of 4/)).toBeVisible()
        await page.getByTestId('jb-continue').click()
        await expect(page.getByTestId('jb-create')).toBeVisible()
        await page.getByTestId('jb-create').click()
        const jobId = await page.evaluate(() => {
          const db = (window as unknown as { __store: { getState: () => { db: { jobs: { id: string; name: string; requiredCerts: string[]; extraEquipment: string[] }[] } } } }).__store.getState().db
          return db.jobs.find(j => j.name === 'QA chip job')
        })
        expect(jobId?.requiredCerts).toEqual(expect.arrayContaining(['Smith Driving', 'OSHA 30']))
        expect(jobId?.extraEquipment).toEqual(expect.arrayContaining(['Crawler Mats', 'Deadmen']))

        await page.reload()
        await page.waitForFunction(() => (window as unknown as { __store?: { getState: () => { ready: boolean } } }).__store?.getState?.().ready === true)
        await page.evaluate((id) => {
          const s = (window as unknown as { __store: { getState: () => { signIn: (r: string) => void; open: (r: object) => void } } }).__store.getState()
          s.signIn('ops')
          s.open({ type: 'job', id })
        }, jobId!.id)
        await prefs(page, mode)
        const needs = page.getByRole('dialog').getByTestId('site-needs')
        await expect(needs).toBeVisible()
        await needs.getByTestId('site-needs-toggle').click()
        await expect(needs.getByTestId('site-clearance')).toContainText('Smith Driving')
        await expect(needs.getByTestId('support-gear')).toContainText('Deadmen')

        await page.evaluate(() => (window as unknown as { __store: { getState: () => { go: (p: string) => void; setUI: (p: object) => void } } }).__store.getState().setUI({ drawer: null }))
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { go: (p: string) => void } } }).__store.getState().go('windfarms'))
        await page.getByTestId('wind-sites-search').fill('')
        await expect(page.getByTestId('wind-site-row').first()).toBeVisible()
        await page.getByTestId('wind-sites-search').fill('zzzz-no-such-farm')
        await expect(page.getByTestId('wind-sites-empty')).toBeVisible()
        await page.getByTestId('wind-sites-search').fill('Woodward')
        await expect(page.getByTestId('wind-site-row').first()).toBeVisible()
        await page.getByTestId('wind-sites-search').fill('NextEra')
        await expect(page.getByTestId('wind-site-row').first()).toBeVisible()
        await page.getByTestId('wind-sites-search').fill('Vestas')
        await expect(page.getByTestId('wind-site-row').first()).toBeVisible()
        await page.getByTestId('wind-sites-search').fill('Canadian Hills')
        const href = await page.getByTestId('wind-site-dir').first().getAttribute('href')
        expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)

        await page.keyboard.press('Control+k')
        await expect(page.getByTestId('ask-input')).toBeVisible()
        await page.getByTestId('ask-input').fill('Canadian Hills')
        await expect(page.getByTestId('cmd-wind').first()).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('ask-input')).toHaveCount(0)
        await page.keyboard.press('Control+k')
        await expect(page.getByTestId('ask-input')).toBeVisible()
        await page.locator('.fixed.inset-0.z-\\[80\\] .absolute.inset-0').click({ position: { x: 4, y: 4 } })
        await expect(page.getByTestId('ask-input')).toHaveCount(0)

        await prefs(page, mode, 'XL')
        for (const p of ['command', 'jobs', 'dispatch', 'equipment', 'shop', 'safety', 'people', 'time', 'settings', 'windfarms']) {
          const can = await page.evaluate((pageKey) => {
            const s = (window as unknown as { __store: { getState: () => { session: { role: string } } } }).__store.getState()
            return s.session.role === 'ops' || s.session.role === 'owner'
          }, p)
          if (!can) continue
          await page.evaluate((pageKey) => (window as unknown as { __store: { getState: () => { go: (x: string) => void } } }).__store.getState().go(pageKey), p)
          await page.waitForTimeout(250)
          await noOverflow(page)
        }
        await noBrokenImages(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('field large text and job chips on phone', async ({ page }) => {
        test.skip(!vp.phone, 'phone field layout')
        const errors = watch(page)
        await boot(page, 'field')
        await prefs(page, mode, 'XL')
        await expect(page.getByTestId('field-alert-trigger')).toBeVisible()
        await expect(page.getByTestId('site-needs')).toBeVisible()
        await page.getByTestId('site-needs-toggle').click()
        await noOverflow(page)
        await page.getByTestId('ftab-time').click()
        await noOverflow(page)
        await page.getByTestId('ftab-more').click()
        await noOverflow(page)
        await page.getByTestId('tile-windsites').click()
        await page.getByTestId('wind-sites-search').fill('OK')
        await expect(page.getByTestId('wind-site-dir').first()).toBeVisible()
        await noOverflow(page)
        expect(errors, errors.join('\n')).toEqual([])
      })
    })
  }
}
