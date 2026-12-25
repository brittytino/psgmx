import { expect, test, type Browser, type Page } from '@playwright/test'

const MAILPIT = process.env.MAILPIT_URL || 'http://localhost:8025'
const TOKEN = process.env.SETUP_TOKEN ?? ''

test.describe.configure({ mode: 'serial' })

/** The code in the newest message to this address. */
async function readCode(email: string): Promise<string> {
  let code = ''
  await expect(async () => {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()
    const message = await (await fetch(`${MAILPIT}/api/v1/message/${list.messages[0].ID}`)).json()
    code = /\b\d{6}\b/.exec(message.Text)?.[0] ?? ''
    expect(code).toBeTruthy()
  }).toPass({ timeout: 10_000 })
  return code
}

async function signIn(browser: Browser, email: string): Promise<Page> {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' })
  const page = await (await browser.newContext()).newPage()
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Code').fill(await readCode(email))
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
  return page
}

let rep: Page

test('setup refuses a wrong token and then creates the superadmin', async ({ browser }) => {
  rep = await (await browser.newContext()).newPage()
  await rep.goto('/')
  await expect(rep).toHaveURL(/\/setup$/)
  await rep.getByLabel('Setup token').fill('wrong')
  await rep.getByLabel('Institution').fill('Example College')
  await rep.getByLabel('Name of this platform').fill('Example Placements')
  await rep.getByLabel('Time zone').fill('Asia/Kolkata')
  await rep.getByLabel('Name', { exact: true }).first().fill('CS26')
  await rep.getByLabel('Name', { exact: true }).last().fill('Test Representative')
  await rep.getByLabel('Email address').fill('rep@college.example')
  await rep.getByLabel('Register number').fill('26CS001')
  await rep.getByRole('button', { name: 'Finish setup' }).click()
  await expect(rep.getByRole('alert').first()).toHaveText('The setup token is wrong.')
  await rep.getByLabel('Setup token').fill(TOKEN)
  await rep.getByRole('button', { name: 'Finish setup' }).click()
  await rep.waitForURL('**/admin')
  await expect(rep.getByText('Example Placements').first()).toBeVisible()
})

test('setup is closed afterwards', async ({ request }) => {
  const again = await request.post('/api/setup', { data: { token: TOKEN } })
  expect(again.status()).toBe(409)
})

test('the pages for visitors open', async ({ page }) => {
  for (const [path, heading] of [['/', 'Placement preparation'], ['/install', 'Example Placements'], ['/login', ''], ['/privacy', 'Privacy'], ['/terms', 'Terms']]) {
    expect((await page.goto(path))?.status(), path).toBe(200)
    await expect(page.getByRole('heading', { name: new RegExp(heading, 'i') }).first()).toBeVisible()
  }
  await rep.goto('/no-such-page')
  await expect(rep.getByRole('heading', { name: 'This page does not exist' })).toBeVisible()
  for (const file of ['/manifest.webmanifest', '/sw.js', '/offline.html']) expect((await page.request.get(file)).status(), file).toBe(200)
})

test('the superadmin adds a coordinator and a student', async () => {
  for (const [name, regNo, email] of [
    ['Test Coordinator', '26CS002', 'coordinator@college.example'],
    ['Test Student', '26CS003', 'student@college.example'],
  ]) {
    await rep.goto('/admin/members')
    await rep.getByRole('button', { name: 'Add person' }).click()
    const dialog = rep.getByRole('dialog')
    await dialog.getByLabel('Name', { exact: true }).fill(name)
    await dialog.getByLabel(/Register number/i).fill(regNo)
    await dialog.getByLabel('Personal email').fill(email)
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toBeHidden()
    await expect(rep.getByText(regNo)).toBeVisible()
  }
  await rep.goto('/admin/roles')
  await rep.getByRole('button', { name: 'Appoint' }).last().click()
  const dialog = rep.getByRole('dialog')
  await dialog.getByRole('textbox').fill('Test Coordinator')
  await dialog.getByRole('button', { name: 'Appoint' }).click()
  await expect(rep.getByLabel('Withdraw the role from Test Coordinator')).toBeVisible()
})

test('every department page opens for a head of department', async ({ browser }) => {
  test.setTimeout(90_000)
  await rep.goto('/admin/members')
  await rep.getByRole('tab', { name: 'Staff' }).click()
  await rep.getByRole('button', { name: 'Add person' }).click()
  const dialog = rep.getByRole('dialog')
  await dialog.getByLabel('Role').selectOption('HOD')
  await dialog.getByLabel('Name', { exact: true }).fill('Dr. Test Head')
  await dialog.getByLabel('Personal email').fill('head@college.example')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  const page = await signIn(browser, 'head@college.example')
  if (page.url().includes('/onboarding')) await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForURL('**/faculty')
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(`${page.url()}: ${error.message}`))
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`) })
  for (const path of ['', '/students', '/assessment-studio', '/mentorship', '/analytics', '/recovery-hub', '/fyp-repository', '/knowledge-brain', '/ai-insights', '/announcements', '/batch-management', '/faculty-management', '/governance', '/settings']) {
    await page.goto(`/faculty${path}`, { waitUntil: 'networkidle' })
    if (!(await page.locator('h1').count())) problems.push(`/faculty${path} has no heading`)
  }
  expect(problems).toEqual([])
  await page.context().close()
})

test('every admin page opens for the superadmin', async () => {
  test.setTimeout(90_000)
  const problems: string[] = []
  rep.on('pageerror', (error) => problems.push(`${rep.url()}: ${error.message}`))
  rep.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`) })
  for (const page of ['', '/members', '/settings', '/roles', '/batches', '/integrations', '/audit-log', '/pulse', '/reports', '/sessions', '/attendance', '/announcements', '/tasks', '/squads', '/question-bank', '/quest-studio', '/tracks']) {
    await rep.goto(`/admin${page}`, { waitUntil: 'networkidle' })
    if (new URL(rep.url()).pathname !== `/admin${page}`) problems.push(`/admin${page} went to ${rep.url()}`)
    else if (!(await rep.locator('h1').count())) problems.push(`/admin${page} has no heading`)
  }
  expect(problems).toEqual([])
})

test('a changed name shows up everywhere', async ({ page }) => {
  await rep.goto('/admin/settings')
  await rep.getByLabel('Name', { exact: true }).fill('Renamed Placements')
  await rep.getByRole('button', { name: 'Save' }).click()
  await expect(rep.getByText('Saved.')).toBeVisible()
  await page.goto('/login')
  await expect(page.getByText('Renamed Placements').first()).toBeVisible()
})

test('a coordinator is admin but not superadmin', async ({ browser }) => {
  const page = await signIn(browser, 'coordinator@college.example')
  if (page.url().includes('/onboarding')) {
    await page.getByRole('button', { name: 'Start' }).click()
    await page.waitForURL('**/admin')
  }
  await page.goto('/admin/members')
  await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible()
  for (const path of ['/admin/settings', '/admin/roles', '/admin/integrations']) {
    await page.goto(path)
    await expect(page).not.toHaveURL(new RegExp(path))
  }
  expect((await page.request.put('/api/admin/settings', { data: { section: 'branding', values: { app_name: 'Hacked' } } })).status()).toBe(403)
  await page.context().close()
})

test('a student signs in, fills in the profile, and cannot open the console', async ({ browser }) => {
  test.setTimeout(90_000)
  const page = await signIn(browser, 'student@college.example')
  await expect(page).toHaveURL(/onboarding/)
  await page.getByLabel(/^Skills/).fill('Java, SQL')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForURL('**/student')
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/student$/)
  const member = { name: 'Intruder', reg_no: '26CS099', personal_email: 'intruder@college.example' }
  expect((await page.request.post('/api/admin/members', { data: { batch_id: crypto.randomUUID(), members: [member] } })).status()).toBe(403)

  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(`${page.url()}: ${error.message}`))
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`) })
  for (const path of ['', '/ai-senior', '/announcements', '/codebox', '/community-board', '/exams', '/fyp', '/inbox', '/interview-patterns', '/knowledge-brain', '/lineage', '/progress', '/readiness', '/settings', '/squads', '/recovery-hub', '/train', '/train/sprint', '/train/communication']) {
    await page.goto(`/student${path}`, { waitUntil: 'networkidle' })
    if (new URL(page.url()).pathname !== `/student${path}`) problems.push(`/student${path} went to ${page.url()}`)
  }

  // The daily habit, from start to review, on a phone.
  await page.setViewportSize({ width: 390, height: 844 })
  const answerAll = async (finish: RegExp) => {
    for (let last = false; !last;) {
      await page.locator('fieldset label').first().click()
      last = await page.getByRole('button', { name: finish }).isVisible()
      await page.getByRole('button', { name: last ? finish : 'Next' }).click()
    }
  }
  await page.goto('/student/train')
  await page.getByRole('button', { name: /Start today/ }).click()
  await answerAll(/^Finish$/)
  await expect(page.getByRole('heading', { name: /of 5 right/ })).toBeVisible()
  await expect(page.locator('fieldset')).toHaveCount(5)
  await page.goto('/student/train/sprint')
  await page.getByRole('button', { name: 'Start' }).click()
  await answerAll(/^Finish$/)
  await expect(page.getByRole('heading', { name: /of \d+ right/ })).toBeVisible()
  expect(problems).toEqual([])
  await page.context().close()
})

test('strangers get the same answer as members, and no code', async ({ page, request }) => {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' })
  await page.goto('/login')
  await page.getByLabel('Email address').fill('stranger@elsewhere.example')
  await page.getByRole('button', { name: 'Send code' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  expect((await (await fetch(`${MAILPIT}/api/v1/messages`)).json()).total).toBe(0)
  for (const path of ['/auth/v1/admin/users', '/auth/v1/verify', '/api/cron/freshness']) expect((await request.post(path)).status()).toBe(404)
})
