/**
 * Smoke: field breakdown/incident, cert banner, repeat yesterday, site chips,
 * wind sites + directions, ⌘K / Escape, Large text. Desktop 1440×900 and phone 390×844,
 * Light and Dark.
 */
import { test, expect, type Page } from 'playwright/test'

async function boot(page: Page, role: string) {
  await page.addInitScript(() => localStorage.setItem('sc-tour-seen', '1'))
  await page.goto('/')
  await page.waitForFunction(() => (window as unknown as { __store?: { getState: () => { ready: boolean } } }).__store?.getState?.().ready === true)
  await page.evaluate((role) => {
    (window as unknown as { __store: { getState: () => { signIn: (r: string) => void } } }).__store.getState().signIn(role)
  }, role)
}

async function setMode(page: Page, mode: 'light' | 'dark') {
  await page.evaluate((mode) => {
    (window as unknown as { __store: { getState: () => { setPrefs: (p: { mode: string; theme: string }) => void } } }).__store.getState().setPrefs({ theme: 'slh', mode })
  }, mode)
}

function watch(page: Page) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
  page.on('console', m => { if (m.type() === 'error' && !/tile|arcgis|Failed to load resource|net::ERR/i.test(m.text())) errors.push(`console: ${m.text()}`) })
  page.on('response', r => { if (r.status() === 404) errors.push(`404 ${r.url()}`) })
  return errors
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(1)
}

async function tapTargets(page: Page) {
  const small = await page.evaluate(() => {
    const bad: string[] = []
    document.querySelectorAll('[data-testid=field-alert-trigger], [data-testid=repeat-yesterday], [data-testid=cert-warn-ack], [data-testid=cert-warn-view], [data-testid=fa-submit], [data-testid=wind-site-dir], [data-testid=field-avatar], [data-testid^=clear-], [data-testid^=gear-], [data-testid=site-needs-toggle]').forEach(el => {
      const r = (el as HTMLElement).getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      if (r.height < 44) bad.push(`${(el as HTMLElement).getAttribute('data-testid')} ${Math.round(r.width)}x${Math.round(r.height)}`)
    })
    return bad.slice(0, 8)
  })
  expect(small, 'phone tap targets ≥44px').toEqual([])
}

for (const vp of [
  { name: 'desktop', width: 1440, height: 900, phone: false },
  { name: 'phone', width: 390, height: 844, phone: true },
] as const) {
  for (const mode of ['light', 'dark'] as const) {
    test.describe(`${vp.name} ${mode}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: vp.phone })

      test('field breakdown, cert banner, repeat yesterday', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'field')
        await setMode(page, mode)
        await expect(page.getByTestId('field-app')).toBeVisible()
        await expect(page.getByTestId('field-alert-trigger')).toBeVisible()
        const box = await page.getByTestId('field-alert-trigger').boundingBox()
        expect(box!.height).toBeGreaterThanOrEqual(44)
        await page.getByTestId('field-alert-trigger').click()
        await expect(page.getByTestId('field-alert-form')).toBeVisible()
        await page.getByTestId('fa-kind-Equipmentbreakdown').click()
        await page.getByTestId('fa-note').fill('Playwright hydraulic weep')
        await page.getByTestId('fa-submit').click()
        const alerted = await page.evaluate(() => {
          const db = (window as unknown as { __store: { getState: () => { db: { fieldAlerts?: { kind: string; status: string; note?: string }[] } } } }).__store.getState().db
          return db.fieldAlerts?.some(a => a.kind === 'Equipment breakdown' && a.status === 'Open' && a.note === 'Playwright hydraulic weep')
        })
        expect(alerted).toBe(true)

        await page.getByTestId('ftab-time').click()
        await expect(page.getByTestId('cert-warn')).toBeVisible()
        await expect(page.getByTestId('cert-warn')).toContainText(/Smith Driving|expired|expires/)
        await expect(page.getByTestId('repeat-yesterday')).toBeVisible()
        await page.getByTestId('repeat-yesterday').click()
        await expect(page.getByTestId('repeat-prefill')).toBeVisible()
        const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
        await expect(page.getByTestId('manual-date')).toHaveValue(today)
        await noOverflow(page)
        if (vp.phone) await tapTargets(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('job site chips, wind sites, command search, text size', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'ops')
        await setMode(page, mode)
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { setUI: (p: object) => void } } }).__store.getState().setUI({ jobBuilder: {} }))
        await expect(page.getByTestId('site-needs')).toBeVisible()
        await page.getByTestId('site-needs-toggle').click()
        await page.getByTestId('clear-SmithDriving').click()
        await page.getByTestId('gear-CrawlerMats').click()
        const customerId = await page.evaluate(() => (window as unknown as { __store: { getState: () => { db: { customers: { id: string }[] } } } }).__store.getState().db.customers[0].id)
        await page.getByTestId('jb-customer').selectOption(customerId)
        const siteVal = await page.getByTestId('jb-site').locator('option:not([value=""]):not([value="__new"])').first().getAttribute('value')
        await page.getByTestId('jb-site').selectOption(siteVal!)
        await page.getByTestId('jb-name').fill('Playwright chip job')
        await page.evaluate(() => (window as unknown as { __store: { getState: () => { setUI: (p: object) => void } } }).__store.getState().setUI({ jobBuilder: null }))
        await expect(page.getByText('Customer → crane → crew → quote')).toHaveCount(0)
        const jobId = await page.evaluate(() => {
          const st = (window as unknown as { __store: { getState: () => { db: { jobs: Record<string, unknown>[]; customers: { id: string }[]; sites: { id: string }[] } } } }).__store.getState()
          const A = (window as unknown as { __actions: { createJob: (j: object, crew: object[]) => void; nextJobNo: () => string } }).__actions
          const tmpl = st.db.jobs.find(j => j.stage !== 'Quote') ?? st.db.jobs[0]
          const id = 'job-pw-chips'
          A.createJob({ ...tmpl, id, jobNo: A.nextJobNo(), name: 'Playwright chip job', customerId: st.db.customers[0].id, siteId: st.db.sites[0].id, requiredCerts: ['Smith Driving', 'OSHA 10'], extraEquipment: ['Crawler Mats', 'Light Plant'], docs: [], stage: 'Scheduled', status: 'Confirmed' }, [])
          ;(window as unknown as { __store: { getState: () => { open: (r: object) => void } } }).__store.getState().open({ type: 'job', id })
          return id
        })
        const needs = page.getByRole('dialog').getByTestId('site-needs')
        await expect(needs).toBeVisible()
        await needs.getByTestId('site-needs-toggle').click()
        await expect(needs.getByTestId('site-clearance')).toContainText('Smith Driving')
        await expect(needs.getByTestId('support-gear')).toContainText('Crawler Mats')
        const saved = await page.evaluate((id) => {
          const db = (window as unknown as { __store: { getState: () => { db: { jobs: { id: string; requiredCerts: string[]; extraEquipment: string[] }[] } } } }).__store.getState().db
          const j = db.jobs.find(x => x.id === id)
          return j ? { certs: j.requiredCerts, gear: j.extraEquipment } : null
        }, jobId)
        expect(saved?.certs).toContain('Smith Driving')
        expect(saved?.gear).toContain('Crawler Mats')

        await page.evaluate(() => (window as unknown as { __store: { getState: () => { go: (p: string) => void } } }).__store.getState().go('windfarms'))
        await page.getByTestId('wind-sites-search').fill('Canadian Hills')
        await expect(page.getByTestId('wind-site-row').first()).toContainText('Canadian Hills')
        const href = await page.getByTestId('wind-site-dir').first().getAttribute('href')
        expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=-?\d/)

        await page.keyboard.press('Control+k')
        await expect(page.getByTestId('ask-input')).toBeVisible()
        await page.getByTestId('ask-input').fill('Canadian Hills')
        await expect(page.getByTestId('cmd-wind').first()).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('ask-input')).toHaveCount(0)

        await page.evaluate(() => (window as unknown as { __store: { getState: () => { go: (p: string) => void } } }).__store.getState().go('settings'))
        await page.getByTestId('text-size').getByRole('tab', { name: 'Large' }).click()
        const size = await page.evaluate(() => document.documentElement.dataset.textSize)
        expect(size).toBe('large')
        await noOverflow(page)
        if (vp.phone) await tapTargets(page)
        expect(errors, errors.join('\n')).toEqual([])
      })

      test('command sees field alert and can resolve', async ({ page }) => {
        const errors = watch(page)
        await boot(page, 'owner')
        await setMode(page, mode)
        await page.evaluate(() => {
          const A = (window as unknown as { __actions: { reportFieldAlert: (x: object) => void } }).__actions
          A.reportFieldAlert({ kind: 'Weather hold', note: 'Gusts over limit' })
        })
        await expect(page.getByTestId('field-alert').first()).toContainText('Weather hold')
        await expect(page.getByTestId('field-alert').first()).toContainText('CT')
        await page.getByTestId('field-alert-resolve').first().click()
        await expect(page.getByTestId('field-alert')).toHaveCount(0)
        expect(errors, errors.join('\n')).toEqual([])
      })
    })
  }
}
