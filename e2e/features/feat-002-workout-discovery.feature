Feature: FEAT-002 Workout Discovery

  @FEAT-002 @FAC-001
  Scenario: Search narrows the combined filters and clearing restores the catalog
    Given the Workouts gallery lists "Lantern footwork", "Courtyard march", "Lantern balance", and "Lantern intervals"
    When I choose Cardio as the Workout type and Beginner as the Difficulty
    Then the gallery shows only "Lantern footwork" and "Courtyard march"
    When I enter "Lantern" in Search workouts
    Then the gallery shows only "Lantern footwork"
    When I replace the search with "Obsidian"
    Then the gallery shows "No workouts found"
    And no workout cards are shown
    When I choose "Clear filters"
    Then Search workouts is empty, Workout type is set to All, and neither difficulty is selected
    And all four workouts are shown again

  @FEAT-002 @FAC-002
  Scenario: Close keeps the gallery unchanged and Start opens the selected workout
    Given the Workouts gallery includes two Intermediate Strength workouts, "Terrace press" and "Terrace circuit"
    And I have selected Strength and Intermediate and searched for "Terrace"
    When I choose "View details" on "Terrace circuit"
    Then "Workout Details" shows "Terrace circuit" with a duration of 7 minutes and Vigorous intensity
    And its exercises are "Offset wall push" for 2 minutes 8 seconds, "Slow stair step-up" for 2 minutes 23 seconds, and "Towel row hold" for 2 minutes 29 seconds, in that order
    When I choose "Close"
    Then the details close and I remain in the Workouts gallery
    And the Strength and Intermediate filters, the "Terrace" search, and both matching cards are unchanged
    When I choose "View details" on "Terrace circuit" again
    Then "Workout Details" shows "Terrace circuit" again
    When I choose "Start"
    Then Live Session opens with "Terrace circuit" as the selected workout
