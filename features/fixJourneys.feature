Feature: Fix journeys for users with missing or incorrect details

  Read only. The scenarios open the pages and check them, and never press Continue or submit a form.
  They use real test users that have invalid data in Test (see bin/find-test-users.js).
  Open the details page first, because that creates the fix journey in the session.

  @fixJourneys
  Scenario: A business fix user is offered the business fix journey from business details
    Given I sign in as test user "BUSINESS_FIX_1" and open the "BusinessDetails" page
    Then the "Change Business address" link should point to "/business-fix?source=address"
    And the "Change Business name" link should point to "/business-fix?source=name"
    And the "Change Business telephone numbers" link should point to "/business-fix?source=phone"

  @fixJourneys
  Scenario: A business fix user reads the business fix page and the list of details to update
    Given I sign in as test user "BUSINESS_FIX_1" and open the "BusinessDetails" page
    When I open the business fix journey for "address"
    Then the page heading should be "Update your business details"
    And the page should show "Some of your details seem to be missing or incorrect."
    And the page should show "We will ask you to update your business email address as well as your business address."
    And the "Back" link should point to "/business-details"
    And the page should have a "Continue" button
    When I request "/business-fix-list"
    Then the page heading should be "Your business details to update"
    And the page should show "What is your address?"
    And the "Back" link should point to "/business-fix?source=address"
    And the page should have the field labels:
      | Label                   |
      | Address line 1          |
      | Town or city            |
      | Postal code or zip code |
      | Country                 |
      | Business email address  |

  @fixJourneys
  Scenario: A personal fix user reads the personal fix page and the list of details to update
    Given I sign in as test user "PERSONAL_FIX_1" and open the "PersonalDetails" page
    When I open the personal fix journey for "address"
    Then the page heading should be "Update your personal details"
    And the page should show "We will ask you to update these details as well as your personal address:"
    And the page should show "date of birth"
    And the page should show "personal email address"
    And the "Back" link should point to "/personal-details"
    And the page should have a "Continue" button
    When I request "/personal-fix-list"
    Then the page heading should be "Your personal details to update"
    And the page should show "Personal address"
    And the "Back" link should point to "/personal-fix?source=address"

  @fixJourneys
  Scenario Outline: A user with valid data is sent back to the details page from the fix pages
    Given I sign in as test user "STANDARD_2" and open the "<DetailsPage>" page
    When I request "<FixPath>"
    Then the page URL should end with "<DetailsPath>"
    And the page heading should be "<Heading>"

    Examples:
      | DetailsPage     | FixPath            | DetailsPath       | Heading                               |
      | BusinessDetails | /business-fix      | /business-details | View and update your business details |
      | BusinessDetails | /business-fix-list | /business-details | View and update your business details |
      | PersonalDetails | /personal-fix      | /personal-details | View and update your personal details |
      | PersonalDetails | /personal-fix-list | /personal-details | View and update your personal details |
