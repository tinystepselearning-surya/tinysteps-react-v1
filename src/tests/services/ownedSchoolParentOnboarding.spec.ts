import {beforeEach,describe,expect,it,vi} from 'vitest';
const {call}=vi.hoisted(()=>({call:vi.fn()}));
vi.mock('../../lib/callFunctions',()=>({default:call}));
import {createReviewedSchoolParent} from '../../services/ownedSchoolService';
const input={email:' Parent@Example.Test ',displayName:' Reviewed Parent ',phoneCountryCode:'+91',phoneLocal:'1234567890'};
const response={success:true,uid:'synthetic-uid',email:'parent@example.test',role:'parent',resetLink:'https://example.test/synthetic-reset'};
describe('School parent onboarding delegates to canonical account creation',()=>{
 beforeEach(()=>call.mockReset());
 it('sends only parent role and reviewed details without a password or school grant',async()=>{
  call.mockResolvedValue(response);
  expect(await createReviewedSchoolParent(input)).toEqual({email:response.email,resetLink:response.resetLink});
  expect(call).toHaveBeenCalledExactlyOnceWith('adminCreateUser',{email:response.email,displayName:'Reviewed Parent',role:'parent',status:'active',phoneCountryCode:'+91',phoneLocal:'1234567890'});
 });
 it('recognizes a duplicate response without treating it as account creation',async()=>{
  call.mockResolvedValue({success:false,code:'already-exists',error:'private backend detail'});
  await expect(createReviewedSchoolParent(input)).rejects.toMatchObject({code:'already-exists',message:'Parent creation not confirmed'});
  expect(call).toHaveBeenCalledTimes(1);
 });
 it('rejects a mismatched role or email and does not retry',async()=>{
  call.mockResolvedValue({...response,role:'teacher'});
  await expect(createReviewedSchoolParent(input)).rejects.toThrow('Parent creation not confirmed');
  call.mockResolvedValue({...response,email:'different@example.test'});
  await expect(createReviewedSchoolParent(input)).rejects.toThrow('Parent creation not confirmed');
  expect(call).toHaveBeenCalledTimes(2);
 });
 it('distinguishes successful creation without a password setup link',async()=>{
  call.mockResolvedValue({...response,resetLink:null});
  expect(await createReviewedSchoolParent({email:response.email,displayName:'Parent'})).toEqual({email:response.email,resetLink:null});
  expect(call).toHaveBeenCalledExactlyOnceWith('adminCreateUser',{email:response.email,displayName:'Parent',role:'parent',status:'active'});
 });
});
