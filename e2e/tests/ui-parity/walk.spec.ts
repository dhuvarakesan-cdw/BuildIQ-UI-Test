import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { timezoneId } from '../../support/browser-local';
import { dailyFixture, seedToday } from '../../support/daily-activity';
import { chart, periodTab, progressMetrics } from '../../support/progress';

type Target = { kind: string; key: string; name: string; route: string; open?: string };

async function openTarget(page: Page, target: Target) {
  if (!target.open) return;

  const descriptor = /^(button|tab|link) (['"])(.+)\2$/.exec(target.open);
  const name = descriptor?.[3] ?? target.open;
  const options = { name, exact: true };
  const role = descriptor?.[1] as 'button' | 'tab' | 'link' | undefined;
  const control = role
    ? page.getByRole(role, options)
    : page.getByRole('tab', options).or(page.getByRole('button', options)).or(page.getByRole('link', options));

  await (target.key === 'workout-details' && name === 'View details' ? control.first() : control).click();
}

async function startBuiltInWorkout(page: Page) {
  await page.goto('/#/workouts');
  const card = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Desk reset', exact: true }),
  });
  await card.getByRole('button', { name: 'View details', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Workout Details', exact: true });
  await details.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Workout timer', exact: true })).toBeVisible();
}

test.use({ viewport: { width: 1440, height: 900 }, timezoneId });

const targetsPath = process.env.BUILDIQ_PARITY_TARGETS;
if (targetsPath) {
  const manifest: Target[] | { targets: Target[] } = JSON.parse(readFileSync(targetsPath, 'utf8'));
  const targets = Array.isArray(manifest) ? manifest : manifest.targets;

  for (const target of targets) {
    test(`UI parity: ${target.name} (${target.key})`, async ({ page }) => {
      const parityDir = process.env.BUILDIQ_PARITY_DIR;
      if (!parityDir) throw new Error('BUILDIQ_PARITY_DIR is required for UI parity captures');

      const route = target.route.startsWith('#') ? `/${target.route}` : target.route;
      if (route === '/#/today') {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await seedToday(page, dailyFixture('FAC-001'));
      }
      if (target.key === 'confirm-ending-a-session') {
        await startBuiltInWorkout(page);
        await expect(page).toHaveURL(new URL(route, page.url()).href);
      } else {
        await page.goto(route);
      }
      await openTarget(page, target);

      const isDialog = target.kind === 'dialog' || target.kind === 'dialogs';
      const visibleTarget = isDialog
        ? page.getByRole('dialog', { name: target.name, exact: true })
        : page.getByRole('main').getByRole('heading', { name: target.name, exact: true, level: 1 });
      await expect(visibleTarget).toBeVisible();
      if (!isDialog && route === '/#/progress') {
        const selectedPeriod = target.open ? 'Month' : 'Week';
        await expect(periodTab(page, selectedPeriod)).toHaveAttribute('aria-selected', 'true');
        for (const { title } of progressMetrics) {
          await expect(chart(page, title)).toBeVisible();
        }
      }
      if (!isDialog && target.key === 'achievements') {
        await expect(page.getByRole('main').getByRole('heading', { name: 'Badge wall', exact: true })).toBeVisible();
      }
      if (!isDialog && target.key === 'live-session') {
        await expect(page.getByRole('main'), `${target.name} still shows only its route placeholder`)
          .not.toHaveText(target.name);
      }

      const html = isDialog ? await visibleTarget.evaluate((element) => element.outerHTML) : await page.content();
      const screenshot = await page.screenshot();
      const directory = join(parityDir, target.kind);
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, `${target.key}.html`), html);
      await writeFile(join(directory, `${target.key}.png`), screenshot);
    });
  }
}
