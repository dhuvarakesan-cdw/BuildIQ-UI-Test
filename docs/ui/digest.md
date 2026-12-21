<!-- sha256:385c5b266b9e89aabaace476d02ad39c39f38888ff73bf41f6942326ec42556f -->

## Navigation
- Activity space: Today, Workouts, Live Session, Progress, Achievements

## Screen: Today (`today`)
- heading: Today
- heading: Activity rings
- heading: Total-body mobility
- heading: 3-day exercise streak
- heading: Daily metrics
- heading: Steps
- heading: Active calories
- heading: Heart rate
- heading: Sleep
- heading: Weekly activity
- action: Log activity
- action: Edit daily goals
- action: View workout
- action: View progress
- statuses: Daily goals, 7 days
- dialogs: log-activity, edit-daily-goals

## Screen: Workouts (`workouts`)
- heading: Workouts
- heading: Explore workouts
- heading: Total-body mobility
- heading: Low-impact cardio
- heading: Everyday strength
- heading: Core and balance
- heading: Cardio intervals
- heading: Wind-down stretch
- field: Search workouts (search)
- action: All
- action: Cardio
- action: Strength
- action: Mobility
- action: Beginner
- action: Intermediate
- action: View details
- statuses: All, Cardio, Strength, Mobility, Beginner, Intermediate
- dialogs: workout-details

## Screen: Live Session (`live-session`)
- heading: Live Session
- heading: No workout in progress
- action: Browse workouts
- state: empty: No workout in progress Choose a workout to start a guided session. Browse workouts
- dialogs: confirm-ending-a-session

## Screen: Progress · Week (`progress--week`)
- heading: Progress
- heading: Activity trends
- heading: Steps
- heading: Exercise minutes
- heading: Active calories
- heading: Exercise calendar
- heading: Personal bests
- heading: Most steps
- heading: Most exercise
- heading: Most active calories
- action: 18
- action: 19
- action: 20
- action: 21
- action: 22
- action: 23
- action: 24
- action: 25
- action: 26
- action: 27
- action: 28
- action: 29
- action: 30
- action: 1
- action: 2
- action: 3
- action: 4
- action: 5
- action: 6
- action: 7
- action: 8
- action: 9
- action: 10
- action: 11
- action: 12
- action: 13
- action: 14
- action: 15
- statuses: Week, Month, 7 days, Last 28 days

## Screen: Progress · Month (`progress--month`)
- heading: Progress
- heading: Activity trends
- heading: Steps
- heading: Exercise minutes
- heading: Active calories
- heading: Exercise calendar
- heading: Personal bests
- heading: Most steps
- heading: Most exercise
- heading: Most active calories
- action: 18
- action: 19
- action: 20
- action: 21
- action: 22
- action: 23
- action: 24
- action: 25
- action: 26
- action: 27
- action: 28
- action: 29
- action: 30
- action: 1
- action: 2
- action: 3
- action: 4
- action: 5
- action: 6
- action: 7
- action: 8
- action: 9
- action: 10
- action: 11
- action: 12
- action: 13
- action: 14
- action: 15
- statuses: Week, Month, 30 days, Last 28 days

## Screen: Achievements (`achievements`)
- heading: Achievements
- heading: First move
- heading: Badge wall
- action: First move Locked View badge details
- action: Half-hour club Locked View badge details
- action: Power hour Locked View badge details
- action: Steady effort Locked View badge details
- statuses: Locked

## Dialog: Workout Details (`workout-details`)
- screen: workouts
- heading: Workout Details
- heading: Total-body mobility
- heading: Exercises
- action: Close dialog
- action: Close
- action: Start
- statuses: 3 min, Low intensity, Beginner
- footer: Close, Start

## Dialog: Log Activity (`log-activity`)
- screen: today
- heading: Log Activity
- field: Activity type (select, required): Choose an activity, Walking, Running, Cycling, Cardio, Strength, Mobility, Other
- field: Duration (min) (number, required)
- field: Steps (optional) (number)
- field: Active calories (kcal, optional) (number)
- action: Close dialog
- action: Cancel
- action: Save activity
- footer: Cancel, Save activity

## Dialog: Edit Daily Goals (`edit-daily-goals`)
- screen: today
- heading: Edit Daily Goals
- field: Move (kcal) (number, required)
- field: Exercise (min) (number, required)
- field: Stand (hr) (number, required)
- action: Close dialog
- action: Cancel
- action: Save goals
- footer: Cancel, Save goals

## Dialog: Confirm Ending a Session (`confirm-ending-a-session`)
- screen: live-session
- heading: Confirm Ending a Session
- action: Close dialog
- action: Cancel
- action: End session
- footer: Cancel, End session

## Formats
- date: "2026-01-04" -> Jan 4, 2026
- date: "2027-01-04" -> Jan 4, 2027
- dateTime: 1799055000000 -> Jan 4, 2027, 9:30 AM UTC
- period: [2027, 1] -> Q1 2027

## Prototype only, never build
- browser-storage: Uses browser-local storage for seeded history, activity, goals, theme, earned badges and unfinished sessions
- sample-data-notice: Identifies sample-only dashboard metrics and included sample activity
- sample-metric-notice: Identifies heart rate and sleep as sample-only metrics
- sample-badge-notice: Distinguishes sample badges from badges earned by the user
