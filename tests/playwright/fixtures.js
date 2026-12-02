import { test as base, expect } from '@playwright/test'

// One CDP standard user per Playwright worker, so tests running at the same time
// don't overwrite each other's data.
function standardUser(parallelIndex) {
  const crns = [1, 2, 3, 4].map((n) => process.env[`USER_STANDARD_${n}_CRN`])
  return {
    crn: crns[parallelIndex % crns.length],
    password: process.env.USER_STANDARD_PASSWORD
  }
}

// On a real phone, typing opens the on-screen keyboard, which can cover the next button and stall
// the click. Blurring the focused field closes it. This does nothing on desktop browsers.
export async function closeKeyboard(page) {
  await page.evaluate(() => document.activeElement?.blur())
}

// Diagnostic trace for mobile investigations (FLS2-544). It records what the page looks like at a
// step: time, URL path, focused element, viewport and, for a target selector, what is at its
// centre. It never records field values. A hung device must not hold up the test, so every call
// is capped and its errors are ignored.
const traceStart = Date.now()
export async function trace(page, label, selector) {
  let snapshot
  try {
    snapshot = await Promise.race([
      page.evaluate((target) => {
        const active = document.activeElement
        const viewport = window.visualViewport
        const result = {
          ready: document.readyState,
          path: window.location.origin + window.location.pathname,
          focus: active ? `${active.tagName}#${active.id}` : null,
          inner: `${window.innerWidth}x${window.innerHeight}`,
          visual: viewport
            ? `${Math.round(viewport.width)}x${Math.round(viewport.height)}@${Math.round(viewport.offsetTop)}`
            : null,
          scrollY: Math.round(window.scrollY)
        }
        const element = target && document.querySelector(target)
        if (element) {
          const box = element.getBoundingClientRect()
          const top = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2
          )
          result.target = {
            box: [box.left, box.top, box.width, box.height].map(Math.round),
            disabled: element.disabled === true,
            atCentre: top ? `${top.tagName}#${top.id}` : null,
            covered: top ? !element.contains(top) && top !== element : null
          }
        }
        return result
      }, selector),
      new Promise((resolve) =>
        setTimeout(() => resolve('no reply in 3s'), 3000)
      )
    ])
  } catch (error) {
    snapshot = `evaluate failed: ${error.message.split('\n')[0]}`
  }
  const line = `[trace +${Date.now() - traceStart}ms] ${label} ${JSON.stringify(snapshot)}`
  process.stdout.write(`${line}\n`)
  // Puts the same line in the BrowserStack session text log, next to the video.
  const annotate = {
    action: 'annotate',
    arguments: { data: line.slice(0, 900), level: 'info' }
  }
  await Promise.race([
    page.evaluate(
      () => {},
      `browserstack_executor: ${JSON.stringify(annotate)}`
    ),
    new Promise((resolve) => setTimeout(resolve, 3000))
  ]).catch(() => {})
}

// Value shown next to a label in a GOV.UK summary list.
export function summaryValue(page, label) {
  return page.locator(`dt:text-is("${label}") + dd`)
}

// A field can be switched off on purpose (for example during a DAL incident). The frontend then
// hides its link and shows a banner naming the first switched-off field. If the link is there, the
// update runs. If it is missing, the test is skipped only when the banner names this exact field.
// Any other case (link missing and banner names another field, or no banner) fails, so a real bug
// is never hidden. fieldName must match the frontend display name, for example "business name".
export async function openChangePage(page, name, fieldName) {
  const link = page.getByRole('link', { name })
  const banner = page.getByText(`You cannot update your ${fieldName} right now`)
  await expect(
    link.or(banner).first(),
    `Neither a "${fieldName}" change link nor its switched-off banner is on the page`
  ).toBeVisible()
  if ((await link.count()) === 0) {
    base.info().annotations.push({ type: 'toggle-off', description: fieldName })
    base.skip(true, `Updating ${fieldName} is switched off by feature toggle`)
  }
  await link.click()
}

export async function expectErrorSummary(page, message) {
  await expect(page.locator('.govuk-error-summary__list li')).toHaveText(
    message
  )
}

export const test = base.extend({
  // Real BrowserStack devices allow one browser context and one tab. Desktop browsers get a fresh
  // context per test as normal. A device that refuses one has its single context reused and its
  // cookies cleared, so tests stay isolated.
  context: async ({ browser, contextOptions, baseURL }, use) => {
    let context
    try {
      context = await browser.newContext({ ...contextOptions, baseURL })
    } catch (error) {
      process.stdout.write(
        `[trace] newContext failed (${browser.contexts().length} existing): ${error.message.split('\n')[0]}\n`
      )
      if (!/Only one browser context/i.test(error.message)) throw error
    }

    if (context) {
      await use(context)
      await context.close()
      return
    }

    const shared = browser.contexts()[0]
    await shared.clearCookies()
    await use(shared)
    await shared.clearCookies()
  },

  page: async ({ context }, use) => {
    const existing = context.pages()[0]
    if (!existing) {
      await use(await context.newPage())
      return
    }
    await use(existing)
    await existing.goto('about:blank').catch(() => {})
  },

  // Runs for every test. On failure it records where the browser was and which BrowserStack
  // session to open. The triage reporter adds this to the failure log.
  diagnostics: [
    async ({ page }, use, testInfo) => {
      await use()
      if (testInfo.status === testInfo.expectedStatus) return

      const details = {}
      // A hung device must not hold up the rest of the run.
      const within = (promise) =>
        Promise.race([
          promise,
          new Promise((_resolve, reject) =>
            setTimeout(() => reject(new Error('timed out')), 5000)
          )
        ])
      try {
        // The OIDC callback URL carries a code and state, so keep only origin and path.
        const { origin, pathname } = new URL(page.url())
        details.url = origin + pathname
        details.title = await within(page.title())
        const raw = await within(
          page.evaluate(
            () => {},
            'browserstack_executor: {"action": "getSessionDetails"}'
          )
        )
        const session = JSON.parse(raw)
        details.session = session.browser_url ?? session.hashed_id
      } catch {
        // The session may already be closed. The failure is still logged without these fields.
      }
      await testInfo.attach('diagnostics', {
        body: JSON.stringify(details),
        contentType: 'application/json'
      })
    },
    { auto: true }
  ],

  // A page that is already signed in. Each test gets a fresh context, so tests stay isolated.
  signedInPage: async ({ page }, use, testInfo) => {
    const { crn, password } = standardUser(testInfo.parallelIndex)
    const device = `${testInfo.project.name} #${testInfo.parallelIndex} "${testInfo.title}"`
    await trace(page, `${device}: before goto`)
    await page.goto('/')
    await trace(page, 'after goto', '.govuk-button--start, a[role=button]')
    const start = page.getByRole('button', { name: 'Start now' })
    try {
      await start.click({ timeout: 20000 })
    } catch (error) {
      await trace(
        page,
        `Start now click failed: ${error.message.split('\n')[0]}`
      )
      throw error
    }
    await trace(page, 'after Start now click', '#crn')
    // The DEFRA ID form is not ours, so its element ids are the only stable hooks.
    // iOS fill() does not wait for the page, so assert the field is visible first.
    const crnField = page.locator('#crn')
    await expect(crnField).toBeVisible()
    await trace(page, 'crn visible', '#crn')
    await crnField.fill(crn)
    await trace(page, 'crn filled', '#password')
    await page.locator('#password').fill(password)
    await trace(page, 'password filled, keyboard likely open', '#next')
    await closeKeyboard(page)
    await trace(page, 'keyboard closed', '#next')
    try {
      await page.locator('#next').click({ timeout: 20000 })
    } catch (error) {
      await trace(
        page,
        `Sign in click failed: ${error.message.split('\n')[0]}`,
        '#next'
      )
      throw error
    }
    await trace(page, 'after Sign in click')
    await expect(page).toHaveURL(/\/home/)
    await trace(page, 'on /home')
    await use(page)
  },

  businessDetailsPage: async ({ signedInPage }, use) => {
    await signedInPage
      .getByRole('link', {
        name: 'View and update your business details',
        exact: true
      })
      .click()
    await expect(signedInPage).toHaveURL(/\/business-details/)
    await use(signedInPage)
  },

  personalDetailsPage: async ({ signedInPage }, use) => {
    await signedInPage
      .getByRole('link', {
        name: 'View and update your personal details',
        exact: true
      })
      .click()
    await expect(signedInPage).toHaveURL(/\/personal-details/)
    await use(signedInPage)
  }
})

export { expect }
