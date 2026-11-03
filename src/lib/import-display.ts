import {reading,type KPI,type AppState} from './domain.ts';
export const importNumber=(n:number)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:4}).format(n);
export function targetValue(k:KPI,period:string):number|null{
 const r=reading(k,period);if(r)return r.target>0?r.target:null;
 if(k.targets?.[period]!==undefined)return k.targets[period];
 if(k.imported)return null;
 return k.target;
}
export function targetLabel(k:KPI,period:string):string{
 if(k.imported){const key=period.endsWith('-Y')?period.slice(0,4):period;const text=k.imported.targetTexts[key];const v=targetValue(k,period);return v!==null?importNumber(v)+(k.unit==='%'?'%':''):text||'غير محدد للفترة';}
 const value=targetValue(k,period);return value===null?'غير محدد':importNumber(value)+(k.unit==='%'?'%':'');
}
export function baselineLabel(k:KPI){return k.imported?(k.imported.baselineValue===null&&k.baseline===0?'غير محدد':importNumber(k.baseline)+(k.unit==='%'?'%':'')):importNumber(k.baseline);}
export function codeLabel(k:KPI){return k.imported?.officialCode|| (k.imported?'مرجع داخلي: '+k.id:k.id);}
export function actualLabel(k:KPI,period:string){const r=reading(k,period);if(r)return importNumber(r.value)+(k.unit==='%'?'%':'');if(k.imported&&period==='2025-Y'&&k.imported.resultText2025)return k.imported.resultText2025;return '—';}
export function datasetPeriods(s:AppState){return [...new Set(s.kpis.flatMap(k=>[...k.readings.map(r=>r.period),...Object.keys(k.targets??{})]))].sort();}
export function defaultDataPeriod(s:AppState){const measured=[...new Set(s.kpis.flatMap(k=>k.readings.map(r=>r.period)))].sort();return measured.at(-1)??'2026-Q3';}
