'use client';
import {SlidersHorizontal,X} from 'lucide-react';
import type {Graph} from '@/lib/advanced';
import {labels,type Status} from '@/lib/domain';
import {activeFilterCount,emptyTreeFilter,facetCounts,type BranchFacts,type TreeFilter} from '@/lib/planner-filter';

type Option={value:string;label:string;count:number;tone?:string};
function Chips({label,options,value,onChange}:{label:string;options:Option[];value:string;onChange:(v:string)=>void}){
 return <div className="tree-filter-row" role="group" aria-label={label}><span className="tree-filter-label">{label}</span><div className="tree-filter-chips">{options.map(o=><button key={o.value} type="button" aria-pressed={value===o.value} className={'tree-chip'+(value===o.value?' active':'')} disabled={!o.count&&value!==o.value} onClick={()=>onChange(o.value)}>{o.tone&&<i className={'tree-dot '+o.tone}/>}{o.label}<small>{o.count}</small></button>)}</div></div>;
}
const statuses:Status[]=['achieved','partial','behind','empty'];
/** Professional filter for the planner tree: main item type, indicator level, performance, content and order. */
export default function PlannerFilter({graph,facts,filter,onChange,shown,periodName}:{graph?:Graph;facts:Map<string,BranchFacts>;filter:TreeFilter;onChange:(f:TreeFilter)=>void;shown:number;periodName:string}){
 const all=[...facts.values()],name=(id:string)=>graph?.nodes.find(n=>n.id===id)?.name??'غير مصنف';
 const set=<K extends keyof TreeFilter>(key:K,value:TreeFilter[K])=>onChange({...filter,[key]:value});
 // Main item types: only the levels that actually hold branches in this strategy.
 const levels=[...new Set(all.map(b=>b.nodeId))],levelCounts=facetCounts(all,filter,'level',['all',...levels]);
 const kpiLevels=(graph?.nodes??[]).filter(n=>n.type==='kpi').map(n=>n.id),kpiCounts=facetCounts(all,filter,'kpiLevel',['all',...kpiLevels]);
 const statusCounts=facetCounts(all,filter,'status',['all',...statuses]);
 const contentCounts=facetCounts(all,filter,'content',['all','children','kpis','empty']);
 const active=activeFilterCount(filter);
 return <section className="tree-filter" aria-label="تصفية الهيكل الاستراتيجي">
  <header><strong><SlidersHorizontal size={16}/> تصفية الفروع</strong><span className="subtle">{shown} من {all.length} فروع رئيسية</span>
   <label className="tree-sort">الترتيب<select value={filter.sort} onChange={e=>set('sort',e.target.value as TreeFilter['sort'])}><option value="default">ترتيب المصدر</option><option value="name">أبجديًا</option><option value="kpis">الأكثر مؤشرات</option><option value="children">الأكثر عناصر تابعة</option></select></label>
   {active>0&&<button type="button" className="tree-clear" onClick={()=>onChange({...emptyTreeFilter(),sort:filter.sort})}><X size={14}/> مسح التصفية ({active})</button>}</header>
  {levels.length>1&&<Chips label="العنصر الرئيسي" value={filter.level} onChange={v=>set('level',v)} options={[{value:'all',label:'الكل',count:levelCounts.all},...levels.map(id=>({value:id,label:name(id),count:levelCounts[id]}))]}/>}
  {kpiLevels.length>1&&<Chips label="يحتوي مؤشرات" value={filter.kpiLevel} onChange={v=>set('kpiLevel',v)} options={[{value:'all',label:'الكل',count:kpiCounts.all},...kpiLevels.map(id=>({value:id,label:name(id),count:kpiCounts[id]}))]}/>}
  <Chips label={'حالة الأداء · '+periodName} value={filter.status} onChange={v=>set('status',v as TreeFilter['status'])} options={[{value:'all',label:'الكل',count:statusCounts.all},...statuses.map(s=>({value:s,label:labels[s],count:statusCounts[s],tone:s}))]}/>
  <Chips label="المحتوى" value={filter.content} onChange={v=>set('content',v as TreeFilter['content'])} options={[{value:'all',label:'الكل',count:contentCounts.all},{value:'children',label:'فيها عناصر تابعة',count:contentCounts.children},{value:'kpis',label:'فيها مؤشرات',count:contentCounts.kpis},{value:'empty',label:'بدون مؤشرات',count:contentCounts.empty}]}/>
 </section>;
}
