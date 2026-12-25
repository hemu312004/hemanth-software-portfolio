/*! WorkflowDesk — original local-first client project tracker. MIT. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Workflow = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const STATUSES = ['queued','doing','review','done'];
  const STATUS_LABELS = {queued:'Planned',doing:'In progress',review:'In review',done:'Done'};
  const PRIORITIES = ['low','normal','high','urgent'];
  const VERSION = 1, STORAGE = 'workflowdesk.v1';
  const MAX_PROJECTS = 100, MAX_MILESTONES = 1000, MAX_ACTIVITY = 300;
  // Local date, not UTC, so "overdue" changes at the user's local midnight.
  function dateString(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y,m,d] = value.split('-').map(Number);
    if (y < 1900 || y > 9999) return false;
    const actual = new Date(0); actual.setUTCFullYear(y,m-1,d); actual.setUTCHours(0,0,0,0);
    return actual.getUTCFullYear() === y && actual.getUTCMonth() === m-1 && actual.getUTCDate() === d;
  }
  function addDays(base,n) {
    if (!validDate(base) || !Number.isInteger(n)) throw new Error('Invalid date');
    const [y,m,d] = base.split('-').map(Number);
    const date = new Date(Date.UTC(y,m-1,d+n));
    return date.toISOString().slice(0,10);
  }
  function clean(value, name, max, required=true) {
    if(typeof value !== 'string') throw new Error(name+' must be text.');
    const out = value.trim();
    if(required && !out) throw new Error(name+' is required.');
    if(out.length > max) throw new Error(name+' must be '+max+' characters or less.');
    return out;
  }
  function validId(s) {return typeof s === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(s);}
  function unique(items,label) {
    const ids=new Set();
    for(const item of items) {
      if(!validId(item.id)||ids.has(item.id)) throw new Error('Invalid or duplicate '+label+' ID.');
      ids.add(item.id);
    }
    return ids;
  }
  function assertObject(x,label) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('Invalid '+label+'.');
  }
  function hasCycle(milestones) {
    const byId = new Map(milestones.map(x=>[x.id,x]));
    const visiting=new Set(),visited=new Set();
    function dfs(id) {
      if(visiting.has(id)) return true;
      if(visited.has(id)) return false;
      visiting.add(id);
      for(const dep of byId.get(id)?.deps||[]) if (dfs(dep)) return true;
      visiting.delete(id); visited.add(id); return false;
    }
    return milestones.some(x=>dfs(x.id));
  }
  function validate(raw) {
    assertObject(raw,'backup');
    if(raw.version!==VERSION) throw new Error('Unsupported backup version.');
    if(!Array.isArray(raw.projects)||!Array.isArray(raw.milestones)||!Array.isArray(raw.activity)) throw new Error('Missing backup collections.');
    if(raw.projects.length>MAX_PROJECTS||raw.milestones.length>MAX_MILESTONES||raw.activity.length>MAX_ACTIVITY) throw new Error('Backup exceeds size limits.');
    const projects = raw.projects.map(p=>{
      assertObject(p,'project');
      return {id:p.id,name:clean(p.name,'Project name',60),client:clean(p.client,'Client',60),description:clean(p.description,'Description',250,false),color: ['mint','iris','amber','sky','rose'].includes(p.color)?p.color:'mint'};
    });
    const projectIds=unique(projects,'project');
    const milestones = raw.milestones.map(m=>{
      assertObject(m,'milestone');
      if(!projectIds.has(m.projectId)) throw new Error('Milestone references an unknown project.');
      if(!STATUSES.includes(m.status)) throw new Error('Invalid milestone status.');
      if(!PRIORITIES.includes(m.priority)) throw new Error('Invalid priority.');
      if(!validDate(m.due)) throw new Error('Due date is invalid (use YYYY-MM-DD).');
      if(!Array.isArray(m.deps)||m.deps.some(id=>!validId(id))||new Set(m.deps).size!==m.deps.length) throw new Error('Invalid dependency list.');
      return {id:m.id,projectId:m.projectId,title:clean(m.title,'Milestone name',100),owner:clean(m.owner,'Owner',60),description:clean(m.description,'Notes',500,false),status:m.status,priority:m.priority,due:m.due,deps:[...m.deps]};
    });
    const milestoneIds=unique(milestones,'milestone');
    const byId=new Map(milestones.map(m=>[m.id,m]));
    for(const m of milestones) for(const dep of m.deps) {
      if(!milestoneIds.has(dep)||dep===m.id||byId.get(dep).projectId!==m.projectId) throw new Error('Dependencies must be other milestones in the same project.');
      if(m.status==='done'&&byId.get(dep).status!=='done') throw new Error('Complete all prerequisites before marking a milestone done.');
    }
    if(hasCycle(milestones)) throw new Error('This dependency would create a circular dependency.');
    const activity=raw.activity.map(a=>{
      assertObject(a,'activity');
      if(typeof a.at!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(a.at) || !Number.isFinite(Date.parse(a.at))) throw new Error('Invalid activity timestamp.');
      return {id:a.id,at:a.at,text:clean(a.text,'Activity',250)};
    });
    unique(activity,'activity');
    return {version:VERSION,projects,milestones,activity};
  }
  function blank(){return {version:VERSION,projects:[],milestones:[],activity:[]};}
  function id(kind) {
    const r=globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now().toString(36);
    return kind+'_'+r.replace(/-/g,'');
  }
  function addEvent(state,text,now = new Date().toISOString()) {
    return {...state,activity:[{id:id('a'),text:clean(text,'Activity',250),at:now},...state.activity].slice(0,MAX_ACTIVITY)};
  }
  function saveProject(state,data,now) {
    const prior=state.projects.find(x=>x.id===data.id);
    if(data.id&&!prior) throw new Error('Project not found.');
    const project={...data,id:prior?.id||id('p')};
    const projects=prior?state.projects.map(p=>p.id===prior.id?project:p):[...state.projects,project];
    const next=validate({...state,projects});
    return validate(addEvent(next,(prior?'Updated project: ':'Created project: ')+project.name.trim(),now));
  }
  function saveMilestone(state,data,now) {
    const prior=state.milestones.find(m=>m.id===data.id);
    if(data.id&&!prior)throw new Error('Milestone not found.');
    const milestone={...data,id:prior?.id||id('m')};
    const milestones=prior?state.milestones.map(m=>m.id===prior.id?milestone:m):[...state.milestones,milestone];
    const next=validate({...state,milestones});
    const message=prior&&prior.status!==milestone.status?milestone.title.trim()+' → '+STATUS_LABELS[milestone.status]:(prior?'Updated milestone: ':'Created milestone: ')+milestone.title.trim();
    return validate(addEvent(next,message,now));
  }
  function moveMilestone(state,id,status,now) {
    const m=state.milestones.find(x=>x.id===id);
    if(!m)throw new Error('Milestone not found.');
    if(m.status===status)return state;
    return saveMilestone(state,{...m,status},now);
  }
  function deleteMilestone(state,id,now) {
    const milestone=state.milestones.find(x=>x.id===id);
    if(!milestone)throw new Error('Milestone not found.');
    if(state.milestones.some(x=>x.deps.includes(id))) throw new Error('Remove the dependencies from other milestones first.');
    return validate(addEvent({...state,milestones:state.milestones.filter(x=>x.id!==id)},'Removed milestone: '+milestone.title,now));
  }
  function removeProject(state,id,now) {
    const p=state.projects.find(x=>x.id===id);
    if(!p)throw new Error('Project not found.');
    if(state.milestones.some(x=>x.projectId===id)) throw new Error('Only empty projects can be removed.');
    return validate(addEvent({...state,projects:state.projects.filter(x=>x.id!==id)},'Removed project: '+p.name,now));
  }
  function flags(m, milestones, today=dateString()) {
    if(!validDate(today)) throw new Error('Invalid reference date.');
    const byId=new Map(milestones.map(x=>[x.id,x]));
    const incomplete=m.deps.filter(id=>byId.get(id)?.status!=='done');
    const blocked=m.status!=='done'&&incomplete.length>0;
    const overdue=m.status!=='done'&&m.due<today;
    return {blocked,overdue,ready:m.status==='queued'&&!blocked,dueSoon:m.status!=='done'&&m.due>=today&&m.due<=addDays(today,3),incomplete};
  }
  function metrics(milestones,all=milestones,today=dateString()) {
    let done=0,overdue=0,blocked=0,ready=0,atRisk=0;
    for(const m of milestones) {
      const f=flags(m,all,today);
      if(m.status==='done')done++;
      if(f.overdue)overdue++;
      if(f.blocked)blocked++;
      if(f.ready)ready++;
      if(f.overdue||f.blocked||f.dueSoon)atRisk++;
    }
    return {total:milestones.length,done,overdue,blocked,ready,atRisk,progress:milestones.length?Math.round(done/milestones.length*100):0};
  }
  function filter(state,criteria={},today=dateString()) {
    const q=(criteria.query||'').trim().toLowerCase();
    const projects=new Map(state.projects.map(x=>[x.id,x]));
    return state.milestones.filter(m=>{
      const p=projects.get(m.projectId);
      if(criteria.projectId&&m.projectId!==criteria.projectId) return false;
      if(criteria.status&&m.status!==criteria.status) return false;
      if(criteria.priority&&m.priority!==criteria.priority) return false;
      const f=flags(m,state.milestones,today);
      if(criteria.risk&&criteria.risk!=='all'&&!f[criteria.risk])return false;
      return !q||[m.title,m.owner,m.description,p?.name,p?.client].join(' ').toLowerCase().includes(q);
    }).sort((a,b)=>a.due.localeCompare(b.due)||PRIORITIES.indexOf(b.priority)-PRIORITIES.indexOf(a.priority)||a.title.localeCompare(b.title));
  }
  function serialise(state){return JSON.stringify(validate(state),null,2);}
  function parseBackup(text) {
    if(typeof text!=='string'||text.length>2_500_000)throw new Error('Backup is too large.');
    let raw; try{raw=JSON.parse(text);}catch{throw new Error('Invalid JSON file.');}
    return validate(raw);
  }
  function demo(today=dateString()) {
    const p=(id,name,client,color,description)=>({id,name,client,color,description});
    const m=(id,projectId,title,status,priority,owner,days,deps=[],description='')=>({id,projectId,title,status,priority,owner,due:addDays(today,days),deps,description});
    const projects=[
      p('p_atlas','Atlas website','Atlas Collective','mint','A fast, accessible website and conversion flow for a fictional design collective.'),
      p('p_lumen','Lumen dashboard','Lumen Studio','iris','An analytics dashboard for a fictional digital studio.'),
      p('p_orbit','Orbit onboarding','Orbit Labs','amber','An onboarding workflow for a fictional service.')
    ];
    const milestones=[
      m('m_discovery','p_atlas','Discovery & scope','done','normal','You',-7,[],'Clarify goals and acceptance criteria.'),
      m('m_wire','p_atlas','Approve wireframes','review','high','Mika',-1,['m_discovery'],'Review two desktop and mobile directions.'),
      m('m_build','p_atlas','Build responsive pages','doing','high','You',4,['m_wire'],'Implement the approved layout and content.'),
      m('m_launch','p_atlas','Launch & handover','queued','urgent','You',8,['m_build'],'Run deployment and handoff checklist.'),
      m('m_data','p_lumen','Define data contract','done','normal','You',-4,[],'Approve metrics, units and field names.'),
      m('m_dash','p_lumen','Dashboard interactions','doing','normal','You',2,['m_data'],'Add filters, charts and export.'),
      m('m_qa','p_lumen','Accessibility QA','queued','high','Sam',5,['m_dash'],'Keyboard and screen reader walkthrough.'),
      m('m_flow','p_orbit','Map onboarding flow','done','normal','Mika',-3,[],'Interview fictional stakeholders.'),
      m('m_copy','p_orbit','Write screen copy','queued','low','Sam',1,['m_flow'],'Prepare clear instructions and empty states.'),
      m('m_proto','p_orbit','Interactive prototype','review','high','You',3,['m_flow'],'Review interactions against the flow.')
    ];
    const at=new Date(today+'T12:00:00Z').toISOString();
    return validate({version:VERSION,projects,milestones,activity:[
      {id:'a_demo3',at,text:'Dashboard interactions → In progress'},
      {id:'a_demo2',at,text:'Discovery & scope → Done'},
      {id:'a_demo1',at,text:'Created project: Orbit onboarding'}
    ]});
  }
  return Object.freeze({STATUSES,STATUS_LABELS,PRIORITIES,VERSION,STORAGE,dateString,validDate,addDays,hasCycle,validate,blank,saveProject,saveMilestone,moveMilestone,deleteMilestone,removeProject,flags,metrics,filter,serialise,parseBackup,demo});
});
