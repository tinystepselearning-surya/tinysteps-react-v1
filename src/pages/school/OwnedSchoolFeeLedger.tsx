import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {readOwnedSchoolFeeLedger,postOwnedSchoolFeeEntry,type SchoolFeeLedger,type SchoolFeeLedgerCommand,type SchoolFeePaymentMethod,type OwnedSchoolProfileScope,type OwnedSchoolMode} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
function paise(value:string){
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Enter a positive amount with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(n<1||n>100000000)throw new Error('Amount is out of range.');return n;
}
export default function OwnedSchoolFeeLedger({uid,mode,scope}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope}){
 const q=useQuery({queryKey:['school-fee-ledger',uid,mode,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>readOwnedSchoolFeeLedger(scope),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 if(q.isFetching)return <p role="status" className="text-sm">Checking student payment records…</p>;
 if(q.isError||!q.data)return <div role="alert" className="text-sm">Payment records unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 return <Ledger key={q.dataUpdatedAt} ledger={q.data} scope={scope} mode={mode} refresh={()=>void q.refetch()}/>;
}
function Ledger({ledger,scope,mode,refresh}:{ledger:SchoolFeeLedger;scope:OwnedSchoolProfileScope;mode:OwnedSchoolMode;refresh:()=>void}){
 const [kind,setKind]=useState<'payment'|'concession'>('payment'),[method,setMethod]=useState<SchoolFeePaymentMethod>('cash');
 const [pending,setPending]=useState(false),[notice,setNotice]=useState(''),[uncertain,setUncertain]=useState<SchoolFeeLedgerCommand|null>(null);
 const lock=useRef(false);
 const available=ledger.items.filter(i=>i.balancePaise>0);
 async function execute(command:SchoolFeeLedgerCommand){
  if(lock.current)return;
  lock.current=true;setPending(true);setNotice('');
  try{await postOwnedSchoolFeeEntry(scope,command);refresh();}
  catch{setUncertain(command);setNotice('Entry could not be confirmed. Retry the exact same request, or review the payment history before creating any new entry. Do not record the payment twice.');}
  finally{lock.current=false;setPending(false);}
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||uncertain)return;
  const d=new FormData(e.currentTarget),v=(k:string)=>String(d.get(k)??'').trim();
  if(!d.has('confirm'))return;
  try{
   const itemId=v('itemId'),item=available.find(i=>i.itemId===itemId),amountPaise=paise(v('amount'));
   if(!item||amountPaise>item.balancePaise)throw new Error('Amount exceeds this fee item’s remaining balance.');
   const common={operationId:crypto.randomUUID().replaceAll('-','').toUpperCase(),itemId,amountPaise};
   if(kind==='payment'){
    const reference=method==='cash'?null:v('reference').toUpperCase();
    if(reference!==null&&!/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(reference))throw new Error('Enter the verified transaction reference (letters, digits or hyphens).');
    void execute({...common,kind,method,reference,receivedDate:v('receivedDate')});
   }else{
    if(!v('reason'))throw new Error('An approved concession reason is required.');
    void execute({...common,kind,reason:v('reason')});
   }
  }catch(error){setNotice(error instanceof Error?error.message:'Check financial details.');}
 }
 return <section className="space-y-3 border-t pt-3" aria-label="Student payment ledger">
  <div className="flex flex-wrap justify-between gap-2"><h4 className="font-semibold">Payment and concession ledger</h4><Button type="button" variant="outline" disabled={pending} onClick={refresh}>Refresh ledger</Button></div>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[['Assessed',ledger.totalPaise],['Received',ledger.paidPaise],['Concessions',ledger.concessionPaise],['Outstanding',ledger.balancePaise],['Overdue',ledger.overduePaise]].map(([label,value])=><div key={label} className="rounded border p-2"><p className="text-xs">{label}</p><p className="font-semibold">{money(Number(value))}</p></div>)}</div>
  <p className="text-xs text-slate-500">As of {ledger.asOf}. Overdue means unpaid fees with a due date before today. Recorded collections only; no bank verification or payment processing.</p>
  <ul className="divide-y rounded border">{ledger.items.map(i=><li key={i.itemId} className="space-y-1 p-2 text-sm"><p className="font-medium">{i.label} · Due {i.dueDate}</p><p>Received {money(i.paidPaise)} · Concession {money(i.concessionPaise)} · Remaining {money(i.balancePaise)}</p></li>)}</ul>
  {ledger.yearOpen&&available.length>0&&!uncertain&&<form onSubmit={submit} className="space-y-3 rounded border p-3"><fieldset disabled={pending} className="space-y-2">
   <h5 className="font-medium">Record verified financial entry</h5>
   <label className="block text-sm">Entry type<select className={field} value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="payment">Payment received</option>{mode==='admin'&&<option value="concession">Approved concession</option>}</select></label>
   <label className="block text-sm">Fee item<select name="itemId" required className={field}>{available.map(i=><option key={i.itemId} value={i.itemId}>{i.label} · {money(i.balancePaise)} remaining</option>)}</select></label>
   <label className="block text-sm">Amount (₹)<input name="amount" required inputMode="decimal" className={field}/></label>
   {kind==='payment'?<><label className="block text-sm">Received date<input name="receivedDate" type="date" defaultValue={ledger.asOf} max={ledger.asOf} required className={field}/></label><label className="block text-sm">Payment method<select className={field} value={method} onChange={e=>setMethod(e.target.value as SchoolFeePaymentMethod)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank-transfer">Bank transfer</option></select></label>{method!=='cash'&&<label className="block text-sm">Verified transaction reference<input name="reference" required maxLength={80} className={field} autoComplete="off"/></label>}</>:<label className="block text-sm">Approved concession reason<input name="reason" required maxLength={120} className={field}/></label>}
   <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" required/><span>{kind==='payment'?'I confirm that this payment was actually received and has not been recorded previously.':'I approve this concession for the selected fee item.'}</span></label><Button type="submit" disabled={pending}>{pending?'Recording…':kind==='payment'?'Record payment and issue receipt number':'Record concession'}</Button>
  </fieldset></form>}
  {uncertain&&<Button type="button" variant="outline" disabled={pending} onClick={()=>void execute(uncertain)}>Retry exact entry</Button>}
  {notice&&<p role="alert" className="text-sm">{notice}</p>}
  {!ledger.yearOpen&&<p className="text-sm">Closed academic year — read-only.</p>}
  <h5 className="font-medium">Recorded transaction history</h5>
  {!ledger.entries.length?<p className="text-sm">No recorded payments or concessions.</p>:<ul className="divide-y rounded border">{[...ledger.entries].reverse().map(e=><li key={e.operationId} className="space-y-1 p-3 text-sm"><p className="font-medium">{e.kind==='payment'?e.receiptNumber:'Approved concession'} · {money(e.amountPaise)}</p><p>{e.entryDate} · {ledger.items.find(i=>i.itemId===e.itemId)?.label??e.itemId}</p><p className="text-xs text-slate-500">{e.kind==='payment'?e.method+(e.reference?' · '+e.reference:''):e.reason}</p></li>)}</ul>}
  <p className="text-xs text-slate-500">Receipt numbers identify recorded collections, not GST invoices. Refunds, payment reversals and cross-item payment allocation require a separate reviewed workflow.</p>
 </section>;
}
