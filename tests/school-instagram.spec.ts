import { expect, test } from '@playwright/test';

const postIds = ['C5SVoj6yBDA', 'C9upmijSvil', 'C_cc7gXSQl2', 'Dc2203bI_30'];

for (const width of [320, 390, 768, 1366]) {
  test('Dundigal displays four inline Instagram posts only on demand at '+width+'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const requests: string[] = [];
    await page.route('https://www.instagram.com/**', route => {
      requests.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<p>School post</p>' });
    });
    await page.goto('/schools/dundigal');
    const section = page.getByRole('region', { name: 'Life at Little Champs' });
    await section.scrollIntoViewIfNeeded();
    const viewer = section.locator('iframe');
    const trigger = section.getByRole('button', { name: 'View 4 posts' });
    await expect(viewer).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(requests).toEqual([]);
    await trigger.click();
    const hide = section.getByRole('button', { name: 'Hide posts' });
    await expect(hide).toHaveAttribute('aria-expanded','true');
    await expect(viewer).toHaveCount(4);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    for (const [index,post] of postIds.entries()) {
      const frame = viewer.nth(index);
      await expect(frame).toHaveAttribute('src','https://www.instagram.com/p/'+post+'/embed/');
      await expect(frame).toHaveAttribute('loading','lazy');
      await expect(section.getByRole('link',{name:'Open post '+(index+1)+' on Instagram'})).toHaveAttribute('href','https://www.instagram.com/p/'+post+'/');
      await frame.scrollIntoViewIfNeeded();
      await expect.poll(()=>requests.includes('https://www.instagram.com/p/'+post+'/embed/')).toBe(true);
      const bounds=await frame.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
    }
    const [first,second]=await Promise.all([viewer.nth(0).boundingBox(),viewer.nth(1).boundingBox()]);
    if(width>=768) expect(Math.abs(first!.y-second!.y)).toBeLessThan(2);
    else expect(second!.y).toBeGreaterThan(first!.y+first!.height);
    const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
    expect(layout.content).toBeLessThanOrEqual(layout.width+1);
    await hide.click();
    await expect(viewer).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded','false');
    await expect(trigger).toBeFocused();
  });
}
