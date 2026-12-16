import { expect, test } from '@playwright/test';

const postIds = ['C5SVoj6yBDA', 'C9upmijSvil', 'C_cc7gXSQl2', 'Dc2203bI_30'];

for (const width of [320, 390, 768, 1366]) {
  test('Dundigal automatically lazy-loads a one-row Instagram gallery at '+width+'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const requests: string[] = [];
    await page.route('https://www.instagram.com/**', route => {
      requests.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<p>School post</p>' });
    });
    await page.goto('/schools/dundigal');
    const section = page.getByRole('region', { name: 'Life at Little Champs' });
    const gallery = section.getByRole('region', { name: 'School Instagram gallery' });
    const cards = gallery.locator('[data-instagram-post]');
    await expect(cards).toHaveCount(4);
    await expect(gallery.locator('iframe')).toHaveCount(0);
    expect(requests).toEqual([]);
    await expect(section.getByRole('button', { name: /View.*posts|Hide posts/ })).toHaveCount(0);
    await expect(section.locator('dialog')).toHaveCount(0);
    await gallery.scrollIntoViewIfNeeded();
    for (const [index,post] of postIds.entries()) {
      const card=cards.nth(index);
      await card.scrollIntoViewIfNeeded();
      const frame=card.locator('iframe');
      await expect(frame).toHaveAttribute('src','https://www.instagram.com/p/'+post+'/embed/');
      await expect(frame).toHaveAttribute('loading','lazy');
      await frame.scrollIntoViewIfNeeded();
      await expect.poll(()=>requests.includes('https://www.instagram.com/p/'+post+'/embed/')).toBe(true);
      await expect(card.getByRole('link',{name:'Open post '+(index+1)+' on Instagram'})).toHaveAttribute('href','https://www.instagram.com/p/'+post+'/');
    }
    await expect(gallery.locator('iframe')).toHaveCount(4);
    const row=await cards.evaluateAll(nodes=>nodes.map(node=>({top:node.getBoundingClientRect().top,left:node.getBoundingClientRect().left})));
    expect(row.every(card=>Math.abs(card.top-row[0].top)<2)).toBe(true);
    expect(row.every((card,index)=>index===0||card.left>row[index-1].left)).toBe(true);
    // Keep the section compact and avoid equal-height blank padding for landscape media.
    const spacing=await section.locator('.lc-social-inner').evaluate(node=>parseFloat(getComputedStyle(node).paddingTop));
    expect(spacing).toBeLessThanOrEqual(36);
    const media=await cards.locator('.lc-social-media').evaluateAll(nodes=>nodes.map(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height})));
    expect(media[3].height).toBeLessThan(media[2].height);
    expect(Math.abs(media[2].height-(media[2].width*16/9+70))).toBeLessThan(3);
    expect(Math.abs(media[3].height-(media[3].width*9/16+205))).toBeLessThan(3);
    const sizing=await gallery.evaluate(node=>({width:node.clientWidth,content:node.scrollWidth}));
    if(width===1366) expect(sizing.content).toBeLessThanOrEqual(sizing.width+1);
    else expect(sizing.content).toBeGreaterThan(sizing.width);
    const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
    expect(layout.content).toBeLessThanOrEqual(layout.width+1);
  });
}
