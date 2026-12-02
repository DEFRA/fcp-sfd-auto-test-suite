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

// The runner sets BROWSERSTACK_CONFIG_FILE to browserstack.mobile.yml for real devices. Real
// devices allow one browser context and one tab for the whole session (BrowserStack docs list
// multi-context as unsupported), so they need different handling to desktop browsers.
export const realDevice = /mobile/i.test(
  process.env.BROWSERSTACK_CONFIG_FILE ?? ''
)

// iOS fill() does not wait for the page, and the trace showed readyState "loading" right after a
// click. Waiting for the load event stops a fill running against a page that is still arriving.
// The wait is capped and never fails the test, because the next assertion will.
export async function settle(page) {
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {})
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
  await settle(page)
}

export async function expectErrorSummary(page, message) {
  await expect(page.locator('.govuk-error-summary__list li')).toHaveText(
    message
  )
}

let deviceContext

// One iPhone 17 goto hung for the full 60s on a page that the other tests in the session loaded in
// seconds, so give it 30s and try once more.
async function gotoWithRetry(page, url) {
  try {
    await page.goto(url, { timeout: 30000 })
  } catch (error) {
    await trace(page, `goto failed, retrying: ${error.message.split('\n')[0]}`)
    await page.goto(url, { timeout: 30000 })
  }
}

// On Galaxy S25 the sign-in page sometimes loads with a 0x0 viewport while the screen shows
// about:blank, and the Sign in click then times out (sessions 259ab344 and 0a355dcaf). The cause
// is not known. This tries bringing the tab to the front and reloading once, and traces the result.
async function recoverZeroViewport(page) {
  const width = await page
    .evaluate(() => window.innerWidth)
    .catch(() => undefined)
  if (width !== 0) return
  await trace(page, 'viewport is 0 wide, bringing to front and reloading')
  await page.bringToFront().catch(() => {})
  await page.reload({ timeout: 30000 }).catch(() => {})
  await trace(page, 'after zero-viewport recovery', '#crn')
}
// On iPhone 15 the bridge runs click, fill and check once with no retry, so a role lookup made a
// moment after navigation failed with "No elements found" on a page that had loaded (FLS2-544).
// expect().toBeVisible() polls, so wait for the element first. Real devices only.
function waitBeforeActing(page) {
  if (page.waitsBeforeActing) return
  page.waitsBeforeActing = true
  for (const finder of ['getByRole', 'getByLabel', 'getByText']) {
    const original = page[finder].bind(page)
    page[finder] = (...args) => {
      const locator = original(...args)
      for (const action of ['click', 'fill', 'check']) {
        const act = locator[action].bind(locator)
        locator[action] = async (...rest) => {
          await expect(locator).toBeVisible()
          // On Galaxy S25 a click timed out while the numeric keyboard from the last fill was
          // open. Blurring closes it first.
          if (action === 'click') await closeKeyboard(page).catch(() => {})
          return act(...rest)
        }
      }
      return locator
    }
  }
}

export const test = base.extend({
  // Desktop browsers get a fresh context per test. A real device allows one context for the whole
  // session and refuses a second after the first is closed, so it creates the context once, never
  // closes it, and reuses it for later tests with its cookies cleared to keep tests isolated.
  context: async ({ browser, contextOptions, baseURL }, use) => {
    if (!realDevice) {
      const context = await browser.newContext({ ...contextOptions, baseURL })
      await use(context)
      await context.close()
      return
    }

    // The BrowserStack bridge has no browser.contexts(), so the context is kept in this worker.
    if (!deviceContext) {
      deviceContext = await browser.newContext({ ...contextOptions, baseURL })
    }
    await deviceContext.clearCookies()
    await use(deviceContext)
    await deviceContext.clearCookies()
  },

  page: async ({ context }, use) => {
    const existing = context.pages()[0]
    if (!existing) {
      const created = await context.newPage()
      if (realDevice) waitBeforeActing(created)
      await use(created)
      return
    }
    if (realDevice) waitBeforeActing(existing)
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
    await trace(page, `${device} realDevice=${realDevice}: before goto`)
    if (realDevice) {
      // The Start now button is a link to /auth/sign-in. On real devices its click stalled while
      // the page showed the sign-in form, so go to the same URL directly. goto waits for the
      // redirect chain to finish.
      await gotoWithRetry(page, '/auth/sign-in')
    } else {
      await page.goto('/')
      await trace(page, 'after goto', '.govuk-button--start, a[role=button]')
      try {
        await page
          .getByRole('button', { name: 'Start now' })
          .click({ timeout: 20000 })
      } catch (error) {
        await trace(
          page,
          `Start now click failed: ${error.message.split('\n')[0]}`
        )
        throw error
      }
    }
    const crnField = page.locator('#crn')
    if (realDevice) {
      // The device keeps one browser for the whole session and clearCookies does not end the
      // DEFRA ID session, so a later test can land on /home already signed in. Wait for either
      // the form or /home. Polling avoids waitFor, which throws "Internal error" if a redirect
      // lands mid-wait.
      const deadline = Date.now() + 30000
      let outcome = ''
      while (!outcome && Date.now() < deadline) {
        // page.url() is stale on the iOS bridge, so ask the page itself.
        const path = await page
          .evaluate(() => window.location.pathname)
          .catch(() => '')
        if (path.startsWith('/home')) outcome = 'home'
        else if (await crnField.isVisible().catch(() => false)) outcome = 'form'
        else await new Promise((resolve) => setTimeout(resolve, 500))
      }
      await trace(page, `sign-in wait ended: ${outcome || 'timed out'}`)
      if (outcome === 'form') await recoverZeroViewport(page)
      if (outcome === 'home') {
        await use(page)
        return
      }
    }
    await trace(page, 'at sign-in', '#crn')
    // The DEFRA ID form is not ours, so its element ids are the only stable hooks.
    // iOS fill() does not wait for the page, so wait for the field to be visible first.
    await crnField.waitFor({ state: 'visible', timeout: 30000 })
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
    await settle(signedInPage)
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
    await settle(signedInPage)
    await use(signedInPage)
  }
})

export { expect }
