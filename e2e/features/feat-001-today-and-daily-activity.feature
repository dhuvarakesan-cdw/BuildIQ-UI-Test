Feature: FEAT-001 Today and Daily Activity

  @FEAT-001 @FAC-001
  Scenario: Today shows goal progress, a mixed-source streak, and links to workout details and Progress
    Given today is June 16, 2031
    And June 11 has sample exercise, but June 12 has activity without exercise
    And exercise was recorded on June 13, 14, 15, and 16 through sample activity, a guided workout, a logged walk, and sample activity, respectively
    And my daily goals are 336 kcal for Move, 36 minutes for Exercise, and 8 hours for Stand
    When I open Today
    Then the Move ring shows 168 of 336 kcal, the Exercise ring shows 18 of 36 minutes, and the Stand ring shows 4 of 8 hours
    And Today shows a 4-day exercise streak
    When I inspect June 13 in Weekly activity
    Then I can read June 13, 2031 and 113 kcal of active calories
    When I choose "View workout" on the suggested Desk reset workout
    Then "Workout Details" shows Desk reset and its exercises in order: Wrist circles, Seated rotations, and Supported heel raises
    When I close the workout details and choose "View progress"
    Then Progress opens

  @FEAT-001 @FAC-002
  Scenario: Manual logs add only the values entered and preserve sample-only metrics
    Given Today is open on July 22, 2031 with 19 exercise minutes, 2,853 steps, and 203 active kcal
    And today's sample shows 5 stand hours, a heart rate of 67 bpm, and 6.8 hours of sleep
    When I save a 14-minute Walking activity with Steps and Active calories left blank
    Then Exercise rises to 33 minutes, Steps stays at 2,853, and Move and Active calories stay at 203 kcal
    And Weekly activity still shows 203 active kcal for July 22
    When I save a 17-minute Running activity with 914 steps and 76 active kcal
    Then Exercise rises to 50 minutes, Steps rises to 3,767, and Move and Active calories rise to 279 kcal
    And Stand stays at 5 hours, Heart rate stays at 67 bpm, and Sleep stays at 6.8 hours
    And Weekly activity shows 279 active kcal for July 22 and still shows 121 active kcal for July 21
    When I open Progress
    Then activity history for July 22 reflects both logs, with 50 exercise minutes, 3,767 steps, and 279 active kcal

  @FEAT-001 @FAC-003
  Scenario: Invalid activity and goal edits identify the fields to correct and do not save
    Given Today is open on August 19, 2031 with 147 active kcal, 16 exercise minutes, 3 stand hours, and 1,731 steps
    And my daily goals are 294 kcal for Move, 32 minutes for Exercise, and 9 hours for Stand
    When I open "Log activity", leave Activity type and Duration blank, and enter negative 8 Steps and negative 6 Active calories
    And I choose "Save activity"
    Then "Log Activity" stays open and identifies Activity type, Duration, Steps, and Active calories as fields to correct
    When I choose "Cancel"
    Then Today's totals and daily goals are unchanged, and Weekly activity still shows 147 active kcal for August 19
    When I open "Edit daily goals", clear Move, enter 0 for Exercise and negative 2 for Stand, and choose "Save goals"
    Then "Edit Daily Goals" stays open and identifies Move, Exercise, and Stand as fields to correct
    When I choose "Cancel"
    Then Today's totals and daily goals are still unchanged

  @FEAT-001 @FAC-004
  Scenario: Saved goals change ring progress without changing activity and survive reopening
    Given Today is open on September 8, 2031 and browser storage is available
    And my rings show 216 of 432 kcal for Move, 27 of 54 minutes for Exercise, and 6 of 12 hours for Stand
    And none of the three goals are met
    When I open "Edit daily goals", set Move to 216 kcal, Exercise to 24 minutes, and Stand to 9 hours, and choose "Save goals"
    Then the rings show 216 of 216 kcal for Move, 27 of 24 minutes for Exercise, and 6 of 9 hours for Stand
    And two of the three goals are met, with no change to the recorded activity
    When I reopen Today in the same browser on September 8
    Then the changed goals, the same activity totals, and two goals met are still shown

  @FEAT-001 @FAC-005
  Scenario: Logging after the local day changes adds to the new date without moving earlier activity
    Given Today is open on September 30, 2031 with sample activity and a previously logged Cycling activity for that date
    And Daily metrics shows September 30 with 2,974 steps and 191 active kcal
    And Weekly activity shows 89 active kcal for September 29 and 191 active kcal for September 30
    When I reopen Today in the same browser on October 1, 2031
    Then Daily metrics shows October 1 with no recorded steps or active calories, and Exercise shows 0 minutes
    When I open "Log activity"
    Then the dialog says the activity will be recorded for October 1, 2031
    When I save a 23-minute Walking activity with 1,117 steps and 63 active kcal
    Then October 1 shows 23 exercise minutes, 1,117 steps, and 63 active kcal
    And Weekly activity shows 63 active kcal for October 1, with September 29 still at 89 and September 30 still at 191 active kcal
