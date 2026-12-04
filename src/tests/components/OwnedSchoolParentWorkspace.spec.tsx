import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import useAuthStore from '../../store/useAuthStore';
import OwnedSchoolParentWorkspace from '../../pages/school/OwnedSchoolParentWorkspace';
import {listOwnedSchoolParentChildren,readOwnedSchoolParentChild} from '../../services/ownedSchoolService';
vi.mock('../../components/common/TinyStepsBrand',()=>({default:()=> <div>Brand</div>}));
vi.mock('../../services/ownedSchoolService',()=>({listOwnedSchoolParentChildren:vi.fn(),readOwnedSchoolParentChild:vi.fn()}));
const child=(id:string)=>({child:{organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:id,displayName:id,admissionNumber:'TS-C1-0001',admissionDate:'2026-12-04',sectionId:'K1-A',className:'K1',sectionName:'A'},schoolName:'Synthetic school',academicYearLabel:'2026–27',asOf:'2026-12-04'});
function mount(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter><OwnedSchoolParentWorkspace/></MemoryRouter></QueryClientProvider>);}
describe('school parent workspace',()=>{
 beforeEach(()=>{vi.clearAllMocks();useAuthStore.setState({user:{uid:'parent',email:'parent@example.test',displayName:'Parent',role:'parent'},authStatus:'authenticated',isLoading:false});});
 afterEach(cleanup);
 it('empty discovery never fetches arbitrary profiles',async()=>{vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([]);mount();expect(await screen.findByText('No current school access')).toBeInTheDocument();expect(readOwnedSchoolParentChild).not.toHaveBeenCalled();});
 it('selects only server-discovered children and verifies selected profile',async()=>{vi.mocked(listOwnedSchoolParentChildren).mockResolvedValue([child('Child A'),child('Child B')]);vi.mocked(readOwnedSchoolParentChild).mockImplementation(async scope=>child(scope.learnerPersonId));mount();expect(await screen.findByRole('heading',{name:'Child A'})).toBeInTheDocument();fireEvent.change(screen.getByLabelText('Select child'),{target:{value:JSON.stringify(['owned-school-c1','2026-27','Child B'])}});expect(await screen.findByRole('heading',{name:'Child B'})).toBeInTheDocument();expect(screen.queryByRole('heading',{name:'Child A'})).not.toBeInTheDocument();});
});
