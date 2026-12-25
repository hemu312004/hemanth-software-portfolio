'use strict';
(() => {
const Q=QuoteCore, $=id=>document.getElementById(id), form=$('form'), key='quotestudio-v1';
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state, storageWarning='', view='edit', invalid=new Set();
try {const raw=localStorage.getItem(key);state=raw?Q.validateBackup(JSON.parse(raw)):null;}catch(e){storageWarning='Saved data could not be read. It has not been overwritten. Export current work separately.';}
if(!state) {const d=Q.demoDoc();state={schema:1,documents:[d],selected:d.id};}
const doc=()=>state.documents.find(d=>d.id===state.selected);
function message(text='',error=false){const m=$('message');m.hidden=!text;m.textContent=text;m.classList.toggle('error',error);}
function persist(){try {if(storageWarning)throw Error(storageWarning);localStorage.setItem(key,JSON.stringify(state));return true;}catch(e){message('Browser storage unavailable. Export a backup before closing this page.',true);return false;}}
function saveText(){if(persist())message('Saved locally.');}
function mark(el,error){if(error){invalid.add(el);el.setAttribute('aria-invalid','true');message(error,true);}else{invalid.delete(el);el.removeAttribute('aria-invalid');if(!invalid.size)message('');}updateActions();}
function updateActions(){
 let d=doc();if(!d)return;
 const issued=d.status==='issued';
 $('issue').disabled=issued||invalid.size>0;$('print').disabled=invalid.size>0;
 $('duplicate').disabled=invalid.size>0;$('convert').disabled=d.type!=='quote'||invalid.size>0;
 $('delete').disabled=issued||invalid.size>0;
 $('issue').textContent=issued?'Issued (locked)':'Mark as issued';
 $('actionNote').textContent=issued?'Issued records are locked locally. Duplicate to create an editable draft. Nothing was sent.':'Marking as issued locks this local record. Nothing is sent to the client.';
}
function renderList(){
 const box=$('docs');box.replaceChildren();
 for(const d of state.documents){const b=document.createElement('button');b.className='doc-card'+(d.id===state.selected?' selected':'');b.type='button';b.dataset.id=d.id;if(d.id===state.selected)b.setAttribute('aria-current','true');b.textContent=d.number||'Untitled document';const s=document.createElement('span');s.textContent=d.type.toUpperCase()+' · '+d.status.toUpperCase()+' · '+(d.client||'No client');b.append(s);box.append(b);}
}
function renderLines(){
 const d=doc(),tbody=$('lineBody');tbody.replaceChildren();
 d.lines.forEach((l,i)=>{const tr=document.createElement('tr');tr.dataset.index=i;
 tr.innerHTML='<td><input aria-label="Item '+(i+1)+' description" maxlength="300" data-line="description" value="'+html(l.description)+'"></td><td><input aria-label="Item '+(i+1)+' quantity" inputmode="numeric" data-line="quantity" value="'+l.quantity+'"></td><td><input aria-label="Item '+(i+1)+' unit price" inputmode="decimal" data-line="priceMinor" value="'+Q.priceText(l.priceMinor,d.currency)+'"></td><td class="amount">'+html(Q.money(l.quantity*l.priceMinor,d.currency))+'</td><td><button type="button" class="remove" aria-label="Remove item '+(i+1)+'">×</button></td>';
 if(d.status==='issued')tr.querySelectorAll('input,button').forEach(el=>el.disabled=true);
 tbody.append(tr);});
 $('addLine').disabled=d.status==='issued'||d.lines.length>=Q.MAX_LINES;
}
function renderPaper(){
 const d=doc();if(!d)return;
 let v=Q.calculate(d), rows=d.lines.map((l,i)=>'<tr><td>'+html(l.description||'Untitled item')+'</td><td>'+l.quantity+'</td><td>'+html(Q.money(l.priceMinor,d.currency))+'</td><td>'+html(Q.money(v.lineTotals[i],d.currency))+'</td></tr>').join('');
 const type=d.type==='quote'?'QUOTATION':'INVOICE';
 const display=(s,f)=>html(s||f);
 $('paper').innerHTML='<div class="paperband"></div><div class="paperhead"><div><h2>'+display(d.seller,'Your business')+'</h2><p>'+html(d.sellerEmail)+'</p></div><div class="papertype">'+type+'<br>'+display(d.number,'Document no.')+'<br><span class="draftstamp">'+(d.status==='issued'?'ISSUED':'DRAFT · NOT ISSUED')+'</span></div></div><div class="bill"><div><span class="small">PREPARED FOR</span><br><strong>'+display(d.client,'Client name')+'</strong><br>'+html(d.clientEmail)+'</div><div><span class="small">DATE</span><br>'+html(d.date)+'<br><span class="small">'+(d.type==='quote'?'VALID UNTIL':'DUE DATE')+'</span><br>'+html(d.dueDate)+'</div></div><table aria-label="Document line items"><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>'+rows+'</tbody></table><div class="totals"><span>Subtotal</span><strong>'+html(Q.money(v.subtotal,d.currency))+'</strong><span>Discount ('+(d.discountBps/100)+'%)</span><strong>−'+html(Q.money(v.discount,d.currency))+'</strong><span>Tax ('+(d.taxBps/100)+'%)</span><strong>'+html(Q.money(v.tax,d.currency))+'</strong><span class="grand">Total '+html(d.currency)+'</span><strong class="grand" id="total">'+html(Q.money(v.total,d.currency))+'</strong></div>'+(d.notes?'<div class="paper-notes"><strong>Notes</strong><br>'+html(d.notes)+'</div>':'');
 [...$('lineBody').rows].forEach((tr,i)=>{if(v.lineTotals[i]!==undefined)tr.querySelector('.amount').textContent=Q.money(v.lineTotals[i],d.currency);});
 const b=$('status');b.textContent=d.status.toUpperCase();b.classList.toggle('issued',d.status==='issued');
 updateActions();
}
function setView(next){view=next;const edit=next==='edit';$('editor').classList.toggle('mobile-hide',!edit);$('previewPanel').classList.toggle('mobile-hide',edit);$('editView').classList.toggle('active',edit);$('previewView').classList.toggle('active',!edit);$('editView').setAttribute('aria-pressed',edit);$('previewView').setAttribute('aria-pressed',!edit);}
function render(){
 invalid=new Set();document.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));renderList();const d=doc();
 $('workspace').hidden=!d;$('empty').hidden=!!d;$('status').hidden=!d;
 if(!d)return;
 for(const k of ['type','number','seller','sellerEmail','client','clientEmail','date','dueDate','notes','currency'])form.elements[k].value=d[k];
 for(const k of ['taxBps','discountBps'])form.elements[k].value=(d[k]/100).toString();
 $('fields').disabled=d.status==='issued';$('adjustments').disabled=d.status==='issued';$('currency').disabled=d.status==='issued';
 renderLines();renderPaper();setView(view);
}
function checkInvalid(){if(invalid.size){message('Fix the highlighted value(s) before continuing.',true);return false;}return true;}
function insert(d){if(!checkInvalid())return;if(state.documents.length>=Q.MAX_DOCS){message('Workspace is limited to '+Q.MAX_DOCS+' documents. Export a backup and remove drafts.',true);return;}state.documents.unshift(d);state.selected=d.id;view='edit';render();saveText();}
function changeField(e){
 const el=e.target,d=doc();if(!d||d.status==='issued'||!el.name||el.name==='currency')return;
 if(['date','dueDate'].includes(el.name)){
  if(e.type!=='change')return;
  const c={...d,[el.name]:el.value};
  try{Q.normalizeDoc(c);d[el.name]=el.value;mark(el,null);}catch(err){mark(el,'Dates must be valid and chronological.');return;}
 }else if(['discountBps','taxBps'].includes(el.name)){
  try{d[el.name]=Q.rate(el.value);mark(el,null);}catch(err){mark(el,err.message);return;}
 }else if(['number','seller','sellerEmail','client','clientEmail','notes','type'].includes(el.name)){d[el.name]=el.value;mark(el,null);}
 else return;
 renderPaper();renderList();persist();
}
form.addEventListener('submit',e=>e.preventDefault());form.addEventListener('input',changeField);form.addEventListener('change',e=>{if(['date','dueDate'].includes(e.target.name))changeField(e);});
$('currency').addEventListener('change',e=>{const d=doc();if(!d||d.status==='issued')return;if(!checkInvalid()||!confirm('Change currency? This resets unit prices. No exchange-rate conversion is performed.')){e.target.value=d.currency;return;}d.currency=e.target.value;d.lines.forEach(l=>l.priceMinor=0);renderLines();renderPaper();saveText();});
$('lineBody').addEventListener('input',e=>{const el=e.target,d=doc(),i=Number(el.closest('tr')?.dataset.index),k=el.dataset.line;if(!d||d.status==='issued'||!d.lines[i]||!k)return;try{
 if(k==='description')d.lines[i][k]=el.value;
 else if(k==='quantity'){let s=el.value.trim();if(!/^\d+$/.test(s)||Number(s)<1||Number(s)>Q.MAX_QTY)throw Error('Quantity must be a whole number between 1 and 10,000.');d.lines[i][k]=Number(s);}
 else if(k==='priceMinor')d.lines[i][k]=Q.asMinor(el.value,d.currency);
 mark(el,null);renderPaper();persist();
 }catch(err){mark(el,err.message);}});
$('lineBody').addEventListener('click',e=>{if(!e.target.matches('.remove'))return;const d=doc();if(!d||d.status==='issued')return;const row=e.target.closest('tr');row.querySelectorAll('input').forEach(el=>invalid.delete(el));if(!checkInvalid())return;d.lines.splice(Number(row.dataset.index),1);renderLines();renderPaper();saveText();});
$('addLine').addEventListener('click',()=>{const d=doc();if(!d||d.status==='issued'||!checkInvalid()||d.lines.length>=Q.MAX_LINES)return;d.lines.push({description:'',quantity:1,priceMinor:0});renderLines();renderPaper();saveText();$('lineBody').lastElementChild.querySelector('input').focus();});
$('docs').addEventListener('click',e=>{let b=e.target.closest('button[data-id]');if(!b||!checkInvalid())return;state.selected=b.dataset.id;message('');render();persist();});
$('new').addEventListener('click',()=>insert(Q.newDoc()));$('emptyNew').addEventListener('click',()=>insert(Q.newDoc()));$('demo').addEventListener('click',()=>insert(Q.demoDoc()));
$('editView').addEventListener('click',()=>setView('edit'));$('previewView').addEventListener('click',()=>{if(checkInvalid())setView('preview');});
$('duplicate').addEventListener('click',()=>{if(doc())insert(Q.cloneDraft(doc()));});$('convert').addEventListener('click',()=>{if(doc()?.type==='quote')insert(Q.cloneDraft(doc(),true));});
$('issue').addEventListener('click',()=>{const d=doc();if(!d||d.status!=='draft'||!checkInvalid())return;let errors=Q.issueErrors(d);if(state.documents.some(other=>other.id!==d.id&&other.status==='issued'&&other.type===d.type&&other.number.trim().toLowerCase()===d.number.trim().toLowerCase()))errors.push('An issued document already uses this number.');if(errors.length){message(errors.join(' '),true);return;}if(!confirm('Lock this document as issued in your local workspace? It will not be sent.'))return;d.status='issued';render();if(persist())message('Document marked issued and locked locally. Nothing was sent.');});
$('delete').addEventListener('click',()=>{let d=doc();if(!d||d.status!=='draft'||!checkInvalid()||!confirm('Delete this draft from the local workspace?'))return;state.documents=state.documents.filter(x=>x.id!==d.id);state.selected=state.documents[0]?.id||null;render();saveText();});
$('print').addEventListener('click',()=>{if(!checkInvalid())return;window.print();});
$('backup').addEventListener('click',()=>{if(!checkInvalid())return;const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})), a=document.createElement('a');a.href=u;a.download='quotestudio-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);message('Backup prepared. Store it securely.');});
$('importButton').addEventListener('click',()=>$('import').click());
$('import').addEventListener('change',async e=>{const f=e.target.files[0];try{if(!f)return;if(f.size>1_000_000)throw Error('Backup is larger than 1 MB.');const next=Q.validateBackup(JSON.parse(await f.text()));if(!confirm('Replace all local documents with this validated backup? Export your current workspace first if needed.'))return;state=next;storageWarning='';render();saveText();}catch(err){message('Import rejected: '+err.message,true);}finally{e.target.value='';}});
render();if(storageWarning)message(storageWarning,true);else persist();
})();
