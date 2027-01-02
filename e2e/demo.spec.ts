import { test, expect } from '@playwright/test'

test('responsive routes and page errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) errors.push(msg.text())
  })
  for (const route of [
    '/',
    '/login',
    '/driver',
    '/station',
    '/repair',
    '/admin',
    '/review',
    '/passport',
    '/cases',
    '/inventory',
    '/history',
  ]) {
    await page.goto(route)
    await page.locator('h1,h2').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [412, 915],
      [768, 1024],
      [1024, 768],
      [1366, 768],
      [1440, 900],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth), route + ' ' + width)
        .toBeLessThanOrEqual(width)
    }
  }
  expect(errors).toEqual([])
})

test('two-party return and reset', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/driver')
  const hit = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 4500 })
  for (const label of [
    'Scan battery',
    'Check battery ID',
    'Confirm and request approval',
    'Switch to station',
    'Review handover',
    'Confirm return',
  ])
    await hit(label)
  await expect(page.getByText('Return confirmed • B-1088')).toBeVisible()
  await hit('Done')
  await hit('Demo profiles')
  await hit('Rahul · Driver')
  await expect(page.getByText('B-1088 returned')).toBeVisible()
  await hit('Demo profiles')
  await hit('Reset demo')
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo' }).click()
  await expect(page.getByText('B-1088 returned')).toHaveCount(0)
})

test('close the allegation separately, then appeal', async ({ page }) => {
  await page.goto('/review')
  const hit = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 4500 })
  await hit('Close driver allegation')
  await hit('Confirm decision')
  await expect(page.getByText('Transport review T024')).toBeVisible()
  await hit('Demo profiles')
  await hit('Rahul · Driver')
  await page.locator('a[href="/review/024"]').click()
  await hit('Appeal decision')
  await page.locator('textarea').fill('Please review my earlier return receipt.')
  await hit('Submit')
  await expect(page.getByText('Appeal pending')).toBeVisible()
})
test('technician approval gates return', async ({ page }) => {
  await page.goto('/repair')
  await page.getByRole('button', { name: 'Confirm receipt' }).click()
  const send = page.getByRole('button', { name: 'Return to station' })
  await expect(send).toBeDisabled()
  await page.locator('textarea').fill('Sample inspection complete.')
  await page.getByRole('checkbox').check()
  await send.click()
  await expect(page.getByText('Awaiting confirmation from Ballabhgarh 02.')).toBeVisible()
})
test('mismatch preserves custody, filters and keyboard dialog close work', async ({ page }) => {
  await page.goto('/driver')
  await page.getByRole('button', { name: 'Scan battery' }).click()
  await page.getByRole('textbox').fill('B-1204')
  await page.getByText('Check battery ID').click()
  await page.getByText('Log mismatch').click()
  await expect(page.getByText('Mismatch · B-1204')).toBeVisible()
  await expect(page.getByText('In your custody')).toBeVisible()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByLabel('Search records').fill('Mismatch')
  await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('demo authentication and keyboard exploration', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Explore demo', { exact: true }).first().click()
  await page.locator('#demo button').first().click()
  await expect(page).toHaveURL(/driver/)
  await page.goto('/login')
  await expect(page.locator('input[type=password]')).toHaveAttribute('readonly', '')
  await page.getByText('Forgot password?').click()
  await page.getByText('Preview recovery').click()
  await expect(page.getByText(/No email sent/)).toBeVisible()
})
test('audit detects duplicates and opens only one discrepancy for a gap', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/admin')
  const hit = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 4500 })
  await hit('Simulation centre')
  await page.getByText('Audit station inventory').click({ timeout: 4000 })
  await hit('Simulate one missing scan')
  await page.getByLabel('Audit ID').fill('B-1200')
  await hit('Add ID')
  await expect(page.getByRole('dialog')).toContainText('Duplicate ignored')
  await expect(page.getByRole('dialog')).toContainText('1 unscanned')
  await hit('Review count')
  await hit('Open discrepancy case')
  await expect(page.getByText('Open discrepancy case')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('link').click({ timeout: 4000 })
  await expect(
    page.locator('.rv-grid').getByText(/Unscanned pack during inventory audit/),
  ).toBeVisible()
})
test('review gap, pause and compare', async ({ page }) => {
  await page.goto('/review')
  await page.getByRole('button', { name: 'Replay journey' }).click({ timeout: 4500 })
  await page.getByRole('button', { name: 'Pause', exact: true }).click({ timeout: 4500 })
  await page.getByRole('button', { name: '14:15' }).click({ timeout: 4500 })
  await expect(page.getByText('No receiving confirmation', { exact: true })).toBeVisible()
  const range = page.getByRole('slider')
  await range.press('End', { timeout: 4000 })
  await expect(range).toHaveValue('100')
  await expect(page.getByText(/75% · 3\/4/)).toBeVisible()
})
test('separate roles recover a pack', async ({ page }) => {
  page.setDefaultTimeout(5500)
  await page.goto('/review/023')
  const hit = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const record = () =>
    page
      .getByRole('link', { name: /B-1111 · #023/ })
      .first()
      .click()
  await hit('Start recovery')
  await hit('Switch to station')
  await record()
  await page.getByLabel('Simulated scan ID').fill('B-1111')
  await page.getByLabel('Inspection result').selectOption('Clear')
  await page.getByLabel(/Physical serial/).check()
  await hit('Verify arrival')
  await hit('Switch to admin')
  await record()
  await hit('Approve recovery')
  await expect(page.getByText(/Download report above/)).toBeVisible()
})
test('emergency return supervisor check', async ({ page }) => {
  page.setDefaultTimeout(5500)
  await page.goto('/station')
  const hit = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const record = () =>
    page
      .getByRole('link', { name: /B-1088 · #/ })
      .first()
      .click()
  await hit('Emergency return')
  await page.getByLabel('Manual serial').fill('B-1088')
  await page.getByLabel('Issue receipt ID').fill('RT-0242')
  await page.getByLabel('Witness and reason').fill('Demo witness checked dead phone')
  await page.getByLabel(/I checked the physical/).check()
  await hit('Record exception')
  await record()
  await hit('Switch to admin')
  await record()
  await page.getByLabel(/I verified the witness/).check()
  await hit('Approve manual return')
  await expect(page.getByText('Approved', { exact: true })).toBeVisible()
})
test('print report includes historical evidence', async ({ page }) => {
  await page.goto('/review/024')
  await page.emulateMedia({ media: 'print' })
  const paper = page.locator('.paper-report')
  await expect(paper).toBeVisible()
  await expect(paper).toContainText('100 min')
  await expect(paper).toContainText('Evidence completeness 75%')
})
