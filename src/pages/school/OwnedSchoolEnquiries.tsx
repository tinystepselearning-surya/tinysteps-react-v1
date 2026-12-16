import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {listOwnedSchoolEnquiries,updateOwnedSchoolEnquiry,eraseOwnedSchoolEnquiry,type SchoolEnquiryRow,type SchoolEnquiryStatus,type SchoolEnquiryProgramme,type SchoolEnquiryEventKind,type OwnedSchoolMode} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const statusLabels:Record<SchoolEnquiryStatus,string>={'new':'New','contacted':'Contacted','follow-up':'Follow-up','campus-visit':'Campus visit','admission-confirmed':'Admission confirmed','not-interested':'Not interested','closed':'Closed'};
const programmeLabels:Record<SchoolEnquiryProgramme,string>={'pre-k':'Pre-K','k1':'K1','k2':'K2','daycare':'Daycare','not-sure':'Help me choose'};
const transitions:Record<SchoolEnquiryStatus,SchoolEnquiryStatus[]>={new:['contacted','follow-up','campus-visit','admission-confirmed','not-interested','closed'],contacted:['follow-up','campus-visit','admission-confirmed','not-interested','closed'],'follow-up':['contacted','campus-visit','admission-confirmed','not-interested','closed'],'campus-visit':['contacted','follow-up','admission-confirmed','not-interested','closed'],'admission-confirmed':['closed','follow-up'],'not-interested':['follow-up','closed'],closed:['follow-up']};
const fmt=(ms:number)=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(ms));
export default function OwnedSchoolEnquiries({uid,mode,organisationId}:{uid:string;mode:OwnedSchoolMode;organisationId:string}){
 const [open,setOpen]=useState(false);
 return <section className="space-y-3 rounded-md border p-3"><Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide enquiries':'Enquiries'}</Button>{open&&<Inbox uid={uid} mode={mode} organisationId={organisationId}/>}</section>;
}
export function Inbox({uid,mode,organisationId}:{uid:string;mode:OwnedSchoolMode;organisationId:string}){
 const [searchDraft,setSearchDraft]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState<SchoolEnquiryStatus|'all'>('all'),[programme,setProgramme]=useState<SchoolEnquiryProgramme|'all'>('all');
 const [cursors,setCursors]=useState<Array<string|null>>([null]),[selected,setSelected]=useState('');
 const [dueOnly,setDueOnly]=useState(false);
 const filters={afterId:cursors[cursors.length-1],status,programme,search};
 const q=useQuery({queryKey:['owned-school-enquiries',uid,mode,organisationId,filters],queryFn:()=>listOwnedSchoolEnquiries(organisationId,filters),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const part=(type:string)=>today.find(p=>p.type===type)?.value??'';
 const dateKey=part('year')+'-'+part('month')+'-'+part('day');
 const isDue=(row:SchoolEnquiryRow)=>Boolean(row.followUpDate&&row.followUpDate<=dateKey&&!['admission-confirmed','not-interested','closed'].includes(row.status));
 const rows=q.data?.enquiries??[];
 const dueCount=rows.filter(isDue).length;
 const visibleRows=dueOnly?rows.filter(isDue):rows;
 function reset(){setCursors([null]);setSelected('');setDueOnly(false);}
 return <div data-clarity-mask="true" className="space-y-3"><h3 className="text-lg font-semibold">School enquiries</h3>
 <p className="text-xs text-slate-500">Public school enquiries only. Admission confirmation does not create an account or enrolment. Use the existing reviewed admissions workflow to register a child.</p>
 <form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();reset();setSearch(searchDraft.trim());if(search===searchDraft.trim()&&filters.afterId===null)void q.refetch();}}><label className="block text-sm sm:col-span-2">Search parent, child or mobile<input className={field} value={searchDraft} maxLength={120} onChange={e=>setSearchDraft(e.target.value)} autoComplete="off"/></label><Button type="submit" variant="outline">Search</Button><Button type="button" variant="outline" onClick={()=>{setSearchDraft('');setSearch('');setStatus('all');setProgramme('all');reset();}}>Clear filters</Button></form>
 <div className="grid gap-2 sm:grid-cols-2"><label className="block text-sm">Status<select className={field} value={status} onChange={e=>{setStatus(e.target.value as typeof status);reset();}}><option value="all">All statuses</option>{Object.entries(statusLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="block text-sm">Programme<select className={field} value={programme} onChange={e=>{setProgramme(e.target.value as typeof programme);reset();}}><option value="all">All programmes</option>{Object.entries(programmeLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
 {q.isFetching?<p role="status" className="text-sm">Checking enquiry access…</p>:q.isError||!q.data?<div role="alert" className="text-sm">Enquiries unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>:<>
 <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{q.data.newCount}{q.data.newCountComplete?'':'+'} new enquiries · page {cursors.length}</p><Button type="button" variant="outline" onClick={()=>{setSelected('');void q.refetch();}}>Refresh</Button></div>
 <div className="flex flex-wrap items-center gap-2"><Button type="button" variant={dueOnly?'default':'outline'} aria-pressed={dueOnly} onClick={()=>{setDueOnly(v=>!v);setSelected('');}}>{`Follow-ups due (${dueCount})`}</Button><span className="text-xs text-slate-500">Due today or overdue (IST) in this page only. Continue through remaining pages for more.</span></div>
 {visibleRows.length===0?<p className="text-sm">{dueOnly?'No due follow-ups in this page.':q.data.nextCursor?'No matches in this batch. Continue search.':'No enquiries in this batch.'}</p>:<ul className="divide-y rounded border">{visibleRows.map(r=><li key={r.enquiryId} className="space-y-2 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{r.childName} · {programmeLabels[r.programmeInterest]}</p><p className="text-sm">{r.parentName} · {r.phone}</p><p className="text-xs">{statusLabels[r.status]}{isDue(r)&&<span className="ml-2 font-semibold text-amber-700 dark:text-amber-300">Follow-up due</span>} · {fmt(r.createdMs)} · {r.intent==='campus-visit'?'Campus visit':'Admissions'}</p></div><Button type="button" variant="outline" onClick={()=>setSelected(v=>v===r.enquiryId?'':r.enquiryId)}>{selected===r.enquiryId?'Close':'Log contact / manage'}</Button></div>
 <p className="text-xs text-slate-500">{r.sourcePath} · {r.attribution.channel}{r.attribution.campaign?' · '+r.attribution.campaign:''}</p>
 <p className="text-xs">Follow-up: {r.followUpDate??'Not scheduled'} · Assigned: {r.assignedPersonId===q.data!.actorPersonId?'You':q.data!.managers.find(m=>m.personId===r.assignedPersonId)?.displayName??(r.assignedPersonId?'Assigned manager':'Unassigned')}</p>
 {r.duplicateOf&&<p className="text-xs font-medium text-amber-700">Possible repeat enquiry — review separately; no records merged.</p>}
 <div className="flex flex-wrap gap-3 text-sm"><a className="underline" href={'tel:'+r.phone}>Call</a><a className="underline" href={'https://wa.me/'+r.phone.slice(1)} target="_blank" rel="noopener noreferrer">WhatsApp</a></div>
 {selected===r.enquiryId&&<Editor key={r.enquiryId+':'+r.revision} organisationId={organisationId} mode={mode} actor={q.data!.actorPersonId} managers={q.data!.managers} row={r} refresh={()=>void q.refetch()}/>}</li>)}</ul>}
 <div className="flex gap-2"><Button type="button" variant="outline" disabled={cursors.length===1} onClick={()=>{setSelected('');setCursors(v=>v.slice(0,-1));}}>Previous</Button><Button type="button" variant="outline" disabled={!q.data.nextCursor} onClick={()=>{const next=q.data?.nextCursor;if(next){setSelected('');setCursors(v=>[...v,next]);}}}>Continue / next</Button></div>
 </>}
 </div>;
}
function Editor({organisationId,mode,actor,managers,row,refresh}:{organisationId:string;mode:OwnedSchoolMode;actor:string;managers:Array<{personId:string;displayName:string}>;row:SchoolEnquiryRow;refresh:()=>void}){
 const [pending,setPending]=useState(false),[notice,setNotice]=useState(''),[confirmErase,setConfirmErase]=useState(false);
 const lock=useRef(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;
  const d=new FormData(e.currentTarget),v=(k:string)=>String(d.get(k)??'').trim();
  lock.current=true;setPending(true);setNotice('');
  try{await updateOwnedSchoolEnquiry(organisationId,{enquiryId:row.enquiryId,expectedRevision:row.revision,status:v('status') as SchoolEnquiryStatus,assignedPersonId:v('assignee')||null,followUpDate:v('followUp')||null,eventKind:v('kind') as SchoolEnquiryEventKind,note:v('note')});refresh();}
  catch{setNotice('Update could not be confirmed. Refresh and review current enquiry before retrying.');}
  finally{lock.current=false;setPending(false);}
 }
 async function erase(){
  if(lock.current||!confirmErase)return;
  lock.current=true;setPending(true);setNotice('');
  try{await eraseOwnedSchoolEnquiry(organisationId,row.enquiryId,row.revision);refresh();}
  catch{setNotice('Erasure could not be confirmed. Refresh before retrying.');}
  finally{lock.current=false;setPending(false);}
 }
 return <div className="space-y-3 rounded border p-3">
 <p className="break-all text-xs">Reference: {row.enquiryId}</p>
 {row.duplicateOf&&<p className="break-all text-xs">Possible previous enquiry: {row.duplicateOf}</p>}
 <form className="space-y-3" onSubmit={e=>void submit(e)}><fieldset disabled={pending} className="space-y-2">
 <label className="block text-sm">Status<select name="status" defaultValue={row.status} className={field}>{[row.status,...transitions[row.status]].map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label>
 <label className="block text-sm">Follow-up date<input name="followUp" type="date" defaultValue={row.followUpDate??''} className={field}/></label>
 <label className="block text-sm">Assigned manager<select name="assignee" defaultValue={row.assignedPersonId??''} className={field}><option value="">Unassigned</option><option value={actor}>Assign to me</option>{managers.map(m=><option key={m.personId} value={m.personId}>{m.displayName}</option>)}{row.assignedPersonId&&row.assignedPersonId!==actor&&!managers.some(m=>m.personId===row.assignedPersonId)&&<option value={row.assignedPersonId}>Keep current assignment</option>}</select></label>
 <label className="block text-sm">Activity<select name="kind" className={field}><option value="note">Internal note</option><option value="call">Call completed</option><option value="whatsapp">WhatsApp communication</option><option value="status">Status update</option></select></label>
 <label className="block text-sm">Note<textarea name="note" required maxLength={500} className={field} placeholder="Record the relevant outcome; avoid unnecessary personal information."/></label>
 <Button type="submit" disabled={pending||row.revision>=100}>Save update</Button>
 </fieldset></form>
 <h4 className="font-semibold">Communication history and notes</h4>{row.history.length===0?<p className="text-xs">No recorded activity.</p>:<ol className="space-y-2">{[...row.history].reverse().map(h=><li className="rounded border p-2 text-xs" key={h.revision}><p>{fmt(h.atMs)} · {h.kind} · {statusLabels[h.previousStatus]} → {statusLabels[h.status]}</p><p className="break-words">{h.note}</p><p>Recorded by {h.actorPersonId===actor?'you':h.actorPersonId}</p></li>)}</ol>}
 {mode==='admin'&&<details className="rounded border p-2"><summary className="cursor-pointer">Privacy erasure</summary><p className="mt-2 text-xs">Permanently removes this enquiry and its notes. An expiring request claim prevents replay. This is not an admission or account deletion.</p><label className="mt-2 flex gap-2 text-xs"><input type="checkbox" checked={confirmErase} onChange={e=>setConfirmErase(e.target.checked)} disabled={pending}/>I confirm permanent erasure of this enquiry.</label><Button type="button" variant="destructive" disabled={!confirmErase||pending} onClick={()=>void erase()}>Erase enquiry</Button></details>}
 {notice&&<p role="alert" className="text-sm">{notice}</p>}
 </div>;
}
