/* QuoteStudio calculation and validation layer. Local-only. */
(function(root,factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; else root.QuoteCore=api;})(globalThis,()=>{
'use strict';
const CURRENCIES={USD:2,EUR:2,GBP:2,JPY:0};
const currencyValid=c=>typeof c==='string'&&Object.prototype.hasOwnProperty.call(CURRENCIES,c);
const MAX_PRICE=1000000000, MAX_QTY=10000, MAX_DOCS=100, MAX_LINES=100;
const clean=(v,max=200)=>typeof v==='string'?v.slice(0,max):'';
const iso=(v)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const whole=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const id=()=>globalThis.crypto?.randomUUID?.()||('qs-'+Date.now()+'-'+Math.random().toString(36).slice(2));
function asMinor(text,currency){const f=CURRENCIES[currency];if(!currencyValid(currency))throw Error('Unsupported currency.');
 const s=String(text).trim();if(s.length>12||!(f===0?/^\d+$/:/^\d+(?:\.\d{1,2})?$/).test(s))throw Error(f===0?'Enter a whole yen amount.':'Enter a nonnegative amount with at most 2 decimal places.');
 const [a,b='']=s.split('.'),n=BigInt(a)*BigInt(10**f)+BigInt((b.padEnd(f,'0')||'0'));if(n>BigInt(MAX_PRICE))throw Error('Amount exceeds the limit.');return Number(n);}
function priceText(minor,c){const f=CURRENCIES[c];return (minor/(10**f)).toFixed(f);}
function money(minor,c){return new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(minor/(10**CURRENCIES[c]));}
function rate(text){const s=String(text).trim();if(s.length>6||!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Use 0–100 with up to two decimals.');const [a,b='']=s.split('.');let n=BigInt(a)*100n+BigInt(b.padEnd(2,'0')||'0');if(n>10000n)throw Error('Rate must be between 0 and 100.');return Number(n);}
function rounded(n,d){return (n+d/2n)/d;}
function calculate(doc){
 if(!doc||!Array.isArray(doc.lines)||doc.lines.length>MAX_LINES||!whole(doc.discountBps,10000)||!whole(doc.taxBps,10000))throw Error('Invalid calculation inputs.');
 let subtotal=0n;const lineTotals=doc.lines.map(l=>{if(!whole(l.quantity,MAX_QTY)||l.quantity===0||!whole(l.priceMinor,MAX_PRICE))throw Error('Invalid line amount.');const t=BigInt(l.quantity)*BigInt(l.priceMinor);subtotal+=t;return Number(t);});
 const discount=rounded(subtotal*BigInt(doc.discountBps),10000n), taxable=subtotal-discount,tax=rounded(taxable*BigInt(doc.taxBps),10000n),total=taxable+tax;
 if(total>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Total exceeds safe limit.');return {lineTotals,subtotal:Number(subtotal),discount:Number(discount),taxable:Number(taxable),tax:Number(tax),total:Number(total)};
}
function validString(v,max){return typeof v==='string'&&v.length<=max;}
function normalizeDoc(d){
 if(!d||typeof d!=='object'||!validString(d.id,100)||!d.id||!['quote','invoice'].includes(d.type)||!['draft','issued'].includes(d.status)||!validString(d.number,50)||!validString(d.seller,100)||!validString(d.sellerEmail,120)||!validString(d.client,100)||!validString(d.clientEmail,120)||!validString(d.notes,1000)||!iso(d.date)||!iso(d.dueDate)||d.dueDate<d.date||!currencyValid(d.currency)||!whole(d.discountBps,10000)||!whole(d.taxBps,10000)||!Array.isArray(d.lines)||d.lines.length>MAX_LINES)throw Error('One document has invalid or unsupported fields.');
 const lines=d.lines.map(l=>{if(!l||!validString(l.description,300)||!whole(l.quantity,MAX_QTY)||l.quantity===0||!whole(l.priceMinor,MAX_PRICE))throw Error('Invalid line in document.');return {description:l.description,quantity:l.quantity,priceMinor:l.priceMinor};});
 const out={id:d.id,type:d.type,status:d.status,number:d.number,seller:d.seller,sellerEmail:d.sellerEmail,client:d.client,clientEmail:d.clientEmail,date:d.date,dueDate:d.dueDate,currency:d.currency,discountBps:d.discountBps,taxBps:d.taxBps,notes:d.notes,lines};
 calculate(out);
 if(out.status==='issued'&&issueErrors(out).length)throw Error('Issued document is incomplete.');
 return out;
}
function issueErrors(d){
 const errors=[];if(!d.number.trim())errors.push('Document number is required.');if(!d.seller.trim())errors.push('Your business name is required.');if(!d.client.trim())errors.push('Client name is required.');if(!d.lines.length||d.lines.some(l=>!l.description.trim()))errors.push('Every line needs a description.');if(!iso(d.date)||!iso(d.dueDate)||d.dueDate<d.date)errors.push('Choose valid dates in chronological order.');const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;if((d.sellerEmail&&!email.test(d.sellerEmail))||(d.clientEmail&&!email.test(d.clientEmail)))errors.push('Email address is invalid.');
 try{calculate(d);}catch(e){errors.push(e.message);}return errors;
}
function validateBackup(x){
 if(!x||x.schema!==1||!Array.isArray(x.documents)||x.documents.length>MAX_DOCS)throw Error('Unsupported backup format or too many documents.');
 const docs=x.documents.map(normalizeDoc);if(new Set(docs.map(d=>d.id)).size!==docs.length)throw Error('Duplicate document IDs.');const issued=docs.filter(d=>d.status==='issued').map(d=>d.type+'|'+d.number.trim().toLowerCase());if(new Set(issued).size!==issued.length)throw Error('Duplicate issued document numbers.');return {schema:1,documents:docs,selected:docs.some(d=>d.id===x.selected)?x.selected:(docs[0]?.id||null)};
}
function today(){return new Date().toISOString().slice(0,10);}
function plusDays(date,days){let d=new Date(date+'T00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function newDoc(type='quote'){const date=today();return {id:id(),type,status:'draft',number:(type==='quote'?'QT':'INV')+'-'+date.replace(/-/g,'')+'-'+id().slice(-5).toUpperCase(),seller:'',sellerEmail:'',client:'',clientEmail:'',date,dueDate:plusDays(date,14),currency:'USD',discountBps:0,taxBps:0,notes:'',lines:[{description:'',quantity:1,priceMinor:0}]};}
function demoDoc(){return {id:id(),type:'quote',status:'draft',number:'QT-2026-001',seller:'Northwind Creative',sellerEmail:'hello@northwind.example',client:'Fern & Field Co.',clientEmail:'team@fernfield.example',date:'2026-12-25',dueDate:'2027-01-08',currency:'USD',discountBps:500,taxBps:0,notes:'Scope includes one revision cycle. Timeline is agreed separately. Demo data, not a real quotation.',lines:[{description:'Landing page design',quantity:1,priceMinor:85000},{description:'Responsive development',quantity:2,priceMinor:42500},{description:'Quality assurance and handoff',quantity:1,priceMinor:24000}]};}
function cloneDraft(d,asInvoice=false){let x=structuredClone(d);x.id=id();x.status='draft';x.type=asInvoice?'invoice':d.type;x.number=(x.type==='quote'?'QT':'INV')+'-'+today().replace(/-/g,'')+'-'+x.id.slice(-5).toUpperCase();x.date=today();x.dueDate=plusDays(x.date,14);return x;}
return {CURRENCIES,MAX_DOCS,MAX_LINES,MAX_QTY,MAX_PRICE,asMinor,priceText,money,rate,calculate,validateBackup,normalizeDoc,issueErrors,newDoc,demoDoc,cloneDraft,plusDays};
});
