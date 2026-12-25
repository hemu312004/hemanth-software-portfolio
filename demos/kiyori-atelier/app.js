"use strict";
const $=id=>document.getElementById(id), langs={en:"English",ja:"日本語",de:"Deutsch",fr:"Français",zh:"简体中文",ko:"한국어",es:"Español"};
const exps={tea:{duration:60,price:4800,cap:6},clay:{duration:90,price:6800,cap:6},indigo:{duration:75,price:5900,cap:6}},times=["10:00","13:00","15:30"];
let saved;try{saved=localStorage.getItem("kiyori.lang")}catch(e){}
let lang=new URL(location.href).searchParams.get("lang")||saved||navigator.language.slice(0,2);if(!LOCALES[lang])lang="en";
const tr=k=>LOCALES[lang][k]||k;
const jpy=n=>new Intl.NumberFormat(lang,{style:"currency",currency:"JPY",maximumFractionDigits:0}).format(n);
const isoJapan=(d=0)=>{const now=new Date(Date.now()+d*864e5);return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now)};
const niceDate=s=>new Intl.DateTimeFormat(lang,{dateStyle:"medium",timeZone:"Asia/Tokyo"}).format(new Date(s+"T00:00:00+09:00"));
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
const staffMode=window.KIYORI_MODE==="server";
let selected=null, currentSlots=[], stamp=0, lastBooking=null, stateStatus={}, staffPassword="", staffRecords=[], pending=null;
function node(tag,props={},...children){const e=document.createElement(tag);Object.assign(e,props);e.append(...children);return e}
function status(id,key,extra="",error=false){stateStatus[id]={key,extra,error};paintStatus(id)}
function paintStatus(id){const s=stateStatus[id];if(s){$(id).textContent=tr(s.key)+(s.extra?"\n"+s.extra:"");$(id).classList.toggle("error",s.error)}}
function hydrate(){document.documentElement.lang=lang;document.title="Kiyori Atelier · "+tr("experiences");document.querySelectorAll("[data-t]").forEach(e=>e.textContent=tr(e.dataset.t));$("lang").value=lang;
 const exp=$("experience").value||"tea";$("experience").replaceChildren(...Object.keys(exps).map(k=>node("option",{value:k,textContent:tr(k)})));$("experience").value=exp;
 $("cards").replaceChildren(...Object.entries(exps).map(([id,x])=>{const b=node("button",{type:"button",className:"button small",textContent:tr("book")});b.onclick=()=>{$("experience").value=id;selected=null;refresh();$("book").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})};const price=node("b",{textContent:jpy(x.price)},node("small",{textContent:tr("perGuest")}));return node("article",{className:"card"},node("img",{src:"assets/"+id+".webp",alt:tr(id),loading:"lazy"}),node("div",{className:"card-body"},node("div",{className:"card-meta"},node("span",{textContent:"KYOTO / 0"+(Object.keys(exps).indexOf(id)+1)}),node("span",{textContent:x.duration+" "+tr("minutes")})),node("h3",{textContent:tr(id)}),node("p",{textContent:tr(id+"Desc")}),node("div",{className:"price"},price,b))) }));
 paintSlots();paintTotal();Object.keys(stateStatus).forEach(paintStatus);if(lastBooking) $("bookingStatus").textContent=tr("success")+"\n"+tr("reference")+": "+lastBooking.reference+"\n"+tr("key")+": "+lastBooking.key+"\n"+niceDate(lastBooking.date)+" · "+lastBooking.slot+" JST";
 if(staffRecords.length)paintStaff();$("passwordLabel").hidden=!staffMode;
}
function paintTotal(){const p=exps[$("experience").value];$("total").textContent=p?jpy(p.price*Number($("guests").value||1)):"—"}
const storageKey="kiyori.bookings.v1";let memory=[];
function load(){try{return JSON.parse(localStorage.getItem(storageKey)||"[]")}catch(e){return memory}}
function save(rows){memory=rows;try{localStorage.setItem(storageKey,JSON.stringify(rows))}catch(e){}}
function free(rows,ex,date,slot){return exps[ex].cap-rows.filter(b=>b.experience===ex&&b.date===date&&b.slot===slot&&b.status!=="canceled").reduce((a,b)=>a+b.guests,0)}
function fail(code="error"){throw Object.assign(new Error(code),{code})}
async function api(path,method="GET",data=null){if(staffMode){const headers={Accept:"application/json"};if(method==="POST")headers["Content-Type"]="application/json";if(path.startsWith("/api/staff"))headers.Authorization="Bearer "+staffPassword;const res=await fetch(path,{method,headers,...(data?{body:JSON.stringify(data)}:{})});const out=await res.json();if(!res.ok)fail(out.error);return out}
 const rows=load();
 if(path.startsWith("/api/availability?")){const q=new URLSearchParams(path.split("?")[1]),ex=q.get("experience"),date=q.get("date");return {slots:times.map(slot=>({slot,remaining:free(rows,ex,date,slot)}))}}
 if(path==="/api/bookings"){if(rows.some(b=>b.requestId===data.requestId)){const b=rows.find(b=>b.requestId===data.requestId);return b}
 if(!exps[data.experience]||!times.includes(data.slot)||data.date<isoJapan(1)||data.date>isoJapan(90)||!Number.isInteger(data.guests)||data.guests<1||data.guests>6||!data.name.trim())fail();if(free(rows,data.experience,data.date,data.slot)<data.guests)fail("capacity");const b={...data,reference:"KY-"+random().slice(0,12),key:random(),status:"confirmed",total:exps[data.experience].price*data.guests};rows.push(b);save(rows);return b}
 if(path==="/api/cancel"){const b=rows.find(b=>b.reference===data.reference&&b.key===data.key);if(!b||b.status==="checked_in")fail();b.status="canceled";save(rows);return {ok:true}}
 if(path==="/api/staff")return {bookings:rows.map(({key,...b})=>b)};
 if(path==="/api/staff/checkin"){const b=rows.find(b=>b.reference===data.reference&&b.status==="confirmed");if(!b)fail();b.status="checked_in";save(rows);return {ok:true}}
 fail()
}
function paintSlots(){const n=Number($("guests").value||1);$("slots").replaceChildren(...currentSlots.map(s=>{const b=node("button",{type:"button",className:"slot",disabled:s.remaining<n,textContent:s.slot});b.setAttribute("aria-pressed",String(selected===s.slot));b.append(node("small",{textContent:s.remaining? s.remaining+" "+tr("spaces"):tr("sold")}));b.onclick=()=>{selected=s.slot;paintSlots()};return b}));if(selected&&!currentSlots.some(s=>s.slot===selected&&s.remaining>=n))selected=null}
async function refresh(){const my=++stamp;paintTotal();const exp=$("experience").value,date=$("date").value;if(!date||date<isoJapan(1)||date>isoJapan(90)){currentSlots=[];paintSlots();return} $("slots").textContent=tr("loading");try{const out=await api("/api/availability?"+new URLSearchParams({experience:exp,date}));if(my!==stamp)return;currentSlots=out.slots;if(!currentSlots.some(x=>x.slot===selected&&x.remaining>=Number($("guests").value)))selected=null;paintSlots()}catch(e){if(my===stamp){currentSlots=[];$("slots").textContent=tr("error")}}}
async function renderStaff(){try{staffRecords=(await api("/api/staff")).bookings;paintStaff();$("staffStatus").textContent=""}catch(e){status("staffStatus","error","",true);$("staffRows").replaceChildren()}}
function paintStaff(){const rows=$("staffRows");rows.replaceChildren();if(!staffRecords.length){rows.textContent=tr("noBookings");return}
 for(const b of staffRecords){const div=node("div",{className:"staff-record"},node("span",{textContent:b.reference+" · "+tr(b.experience)+" · "+niceDate(b.date)+" "+b.slot+" · "+b.guests+" · "+b.name}),node("strong",{textContent:tr(b.status)}));if(b.status==="confirmed"){const btn=node("button",{className:"button small",type:"button",textContent:tr("checkin")});btn.onclick=async()=>{try{await api("/api/staff/checkin","POST",{reference:b.reference});await renderStaff()}catch(e){status("staffStatus","error","",true)}};div.append(btn)} rows.append(div)}
}
$("lang").replaceChildren(...Object.entries(langs).map(([k,v])=>node("option",{value:k,textContent:v})));
$("lang").addEventListener("change",()=>{lang=$("lang").value;try{localStorage.setItem("kiyori.lang",lang);const u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(null,"",u)}catch(e){}hydrate()});
$("date").min=isoJapan(1);$("date").max=isoJapan(90);$("date").value=isoJapan(1);
$("guests").replaceChildren(...Array.from({length:6},(_,i)=>node("option",{value:String(i+1),textContent:String(i+1)})));
$("bookingForm").addEventListener("change",e=>{if(["experience","date","guests"].includes(e.target.name)){selected=null;refresh()}});
$("bookingForm").addEventListener("submit",async e=>{e.preventDefault();if(!selected){status("bookingStatus","selectTime","",true);return}const button=e.submitter;button.disabled=true;const data={experience:$("experience").value,date:$("date").value,slot:selected,guests:Number($("guests").value),name:$("guestName").value.trim()};const body=JSON.stringify(data);if(!pending||pending.body!==body)pending={body,requestId:random()};data.requestId=pending.requestId;try{const b=await api("/api/bookings","POST",data);lastBooking=b;pending=null;status("bookingStatus","success");hydrate();$("cancelForm").elements.reference.value=b.reference;$("cancelForm").elements.key.value=b.key;$("guestName").value="";selected=null;await refresh()}catch(err){lastBooking=null;status("bookingStatus",err.code==="capacity"?"capacity":"error","",true);await refresh()}finally{button.disabled=false}});
$("cancelForm").addEventListener("submit",async e=>{e.preventDefault();e.submitter.disabled=true;try{const data=Object.fromEntries(new FormData(e.target));await api("/api/cancel","POST",data);status("cancelStatus","cancelled");e.target.reset();await refresh();if(staffRecords.length)renderStaff()}catch(err){status("cancelStatus","error","",true)}finally{e.submitter.disabled=false}});
$("staffForm").addEventListener("submit",e=>{e.preventDefault();staffPassword=e.target.elements.password.value;renderStaff()});
hydrate();refresh();
