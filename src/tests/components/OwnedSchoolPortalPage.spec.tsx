import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useAuthStore from '../../store/useAuthStore';
import OwnedSchoolPortalPage from '../../pages/school/OwnedSchoolPortalPage';

vi.mock('../../pages/school/OwnedSchoolDirectory',()=>({default:({mode}:{mode:string})=><div>Server-authorized directory: {mode}</div>}));
vi.mock('../../pages/school/OwnedSchoolTeacherWorkspace',()=>({default:({uid}:{uid:string})=><div>Teacher workspace for {uid}</div>}));
vi.mock('../../components/common/TinyStepsBrand',()=>({default:()=> <div>Brand</div>}));
vi.mock('../../lib/auth',()=>({performAppLogout:vi.fn()}));

function mount(){
  return render(<MemoryRouter initialEntries={['/school/owned']}><Routes><Route path="/school/owned" element={<OwnedSchoolPortalPage/>}/><Route path="/school/owned/login" element={<div>School login</div>}/></Routes></MemoryRouter>);
}
describe('Owned school account context',()=>{
  beforeEach(()=>useAuthStore.setState({user:null,authStatus:'initializing',isLoading:true}));
  it('waits for auth restoration before rendering any directory',async()=>{
    mount();expect(screen.getByText('Verifying your access…')).toBeInTheDocument();
    expect(screen.queryByText(/Server-authorized directory/)).not.toBeInTheDocument();
    await act(async()=>useAuthStore.setState({user:null,authStatus:'unauthenticated',isLoading:false}));
    expect(await screen.findByText('School login')).toBeInTheDocument();
  });
  it('uses the existing account role and delegates scoped access to the backend',()=>{
    useAuthStore.setState({user:{uid:'head-teacher',email:'teacher@example.test',displayName:'Teacher',role:'teacher'},authStatus:'authenticated',isLoading:false});
    mount();
    expect(screen.getByText('Server-authorized directory: head')).toBeInTheDocument();
    expect(screen.queryByText('School partnerships')).not.toBeInTheDocument();
    expect(useAuthStore.getState().user?.role).toBe('teacher');
  });
});

it('allows teacher workspace selection without changing global account role',()=>{
 useAuthStore.setState({user:{uid:'scoped-school-teacher',email:'teacher@example.test',displayName:'Teacher',role:'parent'},authStatus:'authenticated',isLoading:false});
 mount();
 fireEvent.click(screen.getByRole('button',{name:'Teacher workspace'}));
 expect(screen.getByText('Teacher workspace for scoped-school-teacher')).toBeInTheDocument();
 expect(screen.queryByText('Server-authorized directory: head')).not.toBeInTheDocument();
 expect(useAuthStore.getState().user?.role).toBe('parent');
});
