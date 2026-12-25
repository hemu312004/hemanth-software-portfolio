/* Browser-local JavaScript port of the original Python inventory cleanup demo. */
(function (root, factory) {
  const core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.InventoryCore = core;
})(typeof window === "undefined" ? globalThis : window, function () {
  "use strict";
  const INPUT_FIELDS = ["sku","name","quantity","unit_price"];
  const CLEAN_FIELDS = [...INPUT_FIELDS,"stock_value"];
  const ISSUE_FIELDS = ["record_number","reason"];
  // Python str.strip/split whitespace semantics (includes ASCII record separators).
  const whitespace = /[\p{White_Space}\u001c-\u001f]+/gu;
  const trim = value => value.replace(/^[\p{White_Space}\u001c-\u001f]+|[\p{White_Space}\u001c-\u001f]+$/gu,"");
  const MAX_BYTES = 3 * 1024 * 1024;
  const MAX_RECORDS = 50000;

  function parseCSV(text, limit = MAX_RECORDS) {
    if(typeof text !== "string") throw new TypeError("CSV input must be text.");
    text=text.replace(/^\uFEFF/,"");
    const result=[];
    let row=[],field="",state="plain",touched=false;
    function pushField(){row.push(field);field="";state="plain";}
    function pushRow(){if(touched||row.length||field.length)pushField();result.push(row);row=[];field="";state="plain";touched=false;if(result.length>limit+1)throw new Error(`CSV is limited to ${limit.toLocaleString("en-US")} data records.`);}
    for(let i=0;i<text.length;i++){
      const char=text[i];
      if(state==="quoted"){
        if(char==='"'){
          if(text[i+1]==='"'){field+='"';i++;}
          else state="closed";
        }else field+=char;
        continue;
      }
      if(char==="\r"||char==="\n"){
        if(char==="\r"&&text[i+1]==="\n")i++;
        pushRow();continue;
      }
      if(char===","){touched=true;pushField();continue;}
      if(state==="closed")throw new Error("Malformed CSV: expected a comma or newline after a closing quote.");
      if(char==='"'&&!field.length){state="quoted";touched=true;continue;}
      touched=true;field+=char;
    }
    if(state==="quoted")throw new Error("Malformed CSV: unclosed quoted field.");
    if(touched||row.length||field.length||state==="closed")pushRow();
    return result;
  }

  function normalize(values) {
    let [sku,name,quantity,price]=values.map(trim);
    sku=sku.toUpperCase();name=name.replace(whitespace," ");
    if(!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(sku))throw new Error("invalid SKU");
    const first=trim(name.normalize("NFKC"));
    if(!name||!first||"=+-@".includes(first[0])||/[\p{Cc}\p{Cf}]/u.test(name))throw new Error("empty or spreadsheet-unsafe name");
    if([...name].length>300)throw new Error("name is too long (maximum 300 characters)");
    if(!/^[0-9]{1,9}$/.test(quantity))throw new Error("quantity must be a non-negative whole number (up to 9 digits)");
    if(!/^[0-9]{1,9}(?:\.[0-9]{1,2})?$/.test(price))throw new Error("unit price must be non-negative with at most 2 decimal places");
    const [units,fraction=""]=price.split(".");
    return {sku,name,quantity:BigInt(quantity),price:BigInt(units)*100n+BigInt(fraction.padEnd(2,"0"))};
  }
  const decimal = cents => (cents/100n).toString()+"."+(cents%100n).toString().padStart(2,"0");
  const signature = row => JSON.stringify([row.sku,row.name,row.quantity.toString(),row.price.toString()]);

  function clean(text){
    const records=parseCSV(text), header=records.shift();
    if(!header||header.length!==4||new Set(header).size!==4||!INPUT_FIELDS.every(field=>header.includes(field)))throw new Error("expected exactly the columns: "+INPUT_FIELDS.join(", "));
    const columns=INPUT_FIELDS.map(field=>header.indexOf(field));
    const groups=new Map(),issues=[];
    records.forEach((row,index)=>{
      const number=index+2;
      if(row.length!==4){issues.push([number,"wrong number of columns"]);return;}
      try{
        const normalized=normalize(columns.map(i=>row[i]));
        if(!groups.has(normalized.sku))groups.set(normalized.sku,[]);
        groups.get(normalized.sku).push({number,data:normalized});
      }catch(error){issues.push([number,error.message]);}
    });
    const accepted=[];
    for(const group of groups.values()){
      if(new Set(group.map(item=>signature(item.data))).size>1){
        group.forEach(item=>issues.push([item.number,"conflicting valid records for the same SKU"]));continue;
      }
      const {sku,name,quantity,price}=group[0].data;
      accepted.push([sku,name,quantity.toString(),decimal(price),decimal(price*quantity)]);
      group.slice(1).forEach(item=>issues.push([item.number,"duplicate of an identical normalized record"]));
    }
    accepted.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
    issues.sort((a,b)=>a[0]-b[0]);
    return {total:records.length,accepted,issues};
  }
  function csvString(headers,rows){
    const escape=value=>'"'+String(value).replace(/"/g,'""')+'"';
    return [headers,...rows].map(row=>row.map(escape).join(",")).join("\r\n")+"\r\n";
  }
  return {INPUT_FIELDS,CLEAN_FIELDS,ISSUE_FIELDS,MAX_BYTES,MAX_RECORDS,parseCSV,clean,csvString,decimal};
});
