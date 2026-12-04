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

Then('the page title should be {string}', async function (title) {
  await expect(this.page).toHaveTitle(title)
})

Then('the response status should be {int}', async function (status) {
  expect(this.response.status()).toBe(status)
})

Then('the page URL should end with {string}', async function (path) {
  await expect(this.page).toHaveURL(new RegExp(`${escapeRegExp(path)}$`), {
    timeout: 20000
  })
})

Then('the page URL should not end with {string}', async function (path) {
  await this.page.waitForLoadState('domcontentloaded')
  expect(new URL(this.page.url()).pathname.endsWith(path)).toBe(false)
})

Then('the sign in form should be shown', async function () {
  await expect(this.page.locator('#crn')).toBeVisible()
  await expect(this.page.locator('#password')).toBeVisible()
})

Given(
  'I sign in as test user {string} and choose the business with SBI {string}',
  async function (key, sbi) {
    this.chosenBusiness = await loginAsNamedUserWithBusiness(
      this.page,
      key,
      fromEnv(sbi)
    )
    await this.page.waitForURL(/\/home$/, { timeout: 30000 })
  }
)

When('I choose the business with SBI {string}', async function (sbi) {
  this.chosenBusiness = await selectBusiness(this.page, fromEnv(sbi))
  await this.page.waitForURL(/\/home$/, { timeout: 30000 })
})

// The business name and SBI are data, so compare them with what the user picked, not with fixed values
const readHomeBusiness = async (page) => ({
  name: (await page.locator('h1').innerText()).trim(),
  sbi: (
    await page.getByText(/Single business identifier \(SBI\): \d+/).innerText()
  ).match(/\d+/)[0]
})

Then('the home page should show the business I chose', async function () {
  const { name, sbi } = await readHomeBusiness(this.page)
  expect(name).not.toBe('')
  expect(this.chosenBusiness).toContain(name)
  expect(this.chosenBusiness).toContain(`SBI ${sbi}`)
})

When('I note the business shown on the home page', async function () {
  this.homeBusiness = await readHomeBusiness(this.page)
  expect(this.homeBusiness.name).not.toBe('')
})

Then('the home page should show the same business', async function () {
  expect(await readHomeBusiness(this.page)).toEqual(this.homeBusiness)
})

Then('the page should have the field labels:', async function (dataTable) {
  for (const { Label } of dataTable.hashes()) {
    await expect(
      this.page.locator('#main-content label', { hasText: Label }).first()
    ).toBeVisible()
  }
})
