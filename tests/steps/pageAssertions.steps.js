import { Given, When, Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import {
  fromEnv,
  loginAsNamedUserWithBusiness,
  selectBusiness
} from '../helpers/helpers.js'

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

Then('the page heading should be {string}', async function (heading) {
  await expect(
    this.page.getByRole('heading', { level: 1, name: heading, exact: true })
  ).toBeVisible()
})

Then('the page should show {string}', async function (text) {
  await expect(this.page.locator('#main-content')).toContainText(fromEnv(text))
})

// Matches the back link or a link in the main content by its visible text
Then('the {string} link should point to {string}', async function (name, href) {
  const link = this.page
    .locator('a')
    .filter({ hasText: new RegExp(`^\\s*${escapeRegExp(name)}`) })
    .first()
  await expect(link).toHaveAttribute('href', href)
})

Then('the page should have a {string} button', async function (name) {
  await expect(
    this.page.locator('#main-content').getByRole('button', { name })
  ).toBeVisible()
})

Then('the page should not have a {string} link', async function (name) {
  await expect(this.page.getByRole('link', { name, exact: true })).toHaveCount(
    0
  )
})

Given(
  'I sign in as test user {string} and choose the business with SBI {string}',
  async function (key, sbi) {
    await loginAsNamedUserWithBusiness(this.page, key, fromEnv(sbi))
    await this.page.waitForURL(/\/home$/, { timeout: 30000 })
  }
)

When('I choose the business with SBI {string}', async function (sbi) {
  await selectBusiness(this.page, fromEnv(sbi))
  await this.page.waitForURL(/\/home$/, { timeout: 30000 })
})

Then('the page should have the field labels:', async function (dataTable) {
  for (const { Label } of dataTable.hashes()) {
    await expect(
      this.page.locator('#main-content label', { hasText: Label }).first()
    ).toBeVisible()
  }
})
