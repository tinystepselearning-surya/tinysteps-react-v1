import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import OwnedSchoolStudentProfile from '../../pages/school/OwnedSchoolStudentProfile';
import {readOwnedSchoolProfile,updateOwnedSchoolHealth,updateOwnedSchoolProfile,type OwnedSchoolStudentProfile as SchoolProfileData} from '../../services/ownedSchoolService';
vi.mock('../../components/ui/button',()=>({Button:({variant,...props}:any)=><button {...props}/> }));
vi.mock('../../pages/school/OwnedSchoolParentApprovals',()=>({default:()=>null}));
vi.mock('../../pages/school/OwnedSchoolAttendanceReports',()=>({StudentAttendanceMonth:()=>null}));
vi.mock('../../pages/school/OwnedSchoolFeeManagement',()=>({StudentSchoolFees:()=>null}));
vi.mock('../../services/ownedSchoolService',()=>({readOwnedSchoolProfile:vi.fn(),updateOwnedSchoolHealth:vi.fn(),updateOwnedSchoolProfile:vi.fn(),nominateOwnedSchoolGuardian:vi.fn()}));
const scope={organisationId:'owned-school-c01',yearId:'2026-27',learnerPersonId:'child'};
const profile=():SchoolProfileData=>({student:{...scope,sectionId:'K1-A',className:'K1',sectionName:'A',displayName:'Synthetic learner',status:'registered',admissionDate:'2026-12-04'},details:{revision:2,preferredLanguage:null,emergencyContact:null},contactGuardian:null,guardianNeedsReview:false,eligibleGuardians:[],canNominate:false});
function mount(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><OwnedSchoolStudentProfile uid="head" mode="head" scope={scope} onClose={()=>{}}/></QueryClientProvider>);}
beforeEach(()=>{vi.resetAllMocks();vi.mocked(readOwnedSchoolProfile).mockResolvedValue(profile());vi.mocked(updateOwnedSchoolHealth).mockResolvedValue();});
afterEach(cleanup);
it('old profiles show unknown health and save reviewed health separately from contacts',async()=>{
 mount();const blood=await screen.findByLabelText('Blood group');const allergies=screen.getByLabelText('Allergies');
 expect((blood as HTMLSelectElement).value).toBe('');expect((allergies as HTMLSelectElement).value).toBe('unknown');
 fireEvent.change(blood,{target:{value:'AB-'}});fireEvent.change(allergies,{target:{value:'reported'}});
 fireEvent.change(screen.getByLabelText('Reported allergy details'),{target:{value:'Peanuts'}});
 fireEvent.click(screen.getByLabelText('I confirm this information was checked with the parent or guardian and is permitted for school use.'));
 fireEvent.click(screen.getByRole('button',{name:'Save health details'}));
 await waitFor(()=>expect(updateOwnedSchoolHealth).toHaveBeenCalledWith(scope,{expectedRevision:2,health:{bloodGroup:'AB-',allergyStatus:'reported',allergyDetails:'Peanuts'},healthPermissionConfirmed:true}));
 expect(updateOwnedSchoolProfile).not.toHaveBeenCalled();
});
it('switching to none reported clears old allergy text and keeps the saved blood group',async()=>{
 const p=profile();p.details!.health={bloodGroup:'O+',allergyStatus:'reported',allergyDetails:'Peanuts'};vi.mocked(readOwnedSchoolProfile).mockResolvedValue(p);
 mount();await screen.findByLabelText('Reported allergy details');fireEvent.change(screen.getByLabelText('Allergies'),{target:{value:'none-reported'}});
 expect(screen.queryByLabelText('Reported allergy details')).toBeNull();
 fireEvent.click(screen.getByLabelText('I confirm this information was checked with the parent or guardian and is permitted for school use.'));
 fireEvent.click(screen.getByRole('button',{name:'Save health details'}));
 await waitFor(()=>expect(updateOwnedSchoolHealth).toHaveBeenCalledWith(scope,{expectedRevision:2,health:{bloodGroup:'O+',allergyStatus:'none-reported',allergyDetails:null},healthPermissionConfirmed:true}));
});
it('failed health updates show a refresh instruction and do not claim success',async()=>{
 vi.mocked(updateOwnedSchoolHealth).mockRejectedValue(new Error('revision conflict'));mount();await screen.findByLabelText('Blood group');
 fireEvent.click(screen.getByLabelText('I confirm this information was checked with the parent or guardian and is permitted for school use.'));
 fireEvent.click(screen.getByRole('button',{name:'Save health details'}));
 expect((await screen.findByRole('alert')).textContent).toContain('Refresh the profile before retrying');
});
it('inactive profiles expose no health form',async()=>{
 vi.mocked(readOwnedSchoolProfile).mockResolvedValue({...profile(),details:null});mount();await screen.findByText(/Operational contact details are unavailable/);
 expect(screen.queryByLabelText('Blood group')).toBeNull();expect(updateOwnedSchoolHealth).not.toHaveBeenCalled();
});
