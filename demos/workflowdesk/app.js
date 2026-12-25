/*! WorkflowDesk — browser application. MIT. */
(function(){
'use strict';
const W=window.Workflow;
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const opts=(select,values,selected)=>{select.replaceChildren(...values.map(x=>{const o=el('option','',x.label);o.value=x.value;return o;}));select.value=selected||'';};
const titleCase=s=>s.charAt(0).toUpperCase()+s.slice(1);
let state, selectedProject='', toastTimer;
let stored=null, loadWarning=null;
try{stored=localStorage.getItem(W.STORAGE);state=stored?W.parseBackup(stored):W.demo();}
catch(e){state=W.demo();loadWarning='Could not read the previous workspace. A fictional demo is shown. Export your previous backup before making changes if possible.';$('storage-note').textContent='Storage unavailable or invalid';}
if(!stored&&!loadWarning){try{localStorage.setItem(W.STORAGE,W.serialise(state));}catch(e){$('storage-note').textContent='Session only; export a backup';loadWarning='Browser storage is unavailable. Changes are held in this session; export a backup.';}}
function notify(message,error=false){
  const box=$('toast');box.textContent=message;box.classList.toggle('error',error);box.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,6500);
}
function commit(next,message){
  let warning='';
  try {localStorage.setItem(W.STORAGE,W.serialise(next));$('storage-note').textContent='Saved in this browser';}
  catch(e){$('storage-note').textContent='Session only; export a backup';warning=' Changes could not be saved to browser storage; export a backup.';}
  state=next;render();if(message||warning)notify((message||'')+warning,Boolean(warning));
}
function clearFilters(renderNow=true){$('search').value='';$('status-filter').value='';$('priority-filter').value='';$('risk-filter').value='';if(renderNow)render();}
function chooseProject(pid){selectedProject=pid;clearFilters(false);render();}
const formatDate=d=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(d+'T12:00:00'));
const today=()=>W.dateString();
function dateTime(iso){
  return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso));
}
function renderNav(){
  const nav=$('project-links');nav.replaceChildren();
  $('all-projects').classList.toggle('selected',!selectedProject);
  $('all-projects').setAttribute('aria-current',!selectedProject?'page':'false');
  $('all-count').textContent=state.milestones.length;
  for(const p of state.projects){
    const b=el('button','nav-item'+(selectedProject===p.id?' selected':''));
    b.type='button';b.setAttribute('aria-current',selectedProject===p.id?'page':'false');
    const dot=el('span','project-dot '+p.color);dot.setAttribute('aria-hidden','true');
    b.append(dot,el('span','',p.name),el('span','nav-count',state.milestones.filter(m=>m.projectId===p.id).length));
    b.addEventListener('click',()=>chooseProject(p.id));nav.append(b);
  }
}
function projectScope(){return selectedProject?state.milestones.filter(m=>m.projectId===selectedProject):state.milestones;}
function renderHeader(){
  const p=state.projects.find(x=>x.id===selectedProject);
  const name=p?.name||'All projects';
  $('page-title').textContent=name;$('crumb-current').textContent=name;$('edit-project').hidden=!p;
  $('page-description').textContent=p?(p.client+(p.description?' · '+p.description:'')):'See exactly what’s moving, what’s blocked, and what needs you next.';
  $('today-label').textContent=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date());
  $('new-milestone').disabled=state.projects.length===0;
}
function renderMetrics(){
  const m=W.metrics(projectScope(),state.milestones,today());
  $('metric-progress').textContent=m.progress+'%';$('metric-progress-note').textContent=m.total?m.done+' of '+m.total+' milestones done':'No milestones';
  $('progress').setAttribute('aria-valuenow',String(m.progress));$('progress').firstElementChild.style.width=m.progress+'%';
  $('metric-ready').textContent=m.ready;$('metric-blocked').textContent=m.blocked;$('metric-overdue').textContent=m.overdue;
}
function cardFor(m){
  const p=state.projects.find(x=>x.id===m.projectId);
  const f=W.flags(m,state.milestones,today());
  const card=el('article','card');card.dataset.id=m.id;
  const tag=el('span','project-tag');tag.append(el('span','project-dot '+p.color),el('span','',p.name));
  const title=el('button','card-title',m.title);title.type='button';title.setAttribute('aria-label','Edit '+m.title);title.addEventListener('click',()=>openMilestone(m.id));
  const priority=el('span','priority '+m.priority,titleCase(m.priority));
  const meta=el('div','card-meta');
  const owner=el('span','owner');const initials=el('span','avatar',m.owner.split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join(''));initials.setAttribute('aria-hidden','true');owner.append(initials,el('span','',m.owner));
  const date=el('time','due'+(f.overdue?' overdue':''),formatDate(m.due));date.dateTime=m.due;
  meta.append(owner,date);
  const signals=el('div','signals');
  if(f.blocked){const b=el('span','signal','Blocked · '+f.incomplete.length);b.title='Waiting on '+f.incomplete.map(id=>state.milestones.find(x=>x.id===id).title).join(', ');signals.append(b);}
  if(f.overdue)signals.append(el('span','signal overdue','Overdue'));
  if(f.ready)signals.append(el('span','signal ready','Ready'));
  if(f.dueSoon&&!f.overdue)signals.append(el('span','signal','Due soon'));
  const actions=el('div','card-actions');actions.append(el('span','','Move'));
  const select=el('select');select.setAttribute('aria-label','Status for '+m.title);select.dataset.move=m.id;
  opts(select,W.STATUSES.map(s=>({value:s,label:W.STATUS_LABELS[s]})),m.status);
  select.addEventListener('change',()=>{
    try{commit(W.moveMilestone(state,m.id,select.value),'Milestone moved.');}
    catch(e){select.value=m.status;notify(e.message,true);return;}
    // Keep keyboard focus as the card changes columns; if a filter hides it, return to board search.
    const next=[...document.querySelectorAll('[data-move]')].find(x=>x.dataset.move===m.id);
    (next||$('search')).focus();
  });
  actions.append(select);
  card.append(tag,title,priority,meta);if(signals.childNodes.length)card.append(signals);card.append(actions);return card;
}
function renderBoard(){
  const filtered=W.filter(state,{projectId:selectedProject,status:$('status-filter').value,priority:$('priority-filter').value,risk:$('risk-filter').value,query:$('search').value},today());
  $('filter-count').textContent=filtered.length+' of '+projectScope().length+' shown';
  const board=$('board');board.replaceChildren();
  for(const status of W.STATUSES){
    const items=filtered.filter(m=>m.status===status);
    const col=el('section','column');col.setAttribute('aria-label',W.STATUS_LABELS[status]);
    const head=el('div','column-head');head.append(el('span','column-dot '+status),el('span','',W.STATUS_LABELS[status]),el('span','',String(items.length)));
    const cards=el('div','column-items');
    if(!items.length)cards.append(el('div','empty','No matching milestones'));
    else cards.append(...items.map(cardFor));
    const add=el('button','add-col','+ Add milestone');add.type='button';add.disabled=!state.projects.length;add.setAttribute('aria-label','Add '+W.STATUS_LABELS[status]+' milestone');add.addEventListener('click',()=>openMilestone('',status));
    col.append(head,cards,add);board.append(col);
  }
}
function renderRisk(){
  const risk=projectScope().filter(m=>{const f=W.flags(m,state.milestones,today());return f.overdue||f.blocked||f.dueSoon;})
    .sort((a,b)=>{const x=W.flags(a,state.milestones,today()),y=W.flags(b,state.milestones,today());return Number(y.overdue)-Number(x.overdue)||Number(y.blocked)-Number(x.blocked)||a.due.localeCompare(b.due);});
  $('risk-count').textContent=risk.length+' at risk';const list=$('risk-list');list.replaceChildren();
  if(!risk.length){list.append(el('li','empty-detail','Clear runway. No blocked, overdue or imminent milestones.'));return;}
  for(const m of risk.slice(0,5)){
    const f=W.flags(m,state.milestones,today());const item=el('li','risk-row');const icon=el('span','risk-symbol'+(f.overdue?' urgent':''),f.overdue?'!':f.blocked?'◉':'◷');icon.setAttribute('aria-hidden','true');
    const content=el('div','risk-content');const b=el('button','',m.title);b.type='button';b.addEventListener('click',()=>openMilestone(m.id));
    const notes=[];if(f.overdue)notes.push('Past due '+formatDate(m.due));if(f.blocked)notes.push('Waiting on '+f.incomplete.map(id=>state.milestones.find(x=>x.id===id).title).join(', '));if(f.dueSoon)notes.push('Due '+formatDate(m.due));
    content.append(b,el('small','',notes.join(' · ')));item.append(icon,content);list.append(item);
  }
  if(risk.length>5)list.append(el('li','empty-detail','And '+(risk.length-5)+' more. Use the board signal filter.'));
}
function renderActivity(){
  const list=$('activity-list');list.replaceChildren();
  if(!state.activity.length){list.append(el('li','empty-detail','Activity will appear here after a change.'));return;}
  for(const event of state.activity.slice(0,6)){
    const r=el('li','activity-row');const c=el('div','activity-text',event.text);const t=el('small','',dateTime(event.at));c.append(t);r.append(el('span','activity-dot'),c);list.append(r);
  }
}
function render(){if(selectedProject&&!state.projects.some(p=>p.id===selectedProject))selectedProject='';renderNav();renderHeader();renderMetrics();renderBoard();renderRisk();renderActivity();}
function setError(id,message=''){$(id).textContent=message;$(id).hidden=!message;}
function showDialog(dialog){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
function closeDialog(dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
function dependencies(selected=[]) {
  const p=$('milestone-project').value, mid=$('milestone-id').value;
  const box=$('dependency-options');box.replaceChildren();
  const others=state.milestones.filter(m=>m.projectId===p&&m.id!==mid);
  if(!others.length){box.append(el('p','muted small','No other milestones in this project.'));return;}
  for(const m of others){
    const label=el('label');const check=el('input');check.type='checkbox';check.value=m.id;check.checked=selected.includes(m.id);
    label.append(check,el('span','',m.title+(m.status==='done'?' (done)':'')));box.append(label);
  }
}
function openMilestone(mid='',status='queued'){
  if(!state.projects.length){openProject();return;}
  const m=state.milestones.find(x=>x.id===mid);
  const pid=m?.projectId||selectedProject||state.projects[0].id;
  $('milestone-heading').textContent=m?'Edit milestone':'New milestone';$('milestone-id').value=m?.id||'';$('delete-milestone').hidden=!m;
  $('milestone-title').value=m?.title||'';$('milestone-owner').value=m?.owner||'You';
  opts($('milestone-project'),state.projects.map(p=>({value:p.id,label:p.name})),pid);
  $('milestone-due').value=m?.due||W.addDays(today(),7);$('milestone-priority').value=m?.priority||'normal';$('milestone-status').value=m?.status||status;$('milestone-notes').value=m?.description||'';
  dependencies(m?.deps||[]);setError('milestone-error');showDialog($('milestone-dialog'));$('milestone-title').focus();
}
function openProject(pid=''){
  const p=state.projects.find(x=>x.id===pid);
  $('project-heading').textContent=p?'Edit project':'New project';$('project-id').value=p?.id||'';
  $('project-name').value=p?.name||'';$('project-client').value=p?.client||'';$('project-color').value=p?.color||'mint';$('project-notes').value=p?.description||'';
  $('delete-project').hidden=!p;setError('project-error');showDialog($('project-dialog'));$('project-name').focus();
}
$('project-form').addEventListener('submit',event=>{
  event.preventDefault();try{
    const id=$('project-id').value;
    const next=W.saveProject(state,{id,name:$('project-name').value,client:$('project-client').value,color:$('project-color').value,description:$('project-notes').value});
    selectedProject=id||next.projects[next.projects.length-1].id;clearFilters(false);closeDialog($('project-dialog'));commit(next,id?'Project updated.':'Project created.');
  }catch(e){setError('project-error',e.message);}
});
$('milestone-form').addEventListener('submit',event=>{
  event.preventDefault();try{
    const id=$('milestone-id').value;
    const deps=[...$('dependency-options').querySelectorAll('input:checked')].map(c=>c.value);
    const next=W.saveMilestone(state,{id,projectId:$('milestone-project').value,title:$('milestone-title').value,owner:$('milestone-owner').value,due:$('milestone-due').value,priority:$('milestone-priority').value,status:$('milestone-status').value,description:$('milestone-notes').value,deps});
    closeDialog($('milestone-dialog'));commit(next,id?'Milestone updated.':'Milestone created.');
  }catch(e){setError('milestone-error',e.message);}
});
$('delete-milestone').addEventListener('click',()=>{
  if(!window.confirm('Remove this milestone?'))return;
  try{const next=W.deleteMilestone(state,$('milestone-id').value);closeDialog($('milestone-dialog'));commit(next,'Milestone removed.');}
  catch(e){setError('milestone-error',e.message);}
});
$('delete-project').addEventListener('click',()=>{
  if(!window.confirm('Remove this empty project?'))return;
  try{const next=W.removeProject(state,$('project-id').value);closeDialog($('project-dialog'));selectedProject='';commit(next,'Project removed.');}
  catch(e){setError('project-error',e.message);}
});
$('milestone-project').addEventListener('change',()=>dependencies());
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeDialog($(b.dataset.close))));
$('new-project').addEventListener('click',()=>openProject());
$('edit-project').addEventListener('click',()=>openProject(selectedProject));
$('new-milestone').addEventListener('click',()=>openMilestone());
$('all-projects').addEventListener('click',()=>chooseProject(''));
$('home-link').addEventListener('click',e=>{e.preventDefault();chooseProject('');});
$('search').addEventListener('input',renderBoard);
['status-filter','priority-filter','risk-filter'].forEach(id=>$(id).addEventListener('change',renderBoard));
$('clear-filters').addEventListener('click',()=>clearFilters());
$('export-data').addEventListener('click',()=>{
  try{const blob=new Blob([W.serialise(state)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='workflowdesk-backup-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);notify('Workspace backup exported.');}
  catch(e){notify('Could not export: '+e.message,true);}
});
$('import-data').addEventListener('click',()=>$('import-file').click());
$('import-file').addEventListener('change',async()=>{
  const f=$('import-file').files[0];$('import-file').value='';
  if(!f)return;
  try{
    if(f.size>2_500_000)throw new Error('Backup is too large.');
    const next=W.parseBackup(await f.text());
    if(!window.confirm('Replace this local workspace with '+next.projects.length+' projects and '+next.milestones.length+' milestones from the backup?'))return;
    selectedProject='';clearFilters(false);commit(next,'Backup imported.');
  }catch(e){notify('Import failed: '+e.message,true);}
});
$('reset-demo').addEventListener('click',()=>{
  if(!window.confirm('Replace your current workspace with fictional demo data? Export a backup first if you want to keep your changes.'))return;
  selectedProject='';clearFilters(false);commit(W.demo(),'Fictional demo restored.');
});
document.querySelector('.demo-label').textContent='LOCAL ONLY · FICTIONAL STARTER';
render();if(loadWarning)notify(loadWarning,true);
// Recompute deadline signals if the tab stays open past local midnight.
let prevDate=today();setInterval(()=>{if(prevDate!==today()){prevDate=today();render();}},60_000);
})();
