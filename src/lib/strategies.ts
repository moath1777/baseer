import type {AppState} from './domain.ts';
export type Strategy=NonNullable<AppState['manual']>['strategies'][number];
export const strategyNameKey=(name:string)=>name.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ar');
export function strategyLinks(s:AppState,id:string){return {
 objectives:s.objectives.filter(o=>(o.strategyId??'STR-1')===id).length,
 indicators:s.kpis.filter(k=>(k.strategyId??'STR-1')===id).length,
 programs:s.programs.filter(p=>(p.strategyId??'STR-1')===id).length,
 elements:(s.manual?.elements??[]).filter(e=>(e.strategyId??'STR-1')===id).length,
 subStrategies:s.objectives.filter(o=>o.subStrategyId===id).length,
};}
export function strategyDeleteReason(s:AppState,id:string){
 if(!s.manual?.strategies.some(v=>v.id===id))return 'الاستراتيجية غير موجودة.';
 if(s.manual.strategies.length<=1)return 'يجب الإبقاء على استراتيجية واحدة على الأقل.';
 const refs=strategyLinks(s,id),parts=[refs.objectives&&`${refs.objectives} أهداف أو عناصر تابعة`,refs.indicators&&`${refs.indicators} مؤشرات`,refs.programs&&`${refs.programs} برامج`,refs.elements&&`${refs.elements} عناصر نموذج`,refs.subStrategies&&`${refs.subStrategies} روابط كاستراتيجية فرعية`].filter(Boolean);
 return parts.length?'لا يمكن حذف الاستراتيجية لارتباطها بـ '+parts.join('، ')+'. أعد ربط هذه البيانات أولًا.':'';
}
export function saveStrategy(s:AppState,row:Strategy):AppState{
 const name=row.name.trim().replace(/\s+/gu,' '),old=s.manual!.strategies.find(v=>v.id===row.id);
 if(!row.id||!name||name.length>300||!row.organization.trim()||!row.track.trim())throw new Error('أكمل اسم الاستراتيجية والجهة والنوع.');
 // Existing duplicate rows remain editable; additions and renames cannot add duplicates.
 if((!old||strategyNameKey(old.name)!==strategyNameKey(name))&&s.manual!.strategies.some(v=>v.id!==row.id&&strategyNameKey(v.name)===strategyNameKey(name)))throw new Error('اسم الاستراتيجية موجود بالفعل. اختر اسمًا مختلفًا.');
 const next=structuredClone(s),saved={...row,name};next.manual!.strategies=old?next.manual!.strategies.map(v=>v.id===row.id?saved:v):[...next.manual!.strategies,saved];return next;
}
export function deleteStrategy(s:AppState,id:string):AppState{const reason=strategyDeleteReason(s,id);if(reason)throw new Error(reason);const next=structuredClone(s);next.manual!.strategies=next.manual!.strategies.filter(v=>v.id!==id);return next;}
/** Enforce the same rules for direct shared-state API calls, including historic duplicates. */
export function validateStrategyChanges(previous:AppState,next:AppState){
 const rows=next.manual?.strategies??[];if(!rows.length||new Set(rows.map(v=>v.id)).size!==rows.length)throw new Error('قائمة الاستراتيجيات غير صالحة.');
 for(const row of rows){const old=previous.manual?.strategies.find(v=>v.id===row.id);if(!old||JSON.stringify(old)!==JSON.stringify(row))saveStrategy({...next,manual:{...next.manual!,strategies:rows.filter(v=>v.id!==row.id).concat(old?[old]:[])}},row);}
 for(const old of previous.manual?.strategies??[])if(!rows.some(v=>v.id===old.id)){const reason=strategyDeleteReason(previous,old.id);if(reason)throw new Error(reason);}
 for(const k of next.kpis)if(!rows.some(v=>v.id===(k.strategyId??'STR-1')))throw new Error('مؤشر مرتبط باستراتيجية غير موجودة.');
 for(const o of next.objectives)if(!rows.some(v=>v.id===(o.strategyId??'STR-1'))||o.subStrategyId&&!rows.some(v=>v.id===o.subStrategyId))throw new Error('هدف مرتبط باستراتيجية غير موجودة.');
 for(const p of next.programs)if(!rows.some(v=>v.id===(p.strategyId??'STR-1')))throw new Error('برنامج مرتبط باستراتيجية غير موجودة.');
 for(const e of next.manual?.elements??[])if(!rows.some(v=>v.id===e.strategyId))throw new Error('عنصر نموذج مرتبط باستراتيجية غير موجودة.');
}
