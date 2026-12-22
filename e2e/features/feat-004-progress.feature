Feature: FEAT-004 Progress

  @FEAT-004 @FAC-001
  Scenario: Week and Month show the correct dates and daily values in every chart
    Given today is November 3, 2032 and I have recorded activity in and before the last 30 days
    When I open Progress
    Then "Week" is selected and each chart shows 7 dates from October 28 through November 3, inclusive
    And October 28 shows 3,138 steps, 23 min of exercise, and 172 kcal of active calories
    And November 3 shows 4,329 steps, 31 min of exercise, and 243 kcal of active calories
    And October 27 is not shown in any chart
    When I select "Month"
    Then each chart shows 30 dates from October 5 through November 3, inclusive
    And October 5 shows 1,286 steps, 11 min of exercise, and 74 kcal of active calories
    And October 27 shows 2,754 steps, 19 min of exercise, and 138 kcal of active calories
    And October 4 is not shown in any chart
    And October 28 and November 3 show the same values and units as in Week
    When I return to "Week"
    Then each chart again shows only October 28 through November 3, with the same daily values and units as before

  @FEAT-004 @FAC-002
  Scenario: A pointer and keyboard reveal the same chart detail, and selecting a calendar day reveals its exercise
    Given today is February 12, 2033 and Progress shows my recorded activity
    When I point to February 10 in "Exercise minutes"
    Then the chart detail reads "Feb 10, 2033 · 26 min"
    When I move the pointer away and use the keyboard to focus February 10 in the same chart
    Then the chart detail still reads "Feb 10, 2033 · 26 min"
    And the "Exercise calendar" shows the "Last 28 days" from January 16 through February 12, with January 15 excluded
    When I select January 16 in the "Exercise calendar"
    Then the selected day's detail reads "Jan 16, 2033 · 37 min"

  @FEAT-004 @FAC-003
  Scenario: A new activity updates daily totals and replaces only the personal best it exceeds
    Given today is August 18, 2033 and I am viewing Progress
    And today's charts show 2,461 steps, 16 min of exercise, and 157 kcal of active calories
    And the "Exercise calendar" shows 16 min for August 18
    And the highest recorded days have 7,481 steps on August 12, 39 min of exercise on August 16, and 486 kcal of active calories on July 18
    And "Personal bests" shows those three totals even though July 18 is outside both chart periods
    When I go to Today, open "Log activity", and save a 29-minute Walking activity with 913 steps and 71 active kcal
    And I return to Progress without reloading the page
    Then the charts show 3,374 steps, 45 min of exercise, and 228 kcal of active calories for August 18
    And the "Exercise calendar" shows 45 min for August 18 and still shows 39 min for August 16
    And "Most exercise" rises to 45 min, while "Most steps" stays at 7,481 steps and "Most active calories" stays at 486 kcal
