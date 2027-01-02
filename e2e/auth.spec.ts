import { test, expect, type Page } from '@playwright/test'

// All authentication calls are intercepted. No email or external account is created.
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(6000)
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
  )
})

const hit = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const email = 'test-pilot@example.invalid'

test('invalid credentials, unverified account and throttling keep records hidden', async ({
  page,
}) => {
  const results = ['invalid_credentials', 'email_not_confirmed', 'over_request_rate_limit']
  await page.route('**/auth/v1/token*', (route) =>
    route.fulfill({
      status: results.length === 1 ? 429 : 400,
      json: { error_code: results.shift(), msg: 'Rejected' },
    }),
  )
  await page.goto('/pilot')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password').fill('testing-only')
  for (const text of ['incorrect', 'Verify your email', 'Too many attempts']) {
    await hit(page, 'Sign in')
    await expect(page.getByRole('alert')).toContainText(text)
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  }
})

test('registration validates before submission and sends no role metadata', async ({ page }) => {
  const submissions: unknown[] = []
  await page.route('**/auth/v1/signup*', (route) => {
    submissions.push(route.request().postDataJSON().data)
    return route.fulfill({ status: 200, json: { id: crypto.randomUUID(), email, identities: [] } })
  })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/pilot')
  await hit(page, 'Create pilot account')
  await page.getByLabel('Full name').fill('Demo Tester')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('New password').fill('test-password-only')
  await page.getByLabel('Confirm password').fill('does not match')
  await page.getByRole('checkbox').check()
  await hit(page, 'Send verification email')
  await expect(page.getByRole('alert')).toContainText('do not match')
  expect(submissions).toHaveLength(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByLabel('Confirm password').fill('test-password-only')
  await hit(page, 'Send verification email')
  await expect(page.getByText(/If eligible/)).toBeVisible()
  expect(submissions).toEqual([{ full_name: 'Demo Tester' }])
})

test('invalid email callbacks show a safe message and clean the URL', async ({ page }) => {
  await page.goto('/pilot?error=access_denied&error_code=otp_expired')
  await expect(page.getByText(/already used/)).toBeVisible()
  await expect(page).toHaveURL(/\/pilot$/)
})

test('password recovery exchanges the local verifier and updates the password', async ({
  page,
}) => {
  const id = crypto.randomUUID()
  const user = { id, email, role: 'authenticated', user_metadata: {}, app_metadata: {} }
  const part = (json: unknown) => Buffer.from(JSON.stringify(json)).toString('base64url')
  const jwt =
    part({ alg: 'HS256', typ: 'JWT' }) +
    '.' +
    part({ sub: id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) +
    '.mock'
  let challenge = false,
    verifier = false,
    updated = false
  await page.route('**/auth/v1/**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname.endsWith('/recover')) {
      challenge = !!request.postDataJSON().code_challenge
      return route.fulfill({ json: {} })
    }
    if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') === 'pkce') {
      verifier = !!request.postDataJSON().code_verifier
      return route.fulfill({
        json: {
          user,
          access_token: jwt,
          refresh_token: 'fixture-only',
          expires_in: 3600,
          token_type: 'bearer',
        },
      })
    }
    if (url.pathname.endsWith('/user') && request.method() === 'PUT') {
      updated = !!request.postDataJSON().password
      return route.fulfill({ json: user })
    }
    if (url.pathname.endsWith('/logout')) return route.fulfill({ status: 204 })
    return route.abort()
  })
  await page.goto('/pilot')
  await hit(page, 'Forgot password?')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await hit(page, 'Send reset link')
  await expect(page.getByText(/a reset link will arrive/)).toBeVisible()
  expect(challenge).toBe(true)
  await page.goto('/pilot?code=test-only')
  await expect(page.getByText('Set a new password')).toBeVisible()
  expect(verifier).toBe(true)
  await page.getByLabel('New password').fill('reset-fixture-only')
  await page.getByLabel('Confirm password').fill('reset-fixture-only')
  await hit(page, 'Update password')
  await expect(page.getByText(/Password updated/)).toBeVisible()
  expect(updated).toBe(true)
  await hit(page, 'Sign out')
  await expect(page.getByRole('heading', { name: 'Pilot sign-in' })).toBeVisible()
})
