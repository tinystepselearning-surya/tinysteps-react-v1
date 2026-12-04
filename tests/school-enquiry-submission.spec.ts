import {expect,test} from '@playwright/test';
import type {SchoolEnquirySubmission} from '../src/lib/publicSchoolEnquiryForm.js';

// Enabled only in the explicitly isolated transport-contract job. No requests
// are made to a real school or Firebase production endpoint.
test.skip(process.env.VITE_OWNED_SCHOOL_ENQUIRY_ENABLED!=='true'||process.env.VITE_FIREBASE_PROJECT_ID!=='demo-tinysteps-owned-school'||process.env.VITE_USE_FUNCTIONS_EMULATOR!=='true','Isolated flagged browser test only');
// Prevent the production-mode fixture from sending synthetic visits or form data
// to external services. The callable-specific mock registered in each test
// takes precedence over this general network boundary.
test.beforeEach(async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(!['localhost','127.0.0.1'].includes(url.hostname)){await route.abort();return;}
  await route.continue();
 });
});
const campus='/schools/dundigal';
const receipt='1796385600000-0123456789abcdef0123456789abcdef';
for(const width of [390,1366]){
 test('shared school enquiry adapter: retry and confirmed response at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:850});
  const requests:Array<SchoolEnquirySubmission>=[];
  await page.route('**/ownedSchoolSubmitPublicEnquiry',async route=>{
   const req=route.request(),url=new URL(req.url());
   expect(['127.0.0.1','localhost']).toContain(url.hostname);
   expect(url.pathname).toContain('/demo-tinysteps-owned-school/asia-south1/');
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type, authorization, x-firebase-appcheck, firebase-instance-id-token'}});return;}
   requests.push(req.postDataJSON().data);
   const headers={'access-control-allow-origin':'*','content-type':'application/json'};
   if(requests.length===1){await route.fulfill({status:503,headers,json:{error:{status:'UNAVAILABLE',message:'Synthetic failure'}}});return;}
   await route.fulfill({status:200,headers,json:{result:{enquiryId:receipt}}});
  });
  await page.goto(campus,{waitUntil:'domcontentloaded'});
  const form=page.getByRole('form',{name:"Begin your child's journey with us"});
  await expect(form).toBeVisible();
  await form.getByLabel("Parent's name").fill('Synthetic Parent');
  await form.getByLabel("Child's name").fill('Synthetic Child');
  await form.getByLabel('Mobile number').fill('9876543210');
  await page.getByRole('link',{name:'Enquire about K1',exact:true}).click();
  await page.getByRole('link',{name:'Request a campus visit',exact:true}).click();
  await expect(form.getByRole('radio',{name:'K1 4–5 years'})).toBeChecked();
  await expect(form.getByRole('radio',{name:'Campus visit',exact:true})).toBeChecked();
  await form.getByRole('checkbox').check();
  await form.getByRole('button',{name:'Submit enquiry',exact:true}).click();
  await expect(form.getByRole('alert')).toContainText('could not confirm receipt');
  await expect(form.getByLabel("Parent's name")).toHaveValue('Synthetic Parent');
  await expect(form.getByLabel("Child's name")).toHaveValue('Synthetic Child');
  expect(requests).toHaveLength(1);
  await form.getByRole('button',{name:'Submit enquiry',exact:true}).click();
  await expect(page.getByText('Thank you for your enquiry.')).toBeVisible();
  await expect(page.getByText('Reference: '+receipt)).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual(requests[1]);
  expect(requests[0]).toMatchObject({campusSlug:'dundigal',phone:'+919876543210',programmeInterest:'k1',intent:'campus-visit',contactPermission:true,sourcePath:campus});
  expect(requests[0].requestId).toMatch(/^[a-f0-9-]{36}$/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
 });
}
test('all published detail pages share the enabled adapter',async({page})=>{
 for(const path of ['/pre-primary','/daycare','/curriculum','/admissions','/contact']){
  await page.goto(campus+path,{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('form',{name:"Begin your child's journey with us"}).getByRole('button',{name:'Submit enquiry',exact:true})).toBeEnabled();
 }
});
