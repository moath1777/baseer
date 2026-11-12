import {newStrategyDesign,activeStrategyGraph,designRecords,validateStructureChanges} from './strategy-design.ts';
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
 const next=structuredClone(s),saved={...row,name};if(!old){next.manual!.strategyDesigns??={};next.manual!.strategyDesigns[row.id]=newStrategyDesign();}next.manual!.strategies=old?next.manual!.strategies.map(v=>v.id===row.id?saved:v):[...next.manual!.strategies,saved];return next;
}
export function deleteStrategy(s:AppState,id:string):AppState{const reason=strategyDeleteReason(s,id);if(reason)throw new Error(reason);const next=structuredClone(s);next.manual!.strategies=next.manual!.strategies.filter(v=>v.id!==id);if(next.manual!.strategyDesigns)delete next.manual!.strategyDesigns[id];return next;}
/** Enforce the same rules for direct shared-state API calls, including historic duplicates. */
export function validateStrategyChanges(previous:AppState,next:AppState){
 const rows=next.manual?.strategies??[];if(!rows.length||new Set(rows.map(v=>v.id)).size!==rows.length)throw new Error('قائمة الاستراتيجيات غير صالحة.');
 for(const row of rows){const old=previous.manual?.strategies.find(v=>v.id===row.id);if(!old||JSON.stringify(old)!==JSON.stringify(row))saveStrategy({...next,manual:{...next.manual!,strategies:rows.filter(v=>v.id!==row.id).concat(old?[old]:[])}},row);}
 for(const old of previous.manual?.strategies??[])if(!rows.some(v=>v.id===old.id)){const reason=strategyDeleteReason(previous,old.id);if(reason&&!isTransferred(previous,next,old.id))throw new Error(reason);}
 for(const k of next.kpis)if(!rows.some(v=>v.id===(k.strategyId??'STR-1')))throw new Error('مؤشر مرتبط باستراتيجية غير موجودة.');
 for(const o of next.objectives)if(!rows.some(v=>v.id===(o.strategyId??'STR-1'))||o.subStrategyId&&!rows.some(v=>v.id===o.subStrategyId))throw new Error('هدف مرتبط باستراتيجية غير موجودة.');
 for(const p of next.programs)if(!rows.some(v=>v.id===(p.strategyId??'STR-1')))throw new Error('برنامج مرتبط باستراتيجية غير موجودة.');
 for(const e of next.manual?.elements??[])if(!rows.some(v=>v.id===e.strategyId))throw new Error('عنصر نموذج مرتبط باستراتيجية غير موجودة.');
}

function isTransferred(previous:AppState,next:AppState,id:string){
 const buckets:[any[],any[]][]=[[previous.objectives,next.objectives],[previous.kpis,next.kpis],[previous.programs,next.programs],[previous.manual?.elements??[],next.manual?.elements??[]]];
 const comparable=(r:any)=>JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k])=>!['strategyId','nodeId','subStrategyId'].includes(k)).sort(([a],[b])=>a.localeCompare(b))));
 for(const [before,after] of buckets)for(const row of before.filter(r=>(r.strategyId??'STR-1')===id)){const kept=after.find(r=>r.id===row.id);if(!kept||(kept.strategyId??'STR-1')===id||!next.manual?.strategies.some(v=>v.id===(kept.strategyId??'STR-1'))||comparable(row)!==comparable(kept))return false;}
 return !next.objectives.some(o=>o.subStrategyId===id)&&Object.values(strategyLinks(next,id)).every(n=>n===0);
}
/** Delete a populated definition only after retaining every linked record in a compatible strategy. */
export function transferAndDeleteStrategy(s:AppState,id:string,target:string){
 if(id===target||!s.manual?.strategies.some(v=>v.id===id)||!s.manual.strategies.some(v=>v.id===target))throw Error('اختر استراتيجية وجهة مختلفة.');
 const graph=activeStrategyGraph(s,target),source=activeStrategyGraph(s,id);if(!graph)throw Error('اعتمد رسم استراتيجية الوجهة قبل نقل البيانات إليها.');
 const next=structuredClone(s);for(const r of designRecords(next,id).filter(r=>!r.key.startsWith('content:'))){const node=source?.nodes.find(n=>n.id===r.nodeId),choices=graph.nodes.filter(n=>n.type===r.kind&&(r.kind!=='objective'||(n.objectiveKind??'هدف استراتيجي')===(node?.objectiveKind??r.row.type??'هدف استراتيجي'))),matches=choices.filter(n=>n.name===node?.name),chosen=matches.length===1?matches[0]:choices.length===1?choices[0]:undefined;if(!chosen)throw Error('حدد ربطًا واضحًا في رسم الوجهة للمستوى: '+(node?.name??r.name));r.row.strategyId=target;r.row.nodeId=chosen.id;}
 for(const o of next.objectives)if(o.subStrategyId===id){if((o.strategyId??'STR-1')===target)throw Error('أعد ربط الاستراتيجية الفرعية قبل النقل؛ لا يمكن ربط الاستراتيجية بنفسها.');o.subStrategyId=target;}
 const result=deleteStrategy(next,id);validateStrategyChanges(s,result);validateStructureChanges(s,result);return result;
}
