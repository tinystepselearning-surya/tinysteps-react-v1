import { describe, expect, it } from 'vitest';
import { parsePreschoolTeacherInquiry } from '../../../functions/src/preschoolTeacherInquiryInput';
import { buildPreschoolJobSchema, PRESCHOOL_JOB_PATH, PRESCHOOL_JOB_FAQS } from '../../lib/preschoolRecruitment.js';
describe('preschool teacher enquiry contract', () => {
  const input = {name:'Test Candidate',phone:'+919999999999',sourcePath:PRESCHOOL_JOB_PATH};
  it('accepts only name, mobile and approved source path', () => {
    expect(parsePreschoolTeacherInquiry(input)).toEqual(input);
    expect(parsePreschoolTeacherInquiry({...input, sourcePath:'/careers'})).not.toBeNull();
    expect(parsePreschoolTeacherInquiry({...input, sourcePath:'/careers/preschool-teacher-dundigal'})).not.toBeNull();
    for (const bad of [{...input,name:' '},{...input,phone:'123'},{...input,sourcePath:'/admin'},{...input,stage:'closed'},{...input,adminNotes:'test'},{...input,campusSlug:'other'}]) {
      expect(parsePreschoolTeacherInquiry(bad)).toBeNull();
    }
  });
  it('describes the actual onsite role only', () => {
    expect(buildPreschoolJobSchema()).toMatchObject({'@type':'JobPosting',datePosted:'2026-12-04',baseSalary:{currency:'INR',value:{value:15000,unitText:'MONTH'}},employmentType:'OTHER',jobLocation:{address:{streetAddress:'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram',addressLocality:'Dundigal',addressCountry:'IN'},hasMap:'https://maps.app.goo.gl/fzqGiFbbZjFFZs1Z7'},totalJobOpenings:4,directApply:true});
    expect(buildPreschoolJobSchema()).not.toHaveProperty('jobLocationType');
    expect(buildPreschoolJobSchema()).not.toHaveProperty('validThrough');
    expect(buildPreschoolJobSchema()?.description).toContain('₹15,000 per month. 8:30 AM – 4:00 PM');
    expect(PRESCHOOL_JOB_FAQS.some(f=>f.answer.includes('₹15,000') && f.answer.includes('8:30 AM – 4:00 PM'))).toBe(true);
    expect(buildPreschoolJobSchema()?.description).toContain('Contract-based employment');
    expect(buildPreschoolJobSchema()?.description).toContain('Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram');
    expect(PRESCHOOL_JOB_FAQS.some(f=>f.answer.includes('Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram'))).toBe(true);
    expect(PRESCHOOL_JOB_FAQS.some(f=>f.answer.includes('name and mobile number'))).toBe(true);
  });
});
