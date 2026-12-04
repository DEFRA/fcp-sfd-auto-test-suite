// tests/helpers/helpers.js

const ENVIRONMENT = process.env.ENVIRONMENT || 'test'
export const TEST_SUITE_BASE_URL = `https://fcp-sfd-frontend.${ENVIRONMENT}.cdp-int.defra.cloud`

// NEW: worker-specific standard user (0-3 maps to dedicated user)
export function getStandardUserCredentials() {
  const workerId = parseInt(process.env.CUCUMBER_WORKER_ID || '0')
  const users = [
    {
      crn: process.env.USER_STANDARD_1_CRN,
      password: process.env.USER_STANDARD_PASSWORD
    },
    {
      crn: process.env.USER_STANDARD_2_CRN,
      password: process.env.USER_STANDARD_PASSWORD
    },
    {
      crn: process.env.USER_STANDARD_3_CRN,
      password: process.env.USER_STANDARD_PASSWORD
    },
    {
      crn: process.env.USER_STANDARD_4_CRN,
      password: process.env.USER_STANDARD_PASSWORD
    }
  ]
  return users[workerId] || users[0]
}

// NEW: worker-specific amend user
function getAmendUserCredentials() {
  const workerId = parseInt(process.env.CUCUMBER_WORKER_ID || '0')
  const users = [
    {
      crn: process.env.USER_AMEND_1_CRN,
      password: process.env.USER_AMEND_PASSWORD,
      sbi: process.env.USER_AMEND_1_SBI
    },
    {
      crn: process.env.USER_AMEND_2_CRN,
      password: process.env.USER_AMEND_PASSWORD,
      sbi: process.env.USER_AMEND_2_SBI
    },
    {
      crn: process.env.USER_AMEND_3_CRN,
      password: process.env.USER_AMEND_PASSWORD,
      sbi: process.env.USER_AMEND_3_SBI
    },
    {
      crn: process.env.USER_AMEND_4_CRN,
      password: process.env.USER_AMEND_PASSWORD,
      sbi: process.env.USER_AMEND_4_SBI
    }
  ]
  return users[workerId] || users[0]
}

// NEW: worker-specific view user
function getViewUserCredentials() {
  const workerId = parseInt(process.env.CUCUMBER_WORKER_ID || '0')
  const users = [
    {
      crn: process.env.USER_VIEW_1_CRN,
      password: process.env.USER_VIEW_PASSWORD,
      sbi: process.env.USER_VIEW_1_SBI
    },
    {
      crn: process.env.USER_VIEW_2_CRN,
      password: process.env.USER_VIEW_PASSWORD,
      sbi: process.env.USER_VIEW_2_SBI
    },
    {
      crn: process.env.USER_VIEW_3_CRN,
      password: process.env.USER_VIEW_PASSWORD,
      sbi: process.env.USER_VIEW_3_SBI
    },
    {
      crn: process.env.USER_VIEW_4_CRN,
      password: process.env.USER_VIEW_PASSWORD,
      sbi: process.env.USER_VIEW_4_SBI
    }
  ]
  return users[workerId] || users[0]
}

export async function goToLandingPage(page) {
  await page.goto(`${TEST_SUITE_BASE_URL}/`)
  await page
    .locator('#main-content > div > div > a')
    .waitFor({ state: 'visible' })
  await page.locator('#main-content > div > div > a').click()
}

export async function loginAsStandardUser(page) {
  // worker-specific user
  const { crn, password } = getStandardUserCredentials()
  await goToLandingPage(page)
  await page.locator("//input[@id='crn']").fill(crn)
  await page.locator("//input[@id='password']").fill(password)
  await page.locator("//button[@id='next']").click()
}

async function signIn(page, crn, password) {
  await goToLandingPage(page)
  await page.locator("//input[@id='crn']").fill(crn)
  await page.locator("//input[@id='password']").fill(password)
  await page.locator("//button[@id='next']").click()
}

// Signs in as the user set in USER_<KEY>_CRN, for example BUSINESS_FIX_1.
// AMEND_n and VIEW_n use their own password secrets, every other key uses USER_STANDARD_PASSWORD.
export async function loginAsNamedUser(page, key) {
  const crn = process.env[`USER_${key}_CRN`]
  const passwordVar = key.startsWith('AMEND_')
    ? 'USER_AMEND_PASSWORD'
    : key.startsWith('VIEW_')
      ? 'USER_VIEW_PASSWORD'
      : 'USER_STANDARD_PASSWORD'
  const password = process.env[passwordVar]
  if (!crn || !password) {
    throw new Error(`USER_${key}_CRN or ${passwordVar} is not set`)
  }
  await signIn(page, crn, password)
}

// Replaces ${NAME} in feature text with the value of that environment variable, so
// feature files never carry real SBIs (the PR check blocks them).
export function fromEnv(text) {
  return text.replace(/\$\{(\w+)\}/g, (_, name) => {
    if (!process.env[name]) throw new Error(`${name} is not set`)
    return process.env[name]
  })
}

// For a user with several businesses: signs in, then picks the business by SBI
export async function loginAsNamedUserWithBusiness(page, key, sbi) {
  await loginAsNamedUser(page, key)
  return selectBusiness(page, sbi)
}

// Returns the text of the option that was chosen, so a later step can compare it with the home page
export async function selectBusiness(page, sbi) {
  const option = page.locator(
    `//label[contains(normalize-space(), "SBI ${sbi}")]`
  )
  const optionText = (await option.innerText()).replace(/\s+/g, ' ')
  await option.click()
  await page.locator('#continueReplacement').click()
  return optionText
}

export async function loginAsAmendPermissionUser(page) {
  // worker-specific user + SBI-based selection
  const { crn, password, sbi } = getAmendUserCredentials()
  await goToLandingPage(page)
  await page.locator("//input[@id='crn']").fill(crn)
  await page.locator("//input[@id='password']").fill(password)
  await page.locator("//button[@id='next']").click()
  await page
    .locator(`//label[contains(normalize-space(), "SBI ${sbi}")]`)
    .click()
  await page.locator("//button[@id='continueReplacement']").click()
}

export async function loginAsViewPermissionUser(page) {
  // worker-specific user + SBI-based selection
  const { crn, password, sbi } = getViewUserCredentials()
  await goToLandingPage(page)
  await page.locator("//input[@id='crn']").fill(crn)
  await page.locator("//input[@id='password']").fill(password)
  await page.locator("//button[@id='next']").click()
  await page
    .locator(`//label[contains(normalize-space(), "SBI ${sbi}")]`)
    .click()
  await page.locator('#continueReplacement').click()
}
