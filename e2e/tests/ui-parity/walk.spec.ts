import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

type Target = { kind: string; key: string; name: string; route: string; open?: string };

test.use({ viewport: { width: 1440, height: 900 } });

const targetsPath = process.env.BUILDIQ_PARITY_TARGETS;
if (targetsPath) {
  const manifest: Target[] | { targets: Target[] } = JSON.parse(readFileSync(targetsPath, 'utf8'));
  const targets = Array.isArray(manifest) ? manifest : manifest.targets;

  for (const target of targets) {
    test(`UI parity: ${target.name} (${target.key})`, async ({ page }) => {
      const parityDir = process.env.BUILDIQ_PARITY_DIR;
      if (!parityDir) throw new Error('BUILDIQ_PARITY_DIR is required for UI parity captures');

      await page.goto(target.route.startsWith('#') ? `/${target.route}` : target.route);
      if (target.open) {
        const control = { name: target.open, exact: true };
        await page.getByRole('tab', control).or(page.getByRole('button', control)).or(page.getByRole('link', control)).click();
      }

      const isDialog = target.kind === 'dialog' || target.kind === 'dialogs';
      const visibleTarget = isDialog
        ? page.getByRole('dialog', { name: target.name, exact: true })
        : page.getByRole('main').getByRole('heading', { name: target.name, exact: true, level: 1 });
      await expect(visibleTarget).toBeVisible();

      const html = isDialog ? await visibleTarget.evaluate((element) => element.outerHTML) : await page.content();
      const screenshot = await page.screenshot();
      const directory = join(parityDir, target.kind);
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, `${target.key}.html`), html);
      await writeFile(join(directory, `${target.key}.png`), screenshot);
    });
  }
}
