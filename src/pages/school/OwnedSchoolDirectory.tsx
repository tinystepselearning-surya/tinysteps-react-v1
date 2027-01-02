import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Building2, RefreshCw } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Card } from '@components/ui/card';
import { listOwnedSchoolCentres, type OwnedSchoolMode } from '../../services/ownedSchoolService';
import { useAuthStore } from '../../store/useAuthStore';
import OwnedSchoolStudentDirectory from './OwnedSchoolStudentDirectory';
import {OwnedSchoolCreateCentre,OwnedSchoolManageHead} from './OwnedSchoolCentreAdmin';
import {OwnedSchoolTeacherAccess} from './OwnedSchoolTeacherManagement';
import OwnedSchoolEnquiries from './OwnedSchoolEnquiries';
import OwnedSchoolFamilyIntakes from './OwnedSchoolFamilyIntakes';

export default function OwnedSchoolDirectory({mode}: {mode: OwnedSchoolMode}) {
  const {user, authStatus} = useAuthStore();
  if (!user || authStatus !== 'authenticated') return <p>Sign in to access your school workspace.</p>;
  // Reset selection on account/context changes. Never share another account's cached results.
  return <CentreDirectory key={`${user.uid}:${mode}`} uid={user.uid} mode={mode}/>;
}

function CentreDirectory({uid, mode}: {uid: string; mode: OwnedSchoolMode}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['owned-school-directory', uid, mode],
    queryFn: () => listOwnedSchoolCentres(mode),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  const centres = query.data ?? [];
  const centre = centres.find(item => item.organisationId === selectedId) ?? centres[0];
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{mode === 'admin' ? 'Owned Schools' : 'My School'}</h1>
          <p className="mt-1 text-sm text-slate-500">{mode === 'admin' ? 'Tiny Steps operated school centres' : 'Your assigned Tiny Steps school centres'}</p>
        </div>
        <Button type="button" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4"/> Refresh
        </Button>
      </div>
      {mode==='admin'&&!query.isFetching&&!query.isError&&query.data&&<OwnedSchoolCreateCentre onSaved={created=>{setSelectedId(created.organisationId);void query.refetch();}}/>}
      {query.isFetching ? <Card className="p-5" role="status">Verifying school access…</Card>
        : query.isError ? <Card className="p-5" role="alert">Could not verify school access. Refresh or contact the Tiny Steps administrator.</Card>
        : !centre ? <Card className="space-y-2 p-6"><h2 className="font-semibold">{mode === 'admin' ? 'No owned school centres configured' : 'No owned school centre assigned'}</h2><p className="text-sm text-slate-500">{mode === 'admin' ? 'The school record must be reviewed and provisioned before operations can begin.' : 'Contact the Tiny Steps administrator if you expect access to a school.'}</p></Card>
        : <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Card className="space-y-2 p-4">
            <h2 className="text-sm font-semibold">School centres</h2>
            {centres.map(item => <button key={item.organisationId} type="button" aria-pressed={centre.organisationId === item.organisationId} onClick={() => setSelectedId(item.organisationId)} className={`block w-full rounded-lg border p-3 text-left ${centre.organisationId === item.organisationId ? 'border-violet-500 bg-violet-50 text-slate-900' : 'border-slate-200'}`}><span className="block font-medium break-words">{item.name}</span><span className="text-sm text-slate-500">{item.centreCode} · {item.status}</span></button>)}
          </Card>
          <Card className="space-y-4 p-5">
            <div className="flex items-start gap-3"><Building2 className="h-6 w-6 shrink-0" aria-hidden="true"/><div className="min-w-0"><h2 className="text-xl font-semibold break-words">{centre.name}</h2><p className="text-sm text-slate-500">Centre code: {centre.centreCode}</p><p className="mt-1 text-sm capitalize">Status: {centre.status}</p></div></div>
            {mode==='admin'&&<OwnedSchoolManageHead key={centre.organisationId+':'+centre.status} centre={centre}/>}
            {mode==='admin'&&<OwnedSchoolTeacherAccess key={centre.organisationId+':'+centre.status} centre={centre}/>}
            {centre.status==='active'&&<OwnedSchoolFamilyIntakes key={centre.organisationId+':families'} uid={uid} organisationId={centre.organisationId} admin={mode==='admin'}/>}
            {centre.status==='active'&&<OwnedSchoolEnquiries key={centre.organisationId} uid={uid} mode={mode} organisationId={centre.organisationId}/>}
            {centre.status === 'active' ? <OwnedSchoolStudentDirectory key={centre.organisationId} uid={uid} mode={mode} organisationId={centre.organisationId}/> : <p className="border-t pt-4 text-sm text-slate-500">Student directory is unavailable for inactive centres.</p>}
          </Card>
        </div>}
    </section>
  );
}
