import { expect, test } from '@playwright/test';
import {
  expectScreen, expectTheme, fixtureFor, prepareStorage, reopen, savedBytes, seedBytes,
  setLocalDay, switchTheme, timezoneId, warning,
} from '../../support/browser-local';

test.use({ timezoneId });

const recoveryWarning = /saved data could not be read.*changes are temporary/i;
const cases = [
  {
    fixture: 'unsupported-storage-version',
    title: 'An unsupported saved version remains untouched in temporary mode',
    given: 'Given this browser contains Pulse data saved in an unsupported version',
    change: 'Then Pulse uses the dark theme on the current page and leaves the original saved data untouched',
    recover: 'Then Pulse shows the same recovery warning and the unsupported saved data is still untouched',
  },
  {
    fixture: 'unreadable-storage',
    title: 'Unreadable saved data remains untouched in temporary mode',
    given: 'Given this browser contains unreadable Pulse data',
    change: 'Then Pulse uses the dark theme on the current page and leaves the unreadable data untouched',
    recover: 'Then Pulse shows the same recovery warning and the unreadable data is still untouched',
  },
];

for (const scenario of cases) {
  test(scenario.title, { tag: ['@FEAT-006', '@FAC-003'] }, async ({ page }) => {
    const seed = fixtureFor('FAC-003', scenario.fixture);
    const theme = seed.actions!.find((action) => action.type === 'set-theme')!.theme;
    const original = seedBytes(seed.storage);

    await test.step(scenario.given, async () => {
      await setLocalDay(page, seed.clock.initialLocalDate);
      await prepareStorage(page, seed.storage);
    });
    await test.step('When I open Pulse', async () => {
      await page.goto('/');
      await expectScreen(page, 'Today');
    });
    await test.step('Then Pulse explains that the saved data could not be read and changes are temporary', async () => {
      await expect(warning(page, recoveryWarning)).toBeVisible();
      expect(await savedBytes(page)).toBe(original);
    });
    await test.step('When I switch to the dark theme', async () => {
      await switchTheme(page, theme);
    });
    await test.step(scenario.change, async () => {
      await expectTheme(page, theme);
      expect(await savedBytes(page)).toBe(original);
    });
    const reopened = await test.step('When I close and reopen Pulse in the same browser without clearing site data', async () => {
      return reopen(page, seed.clock.initialLocalDate);
    });
    await test.step(scenario.recover, async () => {
      await expect(warning(reopened, recoveryWarning)).toBeVisible();
      expect(await savedBytes(reopened)).toBe(original);
    });
  });
}
