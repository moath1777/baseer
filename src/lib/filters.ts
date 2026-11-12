export type FilterRule={id:string;field:string;operator:string;value:string;to?:string};
export type FilterView={mode:'all'|'any';rules:FilterRule[]};
export type RecordField<T=any>={key:string;label:string;type?:'text'|'number'|'date'|'select'|'boolean';get:(row:T)=>unknown;options?:{value:string;label:string}[]};
export const emptyView=():FilterView=>({mode:'all',rules:[]});
export const filterOperators:Record<string,string>={contains:'يحتوي',not_contains:'لا يحتوي',eq:'يساوي',neq:'لا يساوي',gte:'أكبر من أو يساوي',lte:'أقل من أو يساوي',between:'بين',in:'أحد القيم',empty:'فارغ',not_empty:'غير فارغ'};
const normalize=(v:unknown)=>String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/[\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا');
function scalar(v:unknown,type:RecordField['type']):string|number{if(type==='number')return v===null||v===undefined||v===''?NaN:Number(v);if(type==='date')return String(v??'').slice(0,10);return normalize(v);}
export function matchesRule(row:unknown,field:RecordField,rule:FilterRule){const raw=field.get(row),empty=raw===null||raw===undefined||raw===''||Array.isArray(raw)&&raw.length===0;if(rule.operator==='empty')return empty;if(rule.operator==='not_empty')return !empty;if(empty)return rule.operator==='neq'||rule.operator==='not_contains';const values=Array.isArray(raw)?raw:[raw],expected=scalar(rule.value,field.type),end=scalar(rule.to??'',field.type),actual=values.map(v=>scalar(v,field.type));switch(rule.operator){case 'contains':return actual.some(v=>normalize(v).includes(normalize(rule.value)));case 'not_contains':return actual.every(v=>!normalize(v).includes(normalize(rule.value)));case 'eq':return actual.some(v=>v===expected);case 'neq':return actual.every(v=>v!==expected);case 'gte':return actual.some(v=>v>=expected);case 'lte':return actual.some(v=>v<=expected);case 'between':return actual.some(v=>v>=expected&&v<=end);case 'in':{const selected=rule.value.split('\u001f').map(v=>scalar(v,field.type));return actual.some(v=>selected.includes(v));}default:return true;}}
export function filterRecords<T>(rows:T[],fields:RecordField<T>[],view:FilterView):T[]{const rules=view.rules.filter(r=>fields.some(f=>f.key===r.field)&&(['empty','not_empty'].includes(r.operator)||r.value!==''));if(!rules.length)return rows;return rows.filter(row=>view.mode==='any'?rules.some(r=>matchesRule(row,fields.find(f=>f.key===r.field)!,r)):rules.every(r=>matchesRule(row,fields.find(f=>f.key===r.field)!,r)));}
export function availableOptions<T>(rows:T[],field:RecordField<T>){if(field.options)return field.options;if(field.type==='boolean')return [{value:'true',label:'نعم'},{value:'false',label:'لا'}];const values=rows.flatMap(r=>{const v=field.get(r);return Array.isArray(v)?v:[v];}).filter(v=>v!==null&&v!==undefined&&v!=='');return [...new Set(values.map(String))].sort((a,b)=>a.localeCompare(b)).map(value=>({value,label:value}));}
export function operatorsFor(type:RecordField['type']){return ['eq','neq',...(['number','date'].includes(type??'')?['gte','lte','between']:['select','boolean'].includes(type??'')?['in']:['contains','not_contains']),'empty','not_empty'];}
export function defaultOperator(type:RecordField['type']){return !type||type==='text'?'contains':'eq';}
export function validateView(view:FilterView,fields:RecordField[]){
 if(!view||!['all','any'].includes(view.mode)||!Array.isArray(view.rules))throw Error('العرض المحفوظ غير صالح.');
 for(const r of view.rules){
  if(!r||typeof r.id!=='string'||typeof r.field!=='string'||typeof r.value!=='string')throw Error('شرط التصفية غير صالح.');
  const field=fields.find(f=>f.key===r.field);if(!field)throw Error('أحد الحقول غير متاح في هذا العرض.');
  if(!operatorsFor(field.type).includes(r.operator))throw Error('اختر شرطًا مناسبًا لنوع الحقل.');
  if(['empty','not_empty'].includes(r.operator))continue;
  const values=r.operator==='between'?[r.value,r.to]:r.operator==='in'?r.value.split('\u001f'):[r.value];
  if(values.some(v=>typeof v!=='string'||!v.trim()))throw Error('أكمل قيم شروط التصفية.');
  if(field.type==='number'&&values.some(v=>!Number.isFinite(Number(v))))throw Error('قيمة التصفية الرقمية غير صالحة.');
  if(field.type==='date'&&values.some(v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v!))return true;const d=new Date(v!+'T00:00:00Z');return !Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v;}))throw Error('تاريخ التصفية غير صالح.');
  if(r.operator==='between'&&scalar(r.value,field.type)>scalar(r.to,field.type))throw Error('حدود نطاق التصفية غير صحيحة.');
 }
}
