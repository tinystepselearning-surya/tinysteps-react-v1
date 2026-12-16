import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@components/ui/button';
import { Card } from '@components/ui/card';
import { listOwnedSchoolCentres } from '../../services/ownedSchoolService';
import { useAuthStore } from '../../store/useAuthStore';
import { Inbox } from '../school/OwnedSchoolEnquiries';

export default function OfflineSchoolLeadsWorkspace() {
  const { user, authStatus } = useAuthStore();
  if (!user || authStatus !== 'authenticated') return <p>Sign in to access school enquiries.</p>;
  return <CentreEnquiries key={user.uid} uid={user.uid}/>;
}

function CentreEnquiries({uid}: {uid:string}) {
  const [selectedId,setSelectedId]=useState('');
  const query=useQuery({
    queryKey:['owned-school-directory',uid,'admin'],
    queryFn:()=>listOwnedSchoolCentres('admin'),
    staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always',
  });
  const centres=(query.data??[]).filter(item=>item.status==='active');
  const centre=centres.find(item=>item.organisationId===selectedId)??centres[0];
  return <section className="space-y-4">
    <Card className="space-y-4 p-5">
      <div><h1 className="text-xl font-bold">Offline School Leads &amp; Enquiries</h1><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">New → Contacted → Follow-up / Campus visit → Admission confirmed / Closed.</p></div>
      {query.isFetching ? <p role="status">Verifying school access…</p> : query.isError ? <div role="alert">School access unavailable. <Button type="button" variant="outline" onClick={()=>void query.refetch()}>Retry</Button></div> : centres.length===0 ? <p>No active owned school centres configured.</p> : <label className="block max-w-md text-sm font-semibold">School centre<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3" value={centre.organisationId} onChange={event=>setSelectedId(event.target.value)}>{centres.map(item=><option key={item.organisationId} value={item.organisationId}>{item.name} · {item.centreCode}</option>)}</select></label>}
    </Card>
    {!query.isFetching&&!query.isError&&centre&&<Card className="p-4 sm:p-5"><Inbox key={centre.organisationId} uid={uid} mode="admin" organisationId={centre.organisationId}/></Card>}
  </section>;
}
