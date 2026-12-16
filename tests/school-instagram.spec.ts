import { expect, test } from '@playwright/test';

test('Dundigal loads Instagram only on demand and removes the viewer on close', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  await page.route('https://www.instagram.com/**', route => {
    requests.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<p>School post</p>' });
  });
  await page.goto('/schools/dundigal');
  const section = page.getByRole('region', { name: 'Life at Little Champs' });
  await section.scrollIntoViewIfNeeded();
  const viewer = section.locator('iframe');
  await expect(viewer).toHaveCount(0);
  expect(requests).toEqual([]);

  const trigger = section.getByRole('button', { name: /View \d+ posts/ });
  await trigger.click();
  await expect.poll(() => requests.slice()).toEqual(['https://www.instagram.com/p/C5SVoj6yBDA/embed/']);
  await section.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(viewer).toHaveCount(1);
  await expect(viewer).toHaveAttribute('src', 'https://www.instagram.com/p/C9upmijSvil/embed/');
  await expect(section.getByRole('link', { name: 'Open in Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/p/C9upmijSvil/');
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
