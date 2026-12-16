import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeadsInquiriesWorkspace, { type LeadsWorkspaceView } from '../../pages/admin/LeadsInquiriesWorkspace';

const { centres, list, update, erase } = vi.hoisted(() => ({
  centres: vi.fn(), list: vi.fn(), update: vi.fn(), erase: vi.fn(),
}));
vi.mock('../../store/useAuthStore', () => ({ useAuthStore: () => ({ user: {uid:'admin-test'}, authStatus:'authenticated' }) }));
vi.mock('../../services/ownedSchoolService', () => ({
  listOwnedSchoolCentres: centres, listOwnedSchoolEnquiries: list,
  updateOwnedSchoolEnquiry: update, eraseOwnedSchoolEnquiry: erase,
}));
vi.mock('../../pages/admin/LeadsInquiriesWorkspaceV2', () => ({
  default: ({view,onViewChange}:{view:string;onViewChange:(v:string)=>void}) => <div>Online workspace: {view}<button onClick={()=>onViewChange('demos')}>Legacy tools</button></div>,
}));

function Harness() {
  const [view,setView]=useState<LeadsWorkspaceView>('leads');
  return <LeadsInquiriesWorkspace view={view} onViewChange={setView}/>;
}
function mount() {
  return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><Harness/></QueryClientProvider>);
}
const row = {enquiryId:'synthetic-1',parentName:'Synthetic parent',childName:'Synthetic child',phone:'+919000000001',programmeInterest:'k1',intent:'campus-visit',sourcePath:'/schools/dundigal',attribution:{channel:'direct',campaign:null},status:'follow-up',assignedPersonId:null,followUpDate:'2000-01-01',duplicateOf:null,revision:0,history:[],createdMs:1700000000000,updatedMs:1700000000000};

describe('central enquiry workspace',()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    centres.mockResolvedValue([
      {organisationId:'centre-a',name:'Little Champs',centreCode:'C01',status:'active',operatingModel:'owned'},
      {organisationId:'centre-b',name:'Second campus',centreCode:'C02',status:'active',operatingModel:'owned'},
      {organisationId:'paused',name:'Paused campus',centreCode:'C03',status:'paused',operatingModel:'owned'},
    ]);
    list.mockImplementation(async (organisationId:string)=>({organisationId,actorPersonId:'admin-person',managers:[],newCount:0,newCountComplete:true,enquiries:organisationId==='centre-a'?[row,{...row,enquiryId:'synthetic-2',childName:'Closed child',status:'closed'}]:[],nextCursor:null}));
  });
  it('keeps school reads out of online and legacy views and reuses the scoped school inbox',async()=>{
    mount();
    expect(screen.getByText('Online workspace: leads')).toBeTruthy();
    expect(centres).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Legacy tools'}));
    expect(screen.getByText('Online workspace: demos')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Offline school enquiries'}));
    await screen.findByText('Synthetic child · K1');
    expect(centres).toHaveBeenCalledWith('admin');
    expect(list).toHaveBeenCalledWith('centre-a',{afterId:null,status:'all',programme:'all',search:''});
    expect(screen.queryByText('Online workspace: demos')).toBeNull();
    expect(screen.queryByRole('option',{name:/Paused campus/})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Follow-ups due (1)'}));
    expect(screen.queryByText('Closed child · K1')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Log contact / manage'}));
    expect(screen.getByLabelText('Follow-up date')).toBeTruthy();
    expect(screen.getByLabelText('Activity')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('School centre'),{target:{value:'centre-b'}});
    await screen.findByText('No enquiries in this batch.');
    expect(screen.getByRole('button',{name:'Follow-ups due (0)'})).toBeTruthy();
    expect(list).toHaveBeenCalledWith('centre-b',{afterId:null,status:'all',programme:'all',search:''});
    expect(screen.queryByText('Synthetic child · K1')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Online enquiries'}));
    await waitFor(()=>expect(screen.getByText('Online workspace: leads')).toBeTruthy());
  });
});
