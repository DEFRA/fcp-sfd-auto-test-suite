Feature: User journeys across the service, footer links and error recovery

  Journeys a real user takes that the change and view features do not cover.
  Signed out journeys need no test user. Signed in journeys use the standard test user.

  @userJourneys @fls2-553
  Scenario Outline: A signed out user reads the footer pages and returns to where they started
    Given I navigate to the SFD application home page
    When I click the "<FooterLink>" footer link
    Then the page URL should end with "<Path>"
    When I go back in the browser
    Then the page URL should not end with "<Path>"

    Examples:
      | FooterLink              | Path                     |
      | Contact us              | /contact-help            |
      | Cookies                 | /cookies                 |
      | Accessibility statement | /accessibility-statement |

  @userJourneys @fls2-553
  Scenario: A user who mistypes a URL can still reach the contact details
    When I request "/this-page-does-not-exist"
    Then the response status should be 404
    When I click the "Contact us" footer link
    Then the page URL should end with "/contact-help"
    And the page should show the Rural Payments Agency phone number and email

  @userJourneys @fls2-553 @fls2-554 @knownIssue
  Scenario: A user on the page not found page can follow the contact link
    When I request "/this-page-does-not-exist"
    And I follow the "contact Rural Payments Agency" link in the main content
    Then the page URL should end with "/contact-help"

  @userJourneys @fls2-553
  Scenario Outline: A signed out user opening a protected page is sent to sign in, lands on home and can reach the page
    When I request "<Path>"
    Then the page URL should not end with "<Path>"
    When I sign in as the standard user from the sign in page
    Then the page URL should end with "/home"
    When I request "<Path>"
    Then the page URL should end with "<Path>"

    Examples:
      | Path              |
      | /business-details |
      | /personal-details |

  @userJourneys @fls2-553
  Scenario: A signed out user sees the signed out page and can sign back in
    When I request "/signed-out"
    And I follow the "sign back in" link in the main content
    Then the page URL should not end with "/signed-out"

  @userJourneys @fls2-553
  Scenario: A signed in user works through the home page to details and back
    Given I sign in as the standard user
    Then the home page should show the business name and SBI
    When I follow the "View and update your business details" link in the main content
    Then the page URL should end with "/business-details"
    When I use the back link
    Then the page URL should end with "/home"
    When I follow the "View and update your personal details" link in the main content
    Then the page URL should end with "/personal-details"
    When I use the back link
    Then the page URL should end with "/home"

  @userJourneys @fls2-553
  Scenario: A signed in user reads the footer pages and returns to their account
    Given I sign in as the standard user
    When I click the "Contact us" footer link
    Then the page URL should end with "/contact-help"
    When I go back in the browser
    Then the page URL should end with "/home"
    When I click the "Accessibility statement" footer link
    Then the page URL should end with "/accessibility-statement"
    When I go back in the browser
    Then the page URL should end with "/home"

  @userJourneys @fls2-553
  Scenario Outline: A signed in user who hits a missing page can still sign out
    Given I sign in as the standard user
    When I request "<Path>"
    And I follow the "Sign out" link
    Then the page URL should not end with "<Path>"
    When I request "/business-details"
    Then the page URL should not end with "/business-details"

    Examples:
      | Path                      |
      | /this-page-does-not-exist |
      | /page-not-found           |

  @userJourneys @fls2-553
  Scenario Outline: Business details pages that cannot be changed online point the user to the RPA and return to business details
    Given I sign in as the standard user
    When I request "<Path>"
    Then the page should show the Rural Payments Agency phone number and email
    When I follow the "Return to business details" link in the main content
    Then the page URL should end with "/business-details"

    Examples:
      | Path                          |
      | /business-legal-status-change |
      | /business-type-change         |

  @userJourneys @fls2-553
  Scenario Outline: A signed in user cannot open a registration page that does not apply to their business
    Given I sign in as the standard user
    When I request "<Path>"
    Then the page URL should end with "/business-details"

    Examples:
      | Path                                         |
      | /business-charity-registration-number-change |
      | /business-company-registration-number-change |
