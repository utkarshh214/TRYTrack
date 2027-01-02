import { test, expect } from '@playwright/test'
import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'

test('two isolated sessions with stub Auth and real local SQL retain a receipt after reload', async ({
  browser,
}) => {
  const db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql as $$ select current_setting('tt.actor',true)::uuid $$;`)
  for (const f of (await readdir('supabase/migrations')).filter((f) => f.endsWith('.sql')).sort())
    await db.exec(await readFile('supabase/migrations/' + f, 'utf8'))
  async function login(code: string, width: number) {
    const id = crypto.randomUUID()
    await db.query('insert into auth.users(id) values ($1)', [id])
    await db.query('update tt.people set account=$1 where code=$2', [id, code])
    const context = await browser.newContext({ viewport: { width, height: 820 } })
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    await page.route('**/*', async (route) => {
      const request = route.request(),
        url = new URL(request.url())
      if (url.hostname === '127.0.0.1') return route.continue()
      if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 })
      if (url.pathname === '/auth/v1/token') {
        const part = (data: object) => Buffer.from(JSON.stringify(data)).toString('base64url')
        const token = [
          part({ alg: 'HS256', typ: 'JWT' }),
          part({ sub: id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }),
          'mock',
        ].join('.')
        return route.fulfill({
          json: {
            access_token: token,
            refresh_token: 'mock',
            expires_in: 3600,
            token_type: 'bearer',
            user: {
              id,
              email: code + '@example.invalid',
              role: 'authenticated',
              user_metadata: {},
              app_metadata: {},
            },
          },
        })
      }
      if (url.pathname === '/rest/v1/rpc/trytrack') {
        const { cmd, payload } = request.postDataJSON()
        const result = await db.transaction(async (x) => {
          await x.query("select set_config('tt.actor',$1,true)", [id])
          await x.exec('set local role authenticated')
          return (
            await x.query<{ answer: object }>('select public.trytrack($1,$2) as answer', [
              cmd,
              JSON.stringify(payload),
            ])
          ).rows[0].answer
        })
        return route.fulfill({ json: result })
      }
      return route.abort()
    })
    await page.goto('/pilot')
    await page.getByLabel('Email').fill(code + '@example.invalid')
    await page.getByLabel('Password').fill('test-fixture-only')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('heading', { name: new RegExp(code) })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    return page
  }
  const driver = await login('D01', 375),
    station = await login('S02', 1366)
  await driver.getByText('Return B-1088').click()
  await driver.getByLabel('Condition').selectOption('marked')
  await driver.getByText('Request handover').click()
  await expect(driver.getByText('Cancel request')).toBeVisible()
  await station.getByText('Refresh', { exact: true }).click()
  await station.getByText('Confirm receipt').click()
  await expect(station.getByText('Server response · confirmed')).toBeVisible()
  await driver.reload()
  await driver.locator('summary').filter({ hasText: 'B-1088' }).click()
  await expect(driver.getByText('Save receipt')).toBeVisible()
  await station.getByRole('button', { name: 'Maintenance', exact: true }).click()
  await station.locator('textarea').first().fill('Inspection requested after marked return')
  await station.getByRole('button', { name: 'Send for repair' }).click()
  await expect(station.getByText('Server response · Recorded')).toBeVisible()
  await station.reload()
  await expect(station.getByRole('heading', { name: /S02/ })).toBeVisible()
  const admin = await login('A01', 1440),
    repair = await login('R01', 390)
  const errors: string[] = []
  for (const [person, tab] of [
    ['driver', driver],
    ['station', station],
    ['admin', admin],
    ['repair', repair],
  ] as const) {
    tab.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    tab.on('pageerror', (e) => errors.push(e.message))
    await tab.evaluate(() => document.fonts.ready)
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
      await tab.setViewportSize({ width, height })
      await tab.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await tab.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      expect
        .soft(
          await tab.evaluate(() => document.documentElement.scrollWidth),
          person + ' at ' + width,
        )
        .toBeLessThanOrEqual(width)
      if (process.env.SCREEN_DIR && [390, 1440].includes(width))
        await tab.screenshot({ path: process.env.SCREEN_DIR + '/' + person + width + '.png' })
    }
  }
  expect(errors).toEqual([])
  await station.context().setOffline(true)
  await expect(station.getByText(/Connection lost/)).toBeVisible()
  await station.context().setOffline(false)
  await expect(station.getByRole('heading', { name: /S02/ })).toBeVisible()
  await driver.getByRole('button', { name: 'Sign out' }).click()
  await expect(driver.getByRole('heading', { name: 'Pilot sign-in' })).toBeVisible()
  await expect(driver.getByText('Save receipt')).toHaveCount(0)
  await admin.context().close()
  await repair.context().close()
  await driver.context().close()
  await station.context().close()
  await db.close()
})
