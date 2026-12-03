Feature: Home page for users with different permissions and several businesses

  Uses real multi business test users. Each business gives a different permission level.
  Read only. The scenarios sign in, choose a business and check the home page.
  SBIs come from environment variables, written as ${NAME}, so no real SBI is committed.

  @homePage @fls2-553
  Scenario: A view only user sees the view wording on the home page
    Given I sign in as test user "MULTI_1" and choose the business with SBI "${USER_MULTI_1_VIEW_SBI}"
    Then the page heading should be "Mr D W J Conway"
    And the page should show "Single business identifier (SBI): ${USER_MULTI_1_VIEW_SBI}"
    And the "View your Business details" link should point to "/business-details"
    And the page should not have a "View and update your business details" link
    And the "View and update your personal details" link should point to "/personal-details"
    And the "Sign out" link should point to "/auth/sign-out"

  @homePage @fls2-553
  Scenario: A full permission user sees the update wording on the home page
    Given I sign in as test user "MULTI_1" and choose the business with SBI "${USER_MULTI_1_FULL_SBI}"
    Then the page heading should be "Mr C Smith"
    And the page should show "Single business identifier (SBI): ${USER_MULTI_1_FULL_SBI}"
    And the "View and update your business details" link should point to "/business-details"
    And the page should not have a "View your Business details" link
    And the "Sign out" link should point to "/auth/sign-out"

  @homePage @fls2-553
  Scenario Outline: A user with amend permission sees the update wording on the home page
    Given I sign in as test user "<user>" and choose the business with SBI "${USER_<user>_SBI}"
    Then the "View and update your business details" link should point to "/business-details"
    And the page should not have a "View your Business details" link
    And the "View and update your personal details" link should point to "/personal-details"
    And the "Choose another business" link should point to "/auth/reselect-business"

    Examples:
      | user    |
      | AMEND_2 |
      | AMEND_3 |
      | AMEND_4 |

  @homePage @fls2-553
  Scenario Outline: A user with view permission sees the view wording on the home page
    Given I sign in as test user "<user>" and choose the business with SBI "${USER_<user>_SBI}"
    Then the "View your Business details" link should point to "/business-details"
    And the page should not have a "View and update your business details" link
    And the "Choose another business" link should point to "/auth/reselect-business"

    Examples:
      | user   |
      | VIEW_1 |
      | VIEW_2 |
      | VIEW_3 |
      | VIEW_4 |

  @homePage @fls2-553
  Scenario: A user with several businesses can choose another business from the home page
    Given I sign in as test user "MULTI_1" and choose the business with SBI "${USER_MULTI_1_FULL_SBI}"
    Then the "Choose another business" link should point to "/auth/reselect-business"
    When I follow the "Choose another business" link
    And I choose the business with SBI "${USER_MULTI_1_OTHER_SBI}"
    Then the page URL should end with "/home"
    And the page heading should be "Sasha Moore"
    And the page should show "Single business identifier (SBI): ${USER_MULTI_1_OTHER_SBI}"

  @homePage @fls2-553
  Scenario: A user with one business has no choose another business link
    Given I sign in as the standard user
    Then the page should not have a "Choose another business" link
