import { expect, test } from '@playwright/test';
import {
  dispatch, expectPausedCheckpoint, expectScreen, expectTheme, fixtureFor, prepareStorage,
  reopen, savedSnapshot, setLocalDay, storeState, switchTheme, timezoneId,
} from '../../support/browser-local';

test.use({ timezoneId });

test('First-use sample history keeps its original dates after a local day change', {
  tag: ['@FEAT-006', '@FAC-001'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-001', 'first-use-day-change');
  const { initialLocalDate, reopenLocalDate } = seed.clock;
  const theme = seed.actions!.find((action) => action.type === 'set-theme')!;
  const goals = seed.actions!.find((action) => action.type === 'set-targets')!;
  const walk = seed.actions!.find((action) => action.type === 'append-manual-activity')!;

  await test.step('Given this browser has never opened Pulse and its storage is available', async () => {
    await prepareStorage(page, seed.storage);
  });
  await test.step('And the browser is on the first local day of a new installation', async () => {
    await setLocalDay(page, initialLocalDate);
  });
  await test.step('When I open Pulse for the first time', async () => {
    await page.goto('/');
    await expectScreen(page, 'Today');
  });
  const sampleHistory = await test.step('Then the newest sample activity is dated on that local day', async () => {
    const { sampleRows } = await savedSnapshot(page);
    expect(sampleRows.map((row) => row.date).sort().at(-1)).toBe(initialLocalDate);
    return sampleRows;
  });
  await test.step('When I switch to the dark theme, change my daily goals, and log a thirteen-minute walk', async () => {
    await switchTheme(page, theme.theme);
    expect(await dispatch(page, goals)).toMatchObject({ ok: true });
    expect(await dispatch(page, walk)).toMatchObject({ ok: true });
  });
  const reopened = await test.step('And I close Pulse and reopen it in the same browser on the next local day', async () => {
    return reopen(page, reopenLocalDate!);
  });
  await test.step('Then the sample history has the same dates and activity as before', async () => {
    await expectScreen(reopened, 'Today');
    expect((await storeState(reopened)).snapshot.sampleRows).toEqual(sampleHistory);
  });
  await test.step('And no sample activity is added for the new day', async () => {
    expect((await storeState(reopened)).snapshot.sampleRows.map((row) => row.date)).not.toContain(reopenLocalDate);
  });
  await test.step('And my dark theme, changed goals, and logged walk are restored', async () => {
    await expectTheme(reopened, theme.theme);
    const { snapshot } = await storeState(reopened);
    expect(snapshot.targets).toEqual(goals.targets);
    expect(snapshot.ledger).toContainEqual(walk.entry);
  });
});

test('Reopening restores saved activity and an unfinished workout', {
  tag: ['@FEAT-006', '@FAC-001'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-001', 'saved-activity-and-paused-workout');
  const expected = seed.storage.snapshot!;

  await test.step('Given this browser has saved sample history, a logged walk, custom goals, and the dark theme', async () => {
    await setLocalDay(page, seed.clock.initialLocalDate);
    await prepareStorage(page, seed.storage);
    await page.goto('/');
    await expectScreen(page, 'Today');
  });
  await test.step('And it has saved an unfinished workout paused at the second exercise', async () => {
    expect((await savedSnapshot(page)).checkpoint).toEqual(expected.checkpoint);
  });
  const reopened = await test.step('When I reopen Pulse on the next local day', async () => {
    return reopen(page, seed.clock.reopenLocalDate!);
  });
  await test.step('Then the sample history, logged walk, custom goals, and dark theme are restored', async () => {
    await expectScreen(reopened, 'Today');
    await expectTheme(reopened, expected.theme);
    const { snapshot } = await storeState(reopened);
    expect(snapshot.sampleRows).toEqual(expected.sampleRows);
    expect(snapshot.ledger).toEqual(expected.ledger);
    expect(snapshot.targets).toEqual(expected.targets);
  });
  await test.step('And the workout is paused at the same exercise with the same remaining and active time', async () => {
    await expectPausedCheckpoint(reopened, expected.checkpoint);
  });
});
