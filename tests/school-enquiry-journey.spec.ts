import { expect, test } from '@playwright/test';

const campus='/schools/dundigal';
for (const width of [320,390,1366]) {
  test('school enquiry preview is compact and class-aware at '+width+'px', async ({page})=>{
    await page.setViewportSize({width,height:850});
    await page.goto(campus,{waitUntil:'domcontentloaded'});
    const form=page.getByRole('form',{name:"Begin your child's journey with us"});
    await expect(form).toBeVisible();
    await form.getByLabel("Parent's name").fill('Sample Parent');
    await form.getByLabel("Child's name").fill('Sample Child');
    await form.getByLabel('Mobile number').fill('9876543210');
    await page.getByRole('link',{name:'Enquire about K1',exact:true}).click();
    await expect(form.getByRole('radio',{name:'K1 4–5 years'})).toBeChecked();
    await expect(form.getByLabel("Parent's name")).toHaveValue('Sample Parent');
    await page.getByRole('link',{name:'Request a campus visit',exact:true}).click();
    await expect(form.getByRole('radio',{name:'Campus visit',exact:true})).toBeChecked();
    await expect(form.getByRole('radio',{name:'K1 4–5 years'})).toBeChecked();
    await expect(form.getByLabel("Child's name")).toHaveValue('Sample Child');
    await expect(form.getByRole('button',{name:'Submit enquiry (preview)'})).toBeDisabled();
    await expect(form.getByRole('radio',{name:'Daycare',exact:true})).toBeVisible();
    const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
    expect(layout.content).toBeLessThanOrEqual(layout.width+1);
  });
}
test('detail pages preselect the relevant programme or visit purpose',async({page})=>{
  await page.goto(campus+'/daycare');
  await expect(page.getByRole('radio',{name:'Daycare',exact:true})).toBeChecked();
  await page.goto(campus+'/pre-primary');
  await page.getByRole('link',{name:'Enquire about K2',exact:true}).click();
  await expect(page.getByRole('radio',{name:'K2 5–6 years'})).toBeChecked();
  await page.goto(campus+'/contact');
  await expect(page.getByRole('radio',{name:'Campus visit',exact:true})).toBeChecked();
  await expect(page.getByRole('button',{name:'Submit enquiry (preview)'})).toBeDisabled();
});

for (const width of [320,390,768,1366]) {
  test('approved campus photos load and fit the school landing page at '+width+'px',async({page},testInfo)=>{
    await page.setViewportSize({width,height:850});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(campus,{waitUntil:'domcontentloaded'});
    const hero=page.locator('img[src="/images/schools/dundigal/indoor-playroom.webp"]');
    const portrait=page.locator('img[src="/images/schools/dundigal/priya-office.webp"]');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute('fetchpriority','high');
    await expect.poll(()=>hero.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(portrait).toHaveAttribute('loading','lazy');
    await portrait.scrollIntoViewIfNeeded();
    await expect.poll(()=>portrait.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
    const banner=page.locator('.lc-hero-photo');
    const title=page.getByRole('heading',{level:1});
    await expect(banner).toBeVisible();
    await expect(hero).toHaveCSS('object-fit','cover');
    const [heroBounds,titleBounds,bannerBounds]=await Promise.all([hero.boundingBox(),title.boundingBox(),banner.boundingBox()]);
    expect(heroBounds).not.toBeNull(); expect(titleBounds).not.toBeNull(); expect(bannerBounds).not.toBeNull();
    expect(titleBounds!.y).toBeGreaterThanOrEqual(bannerBounds!.y-1);
    expect(titleBounds!.y+titleBounds!.height).toBeLessThanOrEqual(bannerBounds!.y+bannerBounds!.height+1);
    if(width>767) {
      expect(heroBounds!.width).toBeGreaterThanOrEqual(width-2);
      expect(titleBounds!.y+titleBounds!.height).toBeLessThanOrEqual(heroBounds!.y+heroBounds!.height+1);
      if(width>=1000) expect(titleBounds!.x).toBeGreaterThan(width*.48);
    }
    else {
      expect(heroBounds!.x).toBeGreaterThanOrEqual(15);
      expect(heroBounds!.width).toBeGreaterThanOrEqual(width-33);
      expect(Math.abs(heroBounds!.width/heroBounds!.height-16/9)).toBeLessThan(0.03);
      expect(titleBounds!.y).toBeGreaterThanOrEqual(heroBounds!.y+heroBounds!.height);
      const actions=page.locator('.lc-hero-actions');
      await expect(actions).toHaveCSS('display','grid');
      const [first,second]=await Promise.all([actions.locator('a').nth(0).boundingBox(),actions.locator('a').nth(1).boundingBox()]);
      expect(first).not.toBeNull();expect(second).not.toBeNull();
      expect(Math.abs(first!.width-second!.width)).toBeLessThan(2);
      expect(first!.height).toBeGreaterThanOrEqual(44);expect(second!.height).toBeGreaterThanOrEqual(44);
    }
    for(const photo of [hero,portrait]) {
      const bounds=await photo.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(-1);
      expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
      const intrinsic=await photo.evaluate((img:HTMLImageElement)=>img.naturalWidth/img.naturalHeight);
      expect(Math.abs(intrinsic-1672/941)).toBeLessThan(0.03);
    }
    await expect(page.getByRole('heading',{name:'Meet Priya'})).toBeVisible();
    const topic=page.locator('.lc-founder-topic').filter({hasText:'Curriculum & pedagogy'});
    await topic.locator('summary').click();
    await expect(topic).toHaveAttribute('open','');
    await expect(topic.locator('p')).toBeVisible();
    await topic.locator('summary').click();
    const dock=page.getByRole('navigation',{name:'Explore Little Champs'});
    await expect(dock.getByRole('link',{name:/Meet Priya/})).toHaveAttribute('href','#meet-priya');
    await expect(dock.getByRole('link',{name:/Daycare/})).toHaveAttribute('href','#school-offering-daycare');
    await expect(dock.getByRole('link',{name:/Early years/})).toHaveAttribute('href','#early-years');
    await dock.getByRole('link',{name:/Early years/}).click();
    await expect(page).toHaveURL(/#early-years$/);
    await expect(page.locator('#early-years')).toBeInViewport();
    const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
    expect(layout.content).toBeLessThanOrEqual(layout.width+1);
    await expect(page.locator('.lc-hero-tagline')).toHaveText('A joyful start to learning.');
    const taglineLines=await page.locator('.lc-hero-tagline').evaluate(el=>el.getBoundingClientRect().height/parseFloat(getComputedStyle(el).lineHeight));
    expect(taglineLines).toBeLessThan(1.1);
    await expect(page.getByRole('region',{name:'Life at Little Champs'})).toBeVisible();
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',/indoor-playroom\.webp$/);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:testInfo.outputPath('school-landing-'+width+'.png'),fullPage:true,animations:'disabled'});
  });
}

// Exercise the complete public school route family, not just the campus homepage.
const routeCases = [
  {segment:'pre-primary',label:'Pre-primary'},
  {segment:'daycare',label:'Daycare'},
  {segment:'curriculum',label:'Our approach'},
  {segment:'contact',label:'Contact & visit'},
  {segment:'fees',label:'Fees'},
  {segment:'admissions',label:'Admissions'},
] as const;
for (const width of [320,390,768,1366]) {
  test('school route family preserves navigation and enquiry usability at '+width+'px', async ({page},testInfo)=>{
    await page.setViewportSize({width,height:850});
    await page.emulateMedia({reducedMotion:'reduce'});
    test.setTimeout(120_000);
    await page.goto(campus);
    for (const item of routeCases) {
      await page.goto(campus+'/'+item.segment);
      await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://tinystepslearning.com'+campus+'/'+item.segment);
      const menu=page.getByRole('button',{name:'Open school menu'});
      if(width<1024) {
        await menu.click();
        await expect(page.getByRole('navigation',{name:'School navigation'})).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
      }
      const enquiry=page.locator('#school-enquiry');
      await expect(enquiry).toBeVisible();
      if(item.segment==='fees') {
        await expect(enquiry.getByRole('link',{name:'Enquire about fees and admission'})).toHaveAttribute('href',campus+'/admissions#school-enquiry');
        await expect(enquiry.getByRole('form')).toHaveCount(0);
      } else await expect(enquiry.getByRole('form',{name:"Begin your child's journey with us"})).toBeVisible();
      await expect(enquiry.getByRole('link',{name:'Call the school'})).toHaveAttribute('href','tel:+919618398383');
      await expect(enquiry.getByRole('link',{name:'Enquire on WhatsApp'})).toHaveAttribute('href',/^https:\/\/wa\.me\/919618398383/);
      if(item.segment!=='fees') await expect(enquiry.getByRole('button',{name:'Submit enquiry (preview)'})).toBeDisabled();
      const faq=page.locator('details').last();
      await faq.locator('summary').click();
      await expect(faq).toHaveAttribute('open','');
      if(item.segment==='contact') {
        await expect(page.locator('iframe[title^="Google Maps location"]')).toHaveCount(0);
        await expect(page.getByRole('link',{name:'Open Google Maps for directions'})).toHaveAttribute('href',/^https:\/\/maps\.app\.goo\.gl\//);
      }
      const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
      expect(layout.content).toBeLessThanOrEqual(layout.width+1);
      await page.screenshot({path:testInfo.outputPath('school-landing-'+item.segment+'-'+width+'.png'),fullPage:true,animations:'disabled'});
    }
    await page.goto('/schools');
    await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
    const photo=page.locator('.lc-directory-photo img');
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(page.getByRole('link',{name:'Explore campus'})).toHaveAttribute('href',campus);
    await page.getByRole('link',{name:'Explore campus'}).click();
    await expect(page).toHaveURL(new RegExp(campus+'$'));
    await expect(page.locator('#school-landing-title')).toBeVisible();
  });
}
