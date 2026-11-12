import type {AppState} from './domain.ts';
export type Dependency={id:string;name:string;kind:'objective'|'kpi'|'program'|'element'|'subStrategy'|'content';strategyId:string};
export const dependencyNames:Record<Dependency['kind'],string>={objective:'هدف / فائدة / هدف تشغيلي',kpi:'مؤشر أداء',program:'برنامج',element:'عنصر نموذج',subStrategy:'رابط كاستراتيجية فرعية',content:'رؤية / رسالة / قيم'};
/** These lists always inspect all records, independent of page filters and pagination. */
export function objectiveDependencies(s:AppState,id:string):Dependency[]{return [
 ...s.objectives.filter(o=>o.parentId===id||o.modelParentId===id).map(o=>({id:o.id,name:o.name,kind:'objective' as const,strategyId:o.strategyId??'STR-1'})),
 ...s.kpis.filter(k=>k.objective===id||k.modelParentId===id).map(k=>({id:k.id,name:k.name,kind:'kpi' as const,strategyId:k.strategyId??'STR-1'})),
 ...s.programs.filter(p=>p.parentId===id).map(p=>({id:p.id,name:p.name,kind:'program' as const,strategyId:p.strategyId??'STR-1'})),
 ...(s.manual?.elements??[]).filter(e=>e.parentId===id).map(e=>({id:e.id,name:e.name,kind:'element' as const,strategyId:e.strategyId})),
 ...Object.entries(s.manual?.strategyDesigns??{}).flatMap(([strategyId,d])=>Object.entries(d.contentParents??{}).filter(([,parent])=>parent===id).map(([kind])=>({id:'CONTENT-'+strategyId+'-'+kind,name:({vision:'الرؤية',mission:'الرسالة',values:'القيم'} as Record<string,string>)[kind]??kind,kind:'content' as const,strategyId}))),
];}
export function strategyDependencies(s:AppState,id:string):Dependency[]{return [
 ...s.objectives.filter(o=>o.subStrategyId===id).map(o=>({id:o.id,name:o.name,kind:'subStrategy' as const,strategyId:o.strategyId??'STR-1'})),
 ...s.objectives.filter(o=>(o.strategyId??'STR-1')===id).map(o=>({id:o.id,name:o.name,kind:'objective' as const,strategyId:id})),
 ...s.kpis.filter(k=>(k.strategyId??'STR-1')===id).map(k=>({id:k.id,name:k.name,kind:'kpi' as const,strategyId:id})),
 ...s.programs.filter(p=>(p.strategyId??'STR-1')===id).map(p=>({id:p.id,name:p.name,kind:'program' as const,strategyId:id})),
 ...(s.manual?.elements??[]).filter(e=>(e.strategyId??'STR-1')===id).map(e=>({id:e.id,name:e.name,kind:'element' as const,strategyId:id})),
];}
