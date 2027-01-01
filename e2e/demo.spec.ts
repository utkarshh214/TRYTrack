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
