import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import OwnedSchoolFamilyIntakes from '../../pages/school/OwnedSchoolFamilyIntakes';
const api=vi.hoisted(()=>({list:vi.fn(),save:vi.fn(),grant:vi.fn()}));
vi.mock('../../services/ownedSchoolFamilyIntakeService',()=>({listFamilyIntakes:api.list,saveFamilyIntake:api.save,setFamilyIntakeAccess:api.grant}));
vi.mock('../../pages/school/OwnedSchoolFamilyReview',()=>({default:()=>null}));
vi.mock('@components/ui/button',()=>({Button:({children,variant,...props}:any)=><button {...props}>{children}</button>}));
const record=()=>({organisationId:'owned-school-c01',intakeId:'TEST-001',classLabel:'Nursery',revision:2,sourceNotes:'Synthetic',linkedParents:{father:null,mother:null},profile:{studentName:'Synthetic child',ageYears:null,dateOfBirth:null,father:{name:'Synthetic father',email:null,phones:['+919000000001']},mother:{name:'Synthetic mother',email:null,phones:['+919000000002','+919000000003']},unassignedPhones:[],primaryContactRole:null,primaryPhone:null}});
function mount(parent=false){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><OwnedSchoolFamilyIntakes uid="test-user" organisationId={parent?null:'owned-school-c01'} admin={!parent}/></QueryClientProvider>);}
afterEach(()=>{cleanup();vi.resetAllMocks();});
describe('Family onboarding',()=>{
 it('keeps missing fields blank and saves separate contacts and chosen primary phone',async()=>{
  api.list.mockResolvedValue({records:[record()],nextCursor:null});api.save.mockResolvedValue({saved:true});
  mount();fireEvent.click(await screen.findByRole('button',{name:'Edit details'}));
  expect((screen.getByLabelText('Age (years, if known)') as HTMLInputElement).value).toBe('');
  expect((screen.getByLabelText('Primary contact person') as HTMLSelectElement).value).toBe('');
  fireEvent.change(screen.getByLabelText('Mother email'),{target:{value:'mother@example.test'}});
  fireEvent.change(screen.getByLabelText('Primary contact person'),{target:{value:'mother'}});
  fireEvent.change(screen.getByLabelText('Primary phone'),{target:{value:'+919000000003'}});
  fireEvent.click(screen.getByRole('button',{name:'Save family details'}));
  await waitFor(()=>expect(api.save).toHaveBeenCalledTimes(1));
  const [r,p,parent]=api.save.mock.calls[0];expect(r.revision).toBe(2);expect(parent).toBe(false);
  expect(p.father.phones).toEqual(['+919000000001']);expect(p.mother.email).toBe('mother@example.test');expect(p.primaryPhone).toBe('+919000000003');
 });
 it('parent edits use the restricted parent operation and expose no grant controls',async()=>{
  api.list.mockResolvedValue({records:[record()],nextCursor:null});api.save.mockResolvedValue({saved:true});mount(true);
  fireEvent.click(await screen.findByRole('button',{name:'Edit details'}));
  expect(screen.queryByText('Reviewed father account UID')).toBeNull();
  fireEvent.change(screen.getByLabelText('Age (years, if known)'),{target:{value:'3'}});
  fireEvent.click(screen.getByRole('button',{name:'Save family details'}));
  await waitFor(()=>expect(api.save).toHaveBeenCalled());expect(api.save.mock.calls[0][2]).toBe(true);
 });
 it('failed authorization hides every cached student record',async()=>{
  api.list.mockRejectedValue(new Error('Denied'));mount();
  await screen.findByRole('alert');expect(screen.queryByText('Synthetic child')).toBeNull();
 });
});
