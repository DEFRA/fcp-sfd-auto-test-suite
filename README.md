# fcp-sfd-auto-test-suite

Automated end-to-end test suite for the FCP SFD (Single Front Door) service, built with Playwright and Cucumber. Tests run against the deployed environment and cover the business and personal details journeys.

- [Local Development](#local-development)
  - [Requirements](#requirements)
    - [Node.js](#nodejs)
  - [Setup](#setup)
  - [Test Users and Environment Variables](#test-users-and-environment-variables)
  - [Running tests](#running-tests)
  - [Viewing reports](#viewing-reports)
- [Production](#production)
- [BrowserStack](#browserstack)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Local Development

### Requirements

#### Node.js

This project requires Node.js 22 (22.24.0 or later), 24, or 26 and above (see package.json "engines"). Cucumber 13 does not support Node 23 or 25. Use nvm to manage versions.

To install dependencies and use the correct Node version:

```bash
# install Node via nvm (if needed) and switch to the repo version
nvm install 22.24.0
nvm use 22.24.0

# install dependencies
npm ci
```

A `.nvmrc` file is included at the repository root to make `nvm use` select the correct version automatically.

### Setup

Install dependencies:

```bash
npm install
```

### Test Users and Environment Variables

The suite runs at `parallel: 4` and requires a dedicated test user per worker to prevent login session conflicts and data contention. Users are selected automatically based on `CUCUMBER_WORKER_ID` (set by Cucumber for each parallel worker, values 0-3).

Three user types are required, four of each, plus two named fix users used only by the accessibility tests (see [Fix journey users](#fix-journey-users)):

- **Standard** - full permissions, can view and amend all business and personal detail fields. Single business.
- **Amend** - amend permission level, can amend a subset of business fields. Must have multiple businesses associated.
- **View** - view only permission, cannot amend any fields. Must have multiple businesses associated.

Amend and view users must have **multiple businesses** associated with their CRN. Single-business users skip the business selection page after login, which causes the SBI-based selection step to time out.

The following environment variables must be set locally (e.g. in `~/.zshrc` or a `.env` file) and as CDP platform config for each environment.

**Standard users** (single business, full permissions)

| Worker | Variables                |
| ------ | ------------------------ |
| 1      | `USER_STANDARD_1_CRN`    |
| 2      | `USER_STANDARD_2_CRN`    |
| 3      | `USER_STANDARD_3_CRN`    |
| 4      | `USER_STANDARD_4_CRN`    |
| All    | `USER_STANDARD_PASSWORD` |

**Amend users** (multi-business, amend permission)

| Worker | Variables                              |
| ------ | -------------------------------------- |
| 1      | `USER_AMEND_1_CRN`, `USER_AMEND_1_SBI` |
| 2      | `USER_AMEND_2_CRN`, `USER_AMEND_2_SBI` |
| 3      | `USER_AMEND_3_CRN`, `USER_AMEND_3_SBI` |
| 4      | `USER_AMEND_4_CRN`, `USER_AMEND_4_SBI` |
| All    | `USER_AMEND_PASSWORD`                  |

**View users** (multi-business, view permission)

| Worker | Variables                            |
| ------ | ------------------------------------ |
| 1      | `USER_VIEW_1_CRN`, `USER_VIEW_1_SBI` |
| 2      | `USER_VIEW_2_CRN`, `USER_VIEW_2_SBI` |
| 3      | `USER_VIEW_3_CRN`, `USER_VIEW_3_SBI` |
| 4      | `USER_VIEW_4_CRN`, `USER_VIEW_4_SBI` |
| All    | `USER_VIEW_PASSWORD`                 |

**Fix users** (accessibility tests only, one each, not tied to a worker)

| User             | Variables                                                 |
| ---------------- | --------------------------------------------------------- |
| `PERSONAL_FIX_1` | `USER_PERSONAL_FIX_1_CRN` (uses `USER_STANDARD_PASSWORD`) |
| `BUSINESS_FIX_1` | `USER_BUSINESS_FIX_1_CRN` (uses `USER_STANDARD_PASSWORD`) |

**Multi-business user** (home page tests, not tied to a worker)

| User      | Variables                                                                                                                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MULTI_1` | `USER_MULTI_1_CRN` (uses `USER_STANDARD_PASSWORD`), plus `USER_MULTI_1_VIEW_SBI`, `USER_MULTI_1_FULL_SBI` and `USER_MULTI_1_OTHER_SBI` (one business each with view and full permission, and a second full permission business to switch to) |

The home page scenarios also sign in as `AMEND_2..4` and `VIEW_1..4` by name, using `USER_AMEND_n_CRN` / `USER_AMEND_n_SBI` / `USER_AMEND_PASSWORD` and `USER_VIEW_n_CRN` / `USER_VIEW_n_SBI` / `USER_VIEW_PASSWORD`. Feature files refer to SBIs as `${VARIABLE_NAME}`, so real SBIs are never committed.

**Environment**

| Variable      | Description                                       |
| ------------- | ------------------------------------------------- |
| `ENVIRONMENT` | Target environment, defaults to `test` if not set |

Test user permission levels are managed via CHS.

#### How worker isolation works

`CUCUMBER_WORKER_ID` is set automatically by Cucumber-JS for each parallel worker. The login helpers in `tests/helpers/helpers.js` read this value and index directly into an array of four users per type, so worker N always uses its own dedicated user. When running serially or as a single test (no worker ID set), it falls back to worker 0.

Chromium is launched once per worker. Each scenario gets a new browser context and page, which keeps cookies and session state isolated while avoiding a browser launch for every scenario.

### Running tests

Run the full suite (parallel, 4 workers):

```bash
npm run test
```

Run a single tagged scenario (useful for debugging):

```bash
npm run test -- --tags "@test36"
```

Run a single feature file:

```bash
npm run clean && npx cucumber-js features/businessDetailsPermissions.feature
```

### Accessibility tests

[axe-core](https://github.com/dequelabs/axe-core) scans run inside the existing journeys through `@axe-core/playwright`. They check WCAG 2.2 A and AA plus axe's `best-practice` rules.

Run only the accessibility scenarios:

```bash
npm run test:a11y
```

The scenarios in `features/accessibility.feature` cover the personal and business details journeys, including a validation error state. Scenarios for the normal change pages sign in with `I sign in as a standard user and open the "PersonalDetails" page`, which uses the same worker-based user as the rest of the suite (`USER_STANDARD_1..4_CRN`), so no two workers share a login.

The scenarios are tagged `@accessibility`, so `npm test` (which the CDP entrypoint runs) leaves them out until the known frontend defects are fixed or agreed as known issues.

#### Fix journey users

The fix journeys only work for users whose data fails validation, so these scenarios (tagged `@fix-user`) sign in as named users outside the worker rotation and the repair script. Both use `USER_STANDARD_PASSWORD`.

| User             | Variable                  | Data that fails validation | Pages                                 |
| ---------------- | ------------------------- | -------------------------- | ------------------------------------- |
| `PERSONAL_FIX_1` | `USER_PERSONAL_FIX_1_CRN` | Personal details           | `/personal-fix`, `/personal-fix-list` |
| `BUSINESS_FIX_1` | `USER_BUSINESS_FIX_1_CRN` | Business details           | `/business-fix`, `/business-fix-list` |

Don't point `PERSONAL_FIX_1` at one of `STANDARD_1..4`. Those need to stay valid for the main suite.

Several workers would end up signing in as the same fix user, so `npm run test:a11y` runs the normal scenarios in parallel first, then the `@fix-user` scenarios on one worker. If a fix user's data gets repaired, the scenarios fail with a message saying so instead of scanning the wrong page.

To look for users in a given data state, run `npm run find:test-users -- <crn-file> --limit 50`. It only reads: one sign-in per CRN, and it stops after 3 failed sign-ins in a row. It needs `USER_STANDARD_PASSWORD`, it's for test CRNs only, and it refuses to run against `prod`.

The fix scenarios don't save anything. The one exception is the address error scenario, which posts a postcode lookup and an empty address selection. Neither changes the record, because the address is only saved at the final check page.

Any new `USER_*_FIX_*_CRN` variable also has to be added to the CDP platform config before these scenarios can run there.

#### Running the helper unit tests

```bash
npm run test:unit
```

These check the known-issues validation and run the axe and keyboard helpers against small local pages in headless Chromium, so they don't need the Test environment or any user. They aren't part of the PR checks.

#### Adding a scan

To scan a page in any scenario, add this step after navigating to it:

```gherkin
Then the page should have no accessibility violations
```

Each scan attaches a JSON report to the Allure report. It lists the violations (rule, impact, selectors and help link), known issues and incomplete checks. A scenario fails if any violation is not a known issue.

#### Narrow screen and keyboard checks

`features/accessibilityResponsiveKeyboard.feature` (tagged `@accessibility @responsive-keyboard`) adds two more checks:

- `Then the page should have no accessibility violations on narrow screens` checks the page doesn't scroll horizontally at 320x568 and 568x320 (WCAG 1.4.10 Reflow), and runs axe once at 320x568. The landscape size is only checked for overflow.
- `Then the page should be fully operable with the keyboard` tabs through the page and checks that the skip link is the first stop after the cookie banner and works, focus is never trapped, every visible control is reachable and every focused control looks different from when it isn't focused. If the walk hits the 200 stop limit or focus jumps back to an earlier element, the check says so rather than guessing.

#### Known issues

Accepted violations are listed in `tests/helpers/accessibility-known-issues.js`. Each entry needs a `justification` and a Jira `ticket`, and can be limited to certain pages with `pathPattern`. The file is checked when it loads, so a bad entry fails straight away. Known issues still appear in the Allure report but do not fail the scenario.

Automated checks find only some accessibility problems. They do not replace manual testing with assistive technology: screen readers, speech recognition, 400% zoom and judging whether link text and error messages make sense still need a person.

### Repairing test user data

When the personal details interrupter is enabled, a test user whose personal details fail validation is sent to the `/personal-fix` journey instead of the individual change pages. Every personal details scenario on that user's worker then times out waiting for a form field, for example:

```
locator.clear: Timeout 30000ms exceeded.
  - waiting for locator('//input[@id="first"]')
```

Because scenarios are spread across four workers, the failures look random. Only the scenarios that ran on the affected worker fail.

`bin/fix-test-users.js` logs in as each configured test user and checks where the "Full name" link on `/personal-details` points. If it points to `/personal-fix`, the script completes the fix journey, filling only the fields the form shows with fixed valid values, and checks the link again.

Check which users are affected without changing anything:

```bash
set -a && source .env && set +a
npm run fix:test-users -- --dry-run
```

Repair all affected users:

```bash
npm run fix:test-users
```

Limit the run to named users:

```bash
npm run fix:test-users -- STANDARD_2 VIEW_4
```

Each user is reported as `OK`, `NEEDS FIX`, `FIXED`, `FAILED` or `ERROR`. The script exits with a non-zero code if any user is not valid at the end. Users whose credentials are not set are skipped.

The script overwrites the affected users' personal details in the shared environment. Check with the team before running it, in case a user's data has been made invalid on purpose to test the interrupter.

### Viewing reports

The suite uses Allure for reporting. Generate and open a report from the results of the last run:

```bash
npm run report
npx allure open allure-report
```

`npm run report:publish` generates the report and publishes it to S3 (used on CDP - locally the S3 step is skipped with a warning if `RESULTS_OUTPUT_S3_PATH` is not set).

A failed scenario gets a full-page screenshot and the page URL attached in the report.

If `allure-categories.json` exists, `npm run report` copies it into `allure-results/categories.json` so failures are grouped into categories.

#### Report history

Each CDP run starts in a fresh container, so Allure would normally only know about the current run. To keep trends between runs:

1. `bin/restore-allure-history.sh` copies the newest saved history into `allure-results/history` before the report is built.
2. After the report is uploaded, `bin/publish-tests.sh` saves the new history back to S3.

History is kept per profile (`default` if `PROFILE` is not set) in S3, next to the run folders. The results root is `RESULTS_OUTPUT_S3_PATH` without its last folder. On CDP that is `s3://cdp-<env>-test-results/fcp-sfd-auto-test-suite`.

- `<results root>/_allure-history/<profile>/runs/<run id>/` holds the history saved by one run.
- `<results root>/_allure-history/<profile>/latest` is a small file with the run id of the newest complete history.

A run uploads its own history folder first and only then updates `latest`, so a failed or partial upload never replaces the good history.

If the restore fails (for example a network error), that run's report has no trend. The save step reads `latest` again and builds on it, so the history is not lost.

If two runs of the same profile overlap, the second to finish sees that `latest` has changed, rebuilds its history on top of the other run's and then saves it, so both runs stay in the trend.

What it adds to the report:

- **Trend** (Overview page): pass/fail counts, duration, categories and retries over recent runs.
- **Flaky**: a failing test that has both passed and failed in earlier runs gets a flaky marker (a bomb icon). Filter on it in the Suites or Behaviors view.
- **Retries**: a test's Retries tab shows earlier attempts in the same run (Cucumber `--retry`), and its History tab shows its results in earlier runs.
- **Categories**: failures grouped by the rules in `allure-categories.json`, with a trend across runs.

The suite can't delete from S3, so each run leaves its small history folder (a few files) behind. To reset the history, for example after renaming lots of scenarios, ask the CDP team to delete `_allure-history/<profile>/latest`. The suite's role has no delete permission. The next run then starts a new history.

A history problem never fails the run. A missing history (normal on the first run) or a failed download or upload only prints a warning.

Dates in the report are shown in UK format (17/12/2026). Allure's `--lang` option has no UK English, so `npm run report` sets `lang="en-GB"` on the report page after generating it. If you pick a language from the report's Language menu, the browser remembers that choice instead.

### User journey tests (FLS2-553)

These close the frontend coverage gaps (FLS2-553). Run them with `--tags '@userJourneys or @fixJourneys or @homePage'`.

- `features/userJourneys.feature` (`@userJourneys`): footer pages and browser back, mistyped URLs, protected pages while signed out, the signed out page, sign out from error pages, the "contact RPA" pages and the charity and company registration redirects.
- `features/fixJourneys.feature` (`@fixJourneys`): read only checks of the business-fix and personal-fix pages and lists, with exact text. Nothing is submitted.
- `features/homePage.feature` (`@homePage`): home page wording for view, amend and full permission users, and choosing another business. Uses `MULTI_1`, `AMEND_2..4` and `VIEW_1..4`.

Scenarios tagged `@knownIssue` document real frontend defects and are left out of `npm test`. Run them with `npx cucumber-js --tags '@knownIssue'`.

## Production

Tests are run from the CDP Portal under the Test Suites section. Before changes can run, a new Docker image must be built. This happens automatically when a pull request is merged into `main`. You can check build progress under the Actions section of this repository — builds typically take 1-2 minutes.

The results of the test run are made available in the portal.

### Requirements of CDP Environment Tests

1. The service builds as a Docker container using `.github/workflows/publish.yml`. The workflow tags the Docker images so the CDP Portal can identify how the container should be run, and ensures it is published to the correct Docker repository.

2. The Dockerfile's entrypoint script should return exit code 0 if the suite passes, or a non-zero code if it fails.

3. Test reports are published to S3 using `./bin/publish-tests.sh`.

The environment the suite runs against is controlled by the `ENVIRONMENT` variable, which the base URL is derived from (`https://fcp-sfd-frontend.${ENVIRONMENT}.cdp-int.defra.cloud`). Defaults to `test`.

## BrowserStack

BrowserStack runs the `@browserstack` tests on real browsers. They are Playwright Test specs in [`tests/playwright`](./tests/playwright), run through the `browserstack-node-sdk` once per platform in [`browserstack.yml`](./browserstack.yml). The browser matrix follows the [GOV.UK browsers to test in](https://www.gov.uk/service-manual/technology/designing-for-different-browsers-and-devices) list. The default run and the accessibility run stay on Cucumber.

| Platform      | Browsers                         |
| ------------- | -------------------------------- |
| Windows 11    | Chrome, Edge, Firefox            |
| macOS Sequoia | Safari (WebKit), Chrome, Firefox |

Real mobile devices (iPhone 17, iPhone 15 and Galaxy S25) are in [`browserstack.mobile.yml`](./browserstack.mobile.yml). On real devices the fixtures in `tests/playwright/fixtures.js` use one shared browser context for the session, wait for elements before acting, and accept an already signed-in session, because the BrowserStack device bridge is more limited than a desktop browser (FLS2-544). Scripts:

| Script                             | Runs                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `npm run test:browserstack`        | Desktop browsers only                                  |
| `npm run test:browserstack:mobile` | Real devices only                                      |
| `npm run test:browserstack:all`    | Desktop, then devices (the CDP `browserstack` profile) |

`test:browserstack:all` runs the devices even if desktop fails and exits non-zero if either fails. Both runs go into one Allure report.

Playwright can't drive every GOV.UK browser on BrowserStack:

- Safari is BrowserStack's Playwright WebKit build, not the Safari app.
- Chrome and Edge on iOS use the same WebKit engine as Safari, so the iOS runs cover them.
- Firefox on Android isn't supported by Playwright on BrowserStack.
- Samsung Internet isn't supported. Chrome on the Samsung device is the closest cover.

BrowserStack only supports Android for some Playwright versions (currently 1.59 and 1.62). Dependabot is told to ignore `playwright` and `@playwright/test` 1.63 and above in `.github/dependabot.yml`. Check [BrowserStack's supported versions](https://www.browserstack.com/docs/automate/playwright/browsers-and-os) before lifting that.

### Credentials

Use the Defra BrowserStack service account, not a personal login. Set the credentials as environment variables:

| Variable                  | Description             |
| ------------------------- | ----------------------- |
| `BROWSERSTACK_USERNAME`   | BrowserStack username   |
| `BROWSERSTACK_ACCESS_KEY` | BrowserStack access key |

Locally, export them or put them in `.env` (git-ignored). `npm run test:browserstack` loads `.env` if it exists. On CDP, add them as secrets for the test suite in the CDP Portal. Never commit them.

### Running on BrowserStack

```bash
npm run test:browserstack
```

Narrow a run with extra arguments, for example `npm run test:browserstack -- --grep "Business type"`. Results are on the [BrowserStack Automate dashboard](https://automate.browserstack.com) under the `FCP SFD Auto Test Suite` project. The old Cucumber runner is still there as `npm run test:browserstack:cucumber`.

Local runs can't reach BrowserStack from the Defra network, because Zscaler blocks `hub.browserstack.com/next_hubs`. The SDK then falls back to local Chromium and the run looks like it passed. Always confirm a run by checking that its sessions are in Automate. The reliable way to run it is on CDP.

To run it from the CDP Portal, press `Yes` under `Profile`, enter `browserstack` and press `Start`. Any other profile, or none, runs the normal `npm test`. On CDP the run sets `CDP_PROXY=true`, which routes BrowserStack traffic through the platform proxy (`localhost:3128`). BrowserStack is reachable from non-production environments only.

The Docker image includes the `BrowserStackLocal` tunnel binary so the SDK doesn't download it at runtime.

### Feature toggles and failure logs

The frontend can switch off a field on purpose, for example during a DAL incident. It then hides the change link and shows "You cannot update your ... right now". An update test skips only when that banner names its own field. If the link is missing for any other reason, the test fails.

A skip like that is logged as `event.action: "toggle-skipped"` and counted in the run summary, with a reminder to switch the toggle back on in `cdp-app-config` unless an incident is open. In Test, `UPDATE_BUSINESS_DETAILS_NAME` and `UPDATE_BUSINESS_DETAILS_ADDRESS` are currently off (FLS2-486).

Each failed attempt is logged as one JSON line (`event.action: "test-failed"`) with the stack trace, platform, BrowserStack session and a `labels.triage` category (`network`, `browserstack-session`, `device-limit`, `assertion`, `locator`, `unknown`) so it can be filtered in OpenSearch.

## Pre-commit hook

A [Husky](https://typicode.github.io/husky/) pre-commit hook runs [`sfd-id-check`](https://github.com/DEFRA/fcp-sfd-core/tree/main/scripts/check-synthetic-ids), which blocks commits that add real-looking CRNs or SBIs. Pull requests run the same check.

Enable the hook once per clone:

```bash
npm install
npm run setup:husky
```

Use synthetic identifiers only: CRNs from `9000000000` to `9999999999` and SBIs from `800000000` to `899999999`. If a flagged number isn't a CRN or SBI, such as a timestamp, add `sfd-id-check: allow` in a comment on the same line, or list it in `.sfd-id-check-allow`. See the [`sfd-id-check` README](https://github.com/DEFRA/fcp-sfd-core/tree/main/scripts/check-synthetic-ids) for details.

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government licence v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable information providers in the public sector to license the use and re-use of their information under a common open licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
