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
