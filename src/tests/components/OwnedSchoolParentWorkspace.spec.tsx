import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import useAuthStore from '../../store/useAuthStore';
import OwnedSchoolParentWorkspace from '../../pages/school/OwnedSchoolParentWorkspace';
import {listOwnedSchoolParentChildren,readOwnedSchoolParentChild,readOwnedSchoolParentAttendance,readOwnedSchoolParentFees} from '../../services/ownedSchoolService';
vi.mock('../../components/common/TinyStepsBrand',()=>({default:()=> <div>Brand</div>}));
vi.mock('../../services/ownedSchoolService',()=>({listOwnedSchoolParentChildren:vi.fn(),readOwnedSchoolParentChild:vi.fn(),readOwnedSchoolParentAttendance:vi.fn(),readOwnedSchoolParentFees:vi.fn(),readOwnedSchoolParentReceipt:vi.fn()}));
const child=(id:string)=>({child:{organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:id,displayName:id,admissionNumber:'TS-C1-0001',admissionDate:'2026-12-04',sectionId:'K1-A',className:'K1',sectionName:'A'},schoolName:'Synthetic school',academicYearLabel:'2026–27',asOf:'2026-12-04'});
function mount(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter><OwnedSchoolParentWorkspace/></MemoryRouter></QueryClientProvider>);}
describe('school parent workspace',()=>{
 beforeEach(()=>{vi.clearAllMocks();useAuthStore.setState({user:{uid:'parent',email:'parent@example.test',displayName:'Parent',role:'parent'},authStatus:'authenticated',isLoading:false});});
 afterEach(cleanup);
 it('empty discovery never fetches arbitrary profiles',async()=>{vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([]);mount();expect(await screen.findByText('No current school access')).toBeInTheDocument();expect(readOwnedSchoolParentChild).not.toHaveBeenCalled();});
 it('selects only server-discovered children and verifies selected profile',async()=>{vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([child('Child A'),child('Child B')]);vi.mocked(readOwnedSchoolParentChild).mockImplementation(async scope=>child(scope.learnerPersonId));mount();expect(await screen.findByRole('heading',{name:'Child A'})).toBeInTheDocument();fireEvent.change(screen.getByLabelText('Select child'),{target:{value:JSON.stringify(['owned-school-c1','2026-27','Child B'])}});expect(await screen.findByRole('heading',{name:'Child B'})).toBeInTheDocument();expect(screen.queryByRole('heading',{name:'Child A'})).not.toBeInTheDocument();});
});

it('loads attendance only on demand and never counts an unrecorded day as absent',async()=>{
 vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([child('Child A')]);vi.mocked(readOwnedSchoolParentChild).mockResolvedValue(child('Child A'));
 vi.mocked(readOwnedSchoolParentAttendance).mockResolvedValue({organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:'Child A',month:'2026-12',asOf:'2026-12-04',present:1,absent:0,recordedDays:1,days:[{day:'2026-12-04',status:'present'}]});
 mount();expect(await screen.findByRole('heading',{name:'Child A'})).toBeInTheDocument();expect(readOwnedSchoolParentAttendance).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'View attendance'}));expect(await screen.findByText('100.0%')).toBeInTheDocument();
 expect(screen.getByLabelText('2026-12-04: Present')).toBeInTheDocument();expect(screen.getByLabelText('2026-12-05: Outside reporting period')).toBeInTheDocument();
 expect(readOwnedSchoolParentAttendance).toHaveBeenCalledWith({organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:'Child A'},'2026-12');
 cleanup();
});

it('loads fee records only on demand and distinguishes no assessment from a zero balance',async()=>{
 vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([child('Child A')]);vi.mocked(readOwnedSchoolParentChild).mockResolvedValue(child('Child A'));
 vi.mocked(readOwnedSchoolParentFees).mockResolvedValue({organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:'Child A',currency:'INR',asOf:'2026-12-04',statement:null});
 mount();expect(await screen.findByRole('heading',{name:'Child A'})).toBeInTheDocument();expect(readOwnedSchoolParentFees).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'View fees'}));expect(await screen.findByText(/No fee assessment has been assigned/)).toBeInTheDocument();
 expect(readOwnedSchoolParentFees).toHaveBeenCalledWith({organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:'Child A'});cleanup();
});
