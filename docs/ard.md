# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Pulse
- **Version:** 1.0

---

## 1. Architecture Summary

Pulse is a static React application for a small technology business. The browser runs every product flow: Today, Workouts, Live Session, Progress, Achievements, and the four required dialogs. One application store owns current state and publishes changes to all screens; a versioned `localStorage` snapshot makes those changes durable when browser storage is available. Workout content, sample history, artwork, and other runtime assets ship with the build. The static host delivers files only. It never receives activity logs, wellness values, preferences, or session state.

The architecture prioritizes immediate updates, accurate workout timing, recoverable local saves, and a polished experience that remains usable with a keyboard or reduced motion. Production hosting is provider-neutral. There is no deployed backend.

## 2. Architecture Drivers

- **PRD-FR-001, PRD-FR-002, PRD-FR-006** — Today and Progress must read the same activity totals and reflect successful activity and goal changes without a reload.
- **PRD-FR-003, PRD-FR-004, PRD-FR-005** — Built-in workout discovery leads into a timed session that can recover paused and post only actual active time once.
- **PRD-FR-007** — Sample badges are visibly distinct; only user activity advances newly earned badges.
- **PRD-FR-008, PRD-FR-009** — Sample dates remain fixed after seeding; changes survive reload when storage works; the experience remains usable when it does not.
- **PRD-NFR-001, PRD-NFR-002, PRD-NFR-004** — Responsive layouts, keyboard access, both themes, and all required animations must coexist without making information or controls depend on motion or color.
- **PRD-NFR-003; CON-001** — Frontend only: no backend, sign-in, roles, administration, external services, or external APIs.
- **CON-003, CON-004; KPI-001, KPI-002** — No fixed delivery date or budget cap. Release is gated by acceptance of all five screens, four dialogs, and required animations, including reduced-motion behavior.

## 3. Architecture Principles

1. Keep user data and product computation in the browser; treat durable storage as optional for current-page use.
2. Derive all views from shared facts. A timer, chart, or animation must not become a separate source of truth for recorded activity.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Person using Pulse** — The only product actor. Browses workouts, logs activity, edits goals, runs sessions, inspects progress and badges, and chooses a theme.
- **User's browser** — Runs React, maintains origin-scoped storage, and exposes navigation, visibility, timing, local date, and reduced-motion primitives. It is the execution environment, not an external service integration.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | HTTPS static host | Deliver the production HTML and bundled assets; no application processing or user-data ingestion | File delivery via HTTPS; ARD-API-001 | Deployment responsibility: small business; provider TBD under ARC-OQ-001 |

No other external systems are integrated. No identity provider, health data provider, analytics service, CDN asset dependency, or runtime API is needed.

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend stack; all product workflows run in the browser. |
| Backend | FastAPI (mandated backend standard, not instantiated) | Use the repository-supported FastAPI stack where a backend is in scope. Pulse explicitly has none. | The stack standard does not introduce a server, endpoints, or a FastAPI deployment for this release. |
| Data | Browser `localStorage` and an in-memory store | One versioned snapshot per origin; guard storage access and validate snapshot contents | Fits browser-only persistence and lets session finalization replace all related durable state together. |
| Hosting | Provider-neutral HTTPS static hosting | Serve the same tested build; no runtime service integration or route rewrites | Supports a portable deployment with no server-side application code. Provider TBD under ARC-OQ-001. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React App Shell and Feature Views

- **Responsibility:** Render Today and Daily Activity (FEAT-001), Workout Discovery (FEAT-002), Guided Live Session (FEAT-003), Progress (FEAT-004), Achievements (FEAT-005), and the Browser-Local Experience (FEAT-006). Own hash routing, shared theme and motion behavior, artwork, charts, responsive layout, keyboard focus, empty states, and dialog presentation.
- **Inputs:** User gestures and keyboard input, hash/location changes, browser reduced-motion preference, store state, selectors, and bundled content.
- **Outputs:** Screen and dialog rendering, focus changes, and explicit application actions. Filters, tooltips, and flip state need not be durable.
- **Dependencies:** COMP-002, COMP-003, COMP-004, COMP-006, React and browser primitives.
- **Repository Area:** `TBD` — ARC-OQ-002.

#### COMP-002 — Application Store and Action Handling

- **Responsibility:** Own the single in-memory snapshot. Apply validated actions, publish updates, initiate persistence, and expose recovery status. Finalize a session through one action rather than a sequence of independent saves.
- **Inputs:** Hydrated or seeded state, view actions, session transitions, and storage outcomes.
- **Outputs:** Updated state and persistence status, with transient feedback for new unlocks or session completion.
- **Dependencies:** COMP-003, COMP-005, COMP-006.
- **Repository Area:** `TBD` — ARC-OQ-002.

#### COMP-003 — Activity Domain and Shared Selectors

- **Responsibility:** Validate activity and goal changes; combine sample and user facts; derive ring and metric values, charts, streaks, personal bests, and achievements. Evaluate new unlocks from user facts only.
- **Inputs:** Sample rows, user logs, current goals, badge rules, and local date.
- **Outputs:** Validated changes, derived view data, and newly earned badge IDs.
- **Dependencies:** COMP-006 content contracts and browser-local date inputs. Does not read storage or render UI.
- **Repository Area:** `TBD` — ARC-OQ-002.

#### COMP-004 — Session Controller

- **Responsibility:** Manage exercise sequence, remaining and accumulated active time, pause/resume/skip, confirmation state, checkpoint triggers, and completion or early-end actions.
- **Inputs:** Workout definition, relevant session state, user controls, monotonic elapsed time, and page visibility.
- **Outputs:** Countdown and progress values, session actions and checkpoints, and one finalization request for the session ID.
- **Dependencies:** COMP-002, COMP-006, browser timing and visibility primitives.
- **Repository Area:** `TBD` — ARC-OQ-002.

#### COMP-005 — Snapshot Adapter

- **Responsibility:** Load, validate, and replace the versioned snapshot. Distinguish a missing snapshot, invalid or unknown data, and unavailable storage. Surface failures without overwriting unreadable data or blocking current-page use.
- **Inputs:** Browser storage reads, schema decoder, and full snapshots from COMP-002.
- **Outputs:** Hydration results and persistence outcomes.
- **Dependencies:** `localStorage` and the DATA-006 contract.
- **Repository Area:** `TBD` — ARC-OQ-002.

#### COMP-006 — Bundled Content

- **Responsibility:** Supply sample activity templates, default goals, workout and exercise definitions, badge definitions, and first-use seed inputs without fetching content from a service.
- **Inputs:** Build-time content and the first-use local date for seed resolution.
- **Outputs:** Local catalog, badge definitions, defaults, and anchored sample rows.
- **Dependencies:** Build assets and browser-local date input only.
- **Repository Area:** `TBD` — ARC-OQ-002.

### 6.2 Data Flow

1. The browser downloads static files. COMP-005 validates the saved snapshot before hydration. If none exists, COMP-006 resolves sample dates against the first-use local date and COMP-002 attempts to persist the initial state. An unfinished session hydrates paused before controls become available.
2. COMP-001 sends a log or goal action to COMP-002. COMP-003 validates inputs and evaluates resulting totals and badges. The store publishes one coherent update so the affected screens read the same facts immediately, then reports whether the snapshot persisted. Invalid input leaves state unchanged.
3. COMP-004 advances a running session using elapsed time rather than callback counts. It checkpoints visible countdown changes and session transitions. On completion or confirmed early end, COMP-002 records any active time on the local date of finalization, evaluates badges, and clears the unfinished session in one state update and one snapshot replacement.
4. COMP-001 renders store-derived values, including the summary and fresh-unlock feedback. It can animate those values but never waits for an animation to commit them. Week/Month switches and search/filter actions derive new views locally; they do not fetch data.

## 7. Architecture Decisions

### ARD-DEC-001 — Publish a Static React Build with Hash Routes

- **Status:** Accepted
- **Related Requirements:** PRD-FR-003, PRD-FR-004, PRD-FR-008, PRD-NFR-003

**Decision**

Serve bundled assets from an HTTPS static host. Use hash-based routes for bookmarkable screens and Back/Forward navigation without host rewrites. A Live Session URL is not a workout record: without a recoverable session, show a usable return path to Workouts. Asset references must work from the configured static deployment path. Data entry and workout flows do not make network requests.

**Rationale**

Hash routes preserve ordinary browser navigation without path-based request handling or a server. Bundling runtime assets and content makes the app independent of external services once it has loaded.

**Consequences**

- Static delivery is portable; hash fragments appear in screen URLs. Post-load network independence does not promise offline cold starts or reloads.

**Alternatives Considered**

- One URL with internal screen state would not provide screen bookmarks. Hosting provider selection was deliberately deferred.

### ARD-DEC-002 — Share One Store and Reuse Domain Calculations

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-FR-009

**Decision**

Use explicit actions and shared domain functions/selectors. Preserve sample and user provenance. Manual logs are dated today: duration increments Exercise, entered steps increment steps, and entered active calories increment Move and the calorie metric; omitted optional fields contribute nothing. Guided sessions contribute only actual active exercise time. Goals change targets, not recorded activity. Stand, heart rate, and sleep are sample-only. Streak eligibility includes any day with recorded exercise from either source; only user activity counts toward new badges. Fresh unlock notifications are transient; saved earned status does not replay on hydration.

**Rationale**

A single commit path prevents totals, charts, and badge status from diverging, while provenance prevents sample history from unlocking user badges.

**Consequences**

- All features use the same totals. Presentation-only state and animations may change independently without mutating recorded facts.

**Alternatives Considered**

- Separate feature providers with an event layer would require additional coordination to keep updates and derivations consistent.

### ARD-DEC-003 — Replace One Versioned Snapshot with a Non-Destructive Fallback

- **Status:** Accepted
- **Related Requirements:** PRD-FR-005, PRD-FR-007, PRD-FR-008, PRD-FR-009, PRD-NFR-003

**Decision**

Persist one complete snapshot at a stable application key. Retain saved state without app-driven expiration until site data is cleared, subject to browser availability. Missing storage data seeds a new installation; blocked or full storage leaves the current page usable and visibly warns about durability. Unreadable or unrecognized snapshots stay untouched: use temporary sample state, disable writes for that recovery session, and explain that changes will not persist until site data is cleared. Support editing in one tab by convention, without a lock, merge, or stale-write detection. Concurrent tabs can overwrite one another.

**Rationale**

A single replacement avoids separately writing a session's activity and active checkpoint. A guarded adapter makes storage failure recoverable without erasing potentially useful data.

**Consequences**

- Local data is not synchronized, backed up, or recoverable by the business. Successful writes replace the whole snapshot; with growing history, write cost and browser quota remain risks.
- A failed finalization write leaves the in-memory result usable but can leave the previous durable checkpoint in place. On reload, restore only what was saved; never report the failed write as durable.

**Alternatives Considered**

- IndexedDB transactions would also support atomic finalization but were not selected. Tab locking and stale-write rejection were not selected.

### ARD-DEC-004 — Checkpoint Running Time and Restore Paused

- **Status:** Accepted
- **Related Requirements:** PRD-FR-004, PRD-FR-005, PRD-FR-008, PRD-NFR-002

**Decision**

Measure active exercise intervals with a monotonic browser clock. Save at displayed countdown changes and session transitions. Reload or reopen restores the last successfully saved position and time in a paused state, with no time-away credit. On hide, settle active time, pause, and checkpoint; on return require Resume. Opening End Confirmation pauses, and cancel restores the prior running or paused state unless a hide occurred, in which case explicit Resume still applies. Skip advances without crediting the skipped remainder. Finalization uses a stable session ID and guards repeat posting; the log, any earned badges, and clearing the live session share one snapshot replacement. Attribute all active time to the local date of completion or confirmed early end.

**Rationale**

Visible checkpoints limit recovery loss, elapsed-time accounting avoids drift from callback delays, and writing final state together prevents a durable partial finalization.

**Consequences**

- Abrupt interruption can lose active time after the last successful checkpoint. Pause time, time away, and skipped remainder are not logged. Zero active time produces a summary but no exercise entry.

**Alternatives Considered**

- Saving only at transitions and on hide could lose more intra-exercise progress. Running while hidden or during confirmation and splitting time across midnight were not selected.

### ARD-DEC-005 — Keep Motion and Theme in the Presentation Layer

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-003, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-FR-009, PRD-NFR-001, PRD-NFR-002, PRD-NFR-004

**Decision**

Use shared theme tokens and reduced-motion handling across screens and dialogs. Drive decorative animations from page entry, user actions, or transitions in an initiated flow. Do not use animation completion as a prerequisite for saving, timer advancement, navigation, focus, or reading a value. Give charts, heatmap cells, badges, and workout filters explicit accessible names and states; expose chart values by pointer and focus, and make dialog dismissal restore focus to a logical control.

**Rationale**

The required visual polish should not compromise interaction or change product outcomes when motion is reduced.

**Consequences**

- Every required animation has a functional non-motion equivalent; timer and progress values remain live when decoration is suppressed.

**Alternatives Considered**

- Using animation callbacks to drive domain transitions would make timing and persistence depend on presentation settings.

### ARD-DEC-006 — Verify the Production Artifact Without Runtime Telemetry

- **Status:** Accepted
- **Related Requirements:** PRD-FR-008, PRD-NFR-001, PRD-NFR-002, PRD-NFR-003, PRD-NFR-004

**Decision**

Use local development, a separate environment for testing the production artifact, and production. Publish the same tested build. Diagnose failures through user-visible recovery messages, browser tools, and test results. Release coverage is desktop Chrome and mobile Safari, including desktop keyboard and VoiceOver on mobile Safari. Record timings for logs and goal edits for reference; no numeric latency threshold applies.

**Rationale**

The agreed environments and checklist validate what ships without introducing hosted diagnostics, analytics, or production-only dependencies.

**Consequences**

- Production failures are not centrally reported. Findings in browsers outside the required matrix are not covered by the release checklist.

**Alternatives Considered**

- Direct publication without separate production-build testing and persistent local diagnostics were not selected.

## 8. API and Integration Architecture

### ARD-API-001 — Static Build Delivery

- **Type:** File
- **Operation/Topic:** `GET` deployment entry document and bundled asset paths over HTTPS
- **Provider:** EXT-001 serves the static build containing COMP-001 through COMP-006.
- **Consumers:** The user's browser.
- **Authentication:** None; these are public showcase assets.
- **Versioning:** Entry document and asset references ship together as the tested release artifact.

**Request/Input Contract**

Only static file paths are requested. Hash fragments are interpreted by the browser. Do not encode activity, preferences, or session data in the path, query string, or fragment.

**Response/Output Contract**

HTML and packaged scripts, styles, content, icons, and artwork needed for all product flows. No product data submission endpoints or external API responses.

**Error Handling**

Failed initial file retrieval is a static delivery failure; retry by reloading when delivery is available. Reads are idempotent. The loaded application must not depend on retrying network requests to complete in-app flows.

### ARD-API-002 — Browser-Local Application Actions

- **Type:** Event
- **Operation/Topic:** In-process action dispatch and state subscription; no network transport
- **Provider:** COMP-002, with validation and calculations from COMP-003.
- **Consumers:** COMP-001 and COMP-004.
- **Authentication:** None; this is internal to the page, not a remote endpoint.
- **Versioning:** Actions evolve with the shipped code. Durable data is versioned separately through DATA-006.

**Request/Input Contract**

Discriminated actions cover manual activity, daily goals, theme, and session start, checkpoint, pause, resume, skip, and finalization. Manual activity includes type, duration, and optional steps and active calories. Session actions carry a session ID; finalization identifies the outcome and the recorded active time. Date and time rules follow ARD-DEC-002 and ARD-DEC-004. Field bounds and display precision are TBD under ARC-OQ-007.

**Response/Output Contract**

Subscribers receive coherent updated state and applicable feedback: field validation, durability status, fresh unlocks, or session summary. Derived totals and statuses are read from shared selectors, not separately persisted as per-screen values.

**Error Handling**

Invalid inputs leave unchanged state and identify fields to correct. Reject stale session actions for a different or no-longer-active ID. Reprocessing a finalized session must not add a second log for that ID. On write failure retain current-page state and report that durability is not guaranteed. There is no network retry or queued transmission.

## 9. Data Architecture

The browser origin is the storage boundary. The application store is authoritative while the page is open; the last successfully saved snapshot is the durable recovery source. Classifications below are architecture classifications for handling the data, not legal determinations.

### DATA-001 — Bundled Catalog, Badge Rules, and Sample History

- **Purpose:** Supply the built-in workout/exercise catalog, badge definitions and sample badge status, default values, and sample activity.
- **System of Record:** COMP-006 for shipped content; DATA-006 for the first-use date and resolved sample dates.
- **Classification:** Public.
- **Retention:** Content is bundled with the release. Once initialized, the saved sample anchor and resolved dates do not expire or shift as days pass.
- **Key Relationships:** A workout has an ordered exercise sequence. Sample rows are date-keyed, distinguished from user activity, and never eligible for newly earned badges.

### DATA-002 — User Activity Ledger

- **Purpose:** Store manual activities and guided exercise time for daily totals, history, and achievement evaluation.
- **System of Record:** COMP-002 in memory; DATA-006 for durable recovery.
- **Classification:** Confidential.
- **Retention:** No automatic expiration; retained until site data is cleared, subject to browser storage availability.
- **Key Relationships:** Records have a stable identity, source, local date, activity type or workout reference, and duration. Manual records can include steps and active calories. Guided entries reference a unique session ID and do not estimate steps or calories.

### DATA-003 — Goals and Theme Preference

- **Purpose:** Store Move, Exercise, and Stand targets and the selected light or dark theme.
- **System of Record:** COMP-002 in memory; DATA-006 for durable recovery.
- **Classification:** Confidential.
- **Retention:** No automatic expiration; retained until site data is cleared, subject to browser storage availability.
- **Key Relationships:** Goal targets apply to ring calculations, not to recorded activity. The theme is global and does not modify filters or session state.

### DATA-004 — Unfinished Session Checkpoint

- **Purpose:** Restore a session without crediting any time away.
- **System of Record:** COMP-004 and COMP-002 for live state; DATA-006 for the last successful checkpoint.
- **Classification:** Confidential.
- **Retention:** Until finalization or site-data clearing; no timeout-based expiration.
- **Key Relationships:** Stores session and workout identity, exercise position, remaining time, and accumulated active time. A loaded checkpoint is interpreted as paused regardless of prior running state. A session ID can produce at most one ledger record under supported single-tab use.

### DATA-005 — Earned Badge State

- **Purpose:** Retain which user badges were earned without replaying past unlock effects.
- **System of Record:** COMP-002 in memory; DATA-006 for durable recovery.
- **Classification:** Confidential for earned state; shipped badge definitions and sample badge status are Public under DATA-001.
- **Retention:** No automatic expiration; retained until site data is cleared, subject to browser storage availability.
- **Key Relationships:** References bundled badge IDs. New unlocks derive from DATA-002 only. A fresh-unlock cue is transient and is not an earned-state record.

### DATA-006 — Versioned Local Snapshot

- **Purpose:** Serialize all durable state as one replacement, with a schema version and validation on load.
- **System of Record:** One Pulse entry in browser-origin `localStorage`.
- **Classification:** Confidential, reflecting the most sensitive included records.
- **Retention:** No app-driven expiration; clearing site data removes the snapshot. Failure or browser eviction can also prevent recovery.
- **Key Relationships:** Contains sample initialization state and DATA-002 through DATA-005. Does not store chart aggregates, diagnostics, or animation state. Unknown version or invalid structure invokes non-destructive temporary recovery.

### Data Migration

- **Required:** No for first release.
- **Approach:** No existing data import. First use seeds once when a snapshot is missing. Version and validate the storage contract from launch; do not attempt to infer or overwrite an unknown schema. No future migration is committed by this release.

## 10. Security Architecture

### ARD-SEC-001 — Keep Personal Data Inside the Browser Origin

- **Related Requirements:** PRD-FR-008, PRD-FR-009, PRD-NFR-003

The implementation must:

- Serve the build over HTTPS and use browser origin isolation and device access controls for saved data.
- Validate storage contents and user input before using them in domain calculations. Keep saved and entered data out of asset requests and route URLs. Treat saved strings as data, not executable content or markup.
- Preserve unreadable snapshots and show an honest durability or recovery message when browser-local saves cannot be used.

The implementation must not:

- Transmit activity, wellness readings, goals, preferences, badges, or session state to a host or third party.
- Add backend APIs, accounts, sign-in, roles, administration, remote telemetry, persistent diagnostics, or runtime third-party asset calls.
- Present browser storage as an encrypted vault or as a backup. Same-origin script and someone with access to the browser profile may be able to read the stored data.

### Security Controls

- **Authentication:** None. The static app is public; there are no user accounts.
- **Authorization:** No application roles or admin actions. Origin isolation and device/browser-profile access are the applicable boundaries.
- **Secrets Management:** No application credentials, tokens, or secrets in the client bundle or runtime configuration.
- **Encryption:** HTTPS for delivery in transit. No app-level at-rest encryption or passphrase; rely on browser-origin isolation and device access controls. Do not send user data over the delivery channel.
- **Audit Logging:** None. Fitness history is product data, not a security or diagnostic log.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Immediate Cross-Screen Updates

- **Target:** A valid save updates affected totals or targets as part of the interaction, without reload or navigation. Decorative effects do not delay committing state. Timings are informational only; no numeric threshold applies.
- **Validation Method:** On desktop Chrome and mobile Safari, log activity and edit goals; inspect the affected dashboard values immediately and confirm related Progress and badge values upon opening those views. Record save-to-update timings for reference.

### ARD-OPS-002 — Durable Recovery and Accurate Session Accounting

- **Target:** Restore the last saved workout checkpoint paused, credit no hidden or paused time or skipped remainder, post at most one activity entry per session ID, and use the local finalization date. When storage is blocked, full, or unreadable, supported flows remain usable on the current page with a warning; unreadable data stays unchanged.
- **Validation Method:** Reload at a checkpoint, hide and return, cancel End Confirmation from both running and paused states, and hide while confirmation is open. Exercise skip, normal completion, early end, repeat finalization, and a simulated local midnight. Compare active time, ledger count, and dates. Inject blocked reads/writes, full storage, and invalid snapshots; verify recovery messages, in-memory use, and preservation of invalid bytes.

### ARD-OPS-003 — Complete Accessible Showcase

- **Target:** All five screens, four dialogs, and required animations pass the release checklist in the agreed desktop/mobile matrix. Reduced motion preserves functionality, final values, and state feedback. Required flows are keyboard operable, and the mobile Safari checks include VoiceOver.
- **Validation Method:** Review both themes and responsive layouts; check dialog focus entry and return, the no-match empty state, chart and heatmap values, badge details and status, and session controls. Verify ring fill, metric count-up, chart draw-in, hover lift, filter reflow, countdown ring, exercise slides, completion celebration, Week/Month transitions, badge flips, and fresh unlock animations at their intended triggers. Repeat with reduced motion and check for no unattended decorative loops.

### ARD-OPS-004 — Static Delivery and Network Independence

- **Target:** No runtime external service or API requests and no transmission of user data. Required product flows remain usable after assets load when the network is blocked. No server-side workload grows with activity history or number of sessions; each browser handles its own state.
- **Validation Method:** Inspect requests in the production-build test environment during all required flows. Block requests after load and repeat navigation, logging, workout playback, Progress, and Achievements. Verify direct loading of a bookmarked hash route and Back/Forward without route rewrites. Exercise storage-quota failure rather than assuming unlimited local history capacity.

## 12. Observability

- **Logging:** No runtime telemetry or persistent diagnostic logs. Diagnose with browser tools and recorded test results. User-facing warnings distinguish unavailable storage, unreadable snapshots, and recovery from saved session state.
- **Metrics:** Record checklist results and informational save timings during testing; no production metrics collection.
- **Tracing:** No runtime distributed or persistent tracing. Local browser tooling may be used during verification.
- **Alerting:** No production alerting integration. Show relevant failures and recovery choices in the UI.
- **Sensitive Data Restrictions:** Do not emit activity, preferences, wellness values, or snapshot/session payloads into diagnostic channels. Use sample or synthetic fixtures in shared test evidence.

## 13. Deployment Architecture

- **Environments:** Local development, separate production-build test environment, and production. No separate staging environment is required. Test placement and provider responsibilities are tracked under ARC-OQ-001.
- **Deployment Model:** Publish the same tested React static artifact on an HTTPS static host. A page refresh or bookmark targets the entry document plus hash; no application server or route rewrite is required. Storage is isolated by origin; test data is not migrated to production.
- **Configuration Management:** Use repository-supported build configuration for static assets and any deployment base path. Bundle catalog and sample content. No runtime service endpoints, environment secrets, or remote configuration.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Validate input and goal rules, daily totals and period calculations, sample/user separation, streak logic, unlock eligibility, and active-time accounting with controlled clocks and dates.
- **Integration tests:** Exercise action dispatch, derived views, versioned hydration and save failure, theme persistence, seed-date stability, session restore, visibility and dialog behavior, and single-update finalization.
- **Contract tests:** Verify static entry and asset delivery, application action inputs/outputs, snapshot schema decoding, and preservation of unsupported or invalid snapshots. There are no server API contracts.
- **End-to-end tests:** Use the separate production-build test environment for all required screens and dialogs. Cover desktop Chrome and mobile Safari, desktop keyboard, VoiceOver on mobile Safari, both themes, and standard/reduced motion. Record checklist results rather than claiming coverage outside the agreed matrix.
- **Security tests:** Inspect the network for local-only behavior, check sensitive data is absent from URLs and diagnostics, and verify invalid saved input is rejected safely.
- **Performance tests, where applicable:** Record log/goal update timings and verify the interaction-level behavior in ARD-OPS-001. Test post-load network loss and storage-quota behavior under ARD-OPS-002 and ARD-OPS-004.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- **ARC-CON-001** — Follow the mandated stack in Section 5: React for the frontend and FastAPI as the backend standard. Pulse is frontend only under CON-001, so no FastAPI application, backend API, or backend deployment is in scope.
- **ARC-CON-002** — No external runtime services or APIs, no accounts or sign-in, no roles or administration, and no cross-device sync. Deliver only static files over HTTPS.
- **ARC-CON-003** — Browser-local data only, with the versioned snapshot, no automatic retention expiry, no app-level encryption or passphrase, and non-destructive recovery under ARD-DEC-003 and ARD-SEC-001. Simultaneous tab editing is unsupported and unenforced.
- **ARC-CON-004** — Standing hours, heart rate, and sleep are sample-only; no sensor data is collected, no manual entry is offered for those fields, and steps or calories are not estimated.
- **ARC-CON-005** — All five screens, four dialogs, and listed animations are first-release scope, including reduced-motion alternatives and responsive, keyboard-operable flows. Acceptance, not a fixed date or budget cap, governs release.
- **ARC-CON-006** — No runtime telemetry or persistent diagnostic logs. No specific legal or regulatory obligation was identified in the approved product requirements; the stated privacy and accessibility constraints still apply.

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Whole-snapshot saves from concurrent tabs can overwrite changes. | Activity, badges, preferences, or checkpoints can be lost. | Document single-tab editing as the supported mode; do not imply concurrency safety. Finalize in a single replacement within that mode. |
| ARC-RISK-002 | Browser storage can be unavailable, full, cleared, or too costly to write as history grows. | Durability can fail; an older checkpoint may be all that survives a reload. | Keep the current page usable, warn on failed saves, avoid writing on decorative frames, and validate quota and interruption paths. |
| ARC-RISK-003 | Unreadable snapshots may contain user history. | Temporary state cannot recover that history. | Keep original bytes untouched and explain why temporary edits do not persist; do not automatically reset. |
| ARC-RISK-004 | Delayed timer callbacks, tab hiding, or repeated finalization can distort totals. | Active time may be incorrect or posted twice. | Use elapsed-time accounting, pause on hide, checkpoint transitions, and verify idempotency by session ID. |
| ARC-RISK-005 | Browser-local data is not app-encrypted and is not backed up. | A person with profile access may inspect it; clearing site data can permanently remove it. | Use HTTPS and origin isolation; avoid third-party runtime scripts and communicate the browser-only storage boundary. |
| ARC-RISK-006 | Sample values, dense charts, or motion can obscure what happened. | Users may confuse sample data with personal records or miss controls and statuses. | Preserve provenance, label sample badges, use non-color status cues and accessible chart values, and test motion alternatives. |

## 17. Open Architecture Questions

Owner entries are proposed responsibilities, not confirmed assignments. Product details pending in the approved requirements are carried here only where they affect a contract, selector, or release verification.

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Which HTTPS static host and origin or base path will production use, and where will the separate production-build test environment be served? | Deployment owner (proposed) | Open | TBD |
| ARC-OQ-002 | What repository areas map to COMP-001 through COMP-006 once the supported React repository layout is applied? | Frontend engineering (proposed) | Open | TBD |
| ARC-OQ-003 | What final catalog, exercise sequences, activity types, search fields, and suggestion rule populate the bundled content contract? | Product (proposed) | Open | TBD |
| ARC-OQ-004 | What sample rows and default goals ship, how are sample values identified and missing sample-only metrics displayed, and which theme is shown before a preference is saved? | Product / Design (proposed) | Open | TBD |
| ARC-OQ-005 | What metric and date window drive Today's weekly chart, how are Week and Month bounded, how is the streak shown before today's first exercise, and what heatmap range, bands, and best metrics apply? | Product / Design (proposed) | Open | TBD |
| ARC-OQ-006 | What badge definitions, thresholds, and next-badge ordering populate the bundled badge rules? | Product (proposed) | Open | TBD |
| ARC-OQ-007 | What units, numeric bounds, and rounding rules apply to manual logs, goals, and displayed or reported session time? | Product / Engineering (proposed) | Open | TBD |
| ARC-OQ-008 | Which specific desktop and mobile viewport/device profiles will be recorded for the agreed Chrome, Safari, keyboard, and VoiceOver checklist? | QA / Design (proposed) | Open | TBD |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002, COMP-003, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-003, ARD-DEC-005 | ARD-API-002 | ARD-SEC-001 |
| FEAT-002 | COMP-001, COMP-006 | ARD-DEC-001, ARD-DEC-005 | ARD-API-001 | ARD-SEC-001 |
| FEAT-003 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-003, ARD-DEC-004, ARD-DEC-005 | ARD-API-002 | ARD-SEC-001 |
| FEAT-004 | COMP-001, COMP-002, COMP-003 | ARD-DEC-002, ARD-DEC-005 | ARD-API-002 | ARD-SEC-001 |
| FEAT-005 | COMP-001, COMP-002, COMP-003, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-003, ARD-DEC-005 | ARD-API-002 | ARD-SEC-001 |
| FEAT-006 | COMP-001, COMP-002, COMP-005, COMP-006 | ARD-DEC-001, ARD-DEC-003, ARD-DEC-005, ARD-DEC-006 | ARD-API-001, ARD-API-002 | ARD-SEC-001 |