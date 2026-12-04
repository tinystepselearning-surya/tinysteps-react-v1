import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {reviewOwnedSchoolOpening,type SchoolOpeningInput,type SchoolOpeningResult,readOwnedSchoolFeeLedger,postOwnedSchoolFeeEntry,postOwnedSchoolAllocatedPayment,type SchoolFeeAllocatedCommand,reverseOwnedSchoolPayment,readOwnedSchoolReceipt,type SchoolFeeReversalCommand,type SchoolPaymentReceipt,type SchoolFeeLedger,type SchoolFeeLedgerCommand,type SchoolFeePaymentMethod,type OwnedSchoolProfileScope,type OwnedSchoolMode} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
function paise(value:string){
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Enter a positive amount with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(n<1||n>100000000)throw new Error('Amount is out of range.');return n;
}
export default function OwnedSchoolFeeLedger({uid,mode,scope}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope}){
 const q=useQuery({queryKey:['school-fee-ledger',uid,mode,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>readOwnedSchoolFeeLedger(scope),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:false});
 if(q.isFetching)return <p role="status" className="text-sm">Checking student payment records…</p>;
 if(q.isError||!q.data)return <div role="alert" className="text-sm">Payment records unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 return <Ledger key={q.dataUpdatedAt} ledger={q.data} scope={scope} mode={mode} refresh={()=>void q.refetch()}/>;
}
function Ledger({ledger,scope,mode,refresh}:{ledger:SchoolFeeLedger;scope:OwnedSchoolProfileScope;mode:OwnedSchoolMode;refresh:()=>void}){
 const [openingForm,setOpeningForm]=useState(false);
 const [kind,setKind]=useState<'payment'|'concession'>('payment'),[multi,setMulti]=useState(false),[method,setMethod]=useState<SchoolFeePaymentMethod>('cash');
 const [pending,setPending]=useState(false),[notice,setNotice]=useState(''),[uncertain,setUncertain]=useState<SchoolFeeLedgerCommand|SchoolFeeAllocatedCommand|null>(null);
 const lock=useRef(false);
 const [reversalTarget,setReversalTarget]=useState<string|null>(null),[reversalReason,setReversalReason]=useState(''),[reversalConfirmed,setReversalConfirmed]=useState(false),[uncertainReversal,setUncertainReversal]=useState<SchoolFeeReversalCommand|null>(null);
 const reversed=new Set(ledger.entries.flatMap(e=>e.kind==='reversal'?[e.originalOperationId]:[]));
 const available=ledger.items.filter(i=>i.balancePaise>0);
 async function execute(command:SchoolFeeLedgerCommand|SchoolFeeAllocatedCommand){
  if(lock.current)return;
  lock.current=true;setPending(true);setNotice('');
  try{if('allocations' in command)await postOwnedSchoolAllocatedPayment(scope,command);else await postOwnedSchoolFeeEntry(scope,command);refresh();}
  catch{setUncertain(command);setNotice('Entry could not be confirmed. Retry the exact same request, or review the payment history before creating any new entry. Do not record the payment twice.');}
  finally{lock.current=false;setPending(false);}
 }
 async function reverse(command:SchoolFeeReversalCommand){
  if(lock.current||uncertain)return;
  lock.current=true;setPending(true);setNotice('');
  try{await reverseOwnedSchoolPayment(scope,command);refresh();}
  catch{setUncertainReversal(command);setNotice('Reversal could not be confirmed. Retry the same request or refresh and reconcile the receipt before making another entry.');}
  finally{lock.current=false;setPending(false);}
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||uncertain||uncertainReversal||reversalTarget)return;
  const d=new FormData(e.currentTarget),v=(k:string)=>String(d.get(k)??'').trim();
  if(!d.has('confirm'))return;
  try{
   if(kind==='payment'&&multi){
    const allocations=available.flatMap(i=>{
     const raw=v('allocation-'+i.itemId);if(!raw||/^0(?:\.0{1,2})?$/.test(raw))return [];
     const amountPaise=paise(raw);if(amountPaise>i.balancePaise)throw new Error('Allocation exceeds remaining balance for '+i.label);
     return [{itemId:i.itemId,amountPaise}];
    });
    if(allocations.length<2)throw new Error('Allocate this payment to at least two fee items.');
    if(allocations.reduce((sum,a)=>sum+a.amountPaise,0)!==paise(v('receivedTotal')))throw new Error('Allocated amounts must equal the verified amount received.');
    const reference=method==='cash'?null:v('reference').toUpperCase();
    if(reference!==null&&!/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(reference))throw new Error('Enter the verified transaction reference.');
    void execute({operationId:crypto.randomUUID().replace(/-/g,'').toUpperCase(),kind:'payment',allocations,method,reference,receivedDate:v('receivedDate')});return;
   }
   const itemId=v('itemId'),item=available.find(i=>i.itemId===itemId),amountPaise=paise(v('amount'));
   if(!item||amountPaise>item.balancePaise)throw new Error('Amount exceeds this fee item’s remaining balance.');
   const common={operationId:crypto.randomUUID().replace(/-/g,'').toUpperCase(),itemId,amountPaise};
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
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[['Assessed',ledger.totalPaise],['Historical payments',ledger.historicalPaidPaise],['Historical concessions',ledger.historicalConcessionPaise],['New net recorded payments',ledger.paidPaise],['New concessions',ledger.concessionPaise],['Outstanding',ledger.balancePaise],['Overdue',ledger.overduePaise]].map(([label,value])=><div key={label} className="rounded border p-2"><p className="text-xs">{label}</p><p className="font-semibold">{money(Number(value))}</p></div>)}</div>
  <p className="text-xs text-slate-500">As of {ledger.asOf}. Overdue means unpaid fees with a due date before today. Recorded collections only; no bank verification or payment processing.</p>
  <ul className="divide-y rounded border">{ledger.items.map(i=><li key={i.itemId} className="space-y-1 p-2 text-sm"><p className="font-medium">{i.label} · Due {i.dueDate}</p><p>Historical paid {money(i.historicalPaidPaise)} · Historical concession {money(i.historicalConcessionPaise)} · New net paid {money(i.paidPaise)} · New concession {money(i.concessionPaise)} · Remaining {money(i.balancePaise)}</p></li>)}</ul>
  {ledger.openingCutoffDate&&<p className="text-sm">Historical balance recorded through {ledger.openingCutoffDate} · Source {ledger.openingSourceReference}. New transactions must be dated after this cutoff.</p>}
  {mode==='admin'&&ledger.yearOpen&&ledger.revision===0&&!ledger.openingCutoffDate&&!uncertain&&!uncertainReversal&&!pending&&!openingForm&&<Button type="button" variant="outline" onClick={()=>setOpeningForm(true)}>Enter historical opening balance</Button>}
  {openingForm&&<OpeningBalanceForm scope={scope} ledger={ledger} refresh={refresh} cancel={()=>setOpeningForm(false)}/>}
  {!openingForm&&ledger.yearOpen&&available.length>0&&!uncertain&&!uncertainReversal&&!reversalTarget&&<form onSubmit={submit} className="space-y-3 rounded border p-3"><fieldset disabled={pending} className="space-y-2">
   <h5 className="font-medium">Record verified financial entry</h5>
   <label className="block text-sm">Entry type<select className={field} value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="payment">Payment received</option>{mode==='admin'&&<option value="concession">Approved concession</option>}</select></label>
   {kind==='payment'&&available.length>=2&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={multi} onChange={e=>setMulti(e.target.checked)}/>Allocate one payment across multiple fee items</label>}
   {kind==='payment'&&multi?<div className="space-y-2 rounded border p-3"><label className="block text-sm">Verified total received (₹)<input name="receivedTotal" required inputMode="decimal" className={field}/></label><p className="text-xs text-slate-500">Enter the allocation for each fee item; leave unused items blank. All allocations must add up to the verified total.</p>{available.map(i=><label key={i.itemId} className="block text-sm">{i.label} · {money(i.balancePaise)} remaining<input name={'allocation-'+i.itemId} inputMode="decimal" className={field} placeholder="0.00"/></label>)}</div>:<><label className="block text-sm">Fee item<select name="itemId" required className={field}>{available.map(i=><option key={i.itemId} value={i.itemId}>{i.label} · {money(i.balancePaise)} remaining</option>)}</select></label><label className="block text-sm">Amount (₹)<input name="amount" required inputMode="decimal" className={field}/></label></>}
   {kind==='payment'?<><label className="block text-sm">Received date<input name="receivedDate" type="date" defaultValue={ledger.asOf} max={ledger.asOf} required className={field}/></label><label className="block text-sm">Payment method<select className={field} value={method} onChange={e=>setMethod(e.target.value as SchoolFeePaymentMethod)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank-transfer">Bank transfer</option></select></label>{method!=='cash'&&<label className="block text-sm">Verified transaction reference<input name="reference" required maxLength={80} className={field} autoComplete="off"/></label>}</>:<label className="block text-sm">Approved concession reason<input name="reason" required maxLength={120} className={field}/></label>}
   <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" required/><span>{kind==='payment'?'I confirm that this payment was actually received and has not been recorded previously.':'I approve this concession for the selected fee item.'}</span></label><Button type="submit" disabled={pending}>{pending?'Recording…':kind==='payment'?'Record payment and issue receipt number':'Record concession'}</Button>
  </fieldset></form>}
  {uncertain&&<Button type="button" variant="outline" disabled={pending} onClick={()=>void execute(uncertain)}>Retry exact entry</Button>}
  {notice&&<p role="alert" className="text-sm">{notice}</p>}
  {!ledger.yearOpen&&<p className="text-sm">Closed academic year — read-only.</p>}
  <h5 className="font-medium">Recorded transaction history</h5>
  {!ledger.entries.length?<p className="text-sm">No recorded payments or concessions.</p>:<ul className="divide-y rounded border">{[...ledger.entries].reverse().map(e=><li key={e.operationId} className="space-y-2 p-3 text-sm">
   <p className="font-medium">{e.kind==='payment'?e.receiptNumber+(reversed.has(e.operationId)?' — VOID':''):e.kind==='reversal'?'Reversal of '+e.receiptNumber:'Approved concession'} · {e.kind==='reversal'?'-':''}{money(e.amountPaise)}</p>
   <p>{e.entryDate} · {e.allocations?'Multiple fee items':ledger.items.find(i=>i.itemId===e.itemId)?.label??e.itemId}</p>{e.allocations&&<ul className="list-disc pl-5">{e.allocations.map(a=><li key={a.itemId}>{ledger.items.find(i=>i.itemId===a.itemId)?.label??a.itemId} · {money(a.amountPaise)}</li>)}</ul>}<p className="text-xs text-slate-500">{e.kind==='payment'?e.method+(e.reference?' · '+e.reference:''):e.reason}</p>
   {e.kind==='payment'&&<div className="flex flex-wrap gap-2"><ReceiptActions scope={scope} operationId={e.operationId} disabled={pending}/>{mode==='admin'&&ledger.yearOpen&&!reversed.has(e.operationId)&&!uncertain&&!uncertainReversal&&<Button type="button" variant="outline" disabled={pending||reversalTarget!==null} onClick={()=>{setReversalTarget(e.operationId);setReversalReason('');setReversalConfirmed(false);}}>Reverse recorded payment</Button>}</div>}
   {reversalTarget===e.operationId&&!uncertainReversal&&<div className="space-y-2 rounded border p-3">
    <p>This cancels the full recorded payment, voids the receipt and restores the fee balance. It does not refund or transfer money. The original record remains in history.</p>
    <label className="block text-sm">Correction reason<input className={field} value={reversalReason} maxLength={120} onChange={v=>setReversalReason(v.target.value)} disabled={pending}/></label>
    <label className="flex gap-2"><input type="checkbox" checked={reversalConfirmed} onChange={v=>setReversalConfirmed(v.target.checked)} disabled={pending}/>I confirm this is a correction of an incorrectly recorded payment, not a refund.</label>
    <div className="flex gap-2"><Button type="button" disabled={pending||!reversalConfirmed||!reversalReason.trim()} onClick={()=>void reverse({operationId:crypto.randomUUID().replace(/-/g,'').toUpperCase(),originalOperationId:e.operationId,reason:reversalReason.trim()})}>Confirm reversal</Button><Button type="button" variant="outline" disabled={pending} onClick={()=>setReversalTarget(null)}>Cancel</Button></div>
   </div>}
  </li>)}</ul>}
  {uncertainReversal&&<Button type="button" variant="outline" disabled={pending} onClick={()=>void reverse(uncertainReversal)}>Retry exact reversal</Button>}
  <p className="text-xs text-slate-500">Receipts acknowledge recorded school fee collections, not GST invoices. Reversed digital references stay reserved. Refunds and partial reversals require further development.</p>
 </section>;
}
function ReceiptActions({scope,operationId,disabled}:{scope:OwnedSchoolProfileScope;operationId:string;disabled:boolean}){
 const [receipt,setReceipt]=useState<SchoolPaymentReceipt|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 async function load(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setReceipt(null);
  try{setReceipt(await readOwnedSchoolReceipt(scope,operationId));}
  catch{setError('Receipt could not be verified. Refresh and retry.');}
  finally{lock.current=false;setBusy(false);}
 }
 function print(){
  if(!receipt||lock.current)return;
  // Open synchronously from the user's action. Reverify receipt before printing.
  const popup=window.open('','_blank','width=760,height=840');
  if(!popup){setError('Allow pop-ups to print or save this receipt as PDF.');return;}
  popup.opener=null;popup.document.title='Verifying payment receipt';
  popup.document.body.textContent='Verifying current receipt status…';
  lock.current=true;setBusy(true);setError('');
  void (async()=>{
   try{
    const r=await readOwnedSchoolReceipt(scope,operationId);
    setReceipt(r);
    const doc=popup.document;
    doc.title=r.payment.receiptNumber;
    doc.body.replaceChildren();
    const style=doc.createElement('style');style.textContent='body{font:15px system-ui,sans-serif;color:#182330;max-width:640px;margin:48px auto;padding:24px}h1{font-size:24px}h2{font-size:18px}.line{display:flex;justify-content:space-between;gap:24px;border-bottom:1px solid #ddd;padding:10px 0}.void{color:#a11;font-weight:700;font-size:20px}footer{margin-top:32px;color:#555;font-size:12px}@media print{body{margin:0;padding:12px}}';doc.head.append(style);
    function add(tag:string,text:string,cls?:string){const el=doc.createElement(tag);el.textContent=text;if(cls)el.className=cls;doc.body.append(el);}
    add('h1',r.centreName);add('h2','School fee payment receipt');
    if(r.status==='void')add('p','VOID — reversed on '+r.reversalDate,'void');
    const rows=[['Receipt number',r.payment.receiptNumber],['Student',r.studentName],['Admission number',r.admissionNumber],['Academic year',r.yearLabel],['Fee item',r.itemLabel],['Received date',r.payment.entryDate],['Method',r.payment.method],['Amount recorded',money(r.payment.amountPaise)],['Receipt status',r.status==='void'?'VOID — not valid proof of payment':'Recorded']];
    if(r.allocationItems)for(const a of r.allocationItems)rows.push(['Allocation: '+a.label,money(a.amountPaise)]);
    if(r.payment.reference)rows.push(['Transaction reference',r.payment.reference]);
    for(const [label,value] of rows){const line=doc.createElement('div');line.className='line';const l=doc.createElement('span'),v=doc.createElement('strong');l.textContent=label;v.textContent=value;line.append(l,v);doc.body.append(line);}
    add('footer','Status verified on '+r.asOf+' (IST). Acknowledgement of recorded school fees only; not a GST tax invoice. Use Print / Save as PDF.');
    popup.focus();popup.print();
   }catch{popup.close();setError('Receipt could not be verified. No receipt printed.');}
   finally{lock.current=false;setBusy(false);}
  })();
 }
 return <div className="space-y-2"><Button type="button" variant="outline" disabled={disabled||busy} onClick={()=>void load()}>{busy?'Verifying…':'View receipt'}</Button>{receipt&&<div className="rounded border p-2 text-xs"><p>{receipt.payment.receiptNumber} · {receipt.status==='void'?'VOID':'Recorded'} · {money(receipt.payment.amountPaise)}</p>{receipt.allocationItems&&<ul>{receipt.allocationItems.map(a=><li key={a.itemId}>{a.label} · {money(a.amountPaise)}</li>)}</ul>}<Button type="button" variant="outline" disabled={disabled||busy} onClick={print}>Print / Save PDF</Button></div>}{error&&<p role="alert" className="text-xs">{error}</p>}</div>;
}

function OpeningBalanceForm({scope,ledger,refresh,cancel}:{scope:OwnedSchoolProfileScope;ledger:SchoolFeeLedger;refresh:()=>void;cancel:()=>void}){
 const [preview,setPreview]=useState<{input:SchoolOpeningInput;result:SchoolOpeningResult}|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[uncertainCommit,setUncertainCommit]=useState(false);
 const lock=useRef(false);
 function zeroAmount(raw:string){const v=raw.trim();return /^0(?:\.0{1,2})?$/.test(v)?0:paise(v);}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;setNotice('');
  const d=new FormData(e.currentTarget),v=(k:string)=>String(d.get(k)??'').trim();
  lock.current=true;setBusy(true);
  try{
   const input:SchoolOpeningInput={cutoffDate:v('cutoff'),sourceReference:v('source').toUpperCase(),items:ledger.items.map(i=>({itemId:i.itemId,historicalPaidPaise:zeroAmount(v('paid-'+i.itemId)),historicalConcessionPaise:zeroAmount(v('concession-'+i.itemId))}))};
   setPreview({input,result:await reviewOwnedSchoolOpening(scope,input)});
  }catch(error){setNotice(error instanceof Error?error.message:'Opening balance preview failed.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function commit(){
  if(!preview||lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{await reviewOwnedSchoolOpening(scope,preview.input,preview.result.fingerprint);refresh();}
  catch{setUncertainCommit(true);setNotice('Save could not be confirmed. Retry exactly this reviewed balance, or refresh and reconcile before entering another balance.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="space-y-3 rounded border p-3" aria-label="Historical opening balance">
  <h5 className="font-semibold">Manual historical fee entry</h5><p className="text-sm">Use verified school handover records. Enter the amounts already received and concessions approved through the inclusive cutoff date. No new receipts are issued. The saved opening balance cannot be edited here.</p>
  {!preview?<form onSubmit={submit} className="space-y-3"><fieldset disabled={busy} className="space-y-2"><label className="block text-sm">Last historical date<input name="cutoff" type="date" max={ledger.asOf} required className={field}/></label><label className="block text-sm">Source record code<input name="source" required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9-]{0,31}" className={field} placeholder="HANDOVER-001"/></label>{ledger.items.map(i=><div key={i.itemId} className="space-y-2 rounded border p-2"><p className="font-medium text-sm">{i.label} · Assessed {money(i.amountPaise)}</p><label className="block text-sm">Previously received (₹)<input name={'paid-'+i.itemId} inputMode="decimal" required className={field}/></label><label className="block text-sm">Previous concession (₹)<input name={'concession-'+i.itemId} inputMode="decimal" required className={field}/></label></div>)}<label className="flex gap-2 text-sm"><input type="checkbox" required/>I reviewed these figures against the original fee records.</label><Button type="submit" disabled={busy}>Preview opening balance</Button></fieldset></form>:<div className="space-y-2"><p className="font-medium text-sm">Review through {preview.result.cutoffDate} · {preview.result.sourceReference}</p><ul className="text-sm">{preview.result.items.map(i=><li key={i.itemId}>{ledger.items.find(a=>a.itemId===i.itemId)?.label??i.itemId}: historical paid {money(i.historicalPaidPaise)} · concession {money(i.historicalConcessionPaise)}</li>)}</ul><p className="text-sm">Assessed {money(preview.result.totalPaise)} · Historical paid {money(preview.result.historicalPaidPaise)} · Historical concession {money(preview.result.historicalConcessionPaise)}</p><p className="font-semibold">Opening outstanding: {money(preview.result.openingOutstandingPaise)}</p><Button type="button" disabled={busy} onClick={()=>void commit()}>{uncertainCommit?'Retry exact reviewed save':'Confirm and save opening balance'}</Button>{!uncertainCommit&&<Button type="button" variant="outline" disabled={busy} onClick={()=>setPreview(null)}>Edit before saving</Button>}</div>}
  {!uncertainCommit&&<Button type="button" variant="outline" disabled={busy} onClick={cancel}>Cancel historical entry</Button>}
  {notice&&<p role="alert" className="text-sm">{notice}</p>}
 </section>;
}
