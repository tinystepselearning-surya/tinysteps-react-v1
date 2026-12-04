// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {SchoolEnquirySubmission} from '../../lib/publicSchoolEnquiryForm.js';
const {invoke,callable,track,regional}=vi.hoisted(()=>({invoke:vi.fn(),callable:vi.fn(),track:vi.fn(),regional:vi.fn()}));
vi.mock('firebase/functions',()=>({httpsCallable:callable}));
vi.mock('../../lib/firebaseConfig',()=>({getRegionalFunctions:regional}));
vi.mock('../../lib/analytics',()=>({trackEvent:track}));
const payload:SchoolEnquirySubmission={requestId:'f90e4c97-dfaa-4b12-90b7-473b65eebd1b',campusSlug:'dundigal',parentName:'Synthetic Parent',childName:'Synthetic Child',phone:'+919876543210',programmeInterest:'k1',intent:'campus-visit',contactPermission:true,sourcePath:'/schools/dundigal/admissions'};
const enquiryId='1796385600000-0123456789abcdef0123456789abcdef';
describe('published school enquiry adapter',()=>{
 beforeEach(()=>{vi.resetModules();vi.clearAllMocks();invoke.mockReset();callable.mockReturnValue(invoke);regional.mockReturnValue({});vi.stubEnv('VITE_OWNED_SCHOOL_ENQUIRY_ENABLED','false');});
 afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
 it('defaults to unavailable and never enables a different campus',async()=>{
  const {getSchoolEnquirySubmitter}=await import('../../lib/ownedSchoolPublicEnquiry');
  expect(getSchoolEnquirySubmitter('dundigal')).toBeUndefined();
  vi.stubEnv('VITE_OWNED_SCHOOL_ENQUIRY_ENABLED','true');
  expect(getSchoolEnquirySubmitter('unpublished')).toBeUndefined();expect(callable).not.toHaveBeenCalled();
 });
 it('passes the real contract and emits conversion only after valid receipt, with exact retry deduplication',async()=>{
  vi.stubEnv('VITE_OWNED_SCHOOL_ENQUIRY_ENABLED','true');
  const {getSchoolEnquirySubmitter}=await import('../../lib/ownedSchoolPublicEnquiry');
  const submit=getSchoolEnquirySubmitter('dundigal')!;
  invoke.mockRejectedValueOnce(new Error('Synthetic transport failure')).mockResolvedValueOnce({data:{enquiryId:'fake'}}).mockResolvedValue({data:{enquiryId}});
  await expect(submit(payload)).rejects.toThrow();expect(track).not.toHaveBeenCalled();
  await expect(submit(payload)).rejects.toThrow();expect(track).not.toHaveBeenCalled();
  await expect(submit(payload)).resolves.toEqual({enquiryId});
  await expect(submit(payload)).resolves.toEqual({enquiryId});
  expect(regional).toHaveBeenCalledWith('asia-south1');expect(callable).toHaveBeenCalledWith({},'ownedSchoolSubmitPublicEnquiry');
  expect(invoke.mock.calls.every(([body])=>body.requestId===payload.requestId&&body.phone===payload.phone&&body.programmeInterest==='k1'&&body.intent==='campus-visit')).toBe(true);
  expect(track).toHaveBeenCalledTimes(1);
  expect(track).toHaveBeenCalledWith('school_enquiry_submitted',{category:'owned_school',item_id:'dundigal',item_type:'k1',intent:'campus-visit'});
 });
 it('keeps only approved campaign and coarse referral attribution',async()=>{
  const {classifySchoolEnquiryAttribution:classify}=await import('../../lib/ownedSchoolPublicEnquiry');
  expect(classify('?utm_source=google&utm_medium=organic&utm_campaign=dundigal_local_school_gbp','')).toEqual({channel:'google-business-profile',campaign:'google-business-profile'});
  expect(classify('?utm_source=google&utm_medium=cpc&utm_campaign=dundigal_local_school_search_admissions','')).toEqual({channel:'google-ads',campaign:'google-search-ads'});
  expect(classify('?utm_campaign=private%40example.test','https://chatgpt.com/c/private')).toEqual({channel:'ai-search',campaign:null});
  expect(classify('','https://google.com.attacker.test/private')).toEqual({channel:'referral',campaign:null});
 });
});
