import { Given, When, Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import {
  TEST_SUITE_BASE_URL,
  loginAsStandardUser,
  getStandardUserCredentials
} from '../helpers/helpers.js'

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

When('I click the {string} footer link', async function (linkText) {
  await this.page
    .locator('.govuk-footer')
    .getByRole('link', { name: linkText, exact: true })
    .click()
  await this.page.waitForLoadState('domcontentloaded')
})

When('I go back in the browser', async function () {
  await this.page.goBack()
  await this.page.waitForLoadState('domcontentloaded')
})

When('I use the back link', async function () {
  await this.page.locator('.govuk-back-link').click()
  await this.page.waitForLoadState('domcontentloaded')
})

When('I follow the {string} link in the main content', async function (name) {
  await this.page
    .locator('#main-content')
    .getByRole('link', { name: new RegExp(escapeRegExp(name), 'i') })
    .first()
    .click()
  await this.page.waitForLoadState('domcontentloaded')
})

When('I follow the {string} link', async function (name) {
  await this.page.getByRole('link', { name, exact: true }).first().click()
  await this.page.waitForLoadState('domcontentloaded')
})

Given('I sign in as the standard user', async function () {
  await loginAsStandardUser(this.page)
  await this.page.waitForURL(/\/home$/, { timeout: 30000 })
})

// Used after a protected URL redirected to the sign in flow.
When('I sign in as the standard user from the sign in page', async function () {
  const { crn, password } = getStandardUserCredentials()
  await this.page.locator('#crn').fill(crn)
  await this.page.locator('#password').fill(password)
  await this.page.locator('#next').click()
  await this.page.waitForURL(/fcp-sfd-frontend[^/]*\/(?!auth)/, {
    timeout: 30000
  })
})

When('I request {string}', async function (path) {
  this.response = await this.page.goto(`${TEST_SUITE_BASE_URL}${path}`)
})

Then('the response status should be {int}', async function (status) {
  expect(this.response.status()).toBe(status)
})

Then('the page URL should end with {string}', async function (path) {
  await expect(this.page).toHaveURL(new RegExp(`${escapeRegExp(path)}$`))
})

Then('the page URL should not end with {string}', async function (path) {
  await this.page.waitForLoadState('domcontentloaded')
  expect(new URL(this.page.url()).pathname.endsWith(path)).toBe(false)
})

Then('the home page should show the business name and SBI', async function () {
  await expect(this.page.locator('h1')).not.toBeEmpty()
  await expect(
    this.page.getByText(/Single business identifier \(SBI\): \d+/)
  ).toBeVisible()
})

Then(
  'the page should show the Rural Payments Agency phone number and email',
  async function () {
    const main = this.page.locator('#main-content')
    await expect(main).toContainText('03000 200 301')
    await expect(
      main.locator('a[href="mailto:ruralpayments@defra.gov.uk"]')
    ).toBeVisible()
  }
)
