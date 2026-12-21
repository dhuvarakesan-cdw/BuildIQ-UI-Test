# Pulse

## Production network verification (ARD-OPS-004)

Run `npm ci` and `npm run build` from `frontend/`. Serve the resulting `frontend/dist/`
artifact in the separate HTTPS production-build test environment. Use desktop Chrome
(including keyboard-only navigation) and mobile Safari (including VoiceOver). In each
browser, repeat the flows in light and dark themes with standard and reduced motion.

1. Start a Network recording before loading a bookmarked hash route directly. Disable
   the browser cache while inspecting the load. Confirm that the route opens without a
   server rewrite and that the page loads only same-origin static assets.
2. Keep recording while navigating, logging activity, editing goals, playing a workout,
   and opening Progress and Achievements. Exercise browser Back and Forward. Confirm
   there are no runtime API or external service requests and no user data in requests
   (including URLs, parameters, and payloads).
3. Once assets have loaded, block network access without reloading the page (Chrome
   DevTools Offline or disconnect the test device from Wi-Fi and cellular data for
   mobile Safari). Repeat navigation, logging, goal editing, workout playback,
   Progress, and Achievements. Verify the updates are visible and the flows need no
   additional requests. An offline reload is not part of this check.
4. Separately, simulate storage quota exhaustion in a disposable test profile using
   synthetic data. Confirm that a failed save shows a warning, changes remain usable
   on the current page, and reloading with network restored recovers the last
   successful snapshot instead of the failed edit.

Record pass/fail and any blocked flows per browser, theme, and motion setting in the
release checklist. Use synthetic evidence only; no runtime telemetry or latency gate
is required. This procedure is a manual check, not a record of completed verification.
