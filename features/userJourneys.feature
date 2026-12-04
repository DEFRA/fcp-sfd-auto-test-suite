Feature: User journeys across the service, footer links and error recovery

  Journeys a real user takes that the change and view features do not cover.
  Signed out journeys need no test user. Signed in journeys use the standard test user.

  @userJourneys
  Scenario Outline: A signed out user reads the footer pages and returns to where they started
    Given I navigate to the SFD application home page
    When I click the "<FooterLink>" footer link
    Then the page URL should end with "<Path>"
    And the page heading should be "<Heading>"
    And the page title should be "<Title>"
    When I go back in the browser
    Then the page URL should not end with "<Path>"

    Examples:
      | FooterLink              | Path                     | Heading                                | Title                                                    |
      | Contact us              | /contact-help            | Contact Rural Payments Agency for help | Contact us for help - Farm and Land Service - GOV.UK   |
      | Cookies                 | /cookies                 | Cookies                              | Cookies - Farm and Land Service - GOV.UK               |
      | Accessibility statement | /accessibility-statement | Accessibility statement              | Accessibility statement - Farm and Land Service - GOV.UK |

  @userJourneys
  Scenario: A user who mistypes a URL can still reach the contact details
    When I request "/this-page-does-not-exist"
    Then the response status should be 404
    And the page heading should be "Page not found"
    And the page title should be "Farm and Land Service - GOV.UK"
    When I click the "Contact us" footer link
    Then the page URL should end with "/contact-help"
    And the page heading should be "Contact Rural Payments Agency for help"
    And the page should show the Rural Payments Agency phone number and email

  @userJourneys @fls2-554 @knownIssue
  Scenario: A user on the page not found page can follow the contact link
    When I request "/this-page-does-not-exist"
    And I follow the "contact Rural Payments Agency" link in the main content
    Then the page URL should end with "/contact-help"

  @userJourneys
  Scenario Outline: A signed out user opening a protected page is sent to sign in, lands on home and can reach the page
    When I request "<Path>"
    Then the page URL should not end with "<Path>"
    And the sign in form should be shown
    When I sign in as the standard user from the sign in page
    Then the page URL should end with "/home"
    And the page title should be "Your business - Farm and Land Service - GOV.UK"
    When I request "<Path>"
    Then the page URL should end with "<Path>"
    And the page heading should be "<Heading>"
    And the page title should be "<Heading> - Farm and Land Service - GOV.UK"

    Examples:
      | Path              | Heading                                |
      | /business-details | View and update your business details |
      | /personal-details | View and update your personal details |

  @userJourneys
  Scenario: A signed out user sees the signed out page and can sign back in
    When I request "/signed-out"
    Then the page heading should be "You have signed out"
    And the page title should be "You have signed out - Farm and Land Service - GOV.UK"
    When I follow the "sign back in" link in the main content
    Then the page URL should not end with "/signed-out"
    And the sign in form should be shown

  @userJourneys
  Scenario: A signed in user works through the home page to details and back
    Given I sign in as the standard user
    When I note the business shown on the home page
    And I follow the "View and update your business details" link in the main content
    Then the page URL should end with "/business-details"
    And the page heading should be "View and update your business details"
    And the "Back" link should point to "/home"
    When I use the back link
    Then the page URL should end with "/home"
    And the home page should show the same business
    When I follow the "View and update your personal details" link in the main content
    Then the page URL should end with "/personal-details"
    And the page heading should be "View and update your personal details"
    And the "Back" link should point to "/home"
    When I use the back link
    Then the page URL should end with "/home"
    And the home page should show the same business

  @userJourneys
  Scenario: A signed in user reads the footer pages and returns to their account
    Given I sign in as the standard user
    When I note the business shown on the home page
    And I click the "Contact us" footer link
    Then the page URL should end with "/contact-help"
    And the page heading should be "Contact Rural Payments Agency for help"
    When I go back in the browser
    Then the page URL should end with "/home"
    And the home page should show the same business
    When I click the "Accessibility statement" footer link
    Then the page URL should end with "/accessibility-statement"
    And the page heading should be "Accessibility statement"
    When I go back in the browser
    Then the page URL should end with "/home"
    And the home page should show the same business

  @userJourneys
  Scenario Outline: A signed in user who hits a missing page can still sign out
    Given I sign in as the standard user
    When I request "<Path>"
    Then the page heading should be "Page not found"
    When I follow the "Sign out" link
    Then the page URL should end with "/signed-out"
    And the page heading should be "You have signed out"
    When I request "/business-details"
    Then the page URL should not end with "/business-details"
    And the sign in form should be shown

    Examples:
      | Path                      |
      | /this-page-does-not-exist |
      | /page-not-found           |

  @userJourneys
  Scenario Outline: Business details pages that cannot be changed online point the user to the RPA and return to business details
    Given I sign in as the standard user
    When I request "<Path>"
    Then the page heading should be "<Heading>"
    And the page title should be "<Heading> - Farm and Land Service - GOV.UK"
    And the "Back" link should point to "/business-details"
    And the page should show the Rural Payments Agency phone number and email
    When I follow the "Return to business details" link in the main content
    Then the page URL should end with "/business-details"
    And the page heading should be "View and update your business details"

    Examples:
      | Path                          | Heading                     |
      | /business-legal-status-change | Change your legal status    |
      | /business-type-change         | Change your business type   |

  @userJourneys
  Scenario Outline: A signed in user cannot open a registration page that does not apply to their business
    Given I sign in as the standard user
    When I request "<Path>"
    Then the page URL should end with "/business-details"
    And the page heading should be "View and update your business details"

    Examples:
      | Path                                         |
      | /business-charity-registration-number-change |
      | /business-company-registration-number-change |
