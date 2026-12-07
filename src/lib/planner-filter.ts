/**
 * Filters for the planner tree. Every facet is derived from the approved drawing of the selected
 * strategy and from what each branch actually contains, so the options always match the data.
 */
import {belongsToObjective,performance,statusOf,type AppState,type KPI,type Objective,type Status} from './domain.ts';
import {objectiveAncestors} from './planner-tree.ts';

export type TreeFilter={level:string;kpiLevel:string;status:'all'|Status;content:'all'|'children'|'kpis'|'empty';sort:'default'|'name'|'kpis'|'children'};
export const emptyTreeFilter=():TreeFilter=>({level:'all',kpiLevel:'all',status:'all',content:'all',sort:'default'});
export type BranchFacts={id:string;name:string;nodeId:string;kpis:KPI[];children:number;kpiLevels:Set<string>;statuses:Set<Status>};

/** What each branch holds: every indicator and objective beneath it, at any depth. */
export function branchFacts(s:AppState,roots:Objective[],period:string):Map<string,BranchFacts>{
 const facts=new Map<string,BranchFacts>();
 for(const o of roots){
  const kpis=s.kpis.filter(k=>belongsToObjective(k,s.objectives,o.id));
  const children=s.objectives.filter(v=>v.id!==o.id&&objectiveAncestors(s.objectives,v.id).includes(o.id)).length;
  facts.set(o.id,{id:o.id,name:o.name,nodeId:o.nodeId??'',kpis,children,kpiLevels:new Set(kpis.map(k=>k.nodeId??'')),statuses:new Set(kpis.map(k=>statusOf(performance(k,period,120,s.kpis),s.settings)))});
 }
 return facts;
}
/** Does a branch pass the filter? `skip` ignores one facet, to count that facet's options. */
export function branchMatches(b:BranchFacts,f:TreeFilter,skip?:keyof TreeFilter){
 if(skip!=='level'&&f.level!=='all'&&b.nodeId!==f.level)return false;
 if(skip!=='kpiLevel'&&f.kpiLevel!=='all'&&!b.kpiLevels.has(f.kpiLevel))return false;
 if(skip!=='status'&&f.status!=='all'&&!b.statuses.has(f.status))return false;
 if(skip!=='content'){if(f.content==='children'&&!b.children)return false;if(f.content==='kpis'&&!b.kpis.length)return false;if(f.content==='empty'&&b.kpis.length)return false;}
 return true;
}
export function applyTreeFilter(roots:Objective[],facts:Map<string,BranchFacts>,f:TreeFilter){
 const kept=roots.filter(o=>{const b=facts.get(o.id);return !b||branchMatches(b,f);});
 const by=(o:Objective)=>facts.get(o.id);
 if(f.sort==='name')return [...kept].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
 if(f.sort==='kpis')return [...kept].sort((a,b)=>(by(b)?.kpis.length??0)-(by(a)?.kpis.length??0));
 if(f.sort==='children')return [...kept].sort((a,b)=>(by(b)?.children??0)-(by(a)?.children??0));
 return kept;
}
/** Number of branches each option would show, given the other active facets. */
export function facetCounts<K extends keyof TreeFilter>(facts:Iterable<BranchFacts>,f:TreeFilter,key:K,values:TreeFilter[K][]){
 const rows=[...facts].filter(b=>branchMatches(b,f,key));
 return Object.fromEntries(values.map(v=>[String(v),rows.filter(b=>branchMatches(b,{...f,[key]:v},undefined)).length])) as Record<string,number>;
}
export const activeFilterCount=(f:TreeFilter)=>(['level','kpiLevel','status','content'] as const).filter(k=>f[k]!=='all').length;
