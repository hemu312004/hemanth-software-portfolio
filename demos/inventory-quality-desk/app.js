"use strict";
const core=window.InventoryCore;
const get=id=>document.getElementById(id);
const pageSize=10;
let result=null,tab="accepted",page=0,sequence=0;

function elt(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=String(text);
  if(cls)node.className=cls;
  return node;
}
function status(message,kind=""){
  const node=get("status");node.textContent=message;node.className="status"+(kind?" "+kind:"");
}
function displayStock(accepted){
  const cents=accepted.reduce((sum,row)=>sum+BigInt(row[4].replace(".","")),0n);
  return (cents/100n).toLocaleString("en-US")+"."+(cents%100n).toString().padStart(2,"0");
}
function render(){
  get("total").textContent=result?result.total.toLocaleString("en-US"):"—";
  get("accepted").textContent=result?result.accepted.length.toLocaleString("en-US"):"—";
  get("flagged").textContent=result?result.issues.length.toLocaleString("en-US"):"—";
  get("stock-value").textContent=result?displayStock(result.accepted):"—";
  get("accepted-badge").textContent=result?result.accepted.length.toLocaleString("en-US"):"0";
  get("issues-badge").textContent=result?result.issues.length.toLocaleString("en-US"):"0";
  get("export-clean").disabled=!result;
  get("export-issues").disabled=!result;
  for(const id of ["accepted","issues"]){
    const active=tab===id;
    get(id+"-tab").className=active?"tab selected":"tab";
    get(id+"-tab").setAttribute("aria-pressed",String(active));
  }
  const headerLabels=tab==="accepted"?["SKU","Product name","Quantity","Unit price","Stock value"]:["Source record","Reason"];
  const header=get("headers"),body=get("results");header.replaceChildren();body.replaceChildren();
  headerLabels.forEach((label,i)=>{const th=elt("th",label,tab==="accepted"&&i>=2?"number":"");th.setAttribute("scope","col");header.append(th);});
  const rows=result?result[tab]:[];
  const start=page*pageSize,end=Math.min(start+pageSize,rows.length);
  rows.slice(start,end).forEach(row=>{
    const tr=elt("tr");row.forEach((value,i)=>tr.append(elt("td",value,tab==="accepted"&&i>=2?"number":tab==="issues"&&i===1?"reason":"")));body.append(tr);
  });
  if(!rows.length){
    const tr=elt("tr"),td=elt("td",!result?"Select a CSV to begin.":tab==="accepted"?"No accepted records. Review the flagged records.":"No records flagged.","empty");
    td.colSpan=headerLabels.length;tr.append(td);body.append(tr);
  }
  get("page-status").textContent=rows.length?`Showing ${start+1}–${end} of ${rows.length.toLocaleString("en-US")} records`:"0 records";
  get("prev").disabled=page===0;
  get("next").disabled=end>=rows.length;
}
function resetResults(){result=null;page=0;tab="accepted";render();}
function processCSV(text,name){
  try{
    result=core.clean(text);page=0;tab="accepted";render();
    status(`${name}: ${result.total} records processed. ${result.issues.length} flagged for review.`,"success");
  }catch(error){resetResults();status(`${name}: ${error.message}`,"error");}
}
function download(name,text){
  const blob=new Blob([text],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.download=name;link.href=url;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
get("file").addEventListener("change",async()=>{
  const file=get("file").files[0];if(!file)return;
  const run=++sequence;resetResults();status(`Reading ${file.name} locally…`,"loading");
  try{
    if(file.size>core.MAX_BYTES)throw new Error("CSV file exceeds the 3 MiB demo limit.");
    const bytes=await file.arrayBuffer();if(run!==sequence)return;
    const decoded=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
    processCSV(decoded,file.name);
  }catch(error){
    if(run!==sequence)return;
    resetResults();status(`${file.name}: ${error.message}. Expected a UTF-8 CSV.`,"error");
  }finally{if(run===sequence)get("file").value="";}
});
function loadSample(){sequence++;get("file").value="";processCSV(window.INVENTORY_SAMPLE,"Fictional sample");}
get("sample").addEventListener("click",loadSample);
get("sample-download").addEventListener("click",()=>download("inventory_sample.csv",window.INVENTORY_SAMPLE));
get("clear").addEventListener("click",()=>{sequence++;get("file").value="";resetResults();status("Ready for a local CSV file.");});
get("accepted-tab").addEventListener("click",()=>{tab="accepted";page=0;render();});
get("issues-tab").addEventListener("click",()=>{tab="issues";page=0;render();});
get("prev").addEventListener("click",()=>{if(page>0){page--;render();}});
get("next").addEventListener("click",()=>{if(result&&(page+1)*pageSize<result[tab].length){page++;render();}});
get("export-clean").addEventListener("click",()=>{if(result)download("inventory_cleaned.csv",core.csvString(core.CLEAN_FIELDS,result.accepted));});
get("export-issues").addEventListener("click",()=>{if(result)download("inventory_issues.csv",core.csvString(core.ISSUE_FIELDS,result.issues));});
loadSample();
