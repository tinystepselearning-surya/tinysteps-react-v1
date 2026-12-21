import { expect, test } from '@playwright/test';

const url = '/seasonal/christmas-tree';
const sizes = [
  { width: 320, height: 568 }, { width: 390, height: 844 },
  { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1366, height: 768 },
];
for (const size of sizes) {
  test(`all 14 ornaments fit and the tree is separate at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(url);
    await page.getByRole('button', { name: 'Play without sound' }).click();
    const ornaments = page.locator('[data-location="tray"]');
    await expect(ornaments).toHaveCount(14);
    await expect(page.locator('.ct-tree-image')).toBeVisible();
    for (const el of await ornaments.all()) {
      const rect = await el.boundingBox();
      expect(rect).not.toBeNull();
      expect(rect!.x).toBeGreaterThanOrEqual(0);
      expect(rect!.y).toBeGreaterThanOrEqual(0);
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(size.width + 1);
      expect(rect!.y + rect!.height).toBeLessThanOrEqual(size.height + 1);
      expect(rect!.width).toBeGreaterThanOrEqual(34);
      expect(rect!.height).toBeGreaterThanOrEqual(34);
    }
    const tray = (await page.locator('.ct-tray').boundingBox())!;
    const tree = (await page.locator('.ct-tree').boundingBox())!;
    expect(tree.width).toBeGreaterThan(50);
    expect(tree.x >= tray.x + tray.width - 1 || tree.y + tree.height <= tray.y + 1).toBe(true);
    // Touch-equivalent pointer click exercises the same shared pointer handler.
    await page.locator('[data-ornament-id="2"]').click();
    await expect(page.locator('[data-ornament-id="2"][data-location="tree"]')).toBeVisible();
    await expect(page.locator('.ct-placed[data-anchor="0"]')).toHaveCount(0);
    await page.locator('[data-ornament-id="1"]').click();
    await expect(page.locator('.ct-placed[data-anchor="0"] [data-ornament-id="1"]')).toBeVisible();
    await page.getByRole('button', { name: 'Undo last decoration' }).click();
    await expect(page.locator('[data-ornament-id="1"][data-location="tray"]')).toBeVisible();
  });
}

test('desktop drag, cancellation, keyboard placement, completion, PNG download, reset', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(url);
  await page.getByRole('button', { name: 'Play without sound' }).click();
  const star = page.locator('[data-ornament-id="1"]');
  const from = (await star.boundingBox())!, tree = (await page.locator('.ct-tree').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(tree.x + tree.width * .5, tree.y + tree.height * .055, { steps: 12 });
  await expect(page.locator('.ct-target-active')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.ct-placed[data-anchor="0"] [data-ornament-id="1"]')).toBeVisible();
  const present = page.locator('[data-ornament-id="3"]');
  const rect = (await present.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2); await page.mouse.down(); await page.mouse.move(3, 3, { steps: 4 }); await page.mouse.up();
  await expect(present).toHaveAttribute('data-location', 'tray');
  await present.press('Enter'); await expect(present).toHaveAttribute('data-location', 'tree');
  while (await page.locator('[data-location="tray"]').count()) await page.locator('[data-location="tray"]').first().click();
  await expect(page.getByRole('heading', { name: 'Merry Christmas!' })).toBeVisible();
  await expect(page.locator('[data-location="tree"]')).toHaveCount(14);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save my tree' }).click();
  const download = await downloadPromise; expect(download.suggestedFilename()).toBe('my-christmas-tree.png');
  expect(await download.failure()).toBeNull();
  await page.getByRole('button', { name: 'Play Again' }).click(); await expect(page.locator('[data-location="tray"]')).toHaveCount(14);
  await page.locator('[data-ornament-id="2"]').click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Keep decorating' }).click();
  await expect(page.locator('[data-location="tree"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('[data-location="tray"]')).toHaveCount(14);
});

test.describe('touch-enabled mobile browser', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference', acceptDownloads: true });
  test('mobile touch drag raises the ghost, aligns the actual drop, and completes in portrait', async ({ page, context }) => {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Decorate Your Christmas Tree!' })).toBeVisible();
    await page.getByRole('button', { name: 'Play without sound' }).tap({ timeout: 5000 });
    await expect(page.locator('.ct-snow-base')).toBeVisible();
    const cdp = await context.newCDPSession(page);
    const star = page.locator('[data-ornament-id="1"]');
    const from = (await star.boundingBox())!, tree = (await page.locator('.ct-tree').boundingBox())!;
    const x = from.x + from.width / 2, y = from.y + from.height / 2;
    const targetX = tree.x + tree.width * .5, targetY = tree.y + tree.height * .055;
    const ornamentSize = Math.max(20, Math.min(74, tree.width * .145));
    const lift = Math.max(34, ornamentSize / 2 + 14);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: targetX, y: targetY + lift }] });
    const ghost = page.locator('.ct-drag-ghost');
    await expect(ghost).toBeVisible();
    const ghostBox = (await ghost.boundingBox())!;
    expect(Math.abs(ghostBox.y + ghostBox.height / 2 - targetY)).toBeLessThan(3);
    await expect(page.locator('.ct-target-active')).toBeVisible();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.ct-placed[data-anchor="0"] [data-ornament-id="1"]')).toBeVisible();
    await expect(ghost).toHaveCount(0);
    const tray = page.locator('[data-location="tray"]');
    for (let remaining = 13; remaining > 0; remaining--) {
      await expect(tray).toHaveCount(remaining);
      await tray.first().tap({ timeout: 5000 });
      await expect(tray).toHaveCount(remaining - 1);
    }
    await expect(page.getByRole('heading', { name: 'Merry Christmas!' })).toBeVisible();
    await expect(page.locator('[data-location="tree"]')).toHaveCount(14);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: 'Save my tree' }).tap({ timeout: 5000 }),
    ]);
    expect(download.suggestedFilename()).toBe('my-christmas-tree.png');
    expect(await download.failure()).toBeNull();
  });
});

test('reduced motion keeps gameplay working without celebration animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await page.getByRole('button', { name: 'Play without sound' }).click();
  await page.locator('[data-ornament-id="2"]').click();
  await expect(page.locator('.ct-placement-sparkle')).toHaveCount(0);
  while (await page.locator('[data-location="tray"]').count()) await page.locator('[data-location="tray"]').first().click();
  await expect(page.getByRole('heading', { name: 'Merry Christmas!' })).toBeVisible();
  await expect(page.locator('.ct-festive-glow, .ct-confetti, .ct-snow')).toHaveCount(0);
});
