"use strict";
// The dashboard uses only the bundled fictional dataset and locally computed metrics.
const rows = window.SALES_DATA;
const get = (id) => document.getElementById(id);
const currency = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD", maximumFractionDigits:2});
const counts = new Intl.NumberFormat("en-US");
const money = cents => currency.format(cents / 100);
const monthName = value => new Date(value + "-01T00:00:00Z").toLocaleString("en-US", {month:"short", year:"numeric", timeZone:"UTC"});
const monthShort = value => monthName(value).slice(0,3);
const months = [...new Set(rows.map(row => row.date.slice(0,7)))].sort();
const regions = [...new Set(rows.map(row => row.region))].sort();
const categories = [...new Set(rows.map(row => row.category))].sort();
const colors = ["#7567ea","#22a9aa","#4b92e3","#f0ae59"];
const pageSize = 8;
let page = 0;

function options(id, values, label = value => value){
  values.forEach(value => {const option = document.createElement("option"); option.value = value; option.textContent = label(value); get(id).append(option);});
}
options("month", months, monthName);
options("region", regions);
options("category", categories);

function revenue(row){ return row.quantity * row.unit_price_cents; }
function totalRevenue(data){ return data.reduce((sum, row) => sum + revenue(row),0); }
function sumBy(data, keys, property){
  return keys.map(key => ({key, value:totalRevenue(data.filter(row => property(row) === key))}));
}
function currentRows(){
  const month = get("month").value, region = get("region").value, category = get("category").value;
  const query = get("search").value.trim().toLowerCase();
  return rows.filter(row =>
    (!month || row.date.startsWith(month)) &&
    (!region || row.region === region) &&
    (!category || row.category === category) &&
    (!query || row.order_id.toLowerCase().includes(query) || row.product.toLowerCase().includes(query))
  );
}
function elt(tag, cls, text){
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function displayTrend(data){
  const values = sumBy(data,months,row => row.date.slice(0,7));
  const chartMax = Math.max(10000, Math.ceil(Math.max(...values.map(item => item.value)) / 50000) * 50000);
  const axis = elt("div","axis"), graph = elt("div","graph");
  for(let i=0; i<=4; i++){
    const tick = elt("span","",Math.round(chartMax*(1-i/4)/100).toLocaleString("en-US"));
    tick.style.top = i*50 + "px"; axis.append(tick);
    const line = elt("div","gridline"); line.style.top = i*50 + "px"; graph.append(line);
  }
  values.forEach(item=>{
    const col=elt("div","bar-col");
    const bar=elt("div","bar");
    bar.style.height = (200*item.value/chartMax) + "px";
    bar.title=monthName(item.key) + ": " + money(item.value);
    bar.setAttribute("role","img"); bar.setAttribute("aria-label",bar.title);
    if(item.value>0) bar.tabIndex=0;
    col.append(bar,elt("span","bar-label",monthShort(item.key))); graph.append(col);
  });
  get("trend-chart").replaceChildren(axis,graph);
  get("trend-chart").setAttribute("aria-label","Monthly revenue: " + values.map(item => monthName(item.key) + " " + money(item.value)).join(", "));
}
function displayCategories(data,total){
  const items = sumBy(data,categories,row=>row.category);
  let start=0; const stops=[];
  const list = get("category-list"); list.replaceChildren();
  items.forEach((item,i)=>{
    const pct = total ? item.value*100/total : 0;
    const end = start + pct;
    if(pct>0) stops.push(colors[i] + " " + start + "% " + end + "%");
    start=end;
    const row=elt("div","category-row"), label=elt("span","name");
    const key=elt("span","key-dot"); key.style.background=colors[i]; label.append(key,document.createTextNode(item.key));
    row.append(label,elt("span","value",money(item.value)),elt("span","percent",pct.toFixed(1)+"%"));list.append(row);
  });
  get("donut").style.background = stops.length>1 ? "conic-gradient(" + stops.join(",") + ")" : stops.length===1 ? stops[0].split(" ")[0] : "#e9edf3";
  get("donut").setAttribute("aria-label","Revenue share: " + items.map(item=>item.key+" "+(total ? (100*item.value/total).toFixed(1):"0.0")+"%").join(", "));
  get("donut-total").textContent=money(total);
  return items;
}
function displayRegions(data){
  const items=sumBy(data,regions,row=>row.region).sort((a,b)=>b.value-a.value || a.key.localeCompare(b.key));
  const max=Math.max(1,...items.map(item=>item.value));
  const target=get("region-chart");target.replaceChildren();
  items.forEach(item=>{
    const row=elt("div","region-row");
    const track=elt("div","track"),fill=elt("div","fill");
    fill.style.width=(item.value*100/max)+"%"; track.append(fill);
    row.append(elt("span","",item.key),track,elt("strong","",money(item.value)));target.append(row);
  });
  return items;
}
function insight(items,total,keyId,noteId){
  const top = [...items].sort((a,b)=>b.value-a.value||a.key.localeCompare(b.key))[0];
  get(keyId).textContent=total ? top.key : "—";
  get(noteId).textContent=total ? money(top.value)+" · "+(100*top.value/total).toFixed(1)+"% of revenue" : "No matching sales";
}
function displayTable(data){
  const sorted=[...data].sort((a,b)=>b.date.localeCompare(a.date)||b.order_id.localeCompare(a.order_id));
  const start=page*pageSize,end=Math.min(start+pageSize,sorted.length);
  const body=get("orders-body");body.replaceChildren();
  for(const row of sorted.slice(start,end)){
    const tr=elt("tr");
    [row.order_id,row.date,row.product,row.category,row.region,row.quantity,money(revenue(row))]
      .forEach((value,i)=>tr.append(elt("td",i>=5?"number":"",String(value))));
    body.append(tr);
  }
  if(!sorted.length){const tr=elt("tr"),td=elt("td","empty-row","No matching records. Try changing or resetting filters.");td.colSpan=7;tr.append(td);body.append(tr);}
  get("page-status").textContent=sorted.length ? `Showing ${start+1}–${end} of ${sorted.length} orders`:"0 orders";
  get("previous").disabled=page===0;
  get("next").disabled=end>=sorted.length;
}
function render(){
  const selected=currentRows(),total=totalRevenue(selected);
  get("filter-status").textContent=`${selected.length} of ${rows.length} fictional orders · ${get("month").value ? monthName(get("month").value) : "January – June 2026"} · Filters and search apply to all charts and export`;
  get("revenue").textContent=money(total);
  get("order-count").textContent=counts.format(selected.length);
  get("unit-count").textContent=counts.format(selected.reduce((sum,row)=>sum+row.quantity,0));
  get("average-order").textContent=selected.length?money(total/selected.length):money(0);
  displayTrend(selected);
  const catItems=displayCategories(selected,total);
  const regionItems=displayRegions(selected);
  insight(catItems,total,"top-category","top-category-note");
  insight(regionItems,total,"top-region","top-region-note");
  displayTable(selected);
  get("export").disabled=!selected.length;
}
for(const id of ["month","region","category"]) get(id).addEventListener("change",()=>{page=0;render();});
get("search").addEventListener("input",()=>{page=0;render();});
get("reset").addEventListener("click",()=>{["month","region","category","search"].forEach(id=>get(id).value="");page=0;render();});
get("previous").addEventListener("click",()=>{if(page>0){page--;render();}});
get("next").addEventListener("click",()=>{if((page+1)*pageSize<currentRows().length){page++;render();}});
// Defensive spreadsheet export even if future versions introduce external data.
// The current application exports only the known generated fictional records.
function csvField(value){
  let s=String(value), probe=s.normalize("NFKC").replace(/^[\s\p{Cc}\p{Cf}]*/u,"");
  if(/^[=+@-]/.test(probe))s="'"+s;
  return '"' + s.replace(/"/g,'""') + '"';
}
get("export").addEventListener("click",()=>{
  const selected=currentRows();
  if(!selected.length)return;
  const lines=[["order_id","date","product","category","region","quantity","unit_price_usd","revenue_usd"]];
  selected.forEach(row=>lines.push([row.order_id,row.date,row.product,row.category,row.region,row.quantity,(row.unit_price_cents/100).toFixed(2),(revenue(row)/100).toFixed(2)]));
  const blob=new Blob([lines.map(line=>line.map(csvField).join(",")).join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="sales_demo_filtered.csv";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.querySelectorAll(".nav-link").forEach(link=>link.addEventListener("click",()=>{document.querySelectorAll(".nav-link").forEach(item=>item.classList.remove("active"));link.classList.add("active");}));
render();
