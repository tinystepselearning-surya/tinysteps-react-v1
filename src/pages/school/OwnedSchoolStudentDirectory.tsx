import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@components/ui/button';
import OwnedSchoolAcademicSetup from './OwnedSchoolAcademicSetup';
import OwnedSchoolIntake from './OwnedSchoolIntake';
import OwnedSchoolStudentProfile from './OwnedSchoolStudentProfile';
import { OwnedSchoolAdmissionForms, OwnedSchoolRegistrationForm } from './OwnedSchoolAdmissionForms';
import { listOwnedSchoolYears, readOwnedSchoolRoster, type OwnedSchoolMode } from '../../services/ownedSchoolService';

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const queryOptions = {staleTime: 0, gcTime: 0, retry: false as const, refetchOnMount: 'always' as const, refetchOnWindowFocus: 'always' as const};

export default function OwnedSchoolStudentDirectory({uid, mode, organisationId}: {uid: string; mode: OwnedSchoolMode; organisationId: string}) {
  const [selectedYear, setSelectedYear] = useState('');
  const years = useQuery({
    ...queryOptions,
    queryKey: ['owned-school-years', uid, mode, organisationId],
    queryFn: () => listOwnedSchoolYears(organisationId),
  });
  const available = years.data ?? [];
  const yearId = available.some(item => item.yearId === selectedYear) ? selectedYear : available[0]?.yearId;
  return <section aria-label="Student information" className="space-y-4 border-t pt-4">
    <h3 className="text-lg font-semibold">Students</h3>
    {!years.isFetching && !years.isError && years.data && <OwnedSchoolAcademicSetup kind="year" organisationId={organisationId} onSaved={() => void years.refetch()}/>}
    {years.isFetching ? <p role="status" className="text-sm">Verifying academic year access…</p>
      : years.isError ? <div role="alert" className="space-y-2 text-sm"><p>Academic years could not be loaded. Refresh or contact the administrator.</p><Button type="button" variant="outline" onClick={() => void years.refetch()}>Retry</Button></div>
      : !yearId ? <p className="text-sm text-slate-500">No academic years configured for this school.</p>
      : <>
        <label className="block space-y-1 text-sm font-medium">Academic year
          <select className={inputClass} value={yearId} onChange={event => setSelectedYear(event.target.value)}>
            {available.map(item => <option key={item.yearId} value={item.yearId}>{item.label} ({item.status})</option>)}
          </select>
        </label>
        <Roster key={yearId} uid={uid} mode={mode} organisationId={organisationId} yearId={yearId}/>
      </>}
  </section>;
}

function Roster({uid, mode, organisationId, yearId}: {uid: string; mode: OwnedSchoolMode; organisationId: string; yearId: string}) {
  const [managedId, setManagedId] = useState<string | null>(null);
  const [profileId,setProfileId]=useState<string|null>(null);
  const [search, setSearch] = useState('');
  const [section, setSection] = useState('');
  const [status, setStatus] = useState<'all' | 'registered' | 'withdrawn'>('all');
  const roster = useQuery({...queryOptions, queryKey: ['owned-school-roster', uid, mode, organisationId, yearId], queryFn: () => readOwnedSchoolRoster(organisationId, yearId)});
  // Do not render cached student names during reauthorization or after an error.
  if (roster.isFetching) return <p role="status" className="text-sm">Verifying student directory access…</p>;
  if (roster.isError || !roster.data) return <div role="alert" className="space-y-2 text-sm"><p>The student directory could not be loaded. Refresh or contact the administrator.</p><Button type="button" variant="outline" onClick={() => void roster.refetch()}>Retry</Button></div>;
  const {students, sections, year} = roster.data;
  const managedStudent = students.find(item => item.learnerPersonId === managedId && item.status === 'registered');
  const needle = search.trim().toLowerCase();
  const filtered = students.filter(item => (!section || item.sectionId === section) && (status === 'all' || item.status === status) && (!needle || item.displayName.toLowerCase().includes(needle) || (item.admissionNumber ?? '').toLowerCase().includes(needle)));
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{students.filter(item => item.status === 'registered').length} registered · {students.filter(item => item.status === 'withdrawn').length} withdrawn{year.status === 'closed' ? ' · Closed year' : ''}</p><Button type="button" variant="outline" onClick={() => void roster.refetch()}>Refresh students</Button></div>
    {year.status === 'open' && <OwnedSchoolAcademicSetup kind="section" organisationId={organisationId} yearId={yearId} onSaved={() => void roster.refetch()}/>}
    <OwnedSchoolIntake uid={uid} mode={mode} year={year} sections={sections} onRegistrationSaved={()=>void roster.refetch()}/>
    <OwnedSchoolAdmissionForms mode={mode} year={year} sections={sections} onSaved={() => void roster.refetch()}/>
    {year.status === 'open' && managedStudent && <OwnedSchoolRegistrationForm key={managedStudent.learnerPersonId+':'+(managedStudent.revision??0)} student={managedStudent} year={year} sections={sections} onSaved={() => {setManagedId(null);void roster.refetch();}} onClose={() => setManagedId(null)}/>}
    {profileId&&students.some(item=>item.learnerPersonId===profileId)&&<OwnedSchoolStudentProfile key={profileId} uid={uid} mode={mode} scope={{organisationId,yearId,learnerPersonId:profileId}} onClose={()=>setProfileId(null)}/>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block space-y-1 text-sm font-medium sm:col-span-2">Search students
        <input type="search" className={inputClass} placeholder="Name or admission number" value={search} onChange={event => setSearch(event.target.value)} autoComplete="off"/>
      </label>
      <label className="block space-y-1 text-sm font-medium">Class and section
        <select className={inputClass} value={section} onChange={event => setSection(event.target.value)}><option value="">All sections</option>{sections.map(item => <option key={item.sectionId} value={item.sectionId}>{item.className} · {item.sectionName}</option>)}</select>
      </label>
      <label className="block space-y-1 text-sm font-medium">Status
        <select className={inputClass} value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="all">All</option><option value="registered">Registered</option><option value="withdrawn">Withdrawn</option></select>
      </label>
    </div>
    <p className="text-xs text-slate-500" role="status">Showing {filtered.length} of {students.length} students in this academic year.</p>
    {filtered.length === 0 ? <p className="rounded-md border p-4 text-sm text-slate-500">{students.length === 0 ? 'No student registrations in this academic year.' : 'No matching students.'}</p>
      : <ul className="divide-y rounded-md border">{filtered.map(item => <li key={item.learnerPersonId} className="flex flex-wrap items-start justify-between gap-2 p-3"><div className="min-w-0"><p className="break-words font-medium">{item.displayName}</p><p className="break-words text-sm text-slate-500">{item.admissionNumber ?? 'Admission number not assigned'} · {item.className} · {item.sectionName}</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-slate-100 px-2 py-1 text-xs capitalize text-slate-700">{item.status}</span><Button type="button" variant="outline" onClick={()=>{setManagedId(null);setProfileId(item.learnerPersonId);}}>Profile</Button>{year.status === 'open' && item.status === 'registered' && <Button type="button" variant="outline" onClick={() => {setProfileId(null);setManagedId(item.learnerPersonId);}}>Manage</Button>}</div></li>)}</ul>}
    <p className="text-xs text-slate-500">Central administrators can review families, reuse existing student identities or create a central learner profile. Parent account creation is available during family review; global profile editing remains in central Students & Enrollments.</p>
  </div>;
}
