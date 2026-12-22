Feature: FEAT-003 Guided Live Session

  @FEAT-003 @FAC-001
  Scenario: Skip an exercise and reopen the saved workout paused
    Given Porch warmup lists Side bends followed by Standing reaches
    And there is no saved session or recorded exercise today
    When I choose Start from the Porch warmup details
    Then Side bends is in progress and Standing reaches is up next
    When I choose Pause partway through Side bends
    Then Side bends is paused and Resume is available
    When I choose Resume
    Then Side bends is in progress again
    When I choose Skip before Side bends finishes
    Then Standing reaches is in progress as the second exercise
    When I make some progress in Standing reaches and reopen Live Session in the same browser
    Then Standing reaches is restored paused at the saved point
    And Resume is required to continue
    When I choose Resume
    Then Standing reaches is in progress again
    When I immediately confirm ending the session
    Then the summary and today's exercise total credit only the active exercise I did before reopening, not the unused part of Side bends

  @FEAT-003 @FAC-002
  Scenario: Cancel End while a workout is running
    Given Side steps is in progress in Window reset and no activity has been recorded today
    When I choose End and the Confirm Ending a Session dialog opens
    And I choose Cancel without leaving the page
    Then the dialog closes and Side steps is in progress again in the same session
    And no activity is recorded

  @FEAT-003 @FAC-002
  Scenario: Cancel End while a workout is paused
    Given a saved Window reset session is restored paused on Shoulder rolls
    And no activity has been recorded today
    When I choose End and the Confirm Ending a Session dialog opens
    And I choose Cancel
    Then the dialog closes and Shoulder rolls is still paused in the same session
    And Resume is available and no activity is recorded

  @FEAT-003 @FAC-002
  Scenario: Cancel End after the page has been hidden
    Given Side steps is in progress in Window reset and no activity has been recorded today
    When I choose End and the Confirm Ending a Session dialog opens
    And I hide the page and return before choosing Cancel
    Then the dialog closes and Side steps is paused in the same session
    And no activity is recorded
    When I choose Resume
    Then Side steps is in progress again

  @FEAT-003 @FAC-003
  Scenario: Finishing a workout adds its active exercise once
    Given today's totals include two minutes of exercise and existing steps, active calories, standing, heart rate, and sleep
    And Garden mobility has two exercises that together take one minute
    When I start Garden mobility and finish both exercises in order
    Then Workout complete reports one minute of active exercise
    When I return to Today
    Then Exercise shows three minutes, including the minute from the summary
    And steps, active calories, standing, heart rate, and sleep are unchanged
    When I revisit Live Session and return to Today
    Then no second exercise record is added
    When I reopen Pulse in the same browser on the same day and view Today
    Then Today still shows three minutes of exercise and there is only one new exercise record

  @FEAT-003 @FAC-003
  Scenario: Ending early adds only the exercise actually performed, once
    Given today's totals include two minutes of exercise and existing steps, active calories, standing, heart rate, and sleep
    And Evening balance resumes from its second exercise with some active exercise already saved
    When I choose Resume and then confirm ending the session before the second exercise finishes
    Then Session ended early reports one minute of active exercise
    When I return to Today
    Then Exercise shows three minutes, including the minute from the summary
    And steps, active calories, standing, heart rate, and sleep are unchanged
    When I revisit Live Session and return to Today
    Then no second exercise record is added
    When I reopen Pulse in the same browser on the same day and view Today
    Then Today still shows three minutes of exercise and there is only one new exercise record

  @FEAT-003 @FAC-004
  Scenario: Ending before exercising does not add an exercise record
    Given today's totals already include five minutes of exercise and existing steps, active calories, standing, heart rate, and sleep
    When I start Hallway warmup and immediately confirm ending the session without doing any active exercise
    Then Session ended early reports that no active exercise time was recorded
    When I return to Today and reopen Pulse in the same browser on the same day
    Then all of today's totals are unchanged and no new exercise record exists

  @FEAT-003 @FAC-005
  Scenario: Browse workouts when there is no session to resume
    Given there is no recoverable workout in this browser
    When I open Live Session
    Then I see No workout in progress
    When I choose Browse workouts
    Then Workouts opens
