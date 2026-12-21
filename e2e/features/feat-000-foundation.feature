Feature: FEAT-000 Foundation

  @FEAT-000 @FAC-001
  Scenario: Browser history and theme changes preserve the selected Activity screen
    Given the Activity shell opens in the light theme with no screen in the browser address fragment
    And Today is the selected Activity screen
    When I open Workouts from Activity navigation
    Then the browser address fragment points to Workouts
    And Workouts is the selected Activity screen
    When I go back in the browser
    Then the browser address has no screen fragment
    And Today is the selected Activity screen
    When I go forward in the browser
    Then the browser address fragment points to Workouts
    And Workouts is the selected Activity screen
    When I turn on Dark theme
    Then the Activity shell uses the dark theme
    And Workouts remains selected at the same browser address
    When I turn off Dark theme
    Then the Activity shell uses the light theme
    And Workouts remains selected at the same browser address
