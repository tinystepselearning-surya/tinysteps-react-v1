import {useState} from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import TinyStepsBrand from '../../components/common/TinyStepsBrand';
import { performAppLogout } from '../../lib/auth';
import { Button } from '@components/ui/button';
import OwnedSchoolDirectory from './OwnedSchoolDirectory';
import OwnedSchoolTeacherWorkspace from './OwnedSchoolTeacherWorkspace';

export default function OwnedSchoolPortalPage() {
  const navigate = useNavigate();
  const {user, authStatus} = useAuthStore();
  const logout = async () => {
    await performAppLogout('user-clicked-logout');
    navigate('/school/owned/login', {replace: true});
  };
  if (authStatus === 'initializing') return <p role="status" className="p-6">Verifying your access…</p>;
  if (authStatus !== 'authenticated' || !user) return <Navigate to="/school/owned/login" replace/>;
  // OwnedSchoolDirectory verifies current canonical membership through the server.
  // A signed-in account without an assignment receives no school records.
  return <main className="ts-app-page min-h-screen px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><TinyStepsBrand subtitle="School Management"/><div className="flex flex-wrap items-center gap-3">{user.role === 'schoolAdmin' && <Link to="/school" className="text-sm underline">School partnerships</Link>}<Button type="button" variant="outline" onClick={() => void logout()}>Logout</Button></div></header>
    <SchoolWorkspace key={user.uid} uid={user.uid}/>
  </div></main>;
}

function SchoolWorkspace({uid}:{uid:string}){
 const [view,setView]=useState<'head'|'teacher'>('head');
 return <div className="space-y-4">
  <nav aria-label="School workspace" className="flex flex-wrap gap-2"><Button type="button" variant={view==='head'?'default':'outline'} aria-pressed={view==='head'} onClick={()=>setView('head')}>School management</Button><Button type="button" variant={view==='teacher'?'default':'outline'} aria-pressed={view==='teacher'} onClick={()=>setView('teacher')}>Teacher workspace</Button></nav>
  {view==='head'?<OwnedSchoolDirectory mode="head"/>:<OwnedSchoolTeacherWorkspace uid={uid}/>}
 </div>;
}
