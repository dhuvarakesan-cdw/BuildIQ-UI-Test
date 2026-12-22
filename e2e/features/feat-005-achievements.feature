Feature: FEAT-005 Achievements

  @FEAT-005 @FAC-001
  Scenario: The badge wall distinguishes statuses and reveals the selected badge's details
    Given "Harbor Steps" is earned from my activity, "Evening Circuit" is not yet earned, and "Orchard Preview" is a sample badge
    When I open Achievements
    Then the badge wall labels "Harbor Steps" as "Earned"
    And it labels "Evening Circuit" as "Locked" and "Orchard Preview" as "Sample unlocked"
    When I choose "View badge details" for "Evening Circuit"
    Then I see "Record 31 minutes of your own exercise."
    And the details for "Harbor Steps" and "Orchard Preview" remain hidden
    When I choose "View badge details" for "Harbor Steps"
    Then I see "Record 1,777 steps through manual activity logs."

  @FEAT-005 @FAC-002
  Scenario: Only my own activity advances the next badge and earns it at the threshold
    Given "Ridgeline Routine" requires 27 minutes of my own exercise
    And my history contains 34 minutes of sample exercise and no activity I recorded
    When I open Achievements
    Then "Ridgeline Routine" is the next badge, with 0 of 27 minutes of my own exercise, and is "Locked"
    When I log 16 minutes of walking and return to Achievements
    Then "Ridgeline Routine" shows 16 of 27 minutes of my own exercise and is still "Locked"
    When I log another 11 minutes of walking and return to Achievements
    Then "Ridgeline Routine" is "Earned" on the badge wall
    And "Boardwalk Steps" is the next badge

  @FEAT-005 @FAC-003
  Scenario: An earned badge survives a reload without another unlock notice
    Given browser storage is available and I have recorded 35 of the 43 minutes needed to earn "Canal Circuit"
    And "Canal Circuit" is "Locked" on the badge wall
    When I log 8 minutes of walking
    Then I see "Badge unlocked: Canal Circuit"
    When I return to Achievements and reload the page
    Then "Canal Circuit" is still "Earned" on the badge wall
    And no new badge unlock notice appears
