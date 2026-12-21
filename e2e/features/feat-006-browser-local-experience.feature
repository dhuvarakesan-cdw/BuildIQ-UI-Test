Feature: FEAT-006 Browser-Local Experience

  @FEAT-006 @FAC-001
  Scenario: First-use sample history keeps its original dates after a local day change
    Given this browser has never opened Pulse and its storage is available
    And the browser is on the first local day of a new installation
    When I open Pulse for the first time
    Then the newest sample activity is dated on that local day
    When I switch to the dark theme, change my daily goals, and log a thirteen-minute walk
    And I close Pulse and reopen it in the same browser on the next local day
    Then the sample history has the same dates and activity as before
    And no sample activity is added for the new day
    And my dark theme, changed goals, and logged walk are restored

  @FEAT-006 @FAC-001
  Scenario: Reopening restores saved activity and an unfinished workout
    Given this browser has saved sample history, a logged walk, custom goals, and the dark theme
    And it has saved an unfinished workout paused at the second exercise
    When I reopen Pulse on the next local day
    Then the sample history, logged walk, custom goals, and dark theme are restored
    And the workout is paused at the same exercise with the same remaining and active time

  @FEAT-006 @FAC-002
  Scenario: Blocked storage keeps the theme change on the current page
    Given the browser blocks Pulse from accessing site storage
    When I open Pulse and switch to the dark theme
    Then Pulse uses the dark theme and warns that changes are only kept on this page
    When I open Workouts from Activity navigation
    Then Workouts opens in the dark theme and the storage warning remains visible

  @FEAT-006 @FAC-002
  Scenario: Full storage keeps a theme change on the current page without replacing the saved choice
    Given this browser has a saved light theme but its site storage cannot accept another save
    When I open Pulse and switch to the dark theme
    Then Pulse uses the dark theme and warns that changes may not survive a reload
    When I open Workouts from Activity navigation
    Then Workouts opens in the dark theme and the save warning remains visible
    When I reload Pulse
    Then the previously saved light theme is restored

  @FEAT-006 @FAC-003
  Scenario: An unsupported saved version remains untouched in temporary mode
    Given this browser contains Pulse data saved in an unsupported version
    When I open Pulse
    Then Pulse explains that the saved data could not be read and changes are temporary
    When I switch to the dark theme
    Then Pulse uses the dark theme on the current page and leaves the original saved data untouched
    When I close and reopen Pulse in the same browser without clearing site data
    Then Pulse shows the same recovery warning and the unsupported saved data is still untouched

  @FEAT-006 @FAC-003
  Scenario: Unreadable saved data remains untouched in temporary mode
    Given this browser contains unreadable Pulse data
    When I open Pulse
    Then Pulse explains that the saved data could not be read and changes are temporary
    When I switch to the dark theme
    Then Pulse uses the dark theme on the current page and leaves the unreadable data untouched
    When I close and reopen Pulse in the same browser without clearing site data
    Then Pulse shows the same recovery warning and the unreadable data is still untouched

  @FEAT-006 @FAC-004
  Scenario: Changing the theme preserves the current screen, workout filters, and existing activity
    Given this browser has a saved walk and the dark theme
    And I am viewing Workouts filtered to Cardio and Beginner
    When I switch to the light theme
    Then the Activity shell and Workouts use the light theme
    And Workouts remains selected at the same browser address with both filters and the same results
    When I open Today from Activity navigation
    Then Today uses the light theme and the saved walk is unchanged
    When I reload Pulse
    Then Today still uses the light theme and the saved walk is unchanged

  @FEAT-006 @FAC-004
  Scenario: Changing the theme preserves a paused workout on its current screen
    Given this browser has saved the dark theme and an unfinished workout paused at the second exercise
    And I am viewing the paused workout on Live Session
    When I switch to the light theme
    Then the Activity shell and Live Session use the light theme
    And Live Session remains selected at the same browser address
    And the workout remains paused at the same exercise with the same remaining and active time
    When I reload Pulse
    Then Live Session still uses the light theme and restores the same paused workout
