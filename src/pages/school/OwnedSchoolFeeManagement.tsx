import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import OwnedSchoolFeeLedger from './OwnedSchoolFeeLedger';
import {listOwnedSchoolFeePlans,readOwnedSchoolFeeReport,readOwnedSchoolFeeSummary,createOwnedSchoolFeePlan,readOwnedSchoolFeeAssessment,assignOwnedSchoolFeePlan,type SchoolFeeItem,type SchoolFeePlan,type SchoolYearSummary,type SchoolSectionSummary,type OwnedSchoolMode,type OwnedSchoolProfileScope,type SchoolFeeAssessmentResult} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const opts={staleTime:0,gcTime:0,retry:false as const,refetchOnMount:'always' as const,refetchOnWindowFocus:'always' as const};
const currency=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100);
function paise(value:string):number{
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Use a positive rupee amount with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(amount<1||amount>100000000)throw new Error('Amount out of range.');
 return amount;
}
function FeeItems({plan}:{plan:SchoolFeePlan}){
 return <div className="space-y-2"><ul className="divide-y rounded border">{plan.items.map(i=><li key={i.itemId} className="flex flex-wrap justify-between gap-2 p-2 text-sm"><span>{i.label} · {i.kind}<span className="block text-xs text-slate-500">Due {i.dueDate}</span></span><span className="font-medium">{currency(i.amountPaise)}</span></li>)}</ul><p className="text-right font-semibold">Total assessed: {currency(plan.totalPaise)}</p></div>;
}
export function SchoolFeePlans({uid,mode,year,sections}:{uid:string;mode:OwnedSchoolMode;year:SchoolYearSummary;sections:SchoolSectionSummary[]}){
 const [open,setOpen]=useState(false),[report,setReport]=useState(false),[summary,setSummary]=useState(false);
 return <section className="space-y-3 rounded-md border p-3"><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide fee structures':'School fee structures'}</Button><Button type="button" variant="outline" onClick={()=>setReport(v=>!v)}>{report?'Hide fee balances':'School fee balances'}</Button><Button type="button" variant="outline" onClick={()=>setSummary(v=>!v)}>{summary?'Hide fee summary':'Centre fee summary'}</Button></div>{summary&&<FeeCentreSummary key={JSON.stringify([uid,mode,year.organisationId,year.yearId])} uid={uid} mode={mode} year={year}/>}{open&&<PlanDirectory uid={uid} mode={mode} year={year} sections={sections}/>}{report&&<FeeBalanceReport key={JSON.stringify([uid,mode,year.organisationId,year.yearId])} uid={uid} mode={mode} year={year}/>}</section>;
}
function PlanDirectory({uid,mode,year,sections}:{uid:string;mode:OwnedSchoolMode;year:SchoolYearSummary;sections:SchoolSectionSummary[]}){
 const scope={organisationId:year.organisationId,yearId:year.yearId};
 const q=useQuery({...opts,queryKey:['school-fee-plans',uid,mode,scope.organisationId,scope.yearId],queryFn:()=>listOwnedSchoolFeePlans(scope)});
 if(q.isFetching)return <p role="status" className="text-sm">Checking school fee structures…</p>;
 if(q.isError||!q.data)return <div role="alert" className="text-sm">Fee structures unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 return <div className="space-y-3">
 <p className="text-xs text-slate-500">Configure the approved annual fees and instalment due dates for each classroom. A saved structure cannot be edited; use a new code for a revised structure. Existing student assessments remain unchanged.</p>
 {mode==='admin'&&q.data.yearOpen&&sections.length>0&&<PlanCreator year={year} sections={sections} onSaved={()=>void q.refetch()}/>}
 {q.data.plans.length===0?<p className="text-sm">No fee structures configured.</p>:q.data.plans.map(p=><details key={p.planId} className="rounded border p-3"><summary className="cursor-pointer font-medium text-sm">{p.label} · {sections.find(s=>s.sectionId===p.sectionId)?.className??p.sectionId} · {p.planId} · {currency(p.totalPaise)}</summary><div className="pt-3"><FeeItems plan={p}/></div></details>)}
 </div>;
}
function PlanCreator({year,sections,onSaved}:{year:SchoolYearSummary;sections:SchoolSectionSummary[];onSaved:()=>void}){
 const [count,setCount]=useState(1),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;
  const data=new FormData(e.currentTarget),v=(key:string)=>String(data.get(key)??'').trim();
  if(!data.has('confirm'))return;
  let items:SchoolFeeItem[];
  try{
   items=Array.from({length:count},(_,i)=>({itemId:'F-'+String(i+1).padStart(2,'0'),label:v('label-'+i),kind:v('kind-'+i) as SchoolFeeItem['kind'],dueDate:v('due-'+i),amountPaise:paise(v('amount-'+i))}));
   if(items.reduce((sum,i)=>sum+i.amountPaise,0)>100000000)throw new Error('Total fee exceeds the supported amount.');
  }catch(error){setNotice(error instanceof Error?error.message:'Check amounts.');return;}
  lock.current=true;setPending(true);setNotice('');
  try{await createOwnedSchoolFeePlan({organisationId:year.organisationId,yearId:year.yearId,planId:v('code').toUpperCase(),sectionId:v('section'),label:v('planLabel'),items});onSaved();}
  catch{setNotice('Fee structure creation could not be confirmed. Refresh the directory before retrying; existing codes cannot be overwritten.');}
  finally{lock.current=false;setPending(false);}
 }
 return <form onSubmit={e=>void submit(e)} className="space-y-3 rounded border p-3"><h4 className="font-semibold">Create fee structure</h4>
 <fieldset disabled={pending} className="space-y-3"><div className="grid gap-2 sm:grid-cols-2"><label className="block text-sm">Structure code<input name="code" required maxLength={32} className={field} placeholder="PRE-K-2026-V1"/></label><label className="block text-sm">Structure name<input name="planLabel" required maxLength={120} className={field}/></label></div>
 <label className="block text-sm">Classroom<select name="section" required className={field}>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
 {Array.from({length:count},(_,i)=><div key={i} className="space-y-2 rounded border p-2"><p className="text-sm font-medium">Fee item / instalment {i+1}</p><label className="block text-sm">Label<input name={'label-'+i} required maxLength={120} className={field}/></label><div className="grid gap-2 sm:grid-cols-3"><label className="block text-sm">Type<select name={'kind-'+i} className={field}><option value="admission">Admission</option><option value="tuition">Tuition</option><option value="other">Other</option></select></label><label className="block text-sm">Due date<input type="date" name={'due-'+i} required min={year.startDate} max={year.endDate} className={field}/></label><label className="block text-sm">Amount (₹)<input name={'amount-'+i} inputMode="decimal" required className={field}/></label></div></div>)}
 <div className="flex gap-2"><Button type="button" variant="outline" disabled={count>=24} onClick={()=>setCount(v=>v+1)}>Add item</Button><Button type="button" variant="outline" disabled={count<=1} onClick={()=>setCount(v=>v-1)}>Remove last item</Button></div>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/><span>I confirm the fee amounts and due dates are approved for this classroom.</span></label><Button type="submit" disabled={pending}>{pending?'Saving…':'Create approved structure'}</Button></fieldset>{notice&&<p role="alert" className="text-sm">{notice}</p>}</form>;
}
export function StudentSchoolFees({uid,mode,scope}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope}){
 const [open,setOpen]=useState(false);
 return <div className="space-y-3 border-t pt-3"><Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide student fees':'Student fees'}</Button>{open&&<StudentFeeAccount uid={uid} mode={mode} scope={scope}/>}</div>;
}
function StudentFeeAccount({uid,mode,scope}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope}){
 const q=useQuery({...opts,queryKey:['school-fee-account',uid,mode,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>readOwnedSchoolFeeAssessment(scope)});
 if(q.isFetching)return <p role="status" className="text-sm">Checking student fees…</p>;
 if(q.isError||!q.data)return <div role="alert" className="text-sm">Student fee record unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 const r=q.data;
 return <div className="space-y-3 rounded border p-3"><h4 className="font-semibold">Student fee assessment</h4>{r.assessment?<><p className="text-sm">{r.assessment.label} · {r.assessment.admissionNumber} · Assessed {r.assessment.assessedDate}</p><FeeItems plan={r.assessment}/><OwnedSchoolFeeLedger uid={uid} mode={mode} scope={scope}/></>:<><p className="text-sm">No fee structure assigned.</p>{r.yearOpen&&r.student.status==='registered'&&r.student.admissionNumber&&<AssignPlan uid={uid} mode={mode} scope={scope} record={r} onSaved={()=>void q.refetch()}/>}</>}</div>;
}
function AssignPlan({uid,mode,scope,record,onSaved}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope;record:SchoolFeeAssessmentResult;onSaved:()=>void}){
 const [selected,setSelected]=useState(''),[confirmed,setConfirmed]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false),yearScope={organisationId:scope.organisationId,yearId:scope.yearId};
 const q=useQuery({...opts,queryKey:['school-fee-plans',uid,mode,scope.organisationId,scope.yearId],queryFn:()=>listOwnedSchoolFeePlans(yearScope)});
 if(q.isFetching)return <p role="status" className="text-sm">Checking approved fee structures…</p>;
 if(q.isError||!q.data)return <p role="alert" className="text-sm">Fee structures unavailable.</p>;
 const plans=q.data.plans.filter(p=>p.sectionId===record.student.sectionId),plan=plans.find(p=>p.planId===selected);
 async function save(){
  if(lock.current||!plan||!confirmed)return;
  lock.current=true;setPending(true);setNotice('');
  try{await assignOwnedSchoolFeePlan(scope,plan.planId);onSaved();}
  catch{setNotice('Assignment could not be confirmed. Refresh and review before retrying. Existing assessments cannot be overwritten.');}
  finally{lock.current=false;setPending(false);}
 }
 return <div className="space-y-2">{!plans.length?<p className="text-sm">No approved fee structures for this classroom.</p>:<><label className="block text-sm">Approved fee structure<select className={field} value={selected} disabled={pending} onChange={e=>{setSelected(e.target.value);setConfirmed(false);}}><option value="">Select structure</option>{plans.map(p=><option key={p.planId} value={p.planId}>{p.label} · {currency(p.totalPaise)}</option>)}</select></label>{plan&&<><FeeItems plan={plan}/><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={pending} onChange={e=>setConfirmed(e.target.checked)} className="mt-1"/><span>I confirm these are the agreed fees for this student.</span></label><Button type="button" disabled={pending||!confirmed} onClick={()=>void save()}>{pending?'Assigning…':'Assign fee structure'}</Button></>}</>}{notice&&<p role="alert" className="text-sm">{notice}</p>}</div>;
}

function FeeBalanceReport({uid,mode,year}:{uid:string;mode:OwnedSchoolMode;year:SchoolYearSummary}){
 const [cursors,setCursors]=useState<Array<string|null>>([null]);
 const cursor=cursors[cursors.length-1],scope={organisationId:year.organisationId,yearId:year.yearId};
 const q=useQuery({...opts,queryKey:['school-fee-report',uid,mode,scope.organisationId,scope.yearId,cursor],queryFn:()=>readOwnedSchoolFeeReport(scope,cursor)});
 const previous=()=>setCursors(v=>v.length>1?v.slice(0,-1):v);
 if(q.isFetching)return <p role="status" className="text-sm">Checking fee balances…</p>;
 if(q.isError||!q.data)return <div role="alert" className="space-y-2 text-sm"><p>Fee balances unavailable. Review records or retry.</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button>{cursors.length>1&&<Button type="button" variant="outline" onClick={previous}>Previous page</Button>}</div>;
 const r=q.data;
 return <div className="space-y-3 rounded border p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Fee balance register · {year.label}</h4><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Refresh</Button></div>
  <p className="text-xs text-slate-500">Current recorded balances as of {r.asOf} (IST). Includes withdrawn students. Unassessed students are not zero-balance accounts. Overdue means unpaid items due before today. This is a paginated register, not a centre-wide collection total.</p>
  {r.students.length===0?<p className="text-sm">No registrations on this page.</p>:<div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Current fee balances by student</caption><thead><tr className="border-b text-left">{['Student','Class','Assessed','Historical paid','Historical concession','New gross collections','Refunds','New net received','New concession','Outstanding','Overdue'].map(h=><th key={h} scope="col" className="whitespace-nowrap p-2 font-semibold">{h}</th>)}</tr></thead><tbody>{r.students.map(s=><tr key={s.learnerPersonId} className="border-b align-top"><th scope="row" className="p-2 text-left font-medium">{s.displayName}<span className="block text-xs font-normal text-slate-500">{s.admissionNumber??'Number not assigned'} · {s.status}</span></th><td className="p-2">{s.className} · {s.sectionName}</td>{s.fees?[s.fees.totalPaise,s.fees.historicalPaidPaise,s.fees.historicalConcessionPaise,s.fees.grossValidCollectionsPaise,s.fees.refundedPaise,s.fees.paidPaise,s.fees.concessionPaise,s.fees.balancePaise,s.fees.overduePaise].map((v,i)=><td key={i} className="whitespace-nowrap p-2 tabular-nums">{currency(v)}</td>):<td colSpan={9} className="p-2 text-slate-500">Not assessed</td>}</tr>)}</tbody></table></div>}
  <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={cursors.length===1} onClick={previous}>Previous</Button><span className="text-sm">Page {cursors.length}</span><Button type="button" variant="outline" disabled={!r.nextCursor} onClick={()=>{if(r.nextCursor)setCursors(v=>[...v,r.nextCursor]);}}>Next</Button></div>
 </div>;
}

function FeeCentreSummary({uid,mode,year}:{uid:string;mode:OwnedSchoolMode;year:SchoolYearSummary}){
 const scope={organisationId:year.organisationId,yearId:year.yearId};
 // Explicit on-demand aggregate: do not repeat all ledger reads on window focus.
 const q=useQuery({...opts,refetchOnWindowFocus:false,queryKey:['school-fee-summary',uid,mode,scope.organisationId,scope.yearId],queryFn:()=>readOwnedSchoolFeeSummary(scope)});
 if(q.isFetching)return <p role="status" className="text-sm">Calculating centre fee totals…</p>;
 if(q.isError||!q.data)return <div role="alert" className="space-y-2 text-sm"><p>Complete fee summary unavailable. The report requires valid records and supports up to 100 registrations and 2,000 ledger entries. No partial totals are displayed.</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 const r=q.data,t=r.totals;
 const amounts=[{label:'Total assessed',value:t.totalPaise},{label:'Historical collections',value:t.historicalPaidPaise},{label:'Historical concessions',value:t.historicalConcessionPaise},{label:'New gross collections (excludes reversals)',value:t.grossValidCollectionsPaise},{label:'Refunds returned',value:t.refundedPaise},{label:'New net collections',value:t.paidPaise},{label:'New concessions',value:t.concessionPaise},{label:'Outstanding',value:t.balancePaise},{label:'Overdue',value:t.overduePaise}];
 const counts=[{label:'Registrations',value:r.registrationCount},{label:'Assessed',value:r.assessedCount},{label:'Not assessed',value:r.unassessedCount},{label:'Settled',value:r.settledCount},{label:'Outstanding accounts',value:r.outstandingCount},{label:'Overdue accounts',value:r.overdueCount}];
 return <section className="space-y-3 rounded border p-3" aria-label="Centre fee summary">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Centre fee summary · {year.label}</h4><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Refresh totals</Button></div>
  <p className="text-xs text-slate-500">Snapshot of all registrations for this academic year, including withdrawn students. Calculated on {r.asOf} (IST); refresh after changes. Gross collections exclude reversals and historical collections; net collections also deduct refunds; not a bank reconciliation or period cash-flow report. Unassessed registrations are excluded from monetary totals.</p>
  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{amounts.map(a=><div key={a.label} className="rounded border p-3"><dt className="text-xs text-slate-500">{a.label}</dt><dd className="mt-1 font-semibold tabular-nums">{currency(a.value)}</dd></div>)}</dl>
  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{counts.map(c=><div key={c.label} className="rounded border p-2"><dt className="text-xs text-slate-500">{c.label}</dt><dd className="font-medium tabular-nums">{c.value}</dd></div>)}</dl>
  {r.unassessedCount>0&&<p className="text-sm font-medium">Review students without assigned fee structures before interpreting overall collections.</p>}
 </section>;
}
